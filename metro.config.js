// Metro, with one change: `.onnx` counts as an asset.
//
// The Fashionpedia detector ships as a binary graph next to the code
// (assets/models). Metro only copies extensions it recognises, and an
// unrecognised one is silently left out of the bundle — the app then starts
// fine and fails at the moment someone photographs a garment. Declaring it
// here is what makes `require('…/fashionpedia.onnx')` resolve to a real file
// on the device.

const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.assetExts = [...config.resolver.assetExts, 'onnx'];

module.exports = config;
