const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("lithium", {
  loginDiscord: () => ipcRenderer.invoke("auth:login"),
  getBackendStatus: () => ipcRenderer.invoke("backend:status"),
  joinDiscordServer: () => ipcRenderer.invoke("discord:join"),
  getAuthState: () => ipcRenderer.invoke("auth:state"),
  logoutDiscord: () => ipcRenderer.invoke("auth:logout"),
  getSettings: () => ipcRenderer.invoke("settings:get"),
  selectGame: () => ipcRenderer.invoke("game:select"),
  clearGame: () => ipcRenderer.invoke("game:clear"),
  launchGame: () => ipcRenderer.invoke("game:launch")
});
