/**
 * Finding outfits for a request, entirely on the phone.
 *
 * A port of the WardrobeGenie API's `/recommend/search` (main.py) and
 * `FashionBrain` (recomendation_engine/brain_engine.py), with the three models
 * this app already runs:
 *
 *   1. the request becomes a vector (CLIP's text tower, services/text)
 *   2. every garment that is clean is a vector too, and the ones nearest the
 *      request, per role, become the candidates — after the API's
 *      "gatekeeper" drops pieces far too dressy, casual, warm or light
 *   3. candidates are combined the API's way: top + bottom + shoes (with a
 *      layer when it is cold), a dress or jumpsuit + shoes, and top + bottom
 *      when there are no shoes
 *   4. the stylist (services/stylist) reads each combination as one look,
 *      and the look is scored `0.6 × style + 0.4 × relevance`, as the API
 *      does, where style is how close the look sits to the user's taste
 *
 * One deliberate departure: the API's query encoder is distilled from
 * FashionCLIP, while its garment vectors (and the stylist's training data)
 * come from OpenAI CLIP — two different spaces compared by cosine. Here both
 * sides are OpenAI CLIP, so the comparison means something.
 *
 * Garments with no photo have no image vector. They get one from their
 * description through the text tower ("a photo of a navy striped shirt"),
 * which is in the same space but on the text side of CLIP's modality gap; the
 * result says how many pieces were read that way. Relevance is always
 * measured on descriptions, so photographed and unphotographed pieces compete
 * on equal terms.
 */

import { CATEGORY_OF_TYPE, type CategoryId, type OccasionId } from '@/constants/taxonomy';
import { getGarmentEmbeddings } from '@/db/repositories/embeddings';
import { listGarments } from '@/db/repositories/garments';
import { listOutfits } from '@/db/repositories/outfits';
import type { Garment, Outfit } from '@/db/types';
import { colourFamilyOf } from '@/lib/colour-family';
import { harmonyScore } from '../detection/colour';
import { modelMeta } from '../detection/session';
import { TYPE_BY_CLASS } from '../detection/labels';
import { cosine, EMBEDDER_ID, embedderStatus } from '../embedding';
import { embedOutfit, styleScore, stylistStatus, tasteCentroid } from '../stylist';
import { embedQuery, textEncoderStatus } from '../text';

/** The API's weights: aesthetic style, then query relevance. */
const ALPHA = 0.6;
const BETA = 0.4;

/** Candidates kept per role, as the API's `[:5]`. */
const PER_ROLE = 5;

/** The API's gatekeeper, on this app's 0–100 scales. */
const MAX_WARMTH_GAP = 40;
const MAX_FORMALITY_GAP = 50;

/** How many looks to return; the API returns four. */
const RESULTS = 4;

/**
 * How dressy each occasion is, 0–100. The API's STYLE_RULES give Formal 0.9,
 * Work 0.7, Date night 0.65, University 0.3, Casual 0.2; the other three are
 * placed among them.
 */
const OCCASION_FORMALITY: Record<OccasionId, number> = {
  formal: 90,
  wedding: 85,
  work: 70,
  dateNight: 65,
  university: 30,
  travel: 30,
  casual: 20,
  sport: 10,
};

export type RecommendRequest = {
  /** What the user typed, or the plan's title. */
  text: string;
  occasion: OccasionId | null;
  /** Degrees C, when known. Drives warmth and whether to add a layer. */
  temperature: number | null;
  /** Types the user's outfit rules say never to suggest. */
  excludeTypes?: ReadonlySet<string>;
};

export type RecommendedLook = {
  pieces: Garment[];
  /** 0–100, the weighted score below, for the ring. */
  match: number;
  /** 0–100: how close the look is to looks the user saved. Null with no taste yet. */
  style: number | null;
  /** 0–100: how well the pieces answer the request. */
  relevance: number;
  /** 0–100: the colour harmony measure the API uses. */
  colours: number;
  /** The stylist's 128-d vector, kept for feedback. */
  embedding: Float32Array;
};

export type RecommendResult =
  | {
      ok: true;
      looks: RecommendedLook[];
      /** Pieces that had no photo and were read from their description. */
      describedOnly: number;
      /** Whether a taste existed to score style against. */
      hasTaste: boolean;
      elapsedMs: number;
    }
  | { ok: false; reason: 'noModels' | 'notEnoughClothes' | 'emptyRequest' };

