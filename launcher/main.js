const { app, BrowserWindow, ipcMain, dialog, shell } = require("electron");
const path = require("path");
const fs = require("fs");
const http = require("http");
const crypto = require("crypto");
const { spawn } = require("child_process");

const DISCORD_CLIENT_ID = "1586701367962243074";
const REQUIRED_GUILD_ID = "1586615651194372219";
const REDIRECT_URI = "http://localhost:43821/auth/callback";
const BACKEND_URL = "https://project-lithium-backend.onrender.com";
let discordSession = null;
let bridgeProcess = null;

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

async function loginWithDiscord() {
  if (discordSession) return { ok: true, user: discordSession };
  const state = crypto.randomBytes(24).toString("hex");
  const verifier = crypto.randomBytes(32).toString("base64url");
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");

  const authorize = new URL("https://discord.com/oauth2/authorize");
  authorize.search = new URLSearchParams({
    client_id: DISCORD_CLIENT_ID,
    response_type: "code",
    redirect_uri: REDIRECT_URI,
    scope: "identify guilds.members.read",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256"
  }).toString();

  return await new Promise((resolve) => {
    let finished = false;
    const finish = (result) => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      try { server.close(); } catch {}
      resolve(result);
    };
    const server = http.createServer(async (req, res) => {
      const callbackUrl = new URL(req.url, REDIRECT_URI);
      if (callbackUrl.pathname !== "/auth/callback") {
        res.writeHead(404); res.end("Not found"); return;
      }
      if (callbackUrl.searchParams.get("state") !== state) {
        res.writeHead(400); res.end("Login state check failed. You can close this tab.");
        finish({ error: "Discord login could not be verified. Please try again." }); return;
      }
      const oauthError = callbackUrl.searchParams.get("error");
      const code = callbackUrl.searchParams.get("code");
      if (oauthError || !code) {
        res.writeHead(400, { "Content-Type": "text/html" });
        res.end("<h2>Project Lithium login was cancelled.</h2>You can close this tab.");
        finish({ error: "Discord authorization was cancelled." }); return;
      }
      try {
        const tokenResponse = await fetch("https://discord.com/api/v10/oauth2/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_id: DISCORD_CLIENT_ID,
            grant_type: "authorization_code",
            code,
            redirect_uri: REDIRECT_URI,
            code_verifier: verifier
          })
        });
        const tokenData = await tokenResponse.json();
        if (!tokenResponse.ok || !tokenData.access_token) throw new Error("Discord token exchange failed. Check the OAuth2 redirect URL and scopes.");

        const headers = { Authorization: "Bearer " + tokenData.access_token };
        const userResponse = await fetch("https://discord.com/api/v10/users/@me", { headers });
        const user = await userResponse.json();
        if (!userResponse.ok || !user.id || !user.username) throw new Error("Could not read your Discord profile.");

        const memberResponse = await fetch("https://discord.com/api/v10/users/@me/guilds/" + REQUIRED_GUILD_ID + "/member", { headers });
        if (memberResponse.status === 404) {
          res.writeHead(200, { "Content-Type": "text/html" });
          res.end(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Join Project Lithium</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(ellipse at 20% 10%,#4b1285,transparent 42%),radial-gradient(ellipse at 80% 90%,#25105a,transparent 45%),#05040b;color:#f7f0ff;font:16px Segoe UI,Arial,sans-serif}.card{max-width:540px;margin:24px;padding:38px;border:1px solid #8c32ff;border-radius:20px;background:#090611eF;box-shadow:0 0 45px #7b20d966;text-align:center}h2{color:#c58aff;font-size:28px;margin-top:0}p{color:#d8c8eb;line-height:1.6}.btn{display:inline-block;margin-top:14px;padding:14px 24px;border-radius:10px;background:linear-gradient(100deg,#7014db,#a52bff);color:white;text-decoration:none;font-weight:800}</style></head><body><main class="card"><h2>Join Project Lithium to continue</h2><p>You are not a member of the required Discord server. Join our Discord community, then return to the launcher and authorize again.</p><a class="btn" href="https://discord.gg/qddHy48z3r">JOIN PROJECT LITHIUM DISCORD</a><p>You can close this tab after joining.</p></main></body></html>`);
          finish({ error: "You must join the Project Lithium Discord server before using the launcher." });
          return;
        }
        if (!memberResponse.ok) throw new Error("Discord could not verify server membership. Please try again.");
        discordSession = { id: user.id, username: user.username, globalName: user.global_name || "" };
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end("<h2>Discord authorized!</h2>You can return to Project Lithium Launcher.");
        finish({ ok: true, user: discordSession });
      } catch (error) {
        res.writeHead(500, { "Content-Type": "text/html" });
        res.end("<h2>Project Lithium login failed.</h2>You can close this tab and return to the launcher.");
        finish({ error: error.message || "Discord login failed." });
      }
    });
    const timeout = setTimeout(() => finish({ error: "Discord login timed out. Please try again." }), 120000);
    server.once("error", () => finish({ error: "Could not start the local Discord login callback. Close other launcher windows and try again." }));
    server.listen(43821, async () => {
      try { await shell.openExternal(authorize.toString()); }
      catch { finish({ error: "Could not open your browser for Discord authorization." }); }
    });
  });
}

