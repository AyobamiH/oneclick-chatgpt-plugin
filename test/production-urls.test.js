import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = path => JSON.parse(readFileSync(new URL("../" + path, import.meta.url), "utf8"));
test("canonical release candidate uses the owned MCP domain and retains the published Basic connection", () => {
  const urls = read("deployment/production-urls.json");
  const old = read(".mcp.json"), candidate = read("release-candidate/1.1.0/.mcp.json");
  assert.equal(old.mcpServers["one-click"].url, urls.legacyMcpUrl);
  const server = candidate.mcpServers["one-click"];
  assert.equal(server.url, "https://mcp.oneclickwebsitedesignfactory.com/mcp");
  const auth = server.extensions["com.openai"].auth;
  assert.equal(auth.type, "mixed");
  assert.equal(auth.resource, server.url);
  assert.deepEqual(auth.baseScopes, ["oneclick:full"]);
  assert.equal(auth.client.mode, "dcr");
  for (const [key, end] of [["authorizationUrl","authorize"],["tokenUrl","token"],["registrationUrl","register"]]) {
    assert.equal(auth[key], "https://oneclickwebsitedesignfactory.com/api/auth/oauth2/" + end);
  }
  const cfg = read("wrangler.production.jsonc");
  assert.equal(cfg.vars.ONECLICK_BACKEND_URL, urls.siteOrigin);
  assert.equal(cfg.vars.ONECLICK_SITE_URL, urls.siteOrigin);
  assert.equal(cfg.vars.ONECLICK_FULL_MODE_READY, "false");
});

test("the native deployment template cannot overwrite Basic or expose a public route by default", () => {
  const live = read("wrangler.jsonc");
  const native = read("wrangler.production.jsonc");
  assert.equal(live.name, "oneclick-chatgpt");
  assert.equal(live.workers_dev, true);
  assert.ok(!["ONECLICK_NATIVE_ENABLED", "ONECLICK_FULL_MODE_READY"].some(flag => live.vars[flag] === "true"));
  assert.equal(native.name, "oneclick-chatgpt-native-production");
  assert.notEqual(native.name, live.name);
  assert.equal(native.workers_dev, false);
  assert.equal(native.preview_urls, false);
  assert.equal(native.route, undefined);
  assert.deepEqual(native.routes ?? [], []);
  assert.equal(native.vars.ONECLICK_NATIVE_ENABLED, "false");
  assert.equal(native.vars.ONECLICK_FULL_MODE_READY, "false");
});
