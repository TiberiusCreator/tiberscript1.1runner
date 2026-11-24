"use strict";

const LANGUAGE_EXTENSIONS = {
  microscript_v2: "ms",
  javascript: "js",
  typescript: "ts",
  python: "py",
  lua: "lua",
  tiberscript: "tbs",
  tiberscript_v11: "tbs",
  rust: "rs",
  csharp: "cs",
  java: "java",
  zig: "zig",
  gdscript: "gd",
  assemblyscript: "ts"
};

const SOURCE_EXTENSIONS = Array.from(
  new Set(["ms"].concat(Object.keys(LANGUAGE_EXTENSIONS).map(k => LANGUAGE_EXTENSIONS[k])))
);

const ASSET_EXTENSIONS = [
  "png", "jpg", "json", "wav", "mp3", "ogg", "flac",
  "md", "glb", "obj", "ttf", "txt", "csv", "wasm", "html"
];

const IMPORT_FOLDERS = [
  "ms", "sprites", "maps", "sounds", "music", "doc", "assets",
  "sprites_th", "sounds_th", "music_th", "assets_th"
];

function importFileRegExp() {
  const folders = IMPORT_FOLDERS.join("|");
  const exts = SOURCE_EXTENSIONS.concat(ASSET_EXTENSIONS).join("|");
  return new RegExp(
    "^(" + folders + ")\\/[a-z0-9_]{1,40}([-\\/][a-z0-9_]{1,40}){0,10}\\.(" + exts + ")$"
  );
}

function extensionFor(language) {
  return LANGUAGE_EXTENSIONS[language] || "ms";
}

function toExportName(name, language) {
  if (!name.endsWith(".ms")) return name;
  return name.slice(0, -3) + "." + extensionFor(language);
}

function toStorageName(name) {
  const dot = name.lastIndexOf(".");
  if (dot < 0) return name;
  const ext = name.slice(dot + 1);
  if (SOURCE_EXTENSIONS.indexOf(ext) === -1) return name;
  return name.slice(0, dot) + ".ms";
}

function isTextFile(name) {
  const dot = name.lastIndexOf(".");
  if (dot < 0) return false;
  const ext = name.slice(dot + 1);
  return SOURCE_EXTENSIONS.indexOf(ext) !== -1 ||
    ["json", "md", "txt", "csv", "html"].indexOf(ext) !== -1;
}

module.exports = {
  LANGUAGE_EXTENSIONS,
  SOURCE_EXTENSIONS,
  ASSET_EXTENSIONS,
  IMPORT_FOLDERS,
  importFileRegExp,
  extensionFor,
  toExportName,
  toStorageName,
  isTextFile
};

