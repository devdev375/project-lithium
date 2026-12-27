const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("../server");

test("Project Lithium API", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  await t.test("health endpoint reports healthy", async () => {
    const response = await fetch(`${base}/api/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      ok: true,
      service: "project-lithium-backend"
    });
  });

  await t.test("status endpoint identifies the target build", async () => {
    const response = await fetch(`${base}/api/status`);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.targetBuild, "11.50");
    assert.equal(body.online, true);
  });

  await t.test("session creation validates player names", async () => {
    const bad = await fetch(`${base}/api/sessions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ playerName: "" })
    });
    assert.equal(bad.status, 400);

    const good = await fetch(`${base}/api/sessions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ playerName: "LithiumTester" })
    });
    assert.equal(good.status, 201);
    const body = await good.json();
    assert.equal(body.session.playerName, "LithiumTester");
  });

  await t.test("players can enter, check, and leave the generic queue", async () => {
    const joined = await fetch(`${base}/api/matchmaking/queue`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        playerName: "QueueTester",
        playlist: "solo",
        region: "auto"
      })
    });
    assert.equal(joined.status, 202);
    const { ticket } = await joined.json();

    const checked = await fetch(`${base}/api/matchmaking/queue/${ticket.id}`);
    assert.equal(checked.status, 200);
    assert.equal((await checked.json()).ticket.status, "queued");

    const left = await fetch(`${base}/api/matchmaking/queue/${ticket.id}`, {
      method: "DELETE"
    });
    assert.equal(left.status, 200);
  });

  await t.test("admin endpoints fail closed when no token is configured", async () => {
    const response = await fetch(`${base}/api/matchmaker/servers`);
    assert.equal(response.status, 503);
  });

  await t.test("unknown routes return JSON 404", async () => {
    const response = await fetch(`${base}/does-not-exist`);
    assert.equal(response.status, 404);
    assert.equal((await response.json()).error, "Endpoint not found.");
  });
});
