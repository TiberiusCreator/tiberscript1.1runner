(function () {
  "use strict";
  if (typeof window === "undefined" || !window.ms_hid_bridge || window.ms_direct_pads) return;
  if (typeof TiberPads === "undefined" || typeof navigator === "undefined" || typeof navigator.getGamepads !== "function" || typeof WebSocket === "undefined") return;

  var hub = new TiberPads.NintendoHub(), socket = null, tries = 0, settled = 0;
  var browsers = navigator.getGamepads.bind(navigator);

  function now() { return typeof performance !== "undefined" && performance.now ? performance.now() : Date.now(); }

  function connect() {
    var ws;
    try { ws = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/hidbridge"); } catch (e) { return; }
    ws.binaryType = "arraybuffer";
    socket = ws;
    ws.onopen = function () { tries = 0; };
    ws.onmessage = function (e) {
      var data = e.data;
      if (typeof data === "string") {
        var m = null;
        try { m = JSON.parse(data); } catch (x) { return; }
        if (!m) return;
        if (m.type === "add" && (m.vendor === TiberPads.NIN_VENDOR || TiberPads.plainKind(m.vendor, m.product) || m.descriptor)) {
          var n = m.n, dev = hub.add("bridge" + n, m.product, function (id, bytes) { if (ws.readyState === 1) ws.send(new Uint8Array([n, id].concat(bytes))); }, "bridge", m.vendor, m.descriptor, m.name);
          if (m.transport === "usb") dev.usb = true;
          if (m.maker) dev.maker = m.maker;
          dev.start(hub.devices.indexOf(dev));
        } else if (m.type === "remove") hub.remove("bridge" + m.n);
        return;
      }
      var bytes = new Uint8Array(data);
      if (bytes.length < 3) return;
      var d = hub.find("bridge" + bytes[0]);
      if (d) d.report(bytes[1], bytes.subarray(2));
    };
    ws.onclose = function () {
      hub.clear("bridge");
      if (socket === ws) socket = null;
      if (tries++ < 5) setTimeout(function () { if (!socket) connect(); }, 3000);
    };
    ws.onerror = function () { };
  }

  function gamepads() {
    var list;
    try { list = browsers() || []; } catch (e) { list = []; }
    if (!hub.devices.length) return list;
    var t = now(), settle = t - settled >= 8;
    if (settle) settled = t;
    return TiberPads.mergeDirect(hub, Array.prototype.slice.call(list), settle, true) || list;
  }

  try { navigator.getGamepads = gamepads; } catch (e) { }
  if (navigator.getGamepads !== gamepads) {
    try { Object.defineProperty(navigator, "getGamepads", { value: gamepads, configurable: true, writable: true }); } catch (e) { return; }
  }
  window.ms_direct_pads = { hub: hub, browsers: browsers };
  connect();
})();

