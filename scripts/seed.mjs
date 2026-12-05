#!/usr/bin/env node
/**
 * Edits the demo data in src/data/seed.json.
 *
 * The app never writes to that file and has no screen for editing a profile,
 * which is the point: user-related values are data under version control, not
 * something typed into a running app. This script is how you change them.
 *
 *   node scripts/seed.mjs --show
 *   node scripts/seed.mjs --name "Your Name"
 *   node scripts/seed.mjs --clear-name
 *
 * The seed is only loaded when EXPO_PUBLIC_SEED_ON_FIRST_RUN=1 is set in
 * .env.local and the wardrobe is empty. Garment ids are validated by the app
 * when it loads them (see src/db/seed.ts), so a typo here is reported rather
 * than written to the database.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const SEED_PATH = resolve(here, '..', 'src', 'data', 'seed.json');

function readSeed() {
  try {
    return JSON.parse(readFileSync(SEED_PATH, 'utf8'));
  } catch (error) {
    fail(`Could not read ${SEED_PATH}\n${error.message}`);
  }
}

function writeSeed(seed) {
  writeFileSync(SEED_PATH, `${JSON.stringify(seed, null, 2)}\n`);
}

function fail(message) {
  console.error(`seed: ${message}`);
  process.exit(1);
}

function usage() {
  console.log(
    [
      'Usage: node scripts/seed.mjs <command>',
      '',
      '  --show            Print the current seed profile and wardrobe summary',
      '  --name "<name>"   Set the display name used when nobody is signed in',
      '  --clear-name      Remove the display name',
      '',
      'The seed is loaded on first run only when .env.local contains',
      'EXPO_PUBLIC_SEED_ON_FIRST_RUN=1 and the wardrobe is empty.',
    ].join('\n'),
  );
}

function show(seed) {
  const name = seed.profile?.displayName ?? null;
  console.log(`display name : ${name ?? '(none — the greeting shows no name)'}`);
  console.log(`garments     : ${seed.garments.length}`);

  const byCategory = new Map();
  let wears = 0;
  for (const garment of seed.garments) {
    byCategory.set(garment.category, (byCategory.get(garment.category) ?? 0) + 1);
    wears += Array.isArray(garment.wornDaysAgo) ? garment.wornDaysAgo.length : 0;
  }

  const spread = [...byCategory.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([category, count]) => `${category} ${count}`)
    .join(', ');

  console.log(`categories   : ${spread}`);
  console.log(`wear entries : ${wears}`);
  console.log(`file         : ${SEED_PATH}`);
}

const [command, value] = process.argv.slice(2);

switch (command) {
  case '--show':
  case undefined: {
    const seed = readSeed();
    if (command === undefined) usage();
    else show(seed);
    break;
  }

  case '--name': {
    if (typeof value !== 'string' || value.trim().length === 0) {
      fail('--name needs a value, e.g. --name "Your Name"');
    }
    const seed = readSeed();
    seed.profile = { ...seed.profile, displayName: value.trim() };
    writeSeed(seed);
    console.log(`seed: display name set to "${value.trim()}"`);
    break;
  }

  case '--clear-name': {
    const seed = readSeed();
    seed.profile = { ...seed.profile, displayName: null };
    writeSeed(seed);
    console.log('seed: display name cleared');
    break;
  }

  default:
    usage();
    fail(`unknown option "${command}"`);
}
