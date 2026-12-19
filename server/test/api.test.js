import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const port = 19000 + (process.pid % 1000);
const base = `http://127.0.0.1:${port}`;
let server;

test("WECIDE AI API validates requests and reports configuration", async (t) => {
  server = spawn(process.execPath, ["index.js"], {
    cwd: new URL("../", import.meta.url),
    env: { ...process.env, PORT: String(port), AI_API_KEY: "", AI_MODEL: "" },
    stdio: "ignore"
  });
  t.after(() => server?.kill("SIGTERM"));

  let ready = false;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch(`${base}/api/health`);
      if (response.ok) { ready = true; break; }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.equal(ready, true, "server should start within five seconds");

  const health = await fetch(`${base}/api/health`).then((r) => r.json());
  assert.deepEqual(health, { ok: true, service: "WECIDE AI", configured: false });

  const missing = await fetch(`${base}/api/chat`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({})
  });
  assert.equal(missing.status, 400);

  const invalidRole = await fetch(`${base}/api/chat`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "system", content: "no" }] })
  });
  assert.equal(invalidRole.status, 400);

  const unconfigured = await fetch(`${base}/api/chat`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "user", content: "Hello" }] })
  });
  assert.equal(unconfigured.status, 503);
});
