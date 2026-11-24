"use strict";


let jimpModule = null;
let loading = null;

function loadJimp() {
  if (jimpModule) return Promise.resolve(jimpModule);
  if (!loading) {
    loading = import("jimp").then((m) => {
      jimpModule = m;
      return m;
    });
  }
  return loading;
}

function wrap(image, mod) {
  return {
    _image: image,

    clone() {
      return wrap(image.clone(), mod);
    },

    resize(w, h, mode) {
      const opts = { w: w };
      if (h !== undefined && h !== null) opts.h = h;
      if (mode) opts.mode = mode;
      image.resize(opts);
      return this;
    },

    getBuffer(mime, callback) {
      image
        .getBuffer(mime || "image/png")
        .then((buffer) => callback(null, buffer))
        .catch((err) => callback(err));
      return this;
    },

    get bitmap() {
      return image.bitmap;
    }
  };
}

const JimpCompat = {
  RESIZE_NEAREST_NEIGHBOR: "nearestNeighbor",
  RESIZE_BILINEAR: "bilinearInterpolation",
  RESIZE_BICUBIC: "bicubicInterpolation",
  MIME_PNG: "image/png",
  MIME_JPEG: "image/jpeg",
  MIME_BMP: "image/bmp",
  MIME_GIF: "image/gif",

  read(path, callback) {
    if (typeof callback !== "function") {
      return loadJimp().then((mod) => mod.Jimp.read(path).then((img) => wrap(img, mod)));
    }
    loadJimp()
      .then((mod) => mod.Jimp.read(path).then((img) => callback(null, wrap(img, mod))))
      .catch((err) => callback(err));
    return undefined;
  }
};

module.exports = JimpCompat;

