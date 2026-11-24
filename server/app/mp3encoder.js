"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { Worker, isMainThread, parentPort } = require("worker_threads");

if (!isMainThread) {
  const vm = require("vm");
  const { WaveFile } = require("wavefile");
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(require.resolve("lamejs/lame.min.js"), "utf8"), ctx);
  const lamejs = ctx.lamejs;
  parentPort.on("message", (job) => {
    try {
      const wav = new WaveFile(Buffer.from(job.data));
      wav.toBitDepth("16");
      const channels = Math.min(2, wav.fmt.numChannels);
      const rate = wav.fmt.sampleRate;
      let samples = wav.getSamples(false, Int16Array);
      const left = channels === 2 ? samples[0] : (Array.isArray(samples) ? samples[0] : samples);
      const right = channels === 2 ? samples[1] : null;
      const kbps = channels === 2 ? 160 : rate <= 24000 ? 64 : 96;
      const encoder = new lamejs.Mp3Encoder(channels, rate, kbps);
      const parts = [];
      for (let i = 0; i < left.length; i += 1152) {
        const b = channels === 2 ? encoder.encodeBuffer(left.subarray(i, i + 1152), right.subarray(i, i + 1152)) : encoder.encodeBuffer(left.subarray(i, i + 1152));
        if (b.length) parts.push(Buffer.from(b.buffer, b.byteOffset, b.length));
      }
      const end = encoder.flush();
      if (end.length) parts.push(Buffer.from(end.buffer, end.byteOffset, end.length));
      parentPort.postMessage({ id: job.id, mp3: Buffer.concat(parts) });
    } catch (err) {
      parentPort.postMessage({ id: job.id, error: String(err && err.message || err) });
    }
  });
  return;
}

const CACHE = path.join(os.tmpdir(), "microstudio-mp3");
let worker = null, nextId = 1;
const waiting = new Map();

function getWorker() {
  if (worker) return worker;
  worker = new Worker(__filename);
  worker.on("message", (m) => {
    const cb = waiting.get(m.id);
    waiting.delete(m.id);
    if (cb) cb(m.error ? null : Buffer.from(m.mp3));
  });
  const fail = () => {
    for (const cb of waiting.values()) cb(null);
    waiting.clear();
    worker = null;
  };
  worker.on("error", fail);
  worker.on("exit", fail);
  worker.unref();
  return worker;
}

function encode(key, wavBuffer, callback) {
  const name = crypto.createHash("sha1").update(key).digest("hex") + ".mp3";
  const file = path.join(CACHE, name);
  fs.readFile(file, (err, cached) => {
    if (!err && cached && cached.length) return callback(cached);
    const id = nextId++;
    waiting.set(id, (mp3) => {
      if (!mp3 || !mp3.length) return callback(null);
      fs.mkdir(CACHE, { recursive: true }, () => fs.writeFile(file, mp3, () => callback(mp3)));
    });
    getWorker().postMessage({ id, data: wavBuffer });
  });
}

module.exports = { encode };

