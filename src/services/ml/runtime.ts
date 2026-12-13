/**
 * ONNX Runtime, shared by every model the app runs on the phone.
 *
 * Four graphs live in `assets/models` — the garment detector (57 MB), CLIP's
 * image encoder (108 MB) and text encoder (71 MB), and the stylist (14 MB) —
 * and all four need the same native module. This file is the one place that
 * asks whether that module exists, and the one place that turns a bundled
 * `.onnx` into a session.
 *
 * Loading is lazy, in both directions:
 *
 *   - Nothing is loaded at launch. A session is created the first time its
 *     model is asked to run, so someone who never adds a photo never pays
 *     for any of it.
 *   - Nothing is kept for ever. A session is released after
 *     {@link IDLE_RELEASE_MS} without a run, and every session is released
 *     when the app goes to the background — four loaded models are a few
 *     hundred MB, which is exactly what Android kills a background app for.
 *     The next run loads it again, a second or two.
 *
 * A session is never released while a run is using it.
 *
 * ONNX Runtime is not in Expo Go. That is a normal state, not a crash: every
 * caller asks its model's status first and offers something else when the
 * answer is no.
 */

import { Asset } from 'expo-asset';
import { AppState, NativeModules } from 'react-native';

export type Runtime = typeof import('onnxruntime-react-native');
type Ort = typeof import('onnxruntime-react-native');
type InferenceSession = import('onnxruntime-react-native').InferenceSession;
export type Feeds = Parameters<InferenceSession['run']>[0];
export type Outputs = Awaited<ReturnType<InferenceSession['run']>>;

/** Whether a model can run right now, and why not. */
export type ModelStatus =
  | { available: true }
  /** The native module is missing — almost always Expo Go. */
  | { available: false; reason: 'noNativeModule' }
  /** The module is there but the graph would not load. */
  | { available: false; reason: 'loadFailed'; detail: string };

/** How long an unused session stays in memory. */
export const IDLE_RELEASE_MS = 2 * 60 * 1000;

/**
 * The ONNX Runtime module, or null when this client cannot host it.
 *
 * The native module is checked *before* the package is required, because the
 * package's binding calls `Module.install()` at the top of its module body:
 * requiring it in Expo Go throws from inside React's render, and even caught,
 * the development overlay shows it. `require` rather than `import`, because
 * an `import` is hoisted and would run before the check.
 */
export function loadRuntime(): Ort | null {
  if (NativeModules.Onnxruntime == null) return null;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('onnxruntime-react-native') as Ort;
  } catch {
    return null;
  }
}

let runtimeChecked: boolean | null = null;

/** Cheap after the first call, and safe during render. */
export function runtimeAvailable(): boolean {
  if (runtimeChecked === null) runtimeChecked = loadRuntime() !== null;
  return runtimeChecked;
}

/**
 * The runtime, for building tensors. Only call once a model's status says it
 * is available: that proves the native module exists.
 */
export function runtime(): Ort {
  const loaded = loadRuntime();
  if (loaded === null) throw new Error('ONNX Runtime is not available on this device');
  return loaded;
}

/** One bundled graph, loaded when first run and released when idle. */
export type BundledModel = {
  /** What the model can do right now. Cheap, and safe during render. */
  status: () => ModelStatus;
  /**
   * Runs the graph, loading it first if it is not in memory.
   *
   * @throws when the model is unavailable or inference failed. Callers check
   *   {@link status} first; a throw after that is a genuine failure.
   */
  run: (feeds: Feeds) => Promise<Outputs>;
  /** Whether a session is in memory now, for the diagnostics page. */
  isLoaded: () => boolean;
  /** Frees the session now, unless a run is using it. */
  release: () => Promise<void>;
};

const everyModel: BundledModel[] = [];

/**
 * @param name for error messages only.
 * @param assetModule the result of `require('…/name.onnx')`. Passed in rather
 *   than built from a name, because Metro resolves assets from literal
 *   `require` calls only. A `require` of an asset is only a number — the
 *   weights are not read until {@link BundledModel.run}.
 */
export function bundledModel(name: string, assetModule: number): BundledModel {
  let session: InferenceSession | null = null;
  let loading: Promise<InferenceSession> | null = null;
  let failure: string | null = null;
  let activeRuns = 0;
  let idleTimer: ReturnType<typeof setTimeout> | null = null;

  const status = (): ModelStatus => {
    if (!runtimeAvailable()) return { available: false, reason: 'noNativeModule' };
    if (failure !== null) return { available: false, reason: 'loadFailed', detail: failure };
    return { available: true };
  };

  /** Concurrent callers share one load: two loads are two copies of the weights. */
  const load = (): Promise<InferenceSession> => {
    if (session !== null) return Promise.resolve(session);
    if (loading !== null) return loading;

    loading = (async () => {
      const ort = loadRuntime();
      if (ort === null) throw new Error(`${name}: ONNX Runtime is not available on this device`);

      try {
        // Bundled with the app, so this resolves to a file already on the
        // phone; there is no download to fail on a train.
        const asset = Asset.fromModule(assetModule);
        await asset.downloadAsync();
        if (asset.localUri === null) throw new Error('the model asset has no local file');

        session = await ort.InferenceSession.create(asset.localUri);
        failure = null;
        return session;
      } catch (error) {
        failure = error instanceof Error ? error.message : String(error);
        throw new Error(`${name} would not load: ${failure}`);
      } finally {
        loading = null;
      }
    })();

    return loading;
  };

  const release = async (): Promise<void> => {
    if (idleTimer !== null) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
    if (activeRuns > 0 || session === null) return;

    const freeing = session;
    session = null;
    try {
      await freeing.release();
    } catch {
      // Releasing is best effort; the session is dropped either way.
    }
  };

  const run = async (feeds: Feeds): Promise<Outputs> => {
    activeRuns += 1;
    if (idleTimer !== null) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }

    try {
      const loaded = await load();
      return await loaded.run(feeds);
    } finally {
      activeRuns -= 1;
      if (activeRuns === 0) idleTimer = setTimeout(() => void release(), IDLE_RELEASE_MS);
    }
  };

  const model: BundledModel = { status, run, isLoaded: () => session !== null, release };
  everyModel.push(model);
  return model;
}

/** Frees every idle session. Runs on backgrounding; callable directly too. */
export async function releaseAllModels(): Promise<void> {
  await Promise.all(everyModel.map((model) => model.release()));
}

AppState.addEventListener('change', (state) => {
  if (state === 'background') void releaseAllModels();
});
