/**
 * Fashionpedia's classes, in the app's own words.
 *
 * The wardrobe's taxonomy was drawn from Fashionpedia, so this is a rename
 * rather than a translation: all 27 garment classes and all 19 part classes
 * have an exact counterpart. The two lists are matched by *index* against
 * `assets/models/fashionpedia.json`, because that file is written out beside
 * the weights and is the only record of what the network's 46 outputs mean.
 *
 * The parts matter as much as the garments. This checkpoint is far more
 * confident about a sleeve or a collar than about the jacket they belong to,
 * and a garment row already has a `parts` field, so what the model sees on a
 * piece becomes what the app records about it.
 */

import type { GarmentPartId, GarmentTypeId } from '@/constants/taxonomy';

/**
 * Class index → garment type, for Fashionpedia's first 27 classes.
 *
 * Written out in the model's order, not the app's, so it can be read against
 * the label list in the JSON without counting.
 */
export const TYPE_BY_CLASS: readonly GarmentTypeId[] = [
  'shirtBlouse', // 0  shirt, blouse
  'tshirtSweatshirt', // 1  top, t-shirt, sweatshirt
  'sweater', // 2
  'cardigan', // 3
  'jacket', // 4
  'vest', // 5
  'pants', // 6
  'shorts', // 7
  'skirt', // 8
  'coat', // 9
  'dress', // 10
  'jumpsuit', // 11
  'cape', // 12
  'glasses', // 13
  'hat', // 14
  'headCovering', // 15 headband, head covering, hair accessory
  'tie', // 16
  'glove', // 17
  'watch', // 18
  'belt', // 19
  'legWarmer', // 20 leg warmer
  'tights', // 21 tights, stockings
  'sock', // 22
  'shoe', // 23
  'bagWallet', // 24 bag, wallet
  'scarf', // 25
  'umbrella', // 26
];

/**
 * Class index − 27 → part, for Fashionpedia's remaining 19 classes.
 *
 * The app's `GARMENT_PARTS` is this list in this order, so the two could be
 * aliased. They are kept apart on purpose: one describes a neural network's
 * outputs and must never move, the other is a product decision that may.
 */
export const PART_BY_CLASS: readonly GarmentPartId[] = [
  'hood', // 27
  'collar', // 28
  'lapel', // 29
  'epaulette', // 30
  'sleeve', // 31
  'pocket', // 32
  'neckline', // 33
  'buckle', // 34
  'zipper', // 35
  'applique', // 36
  'bead', // 37
  'bow', // 38
  'flower', // 39
  'fringe', // 40
  'ribbon', // 41
  'rivet', // 42
  'ruffle', // 43
  'sequin', // 44
  'tassel', // 45
];

/** The first class index that is a part of a garment rather than a garment. */
export const FIRST_PART_CLASS = TYPE_BY_CLASS.length;

/** The garment type a class index means, or null when the class is a part. */
export function typeForClass(index: number): GarmentTypeId | null {
  return TYPE_BY_CLASS[index] ?? null;
}

/** The part a class index means, or null when the class is a whole garment. */
export function partForClass(index: number): GarmentPartId | null {
  return PART_BY_CLASS[index - FIRST_PART_CLASS] ?? null;
}
