/**
 * CLIP's tokenizer, in TypeScript.
 *
 * A port of the byte-level BPE in `CLIPTokenizerFast` for
 * `openai/clip-vit-base-patch32`, checked against it on the API's 50,000
 * real-world fashion queries (data/fashion_queries_realworld.txt). Steps, in
 * the fast tokenizer's order:
 *
 *   1. normalise: Unicode NFC, runs of whitespace to one space, lower case
 *   2. split into words with CLIP's pattern (letters, single digits,
 *      punctuation runs, English contractions); whitespace is dropped
 *   3. each word's UTF-8 bytes become printable stand-in characters
 *   4. BPE: merge the adjacent pair with the lowest rank until none is left;
 *      a word's last symbol carries `</w>`, the end-of-word mark
 *   5. wrap in start and end tokens, cut to 77
 *
 * Only the merge list ships (assets/models/clip-tokenizer.json). The ids are
 * derived from it, the way CLIP builds its vocabulary: 256 byte symbols, the
 * same with `</w>`, one per merge in order, then the two special tokens.
 */

import META from '../../../assets/models/clip-text.json';

/** CLIP's pre-tokenizer. Hermes supports `\p{…}` with the `u` flag. */
const WORDS = /'s|'t|'re|'ve|'m|'ll|'d|[\p{L}]+|[\p{N}]|[^\s\p{L}\p{N}]+/gu;

const END_OF_WORD = '</w>';

type Vocab = {
  /** Symbol → id. */
  ids: Map<string, number>;
  /** `"a b"` → rank; lower merges first. */
  ranks: Map<string, number>;
  /** Byte → its printable stand-in. */
  byteSymbol: string[];
};

let vocab: Vocab | null = null;
const cache = new Map<string, number[]>();

/**
 * GPT-2's byte-to-unicode table: printable bytes stand for themselves, the
 * rest are shifted past 255 so no symbol is whitespace or a control code.
 * `order` is the table's own order, which is also the vocabulary's.
 */
function byteSymbols(): { symbols: string[]; order: number[] } {
  const printable: number[] = [];
  for (let b = 0x21; b <= 0x7e; b += 1) printable.push(b);
  for (let b = 0xa1; b <= 0xac; b += 1) printable.push(b);
  for (let b = 0xae; b <= 0xff; b += 1) printable.push(b);

  const order = [...printable];
  const codes = [...printable];
  let shifted = 0;
  for (let b = 0; b < 256; b += 1) {
    if (!printable.includes(b)) {
      order.push(b);
      codes.push(256 + shifted);
      shifted += 1;
    }
  }

  const symbols: string[] = new Array(256);
  order.forEach((byte, i) => {
    symbols[byte] = String.fromCharCode(codes[i]);
  });
  return { symbols, order };
}

/**
 * Built on first use. The merge list is 660 KB of JSON, so it is required
 * here rather than at the top: Metro runs a module's body on its first
 * `require`, and someone who never searches never pays for it.
 */
function loadVocab(): Vocab {
  if (vocab !== null) return vocab;

  const { merges } = require('../../../assets/models/clip-tokenizer.json') as { merges: string[] };

  const { symbols: byteSymbol, order } = byteSymbols();

  const ids = new Map<string, number>();
  const add = (symbol: string) => ids.set(symbol, ids.size);
  for (const byte of order) add(byteSymbol[byte]);
  for (const byte of order) add(byteSymbol[byte] + END_OF_WORD);

  const ranks = new Map<string, number>();
  merges.forEach((merge, rank) => {
    ranks.set(merge, rank);
    add(merge.replace(' ', ''));
  });

  vocab = { ids, ranks, byteSymbol };
  return vocab;
}

/**
 * UTF-8 bytes of a string. Written out rather than `TextEncoder`, which not
 * every Hermes build has.
 */
function utf8(text: string): number[] {
  const bytes: number[] = [];
  for (const char of text) {
    const code = char.codePointAt(0) as number;
    if (code < 0x80) bytes.push(code);
    else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    else if (code < 0x10000) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    }
  }
  return bytes;
}

/** One word's ids, from the cache when it has been seen. */
function encodeWord(word: string, v: Vocab): number[] {
  const cached = cache.get(word);
  if (cached) return cached;

  const symbols = utf8(word).map((byte) => v.byteSymbol[byte]);
  symbols[symbols.length - 1] += END_OF_WORD;

  // Merge the best-ranked adjacent pair, all occurrences, until none ranks.
  while (symbols.length > 1) {
    let best = -1;
    let bestRank = Infinity;
    for (let i = 0; i < symbols.length - 1; i += 1) {
      const rank = v.ranks.get(`${symbols[i]} ${symbols[i + 1]}`);
      if (rank !== undefined && rank < bestRank) {
        bestRank = rank;
        best = i;
      }
    }
    if (best < 0) break;

    const left = symbols[best];
    const right = symbols[best + 1];
    for (let i = 0; i < symbols.length - 1; i += 1) {
      if (symbols[i] === left && symbols[i + 1] === right) {
        symbols.splice(i, 2, left + right);
      }
    }
  }

  const result = symbols.map((symbol) => {
    const id = v.ids.get(symbol);
    // Every byte has a symbol, so BPE can only produce known ones.
    if (id === undefined) throw new Error(`the tokenizer produced an unknown symbol "${symbol}"`);
    return id;
  });

  if (cache.size < 5000) cache.set(word, result);
  return result;
}

/**
 * A query as CLIP token ids: start, the text, end — at most 77.
 *
 * Unpadded: the text encoder runs at the query's own length.
 */
export function tokenize(text: string): number[] {
  const v = loadVocab();
  const { startToken, endToken, contextLength } = META;

  const normalised = text.normalize('NFC').replace(/\s+/g, ' ').toLowerCase();

  const ids: number[] = [startToken];
  for (const match of normalised.matchAll(WORDS)) ids.push(...encodeWord(match[0], v));

  // Truncated the way CLIP does it: keep the start, keep room for the end.
  const body = ids.slice(0, contextLength - 1);
  body.push(endToken);
  return body;
}