/** What CLIP reads for a garment: its words, never a photo. */
export function describe(garment: Garment): string {
  const label = modelMeta.labels[TYPE_BY_CLASS.indexOf(garment.type)] ?? garment.type;
  const kind = label.split(',')[0];
  const colour = colourFamilyOf(garment.primaryColor);
  const words = [colour, garment.pattern && garment.pattern !== 'solid' ? garment.pattern : null, garment.material, kind]
    .filter(Boolean)
    .join(' ');
  return `a photo of a ${words}, ${garment.name}`;
}

/** Description vectors, cached for the session by what they describe. */
const descriptionCache = new Map<string, Float32Array>();

async function descriptionVector(garment: Garment): Promise<Float32Array> {
  const text = describe(garment);
  const cached = descriptionCache.get(text);
  if (cached) return cached;
  const vector = await embedQuery(text);
  if (!vector) throw new Error(`nothing to describe for ${garment.id}`);
  descriptionCache.set(text, vector);
  return vector;
}

/** 0–100 for a warm-to-cold scale, from degrees C: 30° → 0, 0° → 100. */
function warmthFor(temperature: number): number {
  return Math.max(0, Math.min(100, ((30 - temperature) / 30) * 100));
}

type Candidate = {
  garment: Garment;
  /** What the stylist reads: the photo's vector when there is one. */
  look: Float32Array;
  /** Request vs description, raw cosine. */
  relevance: number;
};

type Role = 'top' | 'bottom' | 'onePiece' | 'shoes' | 'layer';

const ROLE_OF: Partial<Record<CategoryId, Role>> = {
  tops: 'top',
  bottoms: 'bottom',
  onePiece: 'onePiece',
  shoes: 'shoes',
  outerwear: 'layer',
};

export function recommenderReady(): boolean {
  return (
    textEncoderStatus().available && stylistStatus().available && embedderStatus().available
  );
}

