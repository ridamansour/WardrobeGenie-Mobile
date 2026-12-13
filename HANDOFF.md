# Handoff

State of WardrobeGenie Mobile as of commit `e6200f7` (13 December 2026).
Working tree clean, everything pushed to `ridamansour/WardrobeGenie-Mobile`.

This is written for whoever picks the work up next. It keeps three things
apart on purpose — what is verified on a device, what is verified only off a
device, and what is merely written — because that difference is the part of a
handoff that is hard to reconstruct later.

---

## 0. Update, 13 December 2026 (afternoon): all four models verified on the device

On the Samsung, EAS development build `0876595a`:

| model | self-test on the phone | time (first run, includes loading) |
| --- | --- | --- |
| detector (YOLOS) | `logits 1×100×47, boxes 1×100×4` | 1951 ms |
| CLIP image | cosine **0.9999** with PyTorch | 625 ms |
| CLIP text | cosine **0.9999**, tokenizer ids exact | 2432 ms |
| stylist | cosine **1.0000** | 446 ms |

`wg_ex4` through the real add-clothes flow: **dress** (sleeve, neckline) and
**glasses 54%** under "Needs a look", matching the Mac reference; the saved
dress got its CLIP vector. So section 1's registration fix works.

It took one more fix: `base64ToBytes` (now `services/ml/jpeg.ts`) stripped
`=` padding and also subtracted it, cutting the last byte — the JPEG
end-of-image marker — off every resized photo, and jpeg-js failed with
"unknown JPEG marker 0". The detector had never run on a device before, so
it had never been hit. Checked against Node's decoder on 1,200 cases.

### Find outfits now runs on the phone (verified on the device)

`services/recommend` ports the API's `/recommend/search` + `FashionBrain`:
request → CLIP text; per-role candidates by relevance after the API's
gatekeeper (formality ±50, warmth ±40, with a fallback when a role empties);
the API's combinations; stylist score `0.6 × style + 0.4 × relevance`, style
measured against a taste built from saved outfits (worn ones count twice).
Shown on `/results`, built to the prototype; Wear / Save / Not for me, with
Undo. "Work" on the device gave 3 looks in a few seconds.

- **Why not the API's trained text model.** `distilled_query_encoder.pth`
  (DistilBERT) is distilled from **FashionCLIP**, while the garment vectors
  and the stylist's training data are **OpenAI CLIP** — the API compares two
  different spaces. Here both sides are OpenAI CLIP.
- **Garments without photos** (all of the seed) are read from a description
  through the text tower ("a photo of a blue pants, Indigo straight jeans").
  Relevance always uses descriptions so photo and no-photo pieces compete
  fairly; the stylist uses the photo vector when there is one. Results say
  how many pieces were read from words.
- **Relevance display** spreads the measured 0.45–0.70 cosine band over
  0–100 (`percentRelevance`); ranking uses raw scores.
