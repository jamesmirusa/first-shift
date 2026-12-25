import test from "node:test";
import assert from "node:assert/strict";
import { checkClause, checkContract, costAt, splitClauses } from "../js/engine.js";
import { SAMPLE_CONTRACT } from "../js/sample.js";
import { redact, definedNames } from "../js/redact.js";
import { buildLetter } from "../js/letter.js";
import { SOURCES } from "../js/sources.js";
import { RULES } from "../js/rules.js";

const NY = { state: "NY", signDate: "2026-12-24", visa: "eb3", work: "employee", employer: "private" };
const facts = (x) => ({ ...NY, ...x });
const rules = (text, f = NY) => checkClause(text, f).map((x) => `${x.rule}:${x.level}`);
const has = (text, rule, level, f = NY) => {
  const found = checkClause(text, f).find((x) => x.rule === rule);
  assert.ok(found, `${rule} not found in: ${text}\n got ${rules(text, f)}`);
  if (level) assert.equal(found.level, level, `${rule} level in: ${text}`);
  return found;
};
const lacks = (text, rule, f = NY) => assert.ok(!checkClause(text, f).some((x) => x.rule === rule && x.level !== "good"), `${rule} wrongly found in: ${text}\n got ${rules(text, f)}`);

test("exit charges in many wordings", () => {
  for (const text of [
    "Should Employee resign prior to completion of the three (3) year term, Employee shall reimburse Company $20,000.",
    "If the Nurse leaves before the end of the Commitment Period she will owe the Agency a breach fee of $15,000.",
    "In the event of early termination by the Nurse, a termination fee of USD 10,000 is due and the Nurse must pay it within 30 days.",
    "You agree to repay $12,500 if you quit within 24 months.",
    "Employee has signed a promissory note for $25,000 which becomes due if Employee fails to complete the Term.",
    "Failure to complete 5,460 hours will result in liquidated damages of $18,000 payable by Employee.",
  ]) has(text, "exit_fee", "red");
});

test("ordinary clauses are not exit charges", () => {
  for (const text of [
    "The Employer will pay Nurse for all accrued vacation when the employment is terminated.",
    "Nurse will receive health insurance from the first day of work.",
    "Either party may terminate this agreement with 30 days written notice.",
    "The Company shall pay the Employee a severance of $2,000 if the Company terminates this agreement.",
    "Nurse shall maintain a valid license and follow all facility policies.",
  ]) lacks(text, "exit_fee");
});

test("a protective term is marked good, not red", () => {
  has("Nurse shall not be required to pay any fee or penalty if Nurse resigns before the end of the term.", "exit_fee", "good");
  has("The Employer shall not hold the Nurse's passport or other original documents.", "documents_held", "good");
  lacks("Nurse will keep her original passport at all times.", "documents_held");
});

test("New York depends on the signing date", () => {
  const text = "If Nurse resigns before 24 months Nurse shall pay $20,000.";
  assert.equal(has(text, "exit_fee", "red").laws[0].verdict, "bars");
  assert.equal(has(text, "exit_fee", "red", facts({ signDate: "2026-12-19" })).laws[0].verdict, "bars");
  assert.equal(has(text, "exit_fee", "yellow", facts({ signDate: "2026-12-18" })).laws[0].verdict, "not_covered");
});

test("California starts on January 1, 2027", () => {
  const text = "If Nurse resigns before 24 months Nurse shall pay $20,000.";
  assert.equal(has(text, "exit_fee", "yellow", facts({ state: "CA", signDate: "2026-12-31" })).laws[0].verdict, "not_covered");
  assert.equal(has(text, "exit_fee", "red", facts({ state: "CA", signDate: "2027-01-01" })).laws[0].verdict, "bars");
});

test("Connecticut starts on October 1, 2026, with an H-1B fee exception", () => {
  const text = "If Nurse resigns before 24 months Nurse shall pay $20,000.";
  has(text, "exit_fee", "yellow", facts({ state: "CT", signDate: "2026-09-30" }));
  has(text, "exit_fee", "red", facts({ state: "CT", signDate: "2026-10-01" }));
  const visa = "If Nurse resigns before 24 months Nurse shall reimburse the visa filing fees.";
  assert.equal(checkClause(visa, facts({ state: "CT", visa: "h1b" })).find((x) => x.rule === "exit_fee").laws.find((l) => l.law.startsWith("Connecticut")).verdict, "limits");
});

test("a state we did not check says so", () => {
  const f = has("If Nurse resigns before 24 months Nurse shall pay $20,000.", "exit_fee", "yellow", facts({ state: "TX" }));
  assert.match(f.laws[0].text, /have not checked/);
});

test("sign-on bonus repayment is not called void", () => {
  const f = has("If Nurse resigns within 12 months, Nurse shall repay the sign-on bonus of $10,000 on a pro rata basis.", "exit_fee", "ask");
  assert.equal(f.kind, "bonus");
  assert.equal(f.laws[0].verdict, "limits");
});

test("H-1B bars an early-exit penalty in any state", () => {
  has("If Nurse resigns before 24 months Nurse shall pay a penalty of $20,000.", "exit_fee", "red", facts({ state: "TX", visa: "h1b" }));
});

