const fs = require("fs"), path = require("path"), child = require("child_process");

const NINTENDO = 0x057e, SONY = 0x054c, MICROSOFT = 0x045e, VALVE = 0x28de;
const PRODUCTS = {
  [NINTENDO]: { 0x2006: "Joy-Con (L)", 0x2007: "Joy-Con (R)", 0x2009: "Pro Controller", 0x200e: "Joy-Con Charging Grip", 0x2017: "SNES Controller", 0x2019: "N64 Controller", 0x201e: "Genesis Controller",
    0x2066: "Joy-Con 2 (R)", 0x2067: "Joy-Con 2 (L)", 0x2069: "Pro Controller 2", 0x2073: "GameCube Controller" },
  [SONY]: { 0x05c4: "DUALSHOCK 4 Wireless Controller", 0x09cc: "DUALSHOCK 4 Wireless Controller", 0x0ba0: "DUALSHOCK 4 Wireless Controller", 0x0ce6: "DualSense Wireless Controller", 0x0df2: "DualSense Edge Wireless Controller" },
  [MICROSOFT]: { 0x0b13: "Xbox Wireless Controller", 0x0b20: "Xbox Wireless Controller", 0x0b05: "Xbox Elite Wireless Controller", 0x0b22: "Xbox Elite Wireless Controller", 0x0b12: "Xbox Wireless Controller", 0x02e0: "Xbox Wireless Controller", 0x02fd: "Xbox Wireless Controller" }
};
const MAKERS = { "e417d8": "8bitdo" };
const makerOf = (serial) => MAKERS[String(serial || "").toLowerCase().replace(/[^0-9a-f]/g, "").slice(0, 6)] || "";
const nameOf = (vendor, product) => vendor === VALVE ? (product === 0x1205 ? "Steam Deck" : "Steam Controller") : (PRODUCTS[vendor] && PRODUCTS[vendor][product]) || null;

class HidBridge {
  constructor(hid, helper) {
    this.HID = hid === undefined ? HidBridge.load() : hid;
    this.helper = helper === undefined ? (this.HID ? null : HidBridge.findHelper()) : helper;
    this.bleHelper = helper === undefined ? HidBridge.findBleHelper() : null;
    this.bleProcess = null;
    this.clients = new Set();
    this.devices = new Map();
    this.next = 0;
    this.timer = null;
    this.scanEvery = 1500;
    this.process = null;
    this.restarts = 0;
    this.keepFor = 15000;
    this.leaving = null;
    this.descriptors = new Map();
  }

  static load() {
    try { return require("node-hid"); } catch (e) { return null; }
  }

  static findHelper() {
    if (process.platform !== "darwin") return null;
    const dir = path.join(__dirname, "native"), source = path.join(dir, "hidhelper.c"), binary = path.join(dir, "hidhelper");
    try {
      const fresh = fs.existsSync(binary) && (!fs.existsSync(source) || fs.statSync(binary).mtimeMs >= fs.statSync(source).mtimeMs);
      if (!fresh && fs.existsSync(source)) {
        child.execFileSync("clang", ["-O2", "-framework", "IOKit", "-framework", "CoreFoundation", source, "-o", binary], { stdio: "ignore", timeout: 120000 });
      }
    } catch (e) { }
    return fs.existsSync(binary) ? { command: binary, args: [NINTENDO.toString(16), SONY.toString(16), MICROSOFT.toString(16), VALVE.toString(16), "any"] } : null;
  }

  static findBleHelper() {
    if (process.platform !== "darwin") return null;
    const dir = path.join(__dirname, "native"), source = path.join(dir, "blehelper.m"), plist = path.join(dir, "blehelper.plist"), binary = path.join(dir, "blehelper");
    try {
      const fresh = fs.existsSync(binary) && (!fs.existsSync(source) || fs.statSync(binary).mtimeMs >= fs.statSync(source).mtimeMs);
      if (!fresh && fs.existsSync(source)) {
        child.execFileSync("clang", ["-fobjc-arc", "-O2", "-framework", "Foundation", "-framework", "CoreBluetooth", source, "-o", binary, "-sectcreate", "__TEXT", "__info_plist", plist], { stdio: "ignore", timeout: 120000 });
      }
    } catch (e) { }
    return fs.existsSync(binary) ? { command: binary, args: [] } : null;
  }

