const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("microstudioPlatform", {
  info: () => ipcRenderer.sendSync("platform-read", "info", []),
  call: (method, args) => ipcRenderer.send("platform-call", method, args),
  read: (method, args) => ipcRenderer.sendSync("platform-read", method, args),
  request: (method, args) => ipcRenderer.invoke("platform-request", method, args)
});

