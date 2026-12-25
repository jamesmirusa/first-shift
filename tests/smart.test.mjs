import test from "node:test"; import assert from "node:assert/strict";
import { redline, SAFER } from "../js/redline.js"; import { stateTracks, deadlinesFor, calendarFile, DEADLINES, toDay, fromDay } from "../js/timeline.js";
import { checkClause } from "../js/engine.js"; import { RULES } from "../js/rules.js"; import { SAMPLE_CONTRACT } from "../js/sample.js"; import { SOURCES } from "../js/sources.js";
const facts = { state: "NY", signDate: "2026-12-24", visa: "eb3", work: "employee", employer: "private" };

test("every rule that warns has safer wording, and that wording raises no warning", () => {
  for (const r of RULES.filter((r) => r.level !== "good")) {
    assert.ok(SAFER[r.id], r.id);
    for (const state of ["NY", "CA", "TX"]) assert.deepEqual(checkClause(SAFER[r.id], { ...facts, state, signDate: "2027-01-05" }).filter((f) => f.level !== "good").map((f) => f.id), [], r.id);
  }
});
test("the changed example has no law against it, no red flag and no exit cost", () => {
  const r = redline(SAMPLE_CONTRACT, facts);
  assert.ok(r.changes.length >= 9); assert.deepEqual(r.after.findings.filter((f) => f.level !== "good").map((f) => `${f.id}: ${f.evidence}`), []); assert.equal(r.after.exit, null);
});
test("one change leaves the other clauses alone", () => {
  const r = redline(SAMPLE_CONTRACT, facts, ["documents_held-8"]);
  assert.equal(r.changes.length, 1); assert.equal(r.clauses.filter((c, i) => c.text !== r.before.clauses[i].text).length, 1);
});
test("state tracks turn on the day each law starts", () => {
  const t = Object.fromEntries(stateTracks(SAMPLE_CONTRACT, facts).map((x) => [x.state, x.segments.map((s) => [s.from, s.answer])]));
  assert.deepEqual(t.CA, [["2026-09-01", "outside"], ["2027-01-01", "against"]]);
  assert.deepEqual(t.NY, [["2026-09-01", "outside"], ["2026-12-19", "against"]]);
  assert.deepEqual(t.CT, [["2026-09-01", "outside"], ["2026-10-01", "against"]]);
  assert.deepEqual(t.TX, [["2026-09-01", "unchecked"]]);
  assert.equal(fromDay(toDay("2027-01-01")), "2027-01-01");
});
test("deadlines name real sources and make a valid calendar", () => {
  for (const d of DEADLINES) for (const s of d.sources) assert.ok(SOURCES[s], s);
  assert.ok(deadlinesFor("doctor", "2026-12-25").every((d) => d.who !== "nurse"));
  const ics = calendarFile(deadlinesFor("nurse", "2026-12-25")); assert.match(ics, /DTSTART;VALUE=DATE:20270131/); assert.ok(ics.split("\r\n").every((l) => l.length < 75 || /^(SUMMARY|DESCRIPTION)/.test(l)));
});