  get available() { return !!(this.HID || this.helper || this.bleHelper); }
  get way() { return this.HID ? "node-hid" : this.helper ? "helper" : "none"; }

  static isLocal(request) {
    const a = request && request.connection ? String(request.connection.remoteAddress || "") : "";
    return a === "127.0.0.1" || a === "::1" || a === "::ffff:127.0.0.1";
  }

  connection(socket, request) {
    if (!this.available || !HidBridge.isLocal(request)) { try { socket.close(); } catch (e) { } return; }
    if (this.leaving) { clearTimeout(this.leaving); this.leaving = null; }
    this.clients.add(socket);
    for (const d of this.devices.values()) this.tell(socket, this.added(d));
    socket.on("message", (data) => this.fromPage(data));
    const gone = () => {
      this.clients.delete(socket);
      if (this.clients.size || this.leaving) return;
      if (!this.keepFor) return this.stop();
      this.leaving = setTimeout(() => { this.leaving = null; if (!this.clients.size) this.stop(); }, this.keepFor);
      if (this.leaving.unref) this.leaving.unref();
    };
    socket.on("close", gone);
    socket.on("error", gone);
    this.start();
  }

  added(d) {
    const m = { type: "add", n: d.n, vendor: d.vendor, product: d.product, name: d.name, transport: d.transport || "", maker: d.maker || "" };
    if (d.descriptor) m.descriptor = Array.from(d.descriptor);
    return m;
  }

  tell(socket, message) { try { socket.send(JSON.stringify(message)); } catch (e) { } }

  start() {
    if (this.bleHelper) this.startBle();
    if (!this.HID) return this.startHelper();
    if (this.timer) return;
    this.scan();
    this.timer = setInterval(() => this.scan(), this.scanEvery);
    if (this.timer.unref) this.timer.unref();
  }

