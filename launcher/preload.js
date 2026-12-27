const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("lithium", {
  getSettings: () => ipcRenderer.invoke("settings:get"),
  selectGame: () => ipcRenderer.invoke("game:select"),
  clearGame: () => ipcRenderer.invoke("game:clear"),
  launchGame: () => ipcRenderer.invoke("game:launch")
});
