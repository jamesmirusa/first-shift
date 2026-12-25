// Safer wording to ask for, one plain sentence per rule. The page swaps the marked sentence
// for it and then runs the same check again, so a visitor sees what the change would do.
import { checkClause, checkContract } from "./engine.js";

export const SAFER = {
  exit_fee: "Nurse may resign with thirty days' written notice and shall not owe any fee for leaving.",
  open_ended_damages: "When the job ends, neither party owes the other more than wages already earned.",
  confession: "Any disagreement about money will be decided after both parties have been heard.",
  loser_pays: "The Agency pays the arbitrator, and each party pays its own lawyer.",
  forced_arbitration: "Nurse may choose between arbitration and court, and the Agency pays the arbitrator.",
  documents_held: "Nurse will keep all original documents and give the Agency copies.",
  immigration_threat: "The Agency will make only the notices that federal law requires, and will send Nurse a copy the same day.",
  sponsorship_costs: "The Agency pays every cost of the labor certification and will not ask Nurse to repay it.",
  clock_excludes: "Every paid hour counts toward the commitment, and it ends on a calendar date stated here.",
  owed_if_fired: "If the Agency ends the job without cause, Nurse is free of the commitment that day.",
  no_overtime: "Overtime is paid at one and one-half times the regular rate for hours over 40 in a week.",
  pay_secrecy: "Nurse is free to talk about pay and working conditions.",
  wage_deduction: "The Agency will pay final wages in full and on time.",
  non_compete: "Nurse is free to work anywhere after this job ends.",
  moving_terms: "The facility, unit, shift and hourly rate are written in this agreement and change only with Nurse's signed consent.",
  no_guaranteed_hours: "The Agency guarantees 36 paid hours per week.",
};

const wording = (f) => SAFER[f.rule === "exit_fee" && f.kind === "immigration" ? "sponsorship_costs" : f.rule];

// Returns every change as { clause, where, before, after, rules, ids } and the revised text.
export function redline(text, facts, only = null) {
  const before = checkContract(text, facts);
  const changes = [];
  const used = new Set();
  const clauses = before.clauses.map((clause) => {
    let body = clause.text;
    // Look again after each swap: a second sentence can carry the same problem.
    for (let pass = 0; pass < 6; pass += 1) {
      const notes = (pass ? checkClause({ ...clause, text: body }, facts, clause.n) : before.findings.filter((f) => f.clause === clause.n))
        .filter((f) => f.level !== "good" && SAFER[f.rule] && (!only || only.includes(f.id)) && body.includes(f.evidence));
      if (!notes.length) break;
      const same = notes.filter((f) => f.evidence === notes[0].evidence);
      const all = [...new Set(same.map(wording))];
      const fresh = all.filter((w) => !used.has(w));
      const after = (fresh.length ? fresh : all.slice(0, 1)).join(" ");
      all.forEach((w) => used.add(w));
      if (changes.some((c) => c.clause === clause.n && c.before === same[0].evidence)) break;
      body = body.replace(same[0].evidence, () => after);
      changes.push({ clause: clause.n, where: same[0].where, before: same[0].evidence, after, rules: same.map((f) => f.rule), ids: same.map((f) => f.id) });
    }
    return { ...clause, text: body };
  });
  const out = clauses.map((c) => `${c.label ? `${c.label}. ` : ""}${c.heading ? `${c.heading}. ` : ""}${c.text}`).join("\n\n");
  return { changes, clauses, text: out, before, after: checkContract(out, facts) };
}
