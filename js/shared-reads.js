// The two reads that this page's agents and other agent sites can both use. They need no
// page and see no visitor's contract, so the bridge can share them with every site.
import { checkClause } from "./engine.js";
import { LEVELS } from "./rules.js";
import { STATES, VISAS, WORK } from "./law.js";
import { sourceList } from "./sources.js";
import { getPath, pathTotal, NURSE_STATES, CHANGES } from "./paths.js";

const isoToday = () => new Date().toISOString().slice(0, 10);

export class SharedReads {
  static definitions(extra = {}) {
    return [
      {
        name: "check_contract_clause", effect: "read", ...extra,
        description: "Check the text of one U.S. nursing contract clause against fixed rules, for a state, signing date and visa. Returns notes with the law, sources and a question to ask. Keeps nothing. Use it for a clause that is not in the contract on this page. Leave out names and ID numbers.",
        inputSchema: { type: "object", additionalProperties: false, required: ["clause", "state"], properties: {
          clause: { type: "string", minLength: 1, maxLength: 3000, description: "The clause in English, without personal details." },
          state: { type: "string", enum: Object.keys(STATES), description: "State of work. UNKNOWN if not given." },
          signDate: { type: "string", format: "date", description: "YYYY-MM-DD. Today if left out." },
          visa: { type: "string", enum: Object.keys(VISAS) },
          work: { type: "string", enum: Object.keys(WORK) },
          employer: { type: "string", enum: ["private", "public"] },
        } },
        execute: SharedReads.checkClause,
      },
      {
        name: "get_license_path", effect: "read", ...extra,
        description: "Read the official steps, documents, fees and recent rule changes for a nurse or doctor trained outside the U.S. who wants a U.S. license, with sources. Nurse steps depend on the state. Call it before answering about exams, documents, fees or visas.",
        inputSchema: { type: "object", additionalProperties: false, required: ["path"], properties: {
          path: { type: "string", enum: ["nurse", "doctor"] },
          state: { type: "string", enum: Object.keys(NURSE_STATES), description: "Nurses only. New York if left out." },
          part: { type: "string", enum: ["steps", "documents", "fees", "changes"], description: "Read one part. Everything if left out." },
        } },
        execute: SharedReads.licensePath,
      },
    ];
  }

  static checkClause({ clause, state, signDate = isoToday(), visa = "unknown", work = "unknown", employer = "private" }) {
    const facts = { state, signDate, visa, work, employer };
    const notes = checkClause(clause, facts).map((f) => ({ level: LEVELS[f.level].label, title: f.title, evidence: f.evidence.slice(0, 400), why: f.why, laws: f.laws.map((l) => ({ law: l.law, verdict: l.verdict, text: l.text })), fact: f.fact, ask: f.ask, sources: sourceList([...f.sources, ...f.laws.flatMap((l) => l.sources)]).map((s) => ({ title: s.title, url: s.url, checked: s.checked })) }));
    return { facts, notes, limits: notes.length ? "Pattern check, not legal advice." : "No rule matched. That does not prove the clause is safe. Not legal advice." };
  }

  static licensePath({ path, state = "NY", part }) {
    const today = isoToday();
    const model = getPath(path, state, today);
    const parts = {
      steps: model.steps.map((s, i) => ({ step: i + 1, title: s.title, need: s.need, text: s.text, details: Object.fromEntries(s.detail), sources: sourceList(s.sources).slice(0, 2).map((x) => x.url) })),
      documents: model.documents.map((d) => ({ id: d.id, title: d.title, from: d.from, sentDirectlyByIssuer: d.sends === "issuer" })),
      fees: { items: model.costs.map((c) => ({ label: c.label, usd: c.amount, onlyIfTestingOutsideUS: c.optional === "abroad" || undefined })), totalTestingOutsideUS: pathTotal(model, true), totalTestingInUS: pathTotal(model, false), notCounted: model.notCounted },
      changes: CHANGES.filter((c) => c.who === "both" || c.who === path).map((c) => ({ title: c.title, text: c.text, sources: sourceList(c.sources).map((x) => x.url) })),
    };
    return { today, path, state: model.stateName, statesCovered: path === "nurse" ? Object.values(NURSE_STATES).map((s) => s.name) : undefined, sourcesLastRead: "2026-12-24", ...(part ? { [part]: parts[part] } : parts) };
  }
}