ipcMain.handle("backend:status", async () => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const [healthResponse, statusResponse] = await Promise.all([
      fetch(BACKEND_URL + "/api/health", { signal: controller.signal }),
      fetch(BACKEND_URL + "/api/status", { signal: controller.signal })
    ]);
    if (!healthResponse.ok || !statusResponse.ok) {
      return { online: false, error: "Backend responded with HTTP " + (!healthResponse.ok ? healthResponse.status : statusResponse.status) };
    }
    const health = await healthResponse.json();
    const status = await statusResponse.json();
    return { online: health.ok === true && status.online === true, service: status.service, targetBuild: status.targetBuild, activeSessions: status.activeSessions, queuedPlayers: status.queuedPlayers, registeredGameServers: status.registeredGameServers };
  } catch (error) {
    return { online: false, error: error.name === "AbortError" ? "Backend check timed out." : "Could not reach the Project Lithium backend." };
  } finally {
    clearTimeout(timeout);
  }
});

ipcMain.handle("auth:login", () => loginWithDiscord());
ipcMain.handle("discord:join", () => shell.openExternal("https://discord.gg/qddHy48z3r"));
ipcMain.handle("auth:state", () => ({ user: discordSession }));
ipcMain.handle("auth:logout", () => { discordSession = null; return { ok: true }; });
ipcMain.handle("game:launch", async () => {
  if (!discordSession) return { error: "Authorize your Discord account before launching." };
  if (process.platform !== "win32") return { error: "This launcher build is designed for Windows." };
  if (bridgeProcess && bridgeProcess.exitCode === null && !bridgeProcess.killed) return { error: "Fortnite is already being started or is running through Project Lithium." };

  const bridgePath = app.isPackaged
    ? path.join(process.resourcesPath, "core-bridge", "LithiumCoreBridge.exe")
    : path.join(__dirname, "core-bridge", "publish", "LithiumCoreBridge.exe");
  if (!fs.existsSync(bridgePath)) return { error: "The integrated Core launch component is missing. Download the newest Project Lithium launcher build." };

  return await new Promise(resolve => {
    let output = "";
    let errorOutput = "";
    let settled = false;
    const finish = result => { if (!settled) { settled = true; resolve(result); } };
    try {
      const child = spawn(bridgePath, [], { cwd: path.dirname(bridgePath), detached: true, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
      bridgeProcess = child;
      child.stdout.setEncoding("utf8");
      child.stderr.setEncoding("utf8");
      child.stdout.on("data", chunk => {
        output += chunk;
        const errorLine = output.split(/\r?\n/).find(line => line.startsWith("ERROR:"));
        if (errorLine) finish({ error: errorLine.slice(6).trim() });
        if (output.includes("GAME_STARTED")) {
          child.unref();
          child.stdout.destroy();
          child.stderr.destroy();
          finish({ ok: true, message: "Fortnite 11.50 started through Project Lithium's integrated Core launch engine." });
        }
      });
      child.stderr.on("data", chunk => { errorOutput += chunk; });
      child.once("error", error => finish({ error: "Could not start the Core launch component: " + error.message }));
      child.once("exit", code => {
        if (bridgeProcess === child) bridgeProcess = null;
        if (!settled) finish({ error: output.split(/\r?\n/).find(line => line.startsWith("ERROR:"))?.slice(6).trim() || errorOutput.trim() || "Core launch component exited before Fortnite started (code " + code + ")." });
      });
    } catch (error) {
      finish({ error: "Could not start Fortnite: " + error.message });
    }
  });
});

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