  stop() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.process) { const p = this.process; this.process = null; try { p.stdin.end(); p.kill(); } catch (e) { } }
    if (this.bleProcess) { const p = this.bleProcess; this.bleProcess = null; try { p.stdin.end(); p.kill(); } catch (e) { } }
    for (const key of Array.from(this.devices.keys())) this.drop(key, false);
  }

  startHelper() {
    if (this.process || !this.helper) return;
    let p;
    try { p = child.spawn(this.helper.command, this.helper.args || [], { stdio: ["pipe", "pipe", "ignore"] }); } catch (e) { return; }
    this.process = p;
    let pending = Buffer.alloc(0);
    p.stdout.on("data", (chunk) => {
      if (this.process !== p) return;
      pending = pending.length ? Buffer.concat([pending, chunk]) : chunk;
      while (pending.length >= 4) {
        const length = pending[2] | (pending[3] << 8);
        if (pending.length < 4 + length) break;
        this.fromHelper(p, pending[0], pending[1], pending.subarray(4, 4 + length));
        pending = pending.subarray(4 + length);
      }
    });
    p.stdin.on("error", () => { });
    const ended = () => {
      if (this.process !== p) return;
      this.process = null;
      for (const key of Array.from(this.devices.keys())) this.drop(key, true);
      if (this.clients.size && this.restarts++ < 5) { const t = setTimeout(() => { if (this.clients.size) this.startHelper(); }, 2000); if (t.unref) t.unref(); }
    };
    p.on("exit", ended);
    p.on("error", ended);
  }

  startBle() {
    if (this.bleProcess || !this.bleHelper) return;
    let p;
    try { p = child.spawn(this.bleHelper.command, this.bleHelper.args || [], { stdio: ["pipe", "pipe", "ignore"] }); } catch (e) { return; }
    this.bleProcess = p;
    let pending = Buffer.alloc(0);
    p.stdout.on("data", (chunk) => {
      if (this.bleProcess !== p) return;
      pending = pending.length ? Buffer.concat([pending, chunk]) : chunk;
      while (pending.length >= 4) {
        const length = pending[2] | (pending[3] << 8);
        if (pending.length < 4 + length) break;
        this.fromHelper(p, pending[0], pending[1], pending.subarray(4, 4 + length), "ble");
        pending = pending.subarray(4 + length);
      }
    });
    p.stdin.on("error", () => { });
    const ended = () => {
      if (this.bleProcess !== p) return;
      this.bleProcess = null;
      for (const key of Array.from(this.devices.keys())) if (key.startsWith("ble")) this.drop(key, true);
    };
    p.on("exit", ended);
    p.on("error", ended);
  }

  fromHelper(p, type, hn, body, from) {
    const key = (from || "helper") + hn;
    if (type === 4) { this.descriptors.set(hn, Buffer.from(body)); return; }
    if (type === 1 && body.length >= 5) {
      const vendor = body[0] | (body[1] << 8), product = body[2] | (body[3] << 8), text = body.subarray(5).toString("latin1").split("\x01");
      const descriptor = this.descriptors.get(hn) || null;
      this.descriptors.delete(hn);
      const generic = !nameOf(vendor, product);
      if ((generic && (!descriptor || (body[4] !== 1 && body[4] !== 2))) || this.devices.has(key)) return;
      if (vendor === MICROSOFT && body[4] !== 2) return;
      const d = {
        n: this.next++ & 0xff, vendor, product, name: generic ? Buffer.from(text[0], "latin1").toString("utf8").trim() || "Controller" : nameOf(vendor, product), transport: body[4] === 1 ? "usb" : body[4] === 2 ? "bluetooth" : "",
        maker: makerOf(text[1]), descriptor: generic ? descriptor : null,
        send: (bytes) => { const b = Buffer.from(bytes); p.stdin.write(Buffer.concat([Buffer.from([hn, b.length & 255, b.length >> 8]), b])); },
        close: () => { }
      };
      this.devices.set(key, d);
      this.restarts = 0;
      for (const c of this.clients) this.tell(c, this.added(d));
    } else if (type === 2) this.drop(key, true);
    else if (type === 3 && body.length >= 2) {
      const d = this.devices.get(key);
      if (!d) return;
      const out = Buffer.allocUnsafe(body.length + 1);
      out[0] = d.n;
      body.copy(out, 1);
      for (const c of this.clients) { try { c.send(out); } catch (e) { } }
    }
  }

  scan() {
    let list = [];
    try { list = this.HID.devices() || []; } catch (e) { return; }
    const seen = new Set();
    for (const info of list) {
      if (!nameOf(info.vendorId, info.productId) || !info.path) continue;
      if (info.vendorId === VALVE && !(info.usagePage >= 0xff00)) continue;
      if (info.vendorId === MICROSOFT && !(info.interface === -1 || /bluetooth/i.test(String(info.path)))) continue;
      const key = info.serialNumber ? info.productId + ":" + info.serialNumber : info.path;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!this.devices.has(key)) this.open(key, info);
    }
    for (const key of Array.from(this.devices.keys())) if (!seen.has(key)) this.drop(key, true);
  }

  open(key, info) {
    let handle;
    try { handle = new this.HID.HID(info.path); } catch (e) { return; }
    const d = {
      n: this.next++ & 0xff, vendor: info.vendorId, product: info.productId, name: nameOf(info.vendorId, info.productId), transport: info.interface === -1 || /bluetooth/i.test(String(info.path)) ? "bluetooth" : "",
      maker: makerOf(info.serialNumber),
      send: (bytes) => handle.write(Array.from(bytes)),
      close: () => { handle.removeAllListeners && handle.removeAllListeners(); handle.close(); }
    };
    this.devices.set(key, d);
    handle.on("data", (buf) => {
      if (!buf || buf.length < 2) return;
      const out = Buffer.allocUnsafe(buf.length + 1);
      out[0] = d.n;
      buf.copy(out, 1);
      for (const c of this.clients) { try { c.send(out); } catch (e) { } }
    });
    handle.on("error", () => this.drop(key, true));
    for (const c of this.clients) this.tell(c, this.added(d));
  }

  drop(key, say) {
    const d = this.devices.get(key);
    if (!d) return;
    this.devices.delete(key);
    try { d.close(); } catch (e) { }
    if (say) for (const c of this.clients) this.tell(c, { type: "remove", n: d.n });
  }

  fromPage(data) {
    if (typeof data === "string" || !data || data.length < 3 || data.length > 100) return;
    const n = data[0];
    for (const d of this.devices.values()) {
      if (d.n !== n) continue;
      try { d.send(data.slice(1)); } catch (e) { }
      return;
    }
  }
}

module.exports = HidBridge;

