import {readFile,access} from "node:fs/promises";
import assert from "node:assert/strict";
const root=new URL("../",import.meta.url),candidate=new URL("release-candidate/1.1.0/",root);
const current=JSON.parse(await readFile(new URL(".codex-plugin/plugin.json",root),"utf8"));
const next=JSON.parse(await readFile(new URL(".codex-plugin/plugin.json",candidate),"utf8"));
assert.equal(next.version,"1.1.0");
for(const field of ["name","author","mcpServers","skills"])assert.deepEqual(next[field],current[field]);
for(const field of ["displayName","developerName","websiteURL","privacyPolicyURL","termsOfServiceURL","supportURL","composerIcon","composerIconDark","logo","logoDark"])assert.equal(next.interface[field],current.interface[field]);
assert.ok(next.interface.shortDescription.length<=30);
assert.ok(next.interface.defaultPrompt.length<=3&&next.interface.defaultPrompt.every(p=>typeof p==="string"&&p.length<=128&&!p.includes("@")));
assert.equal(next.extensions["com.openai"].onboardingSkill,"./skills/build-with-one-click/SKILL.md");
const urls=JSON.parse(await readFile(new URL("deployment/production-urls.json",root),"utf8"));
const basicMcp=JSON.parse(await readFile(new URL(".mcp.json",root),"utf8"));
assert.equal(basicMcp.mcpServers["one-click"].url,urls.legacyMcpUrl);
const issuer = urls.siteOrigin + "/api/auth";
assert.equal(urls.authIssuer, issuer);
const auth = {
  type: "mixed",
  authorizationUrl: issuer + "/oauth2/authorize",
  tokenUrl: issuer + "/oauth2/token",
  registrationUrl: issuer + "/oauth2/register",
  client: {mode: "dcr"},
  resource: urls.mcpUrl,
  baseScopes: ["oneclick:full"]
};
assert.deepEqual(JSON.parse(await readFile(new URL(".mcp.json", candidate),"utf8")), {
  mcpServers: {"one-click": {url: urls.mcpUrl, extensions: {"com.openai": {auth}}}}
});
const {review, publication} = next.extensions["com.openai"];
assert.equal(review.test_cases.positive.length, 5);
assert.equal(review.test_cases.negative.length, 3);
const cases = [...review.test_cases.positive, ...review.test_cases.negative];
assert.equal(new Set(cases.map(c => c.prompt.trim())).size, cases.length);
for (const c of cases) {
  assert.ok(c.description.trim() && c.prompt.trim());
}
assert.ok(publication.release_notes.trim());
assert.deepEqual(await readFile(new URL("assets/logo.png",candidate)),await readFile(new URL("assets/logo.png",root)));
await access(new URL(next.extensions["com.openai"].onboardingSkill,candidate));
const skill=await readFile(new URL(next.extensions["com.openai"].onboardingSkill,candidate),"utf8");
assert.match(skill,/^---\nname: build-with-one-click\ndescription: [^\n]+\n---/);
assert.match(skill,/72 hours/);assert.match(skill,/no automatic charge/);assert.match(skill,/app-only/);
assert.match(skill,/25 developer support tickets/);
assert.doesNotMatch(JSON.stringify(next)+"\n"+skill,/\u00a3|checkout|stripe\.com|\/upgrade\b|100 once|continuation price/i);
assert.ok(!next.apps);
console.log("Native release candidate passed; live 1.0.3 package retained.");
