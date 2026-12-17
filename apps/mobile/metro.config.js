const { getDefaultConfig } = require("expo/metro-config");
const path = require("node:path");

const projectRoot = __dirname;
const config = getDefaultConfig(projectRoot);

// src/theme-colors.ts of the web app is the one place the colors live; it is the only import from outside this folder.
config.watchFolders = [path.resolve(projectRoot, "../../src")];

module.exports = config;
