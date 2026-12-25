// The actions other sites can call must keep nothing and must show their sources.
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { SharedReads } from "../js/shared-reads.js"; import { registerActions } from "../bridge/bridge-actions.js"; import { SOURCES } from "../js/sources.js";
const json = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url)));

test("check_contract_clause returns law, question and sources", () => {
  const r = SharedReads.checkClause({ clause: "Nurse shall pay $20,000 if Nurse resigns before 24 months.", state: "NY", signDate: "2026-12-24", visa: "eb3", work: "employee" });
  const note = r.notes[0];
  assert.equal(note.laws[0].verdict, "bars"); assert.ok(note.ask); assert.ok(note.sources.every((s) => s.url.startsWith("https://")));
});
test("a clause with no match is never called safe", () => {
  assert.match(SharedReads.checkClause({ clause: "Nurse receives a locker.", state: "TX" }).limits, /does not prove/);
});
test("get_license_path can read one part", () => {
  const r = SharedReads.licensePath({ path: "nurse", state: "CA", part: "fees" });
  assert.ok(r.fees.totalTestingOutsideUS > r.fees.totalTestingInUS); assert.equal(r.steps, undefined);
});
test("the bridge shares two reads and nothing that writes", () => {
  const list = []; registerActions({ register: (d) => list.push(d) });
  assert.deepEqual(list.map((d) => [d.name, d.effect, d.availability]), [["check_contract_clause", "read", "bridge"], ["get_license_path", "read", "bridge"]]);
});
test("the network lists only actions the site registers", () => {
  const manifest = json("agent-manifest.json"); const code = readFileSync(new URL("../site-actions.js", import.meta.url), "utf8") + readFileSync(new URL("../js/shared-reads.js", import.meta.url), "utf8");
  for (const name of manifest.actions.agentTools) assert.ok(code.includes(`name: "${name}"`), name);
  for (const agent of json("first_shift.network.json").tools) for (const t of agent.tools || []) if (t.startsWith("website_")) assert.ok(manifest.actions.agentTools.includes(t.slice(8)), t);
});
test("open data matches the rules in the code", () => { assert.deepEqual(json("open-data/contract-rules.json").sources, JSON.parse(JSON.stringify(SOURCES))); });
test("the page's own actions declare what they change", () => {
  const code = readFileSync(new URL("../site-actions.js", import.meta.url), "utf8");
  for (const [name, effect] of [["compare_states", "read"], ["focus_clause", "write"], ["show_safer_wording", "write"], ["erase_contract", "irreversible"]]) assert.match(code, new RegExp(`name: "${name}", effect: "${effect}"|name: "${name}",\\s+effect: "${effect}"`), name);
});
test("open data carries the safer wording from the code", async () => { const { SAFER } = await import("../js/redline.js"); assert.deepEqual(json("open-data/contract-rules.json").saferWording, SAFER); });
