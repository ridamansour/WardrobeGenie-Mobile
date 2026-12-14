# WardrobeGenie Mobile

**A wardrobe app that sees your clothes and suggests outfits, with every model running on the phone.**

> **Who did what.** For my HCI and Mobile Computing coursework I did the UX
> research and design: personas, task paths, a Nielsen heuristic review,
> think-aloud usability tests and the prototype. Claude Code wrote the app from
> that prototype. The models come from my
> [WardrobeGenie-API](https://github.com/ridamansour/WardrobeGenie-API).

Take a photo, and WardrobeGenie finds each garment in it, names its type, parts
and colours, and files it in your wardrobe. Ask for "something for work", and it
builds outfits from what you own, scored by a stylist model that learns your
taste from the looks you save and wear. Four quantised neural networks do this
on the device: no server, no account, and your wardrobe never leaves the phone.

Built with Expo SDK 58 / React Native 0.88, ONNX Runtime Mobile, SQLite and
TypeScript. English and Arabic (right-to-left), light and dark.

The models were trained in the companion repo,
[WardrobeGenie-API](https://github.com/ridamansour/WardrobeGenie-API), and
exported for mobile here.

<!-- Screenshots: add 3–4 phone screenshots or a short GIF here (add clothes → review → find outfits). -->

---

## On-device ML

| Model | Job | Source | On disk | Matches PyTorch | First run on device* |
| --- | --- | --- | --- | --- | --- |
| Garment detector | finds 27 garment types and 19 parts (sleeve, collar, neckline…) in a photo | YOLOS ViT, Fashionpedia (`valentinafeve/yolos-fashionpedia`) | 54 MB (from 123 MB) | same detections as the Mac reference | 1.95 s |
| CLIP image tower | turns each garment crop into a 512-d style vector | `openai/clip-vit-base-patch32` | 108 MB | cosine 0.9999 | 0.63 s |
| CLIP text tower | turns a request ("smart casual dinner") into the same space | `openai/clip-vit-base-patch32` | 71 MB | cosine 0.9999, tokenizer ids exact | 2.43 s |
| Stylist | scores how well a set of pieces works together, for any piece count | the API's `OutfitEmbeddingTransformer` | 14 MB | cosine 1.0000 | 0.45 s |

\* Measured on a Samsung Android phone in a development build, **including
model load**. Later runs reuse the loaded session.

### How a photo becomes a wardrobe entry

```
photo → resize → detector (int8) → boxes + parts + confidence
      → per-box crop → k-means colours → CLIP image vector → SQLite
```

Low-confidence detections go to a **"Needs a look"** list on the review screen
instead of being saved silently.

### How a request becomes outfits

```
"work" → CLIP text vector → candidates per role (top, bottom, shoes…)
       → gatekeeper (formality ±50, warmth ±40) → combinations
       → score = 0.6 × stylist(style vs your taste) + 0.4 × relevance
```

Your taste is the centre of the outfits you saved, with worn outfits counting twice.

### Engineering notes

- **Weight-only 8-bit quantisation (`MatMulNBits`).** ONNX Runtime's usual
  `quantize_dynamic` was tried first and rejected: it dropped CLIP to cosine
  0.89 against PyTorch, and its activation scales changed with the batch. The
  weight-only graphs stay at 0.9999.
- **Preprocessing parity.** Android's image resize does not antialias, which
  cost up to 0.11 cosine against `CLIPImageProcessor`. Crops are resized
  natively to 4× and box-averaged in TypeScript: minimum 0.985, mean 0.995.
- **CLIP's tokenizer, ported to TypeScript.** It ships only the merge list and
  derives the ids. It matched `CLIPTokenizerFast` on all 50,008 lines of a
  real-world fashion-query file, plus Arabic, CJK and emoji. The 101 MB token
  table is stored as per-row int8.
- **One embedding space.** The API's distilled text encoder was learned from
  FashionCLIP while its garment vectors are OpenAI CLIP, so the API compared
  two different spaces. Here both sides use OpenAI CLIP, which is also the
  space the stylist was trained on.
- **Memory.** Each model loads on its first use, is released after 2 idle
  minutes, and all are released when the app goes to the background, never in
  the middle of a run.
- **Labels travel with the weights.** Each export writes its labels and
  normalisation next to the `.onnx`, so the app never hard-codes a list that
  could drift from the model.
- **Self-test.** *Settings › Debugging* runs all four models on the phone:
  the detector's output shapes, and for CLIP and the stylist, the cosine
  against the PyTorch reference.

---

## Design and usability

The app was built from a high-fidelity prototype that went through a full HCI
process:

- **Personas and task paths.** Two primary personas and six supporting ones;
  nine end-to-end tasks (A–I), each traced screen by screen.
- **Heuristic review** against Nielsen's ten heuristics.
- **Think-aloud usability testing.** Every problem a participant hit is logged
  with the change it caused. For example, adding clothes by hand offered only
  6 colours, and it became 12 named swatches, an exact-shade picker, an
  optional second colour, pattern and fit.

The rules from that process are enforced in code, not just in the design file:

- **Reach and target size.** One primary action per screen, at the bottom where
  the thumb reaches (Fitts's law). Every control has a touch area of at least
  44 dp, including chips that are drawn smaller (`MIN_TOUCH_TARGET`,
  `hitSlopFor` in `src/theme/tokens.ts`).
- **User control.** Anything that removes data asks first or offers Undo, and
  never neither. Deletes, outfit decisions and saves all have Undo.
- **Recognition over recall.** Occasion, colour and style are chips and
  swatches, not empty text fields. Details found in a photo are pre-filled for
  you to check.
- **Honest screens.** Where a number needs the recommendation service (weather
  fit, sizes, stock), the screen says what it can't know instead of showing
  a number nobody computed.
- **Two languages, both directions.** About 700 strings in English, all in
  Arabic with its plural forms, and a layout that mirrors right-to-left.

---

## Privacy

- **Your wardrobe is local.** Garments, photos, vectors, outfits and history
  live in SQLite on the phone. The app works with no account.
- **Firebase holds one thing:** an optional wishlist, at
  `users/{uid}/wishlist/{itemId}`, behind the rules in
  [`firestore.rules`](firestore.rules).
- **Location** is used once, in the foreground, to get a place name. Nothing
  else is kept.
- **Delete everything** removes the database, photos, settings, wishlist and
  the Firebase account. **Export** gives you your data as JSON.

---

## Status

**Working on the device:** adding clothes from one or many photos, with
detection, colours and embeddings; the full wardrobe (edit, filter, laundry,
favourites, wear tracking); outfit search and ranking; saved outfits, boards and
history with Undo; plans, including import from calendar apps; profile and
dashboard figures calculated live in SQL; settings, theme and language;
anonymous sign-in and the wishlist round trip to Firestore.

**Waiting on a service:** friends' votes and shared links, live weather and
stock, and the shop's ranked catalogue. Those screens say so.

---

## Run it

```bash
npm install
npx expo start
```

- **Expo Go** runs everything except the models, because ONNX Runtime is a
  native module that Expo Go doesn't include. The app reports that and keeps
  working: photos are still captured and saved.
- **A development build** runs the models:

  ```bash
  npx eas-cli@latest build --profile development --platform android
  ```

### The models

`fashionpedia.onnx` is in the repo. The other three are too large for git
(`clip-vision.onnx` is over GitHub's 100 MB limit) and are produced by the
export scripts:

```bash
python scripts/export-embedder.py        # clip-vision.onnx
python scripts/export-text-encoder.py    # clip-text.onnx
python scripts/export-stylist.py         # stylist.onnx (reads the checkpoint from a sibling WardrobeGenie-API checkout)
python scripts/export-detector.py        # fashionpedia.onnx, if you want to rebuild it
```

They need `torch`, `transformers`, `onnx`, `onnxruntime` and `onnxscript`.
Each script checks its graph against PyTorch before writing it.

### Checks

```bash
npx tsc --noEmit && npx expo lint && npx expo-doctor
```

### Firebase (optional)

Only sign-in and the wishlist need it.

1. In the [Firebase console](https://console.firebase.google.com), add a **Web**
   app to your project and copy its `firebaseConfig`.
2. `cp .env.example .env.local` and paste the values in (`.env.local` is
   git-ignored).
3. Create a **Firestore** database and paste [`firestore.rules`](firestore.rules)
   into its Rules.
4. Under **Authentication**, enable **Email/Password** and **Anonymous**.

A Firebase web config identifies the project; it doesn't authorise anything.
The data is protected by the security rules and the user's token.

### Demo data

```bash
node scripts/seed.mjs --show
node scripts/seed.mjs --name "Your Name"
```

Then set `EXPO_PUBLIC_SEED_ON_FIRST_RUN=1` in `.env.local`. The seed loads only
into an empty wardrobe, and every id is checked against the taxonomy first.

---

## Layout

```
src/
  app/                 routes only: every file is a screen
  components/ui/       the component kit
  features/            screen-specific pieces, by area
  services/
    detection/         detector pre/post-processing, crops, colours
    embedding/         CLIP image vectors
    text/              CLIP tokenizer and text vectors
    stylist/           outfit scoring and taste
    recommend/         candidate search and outfit ranking
    ml/                shared ONNX runtime, lazy loading, self-test
    firebase/          auth, Firestore, wishlist
    calendar/ weather/
  db/                  SQLite: migrations, mappers, one repository per table
  store/               one small Zustand store per domain
  theme/               tokens, palettes, typography
  i18n/                English, Arabic, direction handling
scripts/               model exports and the demo seeder
```

Routes hold no state beyond a URL parameter. Anything that has to survive a
tab change lives in a store, so a request made on one tab is still there when
you come back.

---

## License

[CC BY-NC 4.0](LICENSE): free to use and adapt for non-commercial purposes,
with attribution. © 2026 Rida Mansour