export async function recommend(request: RecommendRequest): Promise<RecommendResult> {
  if (!recommenderReady()) return { ok: false, reason: 'noModels' };

  const started = Date.now();
  const query = await embedQuery(request.text);
  if (!query) return { ok: false, reason: 'emptyRequest' };

  const garments = (await listGarments()).filter(
    (garment) => !garment.inLaundry && !request.excludeTypes?.has(garment.type),
  );
  const photoVectors = await getGarmentEmbeddings(
    garments.map((garment) => garment.id),
    EMBEDDER_ID,
  );

  const targetFormality = request.occasion ? OCCASION_FORMALITY[request.occasion] : null;
  const targetWarmth = request.temperature === null ? null : warmthFor(request.temperature);

  let describedOnly = 0;
  const all: (Candidate & { role: Role; passes: boolean })[] = [];
  for (const garment of garments) {
    const role = ROLE_OF[CATEGORY_OF_TYPE[garment.type]];
    if (!role) continue; // hats, bags and the rest are not in the API's sets

    const description = await descriptionVector(garment);
    const photo = photoVectors.get(garment.id);
    if (!photo) describedOnly += 1;

    const passes =
      (targetFormality === null || Math.abs(garment.formality - targetFormality) <= MAX_FORMALITY_GAP) &&
      (targetWarmth === null || Math.abs(garment.warmth - targetWarmth) <= MAX_WARMTH_GAP);

    all.push({
      garment,
      role,
      passes,
      look: photo ?? description,
      relevance: cosine(query, description),
    });
  }

  /**
   * The best few per role. The gatekeeper's rules are applied first, but if
   * they would leave a role empty the role falls back to everything: a look
   * slightly too warm beats no look.
   */
  const best = (role: Role): Candidate[] => {
    const inRole = all.filter((candidate) => candidate.role === role);
    const allowed = inRole.filter((candidate) => candidate.passes);
    return (allowed.length > 0 ? allowed : inRole)
      .sort((a, b) => b.relevance - a.relevance)
      .slice(0, PER_ROLE);
  };

  const tops = best('top');
  const bottoms = best('bottom');
  const onePieces = best('onePiece');
  const shoes = best('shoes');
  const layer = best('layer')[0];
  const wantsLayer = layer !== undefined && targetWarmth !== null && targetWarmth >= 50;

  const combos: Candidate[][] = [];
  for (const top of tops) {
    for (const bottom of bottoms) {
      if (shoes.length === 0) combos.push([top, bottom]);
      for (const shoe of shoes) {
        combos.push(wantsLayer ? [top, bottom, shoe, layer] : [top, bottom, shoe]);
      }
    }
  }
  for (const onePiece of onePieces) {
    if (shoes.length === 0) combos.push([onePiece]);
    for (const shoe of shoes) combos.push(wantsLayer ? [onePiece, shoe, layer] : [onePiece, shoe]);
  }

  if (combos.length === 0) return { ok: false, reason: 'notEnoughClothes' };

  const taste = await tasteFromSavedLooks(new Map(all.map((candidate) => [candidate.garment.id, candidate])));

  const scored: RecommendedLook[] = [];
  for (const combo of combos) {
    const embedding = await embedOutfit(
      combo.map((candidate) => ({ vector: candidate.look, type: candidate.garment.type })),
    );
    if (!embedding) continue;

    const relevance = combo.reduce((sum, candidate) => sum + candidate.relevance, 0) / combo.length;
    const style = taste ? styleScore(embedding, taste) : null;

    const hexes = combo
      .map((candidate) => candidate.garment.primaryColor)
      .filter((hex): hex is string => hex !== null && /^#[0-9a-f]{6}$/i.test(hex));
    const colours = hexes.length < 2 ? 1 : harmonyScore(hexes.map((hex) => ({ hex, share: 1 / hexes.length })));

    // The API's score, with no taste yet: relevance alone.
    const raw = style === null ? relevance : ALPHA * style + BETA * relevance;

    scored.push({
      pieces: combo.map((candidate) => candidate.garment),
      match: raw,
      style: style === null ? null : percentStyle(style),
      relevance: percentRelevance(relevance),
      colours: Math.round(colours * 100),
      embedding,
    });
  }

  scored.sort((a, b) => b.match - a.match);

  // Variety: a later look must not reuse the main piece of an earlier one,
  // or four results are one top with four pairs of shoes.
  const picked: RecommendedLook[] = [];
  const usedLeads = new Set<string>();
  for (const look of scored) {
    const lead = look.pieces[0].id;
    if (usedLeads.has(lead) && scored.length > RESULTS) continue;
    usedLeads.add(lead);
    picked.push(look);
    if (picked.length === RESULTS) break;
  }

  // The ring shows the same weights on the displayed scales.
  for (const look of picked) {
    look.match = Math.round(
      look.style === null ? look.relevance : ALPHA * look.style + BETA * look.relevance,
    );
  }

  return {
    ok: true,
    looks: picked,
    describedOnly,
    hasTaste: taste !== null,
    elapsedMs: Date.now() - started,
  };
}

/**
 * The user's taste: where the looks they saved sit, by the stylist.
 *
 * The API starts at a random point and learns from likes; its learning rule
 * converges on the mean of the liked looks, so the phone starts there, from
 * the outfits the user built and kept — worn ones count twice.
 */
async function tasteFromSavedLooks(candidates: Map<string, Candidate>): Promise<Float32Array | null> {
  const outfits: Outfit[] = await listOutfits();
  const looks: Float32Array[] = [];

  for (const outfit of outfits) {
    const pieces = outfit.pieces
      .map((piece) => candidates.get(piece.id))
      .filter((candidate): candidate is Candidate => candidate !== undefined);
    if (pieces.length < 2) continue;

    const embedding = await embedOutfit(
      pieces.map((candidate) => ({ vector: candidate.look, type: candidate.garment.type })),
    );
    if (!embedding) continue;
    looks.push(embedding);
    if (outfit.wornCount > 0) looks.push(embedding);
  }

  return tasteCentroid(looks);
}

/** `1 / (1 + distance)` runs ⅓ to 1 for unit vectors; shown as 0–100. */
function percentStyle(score: number): number {
  return Math.round(Math.max(0, Math.min(1, (score - 1 / 3) / (2 / 3))) * 100);
}

/**
 * Request-to-description cosine in CLIP's text space is a narrow band:
 * measured on the shipped graph, "an outfit for work", "job interview",
 * "hot summer beach day" against the seed wardrobe's descriptions ran
 * 0.46–0.65. So 0.45–0.70 is spread over 0–100; the ordering is the raw
 * cosine either way.
 */
function percentRelevance(value: number): number {
  return Math.round(Math.max(0, Math.min(1, (value - 0.45) / 0.25)) * 100);
}
