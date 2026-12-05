# WardrobeGenie — mobile

An Expo / React Native app for the wardrobe prototype. Your clothes live in
SQLite on the phone; an account and a wishlist live in Firebase; the outfit
recommendations will come from the WardrobeGenie API.

Built on **Expo SDK 58**, React Native 0.88, React 19.3, expo-router 58 with
typed routes and the React Compiler enabled.

## Run it

```bash
npx expo start
```

Then `i` for the iOS simulator or `a` for Android. Everything the app imports is
bundled in **Expo Go**, so no development build is needed yet. That changes the
moment a library with native code is added that Expo Go does not carry.

Before calling anything done:

```bash
npx tsc --noEmit && npx expo lint && npx expo-doctor
```

## What works, and what does not

Working, end to end:

- **Clothes** — the full local database. Add by hand, edit in place, delete with
  a confirmation *and* an Undo, mark as worn, favourite, send to the laundry
  with a return date. Filters and sorting.
- **Profile / Dashboard** — four figures, all calculated in SQL from the live
  database rather than stored: total pieces, worn this week, most-worn category,
  average wears per piece.
- **Location permission** — asks for foreground location only, turns it into a
  place name, keeps nothing else. Handles every answer the OS can give,
  including "denied, don't ask again".
- **Settings** — light/dark/system, five accent colours, compact layout,
  English/العربية, haptics, which sections show on home.
- **Theme and language** — switch either and the whole app follows immediately.
  Right-to-left is the one exception: React Native reads the direction at
  launch, so Settings says a restart is needed instead of pretending otherwise.

Not wired up, and the screens say so rather than inventing content:

- **Genie's outfit search** and **Shop's ranked items** need the recommendation
  service. The Shop tab explains the 50/30/20 weighting instead of showing fake
  products; Genie's search button reports honestly that it is not connected.
- **Outfits** is a stub.
- **Sign-in screens.** The auth service is written and wired into the session,
  but there is no sign-in UI yet, so the wishlist shows "sign in to use this".
- **Photos.** `expo-image-picker` and `expo-camera` are installed; the add
  screen is text-only for now.
- **App icon** is still the Expo template artwork.

## Firebase

The app runs fine with no Firebase project at all — the wardrobe needs no
account. Only sign-in and the wishlist need one.

To connect it:

1. In the [Firebase console](https://console.firebase.google.com), open the
   project → **Project settings → General → Your apps → Add app → Web**.
2. Copy the `firebaseConfig` values.
3. `cp .env.example .env.local` and paste them in. `.env.local` is git-ignored.
4. **Build → Firestore Database → Create database.**
5. Paste [`firestore.rules`](firestore.rules) into **Firestore → Rules**.
6. **Build → Authentication → Sign-in method** → enable **Email/Password** and
   **Anonymous**.
7. Reload the app.

Those config values are not secrets — a Firebase web config identifies the
project, it does not authorise anything. What protects the data is the security
rules in `firestore.rules` plus the signed-in user's token. Real secrets belong
in `expo-secure-store`, never in an `EXPO_PUBLIC_*` variable, because those are
compiled into the app in plain text.

### What is in the cloud, and what is not

Firestore holds **the wishlist** — pieces the user wants but does not own, at
`users/{uid}/wishlist/{itemId}`. It is a shop listing: a retailer, a link, a
price, a reason. Nothing copies garment rows from SQLite up to Firestore; the
two have almost no fields in common, and the wardrobe is faster, offline and
account-free where it is.

## Demo data

No person's details are written into the UI, and there is no screen for editing
a profile. Local demo data is a file edited by a script:

```bash
node scripts/seed.mjs --show
node scripts/seed.mjs --name "Your Name"
```

Then set `EXPO_PUBLIC_SEED_ON_FIRST_RUN=1` in `.env.local`. The seed loads once,
only when the wardrobe is empty. Every id in it is validated against the
taxonomy before it reaches the database, so a typo is reported rather than
stored.

## Layout

```
src/
  app/              routes only — every file here is a screen
    (tabs)/         Genie · Outfits · Clothes · Shop · Profile
    garment/        [id] detail, new
    settings/       hub, general
  components/ui/    the component kit; nothing outside draws a chip by hand
  features/         screen-specific pieces, grouped by area
  theme/            tokens, palettes, typography, provider
  i18n/             i18next setup, locales, direction handling
  db/               SQLite: client, migrations, mappers, repositories
  store/            one small Zustand store per domain
  services/firebase/  config, app, auth, firestore, wishlist
  constants/        the garment taxonomy
scripts/seed.mjs    edits the demo data
firestore.rules     the cloud access model
```

Routing and shared state are separate on purpose. Routes carry no state beyond
a URL parameter; anything that has to survive a tab change lives in a store —
which is why picking "Work" on Genie, wandering into Clothes and coming back
leaves the choice intact, and why moving between tabs re-reads nothing from
SQLite.

## Notes

- `ios/` and `android/` do not exist and should not be created by hand. Native
  behaviour is configured in `app.json`.
- Install packages with `npx expo install`, never plain npm, so versions stay
  compatible with the SDK.
- `src/types/firebase-auth.d.ts` declares one export that firebase@13 ships but
  does not type on React Native. The comment in that file explains why and when
  it can be deleted.