test("the other rules", () => {
  has("Nurse is responsible for the labor certification fees and attorney costs.", "sponsorship_costs", "red");
  has("Nurse is responsible for the visa processing fees.", "sponsorship_costs", "yellow", facts({ visa: "unknown" }));
  has("The Company shall pay all immigration filing fees.", "good_sponsor_pays", "good");
  lacks("The Company shall pay all immigration filing fees.", "sponsorship_costs");
  has("If Employee breaches this Agreement, the Company will withdraw sponsorship and notify USCIS, which may lead to deportation.", "immigration_threat", "red");
  has("The non-prevailing party shall pay the attorneys' fees of the prevailing party.", "loser_pays", "yellow");
  has("Any dispute shall be resolved by binding arbitration in Ohio.", "forced_arbitration", "ask");
  has("Employee shall keep her compensation confidential and shall not disclose it to other employees.", "pay_secrecy", "red");
  has("Employee shall not disclose her salary to others.", "pay_secrecy", "ask", facts({ employer: "public" }));
  lacks("Nurse shall not disclose patient information or pay records of patient accounts.", "pay_secrecy");
  has("Overtime will be paid at the regular rate.", "no_overtime", "red");
  lacks("Overtime is paid at one and one-half times the regular hourly rate.", "no_overtime");
  has("Overtime is paid at one and one-half times the regular hourly rate.", "good_overtime", "good");
  lacks("The Agency will pay Nurse $41.50 per hour, overtime included.", "good_overtime");
  has("Company may deduct any sums owed from Employee's final wages.", "wage_deduction", "yellow");
  lacks("Company will withhold taxes and Social Security from wages.", "wage_deduction");
  has("Orientation hours are excluded from the commitment term.", "clock_excludes", "yellow");
  has("Nurse signs an affidavit of confession of judgment for the amount.", "confession", "yellow");
  has("The Agency does not guarantee any number of hours.", "no_guaranteed_hours", "ask");
  has("For two years Nurse shall not work for any client of the Agency.", "non_compete", "ask");
});

test("cost of leaving", () => {
  const sample = checkContract(SAMPLE_CONTRACT, NY).exit;
  assert.deepEqual([0, 11, 12, 23, 24, 35, 36].map((m) => costAt(sample, m)), [24000, 24000, 16000, 16000, 8000, 8000, 0]);
  const pro = checkContract("1. If Nurse resigns before completing twenty-four (24) months, Nurse shall repay $12,000, reduced pro rata for each month worked.", NY).exit;
  assert.deepEqual([0, 6, 12, 24].map((m) => costAt(pro, m)), [12000, 9000, 6000, 0]);
  const hours = checkContract("If Employee fails to complete 5,616 hours of the commitment, Employee shall pay $20,000.", NY).exit;
  assert.equal(hours.months, 36);
  assert.equal(hours.estimatedMonths, true);
  assert.equal(checkContract("Nurse is paid weekly. Nurse gets a badge.", NY).exit, null);
});

test("sample contract shows every colour and keeps its own clause numbers", () => {
  const r = checkContract(SAMPLE_CONTRACT, NY);
  assert.ok(r.counts.red >= 4 && r.counts.yellow >= 3 && r.counts.ask >= 1);
  assert.equal(r.findings.find((f) => f.rule === "documents_held").where, "Clause 7");
  for (const f of r.findings) assert.ok(r.clauses[f.clause - 1].text.includes(f.evidence), `evidence is verbatim: ${f.rule}`);
});

test("every rule and law points at a known source", () => {
  for (const r of RULES) for (const id of r.sources) assert.ok(SOURCES[id], id);
  for (const state of ["NY", "CA", "CT", "CO", "TX", "UNKNOWN"]) for (const visa of ["eb3", "h1b", "tn", "unknown"]) for (const signDate of ["2026-01-01", "2027-02-01"])
    for (const f of checkContract(SAMPLE_CONTRACT, facts({ state, visa, signDate })).findings) for (const l of f.laws) for (const id of l.sources) assert.ok(SOURCES[id], id);
});

test("redaction hides personal details", () => {
  const text = 'This is between X Agency and Maria Clara Santos ("Nurse"), passport P1234567A, +63 917 555 0142, maria@example.com, 12 Rizal Avenue. Santos agrees.';
  const out = redact(text, definedNames(text));
  for (const secret of ["Santos", "Maria", "P1234567A", "917", "maria@", "Rizal"]) assert.ok(!out.includes(secret), `${secret} in ${out}`);
});

test("letter asks about the serious points first and sends nothing", () => {
  const r = checkContract(SAMPLE_CONTRACT, NY);
  const letter = buildLetter(r);
  assert.match(letter, /1\. Clause/);
  assert.match(letter, /Not stated: guaranteed weekly hours/);
  assert.equal(buildLetter(checkContract("", NY)), "");
});

test("splitting", () => {
  assert.equal(splitClauses("1. Pay. You get $40 per hour.\n2. Term. You agree to stay 2 years.\n3. End.").length, 3);
  assert.equal(splitClauses("").length, 0);
});

test("a heading on its own line is not part of the term", () => {
  const [a, b] = splitClauses("1. Term\nThe Nurse agrees to stay 2 years.\n\n2. Breach\nIf the Nurse leaves, the Nurse shall pay $15,000.");
  assert.equal(a.heading, "Term");
  assert.equal(b.heading, "Breach");
  assert.equal(b.text, "If the Nurse leaves, the Nurse shall pay $15,000.");
});
