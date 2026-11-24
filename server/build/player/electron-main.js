const { app, BrowserWindow, protocol, net, Menu, shell, ipcMain } = require("electron");
const path = require("path");
const { pathToFileURL } = require("url");
const info = require("./package.json");

protocol.registerSchemesAsPrivileged([{ scheme: "game", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
if (process.platform === "linux") app.commandLine.appendSwitch("no-sandbox");

const root = path.join(__dirname, "game");

const config = info.platform || {};
function log(text) { console.log("platform: " + text); }

function steamStore() {
  if (!config.steamAppId) return null;
  let sw;
  try { sw = require("steamworks.js"); } catch (e) { log("steamworks.js is not in this export: add it from the project's options"); return null; }
  let client;
  try { client = sw.init(Number(config.steamAppId)); } catch (e) { log("Steam is not running, or does not know this App ID: " + e.message); return null; }
  try { if (sw.electronEnableSteamOverlay) sw.electronEnableSteamOverlay(); } catch (e) { }
  const has = (o, k) => o && typeof o[k] === "function";
  const boards = {};
  const findBoard = async (name) => {
    if (boards[name]) return boards[name];
    if (!client.leaderboards || !has(client.leaderboards, "findOrCreateLeaderboard")) return null;
    boards[name] = await client.leaderboards.findOrCreateLeaderboard(name, 2, 1);
    return boards[name];
  };
  return {
    name: "steam",
    ownToasts: true,
    info() {
      let user = null;
      try { user = { id: String(client.localplayer.getSteamId().steamId64), name: client.localplayer.getName() }; } catch (e) { }
      return { name: "steam", ownToasts: true, user };
    },
    unlock(id) { client.achievement.activate(id); },
    clearAchievement(id) { client.achievement.clear(id); },
    setStat(name, value) {
      if (!client.stats) return;
      if (!Number.isInteger(value) && has(client.stats, "setFloat")) client.stats.setFloat(name, value);
      else if (has(client.stats, "setInt")) client.stats.setInt(name, Math.round(value));
      if (has(client.stats, "store")) client.stats.store();
    },
    async submitScore(board, score) {
      const b = await findBoard(board);
      if (b && has(client.leaderboards, "uploadScore")) await client.leaderboards.uploadScore(b, Math.round(score), 1, []);
    },
    async scores(board) {
      const b = await findBoard(board);
      if (!b || !has(client.leaderboards, "downloadScores")) return null;
      const list = await client.leaderboards.downloadScores(b, 0, 0, 10);
      return (list || []).map((e, i) => ({ rank: e.globalRank || i + 1, name: e.name || (e.user && e.user.name) || "", score: e.score }));
    },
    cloudSave(name, text) { if (client.cloud && has(client.cloud, "writeFile")) client.cloud.writeFile(name, text); },
    cloudLoad(name) {
      if (!client.cloud || !has(client.cloud, "readFile")) return "";
      if (has(client.cloud, "fileExists") && !client.cloud.fileExists(name)) return "";
      try { return client.cloud.readFile(name) || ""; } catch (e) { return ""; }
    },
    cloudDelete(name) { if (client.cloud && has(client.cloud, "deleteFile")) client.cloud.deleteFile(name); },
    setPresence(text) { if (has(client.localplayer, "setRichPresence")) client.localplayer.setRichPresence("status", text); },
    openOverlay(what) {
      if (!client.overlay) return false;
      if (/^https?:/.test(what) && has(client.overlay, "activateToWebPage")) { client.overlay.activateToWebPage(what); return true; }
      const pick = { friends: 0, community: 1, players: 2, settings: 3, group: 4, stats: 5, achievements: 6 };
      if (pick[what] !== undefined && has(client.overlay, "activateDialog")) { client.overlay.activateDialog(pick[what]); return true; }
      if (what === "store" && has(client.overlay, "activateToStore")) { client.overlay.activateToStore(Number(config.steamAppId), 0); return true; }
      return false;
    }
  };
}

function epicStore() {
  if (!config.epic || !config.epic.productId) return null;
  let bridge;
  try { bridge = require(path.join(__dirname, "eos-bridge.js")); } catch (e) { log("Epic Online Services is set up, but eos-bridge.js is not in this export"); return null; }
  try { return bridge.start(config.epic) || null; } catch (e) { log("Epic Online Services did not start: " + e.message); return null; }
}

let store = null;
function platformStore() {
  if (store !== null) return store || null;
  store = steamStore() || epicStore() || false;
  return store || null;
}
ipcMain.on("platform-read", (event, method, args) => {
  const s = platformStore();
  try {
    if (method === "info") { event.returnValue = s ? s.info() : null; return; }
    event.returnValue = s && typeof s[method] === "function" ? s[method](...(args || [])) : null;
  } catch (e) { log(method + ": " + e.message); event.returnValue = null; }
});
ipcMain.on("platform-call", (event, method, args) => {
  const s = platformStore();
  if (!s || typeof s[method] !== "function") return;
  try { Promise.resolve(s[method](...(args || []))).catch(e => log(method + ": " + e.message)); } catch (e) { log(method + ": " + e.message); }
});
ipcMain.handle("platform-request", async (event, method, args) => {
  const s = platformStore();
  if (!s || typeof s[method] !== "function") return null;
  try { return await s[method](...(args || [])); } catch (e) { log(method + ": " + e.message); return null; }
});

app.whenReady().then(() => {
  protocol.handle("game", request => {
    let relative = decodeURIComponent(new URL(request.url).pathname);
    if (relative === "/" || relative === "") relative = "/index.html";
    const file = path.normalize(path.join(root, relative));
    if (!file.startsWith(root)) return new Response("", { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  platformStore();
  if (process.platform === "darwin") {
    Menu.setApplicationMenu(Menu.buildFromTemplate([{ label: info.productName, submenu: [{ role: "togglefullscreen" }, { type: "separator" }, { role: "hide" }, { role: "quit" }] }]));
  } else {
    Menu.setApplicationMenu(null);
  }
  const win = new BrowserWindow({
    width: 1280, height: 720, title: info.productName, backgroundColor: "#000000", autoHideMenuBar: true,
    icon: path.join(root, "icon512.png"), webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, "preload.js") }
  });
  const nintendo = (d) => !!d && d.vendorId === 0x057e;
  try {
    const ses = win.webContents.session;
    ses.setDevicePermissionHandler((details) => details.deviceType === "hid" && nintendo(details.device));
    ses.on("select-hid-device", (event, details, callback) => {
      event.preventDefault();
      const d = (details.deviceList || []).find(nintendo);
      callback(d ? d.deviceId : undefined);
    });
  } catch (e) { }
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (event, url) => { if (!url.startsWith("game://")) event.preventDefault(); });
  win.webContents.on("before-input-event", (event, input) => {
    if (input.type === "keyDown" && input.key === "F11") { win.setFullScreen(!win.isFullScreen()); event.preventDefault(); }
  });
  win.loadURL("game://app/index.html");

  const report = process.env.MICROSTUDIO_PLAYER_REPORT;
  if (report) {
    const probe = process.env.MICROSTUDIO_PLAYER_PROBE;
    if (probe) win.webContents.on("dom-ready", () => win.webContents.executeJavaScript(require("fs").readFileSync(probe, "utf8")).catch(() => {}));
    win.webContents.once("did-finish-load", () => setTimeout(async () => {
      const result = await win.webContents.executeJavaScript("[document.title, document.querySelectorAll('canvas').length, window.player && player.runtime ? player.runtime.current_frame : -1, window.__probe || ''].join('|')").catch(e => "error " + e.message);
      require("fs").writeFileSync(report, "selftest " + result);
      const image = await win.webContents.capturePage();
      require("fs").writeFileSync(report + ".png", image.toPNG());
      app.quit();
    }, probe ? 30000 : 8000));
  }
});

app.on("window-all-closed", () => app.quit());

