/**
 * Loading the detector, and admitting when it cannot be loaded.
 *
 * ONNX Runtime is a native module. Expo Go ships a fixed set of native
 * modules and this is not one of them, so in Expo Go `require` throws and
 * there is nothing to be done about it from JavaScript. That is a normal
 * state, not a crash: the rest of the add-clothes flow works without a
 * detector, and the screens ask {@link detectorStatus} what to offer instead
 * of assuming.
 *
 * The session is created once and kept. Loading a 57 MB graph takes a second
 * or two and the user photographs several garments in a row.
 */

import { Asset } from 'expo-asset';
import { NativeModules } from 'react-native';

import META from '../../../assets/models/fashionpedia.json';

/** What the detector can do right now, and why. */
export type DetectorStatus =
  | { available: true }
  /** The native module is missing — almost always Expo Go. */
  | { available: false; reason: 'noNativeModule' }
  /** The module is there but the graph would not load. */
  | { available: false; reason: 'loadFailed'; detail: string };

export type ModelMeta = {
  modelId: string;
  inputHeight: number;
  inputWidth: number;
  mean: number[];
  std: number[];
  labels: string[];
};

export const modelMeta: ModelMeta = META as ModelMeta;

/**
 * The ONNX Runtime module, or null when this client cannot host it.
 *
 * Two guards, and both are needed.
 *
 * The native module is checked *first*, because importing the package is not
 * safe when it is absent: the package's own binding calls `Module.install()`
 * at the top of its module body, so merely requiring it in Expo Go throws
 * "Cannot read property 'install' of null" from inside React's render. A
 * try/catch does catch that, but the development overlay still shows it, and
 * an error screen on a working app teaches the user to ignore error screens.
 *
 * `require` rather than `import`, because an `import` is hoisted and would
 * run before the check could stop it.
 */
function loadRuntime(): typeof import('onnxruntime-react-native') | null {
  if (NativeModules.Onnxruntime == null) return null;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('onnxruntime-react-native') as typeof import('onnxruntime-react-native');
  } catch {
    return null;
  }
}

type Session = import('onnxruntime-react-native').InferenceSession;

let cached: Session | null = null;
let inFlight: Promise<Session | null> | null = null;
let status: DetectorStatus | null = null;

/**
 * Whether a photograph can be read on this device.
 *
 * Cheap after the first call, and safe to call during render.
 */
export function detectorStatus(): DetectorStatus {
  if (status !== null) return status;
  status = loadRuntime() === null
    ? { available: false, reason: 'noNativeModule' }
    : { available: true };
  return status;
}

/**
 * The loaded session, or null when there is none to load.
 *
 * Concurrent callers share one load: the review screen reads several photos
 * at once and three sessions would be three copies of the weights in memory.
 */
export async function getSession(): Promise<Session | null> {
  if (cached !== null) return cached;
  if (inFlight !== null) return inFlight;

  inFlight = (async () => {
    const runtime = loadRuntime();
    if (runtime === null) return null;

    try {
      // Bundled as an asset, so it is on the device already and there is no
      // download to fail on a train.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const asset = Asset.fromModule(require('../../../assets/models/fashionpedia.onnx'));
      await asset.downloadAsync();
      if (asset.localUri === null) throw new Error('the model asset has no local file');

      cached = await runtime.InferenceSession.create(asset.localUri);
      status = { available: true };
      return cached;
    } catch (error) {
      status = {
        available: false,
        reason: 'loadFailed',
        detail: error instanceof Error ? error.message : String(error),
      };
      return null;
    } finally {
      inFlight = null;
    }
  })();

  return inFlight;
}
