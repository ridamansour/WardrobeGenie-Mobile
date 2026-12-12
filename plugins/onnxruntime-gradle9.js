/**
 * Makes onnxruntime-react-native build under Gradle 9.
 *
 * The package's android/build.gradle asks whether React Native is older than
 * 0.71, and asks using `VersionNumber` — a Gradle internal that Gradle 9
 * removed. SDK 58 builds with Gradle 9.4.1, so the project fails while it is
 * still being *evaluated*:
 *
 *   Could not get unknown property 'VersionNumber'
 *
 * The answer to the question is "no" for every React Native this app could
 * run on, but the question still has to parse. So the comparison is rewritten
 * to compare two integers, which needs no Gradle API at all.
 *
 * This is a patch to someone else's file, which is worth being uneasy about.
 * It is here rather than in a fork because it is three lines, it is only
 * needed until onnxruntime-react-native stops using a removed API, and a
 * fork of a package that ships native code is a much larger thing to own.
 * The plugin checks what it is replacing and stops if the file has changed
 * under it, so a future version that fixes this upstream cannot be silently
 * re-patched.
 */

const fs = require('node:fs');
const path = require('node:path');

const { withDangerousMod } = require('expo/config-plugins');

/** The exact line the package ships, as of onnxruntime-react-native 1.24.3. */
const BROKEN = 'if (VersionNumber.parse(REACT_NATIVE_VERSION) < VersionNumber.parse("0.71")) {';

/**
 * The same test, in plain Groovy.
 *
 * `0.71` means major 0, minor 71; a version is older when its major is lower,
 * or the majors match and its minor is lower. Anything unparseable is treated
 * as new, which is the safe side: the branch only adds fbjni headers that
 * modern React Native already provides.
 */
const FIXED = `def ortRnParts = REACT_NATIVE_VERSION.tokenize('.-')
  def ortRnMajor = ortRnParts.size() > 0 && ortRnParts[0].isInteger() ? ortRnParts[0].toInteger() : 1
  def ortRnMinor = ortRnParts.size() > 1 && ortRnParts[1].isInteger() ? ortRnParts[1].toInteger() : 99
  if (ortRnMajor < 0 || (ortRnMajor == 0 && ortRnMinor < 71)) {`;

module.exports = function withOnnxruntimeGradle9(config) {
  return withDangerousMod(config, [
    'android',
    (modConfig) => {
      const gradleFile = path.join(
        modConfig.modRequest.projectRoot,
        'node_modules',
        'onnxruntime-react-native',
        'android',
        'build.gradle',
      );

      if (!fs.existsSync(gradleFile)) {
        throw new Error(
          `[onnxruntime-gradle9] ${gradleFile} is missing. If onnxruntime-react-native ` +
            'has been removed, remove this plugin from app.json too.',
        );
      }

      const source = fs.readFileSync(gradleFile, 'utf8');

      // Already patched: prebuild can run more than once on the same checkout.
      if (source.includes('ortRnMajor')) return modConfig;

      if (!source.includes(BROKEN)) {
        // Upstream changed. Carrying on would either do nothing or corrupt the
        // file, and both are worse than stopping with an explanation.
        throw new Error(
          '[onnxruntime-gradle9] the VersionNumber line this plugin patches is not in ' +
            'onnxruntime-react-native/android/build.gradle. If the package has fixed it, ' +
            'delete plugins/onnxruntime-gradle9.js and remove it from app.json.',
        );
      }

      fs.writeFileSync(gradleFile, source.replace(BROKEN, FIXED));
      return modConfig;
    },
  ]);
};