- Still assumed: 24 °C (Genie's weather line is a stand-in) and English
  queries (CLIP reads English; an Arabic request will match poorly).
- **Looks open** on `/look` (like a saved outfit's page) and both screens
  share `store/recommend-store.ts`, so coming back keeps the same looks.
- **History:** every look shown is written as "shown" when it appears;
  Save / Wear / Not for me move that same row, Undo moves it back (one row
  per decision; `markOutfitWorn(…, logHistory=false)` avoids a second row).
  Migration 9 gives `outfit_history` a `garment_ids` column so an unsaved
  suggestion still has thumbnails. Verified: one search of 4 looks → 4 rows.
- **Crops:** each detection gets its own crop (box + 6% margin,
  `services/detection/crops.ts`); review shows it and the saved garment keeps
  it as its photo, copied out of the cache only when saved.
- Not done: "Not for me" logs the row but does not yet move the taste
  (`updateTaste` exists); "Check my outfit" still says not connected.

## 1. (Resolved, kept for history) The one thing that was broken

**On-device garment detection does not work yet, and the fix is written but
unverified.**

The sequence was:

1. The EAS development build succeeded and installed.
2. The app ran, but reported "clothes won't be found automatically".
3. A probe in the running app, read back through Metro, showed
   `NativeModules.Onnxruntime`, `TurboModuleRegistry.get('Onnxruntime')` and
   `global.OrtApi` all empty — while `lib/arm64-v8a/libonnxruntime.so` (36 MB)
   *was* in the APK.

The cause: `onnxruntime-react-native` carries a `unimodule.json`, so Expo's
autolinking files it as one of its own modules and its config plugin adds the
Gradle dependency — which is why the native code compiles and the library
ships. But what the package exports is a plain React Native `ReactPackage`,
which Expo's module system does not register and `PackageList` never hears
about. The result is an APK with an inference engine in it that JavaScript
cannot see, and nothing in logcat to say so.

`plugins/onnxruntime-gradle9.js` now adds the package to the list
`MainApplication` already keeps for "packages that cannot be autolinked yet".
The patch was confirmed to land (`MainApplication.kt:26` after a local
prebuild). **It has not been confirmed on a device.**

### Next step, exactly

```bash
npx eas-cli@latest build --profile development --platform android --non-interactive --no-wait
```

~20 minutes. Then install:

```bash
adb install -r <downloaded.apk>
```

Four reference photos are already on the phone at `/sdcard/Pictures/wg_*.jpg`,
and the expected answers are known, so the device can be checked against a
reference rather than eyeballed:

| photo | expected detections |
| --- | --- |
| `wg_ex4` | dress **0.98** (neckline, sleeve) + glasses 0.51 |
| `wg_ex1` | t-shirt **0.80** (neckline, sleeve), pants 0.67, glasses 0.35 |
| `wg_ex3` | jacket 0.50 (collar, sleeve) |
| `wg_63` | skirt 0.40 |

`wg_ex4` is the best first test. The low-confidence ones matter too: they
should land under "Needs a look" on the review screen rather than being saved
silently.

If it still reports unavailable, the probe that diagnosed it the first time is
three `console.log` lines at the top of `loadRuntime()`, which now lives in
`src/services/ml/runtime.ts` (shared by all three models); its output appears
in the Metro terminal, not in logcat.

The same build also carries CLIP and the stylist (section 5a). After
installing, open **Settings › About › On-device models** and tap
**Run self-test**: it runs all three on the phone and prints, for CLIP and the
stylist, the cosine against PyTorch's answer from the export. Expect
**0.9999** for both CLIP towers and **1.0000** for the stylist; the detector just has to
come back `logits 1×100×47`.

---

## 2. How to run it

```bash
npx expo start
```

Two clients, and the difference matters:

- **Expo Go** — everything works *except* detection. ONNX Runtime is a native
  module Expo Go does not carry. This is a reported state, not a crash: the
  add-clothes flow still captures, reviews and saves, with photos attached.
- **Development build** — the only way to run the detector. Needs
  `eas build --profile development`; a local `expo run:android` is not possible
  on the current machine (only `platform-tools` is installed, no build-tools or
  NDK, and Java 24 is too new for Gradle).

A development build takes its `EXPO_PUBLIC_*` values **from the local Metro
server at runtime**, so `.env.local` already applies and the Firebase config
does not need uploading to EAS. That only matters for preview and production
builds, where the JS is bundled in.

```bash
npx tsc --noEmit      # typecheck
npx expo lint         # lint
npx expo-doctor       # 20/20 passing
node scripts/seed.mjs --show
```

---

## 3. What is verified on-device

All on a Samsung `R5CXA0BWBZW`, by screenshot.

- **Five tabs** — Genie, Outfits, Clothes, Shop, Profile.
- **Outfit detail** — flat lay, score ring, piece list with roles and wear
  counts, metric bars; "Wear this today" wrote through to
  `Worn 2× · last Dec 13`.
- **Cross-tab state** — picking an outfit for a plan in Outfits appears
  immediately on Genie as "Already planned", with that look's own pieces.
- **Add-clothes flow** — method chooser, capture screen, permissions, batch
  strip, review, save, undo. Works in Expo Go without the detector.
- **Firebase auth** — anonymous sign-in against the live project; Settings →
  Account shows "Guest · no email".
- **Firestore round trip** — saving a shop item wrote to
  `users/{uid}/wishlist`, passed the published rules, and came back through the
  live `onSnapshot` listener ("Nothing saved yet" → "1 saved") without a
  refresh.

## 4. What is verified only off-device

- The exported ONNX graph detects correctly (~700 ms/photo on a Mac CPU) and
  the thresholds and de-duplication produce sensible garment lists with parts
  attached.
- The k-means colour port matches the API's `quantize_colors` on the same
  crops: the dominant cluster agrees to **1/255 per channel**, the secondary to
  2–3/255. The third cluster drifts (PIL downsamples with an averaging filter,
  this strides nearest-neighbour) but is never used.
- 24 migration statements apply in order against a scratch SQLite; the three
  foreign-key promises hold.
- 699 English keys, Arabic complete, no key used in code that is undefined.

---

## 5. Architecture, and why

- **SQLite is the wardrobe.** Garments, outfits, boards, outfit history, plans,
  style twins and the shop catalogue, created by numbered migrations tracked in
  `PRAGMA user_version`, read through one repository per table. Nothing outside
  `src/db/repositories` writes SQL.
- **Nothing about the user is hardcoded in a screen.** The demo wardrobe is
  seeded from `src/data/seed.json` and edited with `scripts/seed.mjs`.
- **Zustand stores, not screen state** — which is what lets a request survive a
  tab switch.
- **i18next with English and Arabic**, including Arabic plural categories, and
  the layout flips for RTL. Themes and dark mode come from tokens.
- **Firestore holds exactly one thing: the wishlist.** It is deliberately not a
  mirror of SQLite — a wishlist item is a shop listing, a garment is a thing
  you own, and they share almost no fields. Rules are in `firestore.rules` and
  are published.

### The detector

`valentinafeve/yolos-fashionpedia` (MIT) — a **YOLOS** ViT detector, not an
Ultralytics YOLO. `scripts/export-detector.py` converts the 123 MB PyTorch
pickle to a 54 MB int8 ONNX graph and writes labels and normalisation beside
it, so TypeScript never hardcodes a label list that could drift from the
weights.

Fashionpedia is exactly this app's taxonomy: its 27 garment classes are the 27
types and its 19 part classes are the 19 parts, in order. The parts are not a
bonus — the checkpoint is far surer of a sleeve or a collar than of the jacket
they belong to.

Two deliberate departures from the prototype, both documented in code:

- **"Why it works" has two different bars.** The prototype's "Fits the day"
  and "Weather" need an occasion and a forecast, which only the recommendation
  service has. Rather than print a number nobody computed, those slots ask what
  the wardrobe can answer: "Pieces you wear" and "Ready to wear". Swap them
  back when the API lands.
- **Colour uses the API's k-means**, ported from
  `WardrobeGenie-API/src/main/perception_layer/color_utils.py`, not a
  hand-rolled average. Its `harmony_score` came too and replaced an invented
  hue heuristic.

---

### 5a. CLIP and the stylist (added 13 December 2026, not yet run on a device)

Three more graphs beside the detector, same runtime:

| file | what | size | vs PyTorch |
| --- | --- | --- | --- |
| `clip-vision.onnx` | `openai/clip-vit-base-patch32` image tower, 512-d, unit length | 108 MB | 0.9999 (self-test and 8 photos) |
| `clip-text.onnx` | the same CLIP's text tower: a typed query in the garments' space | 71 MB | 0.9999 (four query lengths) |
| `stylist.onnx` | the API's `OutfitEmbeddingTransformer`, `best_stylist.pth`, any piece count | 14 MB | 1.0000 (1, 2, 3, 4, 6 pieces) |

- **Why the CLIP teacher, not the API's distilled MobileNet.** The stylist was
  trained on the student's vectors, and the student was fitted by MSE to
  exactly this CLIP. So the teacher feeds the stylist the space it learned,
  without the student's error.
- **Text encoder** replaces the API's distilled query encoder. Its tokenizer
  is ported to `services/text/tokenizer.ts` and ships only CLIP's merge list
  (ids are derived); it matched `CLIPTokenizerFast` on all 50,008 lines of
  `data/fashion_queries_realworld.txt` plus Arabic, CJK and emoji. The token
  table (101 MB fp32, a Gather the quantiser skips) is stored as per-row int8.
- **Stylist categories** are the 27 Fashionpedia garment classes 0–26, which
  is the detector's label order and `TYPE_BY_CLASS`; `categoryOfType` maps.
- **Quantisation is weight-only 8-bit (`MatMulNBits`).** ONNX Runtime's usual
  `quantize_dynamic` was tried first and rejected: cosine 0.89 on CLIP, and
  batch-dependent (activation scales are per batch).
- **Two exporter traps, both caught by checks in the scripts.** The legacy
  `torch.onnx` tracer bakes the example's batch / piece count into attention
  reshapes, so the graphs use `dynamo=True` with dynamic dims.
- **Crop preprocessing** matches `CLIPImageProcessor` (shortest side 224,
  centre crop) by cutting the box's centred square. Android's resize does not
  antialias (cosine down to 0.89), so crops are resized natively to 4× and
  box-averaged in JS: min 0.985, mean 0.995 against the processor.
- **Lazy loading.** `bundledModel` in `services/ml/runtime.ts` loads a
  session on its first `run`, releases it after 2 idle minutes, and releases
  all of them when the app is backgrounded. Never mid-run.
- **Where vectors come from.** Photo detections: each kept box is embedded in
  the capture screen, while the box is still known, and saved with the
  garment. Hand-added pieces with a photo: the whole frame, in the background
  after save. Stored in `garment_embeddings` (migration 8), keyed by
  `EMBEDDER_ID`, cascaded on delete, restored by Undo.
- **Not used in a screen yet.** `embedOutfit`, `tasteCentroid`, `styleScore`
  and `updateTaste` (the API's `FashionBrain` arithmetic) are ready, but no
  screen calls them, and seeded garments have no photos, so no vectors.
- Re-export: `~/miniconda3/bin/python scripts/export-embedder.py`,
  `scripts/export-text-encoder.py` and `scripts/export-stylist.py` (home miniconda, plus `transformers onnx
  onnxruntime onnxscript`). The stylist script reads the checkpoint from the
  sibling `WardrobeGenie-API` checkout.
- **`clip-vision.onnx` is over GitHub's 100 MB file limit.** It needs Git LFS
  (or another home) before it can be pushed.
- The Android build links `onnxruntime-android:latest.integration`, i.e.
  whatever is newest at build time. `MatMulNBits` needs a recent one; pin it
  if a build ever regresses.

## 6. Infrastructure

- **Firebase** project `wardrobegenie`, under the **second** Google account
  (`ridamansour111@gmail.com`) — the console shows "project does not exist" on
  the primary account, which is misleading. Use `/u/1/` in console URLs.
- **Firestore** `(default)` in **me-west1 (Tel Aviv)**. The location is fixed
  permanently and cannot be changed.
- **Rules** from `firestore.rules` are published; the old deny-all version is
  still in the console's history panel.
- **Sign-in**: Email/Password and Anonymous are both enabled.
- **EAS** project `@ridamansour/wardrobegenie`, id
  `1dbc5c59-39f2-46e7-b7d5-41e73d21e0d7`. Android package
  `com.ridamansour.wardrobegenie`. An Android keystore was generated on the
  Expo server.

### Two patches to someone else's package

Both in `plugins/onnxruntime-gradle9.js`, both refusing to run if what they
patch is absent, so an upstream fix cannot be silently re-patched:

1. `VersionNumber` → integer comparison. The package evaluates its
   `build.gradle` with a Gradle internal removed in Gradle 9, and SDK 58 builds
   with Gradle 9.4.1. Without this the build fails before compiling anything.
2. Registering `OnnxruntimePackage` in `MainApplication` (section 1).

Delete the plugin and its entry in `app.json` if the package ever fixes these.

---

## 7. What is not built

Roughly in order of how dead the tap is today.

**Needs the recommendation service** (`EXPO_PUBLIC_API_BASE_URL`, not wired
up):

- **Results** and **Loading** — the "Find outfits" flow. This is the app's
  central promise and currently ends in a toast saying the service is not
  connected.
- **Check my outfit** — linked from the Genie tab.
- **Scan the tag** — the barcode route in the add-clothes chooser.

**Local, no service needed:**

- **Outfits**: share, add-event, calendar connect.
- **Welcome / onboarding**, **Style quiz**.
- Genie's "Pick up where you left off"; Profile's "Favourite looks" and
  "Opinions from friends".

**Built since, verified on the device** (13 December 2026, later the same
day): Shop item detail (`/shop/[id]`), the Wishlist page (`/shop/wishlist`),
Style twins and Twin profile (`/twins`, `/twins/[id]`), and board rename and
delete with undo. Each leaves out what only the service could supply — the
score breakdown, sizes and stock, distance and price alerts, @handle search,
share links, a twin's own boards — rather than drawing numbers nobody
computed. Migration 5 gave `style_twins` a relation and a profile; the seed
fills in twins seeded before it, matching on name. Saving to the wishlist and
the Wishlist page with entries were only checked signed out, since the phone
had no session at the time.

**Settings, all pages built** (same day, typechecked and linted, not yet
checked on the device): Personal details & sizes, Plan & payments, Outfit
rules, Try-on, Notifications, Usage & limits, Security & login, Privacy,
History & data, Ad controls, Help & FAQ, About. These act today: the try-on
photo (copied into the app's documents folder), location off (never read),
history retention (pruned on change and at launch), clear history, export
(JSON through the share sheet), delete everything (SQLite, photos, settings,
wishlist, Firebase account — and the demo seeder will not refill it), email
verification and password-reset links, and hiding a store's sponsored pieces
in Shop. Notifications, sizes, rules and ad personalisation are stored for the
service and say so. Plan has no payment provider and never asks for a card.
`SEARCHES_USED_TODAY` in `features/plan/limits.ts` is still a stand-in.

**Second QA round** (same day, typechecked and linted, not yet checked on the
device):
- Style twins and Twin profile rebuilt to the prototype. Migration 6 gave
  twins their shared boards, looks and comments, and boards their sharing.
- Outfits: Add event, share board (from the menu or by press-and-hold), and
  boards saved from friends.
- Clothes: the Add clothes chooser, Add by hand (migration 7 adds garment
  fit), Filter, Select, and the garment page.
- Style this item, Favourite looks, and Plan a matching look.

Still waiting on the service: friends' outfits and votes in a plan, sending a
plan, "Make these looks", calendar connect, share links, and the style quiz.

**Probably out of scope:** the `Store*` screens are a merchant dashboard, a
different product surface.

### Known cosmetic issues

- The build logs a 16 KB page-size warning — several `.so` files are not 16 KB
  aligned. Harmless in development; Google Play will eventually require it.
- Dark-mode hexes drift slightly from the artifact in places.
- The seeded plans are dated relative to the seed date, so "Coming up" empties
  out about a week after first run. Re-seed with `node scripts/seed.mjs`.

---

## 8. Things that cost time, so you do not pay twice

- **EAS build logs are Brotli-encoded.** `curl` gets you bytes that are not
  gzip and not zlib. Use
  `node -e "require('zlib').brotliDecompressSync(...)"`. The signed log URL is
  in `eas build:list --json` under `logFileUrls`.
- **`transformers` segfaults against torch 2.10** (the `/opt/anaconda3`
  install). Use the home miniconda (`~/miniconda3`, torch 2.13), which now
  has `transformers`, `onnx`, `onnxruntime` and `onnxscript` installed.
- **`console.log` from the app goes to the Metro terminal, not logcat.**
- **`eas.json` is schema-validated** and rejects unknown keys, including
  `_comment`.
- **`expo prebuild` rewrites `package.json` scripts** to `expo run:android`.
  Revert it; this project stays on Continuous Native Generation and `android/`
  must not be committed.
