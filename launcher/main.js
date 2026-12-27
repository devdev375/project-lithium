const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");

const settingsFile = () => path.join(app.getPath("userData"), "launcher-settings.json");

function readSettings() {
  try { return JSON.parse(fs.readFileSync(settingsFile(), "utf8")); }
  catch { return { gamePath: "" }; }
}
function saveSettings(data) {
  fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
  fs.writeFileSync(settingsFile(), JSON.stringify(data, null, 2), "utf8");
}
function createWindow() {
  const win = new BrowserWindow({
    width: 1220, height: 820, minWidth: 820, minHeight: 640,
    title: "Project Lithium Launcher", backgroundColor: "#070b14",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true, nodeIntegration: false, sandbox: true
    }
  });
  win.loadFile(path.join(__dirname, "index.html"));
}

ipcMain.handle("settings:get", () => readSettings());
ipcMain.handle("game:clear", () => { saveSettings({ ...readSettings(), gamePath: "" }); return { ok: true }; });
ipcMain.handle("game:select", async () => {
  const result = await dialog.showOpenDialog({
    title: "Select Fortnite 11.50 game executable",
    properties: ["openFile"],
    filters: [{ name: "Fortnite Windows executable", extensions: ["exe"] }]
  });
  if (result.canceled || !result.filePaths[0]) return { canceled: true };
  const selected = result.filePaths[0];
  if (path.basename(selected).toLowerCase() !== "fortniteclient-win64-shipping.exe") {
    return { error: "Select FortniteClient-Win64-Shipping.exe from the FortniteGame\\Binaries\\Win64 folder." };
  }
  const settings = { ...readSettings(), gamePath: selected };
  saveSettings(settings);
  return { gamePath: selected };
});
ipcMain.handle("game:launch", async () => {
  const { gamePath } = readSettings();
  if (!gamePath || !fs.existsSync(gamePath)) return { error: "Select a valid Fortnite 11.50 executable first." };
  if (process.platform !== "win32") return { error: "This launcher build is designed for Windows." };
  return await new Promise(resolve => {
    try {
      const child = spawn(gamePath, [], { cwd: path.dirname(gamePath), detached: true, stdio: "ignore", windowsHide: false });
      child.once("error", error => resolve({ error: "Windows could not start the game: " + error.message }));
      child.once("spawn", () => { child.unref(); resolve({ ok: true }); });
    } catch (error) {
      resolve({ error: "Launch failed: " + error.message });
    }
  });
});

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
