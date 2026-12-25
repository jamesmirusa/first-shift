// Publishes the rule pack and the license paths as plain JSON for other sites.
import { writeFileSync } from "node:fs";
import { RULES, MISSING, LEVELS } from "../js/rules.js";
import { DATES } from "../js/law.js";
import { SAFER } from "../js/redline.js";
import { SOURCES, sourceList } from "../js/sources.js";
import { getPath, NURSE_STATES, CHANGES } from "../js/paths.js";
const day = "2026-12-24";
const out = (name, data) => writeFileSync(new URL(`../open-data/${name}`, import.meta.url), `${JSON.stringify(data, null, 2)}\n`);
out("contract-rules.json", { name: "U.S. nurse contract rule pack", version: "1.1.0", sourcesLastRead: day, license: "Apache-2.0", notice: "Pattern check, not legal advice. Law outcomes by state, date and visa are in js/law.js.", levels: LEVELS, lawDates: DATES, rules: RULES, missingTerms: MISSING, saferWording: SAFER, sources: SOURCES });
const full = (m) => ({ ...m, steps: m.steps.map((s) => ({ ...s, sources: sourceList(s.sources) })) });
out("license-paths.json", { name: "U.S. license paths for nurses and doctors trained abroad", version: "1.0.0", sourcesLastRead: day, license: "Apache-2.0", nurse: Object.fromEntries(Object.keys(NURSE_STATES).map((s) => [s, full(getPath("nurse", s, day))])), doctor: full(getPath("doctor", null, day)), recentChanges: CHANGES.map((c) => ({ ...c, sources: sourceList(c.sources) })) });
