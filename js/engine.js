// Reads a contract with fixed rules. No model, no network, no page.
import { RULES, MISSING, LEVELS } from "./rules.js";
import { exitFeeLaw, sponsorshipLaw } from "./law.js";

const re = (pattern, flags = "i") => new RegExp(pattern, flags);
const NEGATION = /\b(?:shall|will|must|may|does|do|is|are|can)\s*not\b|\bcannot\b|\bno (?:fee|penalty|penalties|repayment|obligation|damages|cost|deduction)\b|\bnever\b|\bnot be (?:required|liable|responsible|obligated)\b|\bowes? nothing\b|\bwithout (?:any )?(?:penalty|cost|repayment)\b/i;
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, twelve: 12, eighteen: 18, "twenty-four": 24, "twenty four": 24, thirty: 30, "thirty-six": 36, "thirty six": 36, "forty-eight": 48, "forty eight": 48, sixty: 60 };
const HOURS_PER_MONTH = 156; // 36 paid hours a week, 52 weeks, 12 months

export const LIMITS = { maxChars: 120000, minChars: 40 };

export function splitClauses(raw) {
  const text = String(raw || "").replace(/\r\n?/g, "\n").replace(/[ \t\u00a0]+/g, " ").replace(/\n[ ]+/g, "\n").trim();
  if (!text) return [];
  const start = /^(?:(?:section|article|clause|paragraph)\s+[\dIVX]+|\d{1,2}(?:\.\d{1,2})*[.)]?\s+(?=[A-Z(“"])|\([a-z]{1,3}\)\s|[A-Z]\.\s+(?=[A-Z]))/i;
  // "2. Breach" alone on its line is a heading, also when the next line holds the term.
  const headingLine = (line) => /^(?:(?:section|article|clause)\s+)?\d{1,2}(?:\.\d{1,2})*[.):]?\s+[A-Z][^.;:$\d]{2,44}$/i.test(line) && line.split(" ").length <= 7;
  const blocks = [];
  for (const block of text.split(/\n\s*\n/)) {
    let current = "";
    for (const line of block.split("\n")) {
      if (current && start.test(line)) { blocks.push(current); current = line; } else { if (/^["“(]?[A-Z]/.test(line) && headingLine(current)) current += "."; current = current ? `${current} ${line}` : line; }
    }
    if (current) blocks.push(current);
  }
  const clauses = [];
  let heading = "";
  for (const block of blocks) {
    const clean = block.trim();
    if (clean.length <= 70 && !/[.;:!?]$/.test(clean) && !/\$/.test(clean)) { heading = heading ? `${heading}. ${clean}` : clean; continue; }
    for (const piece of clean.length > 1600 ? groupSentences(clean, 900) : [clean]) {
      clauses.push({ heading, text: piece });
      heading = "";
    }
  }
  if (heading) clauses.push({ heading: "", text: heading });
  const labels = new Set();
  return clauses.map((clause, i) => {
    // "4. Early departure. If Nurse ..." becomes label 4, heading, and the term itself.
    const m = clause.text.match(/^((?:section|article|clause)\s+)?(\d{1,2}(?:\.\d{1,2})*)[.):]?\s+(?:([A-Z][^.;:]{2,60})[.:]\s+)?(?=\S)/i);
    const label = m && !labels.has(m[2]) ? m[2] : null;
    if (label) labels.add(label);
    const text = m && label ? clause.text.slice(m[0].length) : clause.text;
    return { n: i + 1, label, heading: (m && label && m[3]) || clause.heading, text };
  });
}

export function clauseName(clause) {
  return clause.label ? `Clause ${clause.label}` : `Paragraph ${clause.n}`;
}

export function sentences(text) {
  const guarded = text.replace(/\b(U\.S|Inc|Ltd|Co|Corp|No|Mr|Ms|Mrs|Dr|St|vs?|e\.g|i\.e|L\.L\.C)\./g, (m) => m.replace(/\./g, "\u0001"));
  return (guarded.match(/[^.!?;]+(?:[.!?;](?=\d)[^.!?;]*)*(?:[.!?;]+|$)/g) || [guarded]).map((s) => s.replace(/\u0001/g, ".").trim()).filter(Boolean);
}

function groupSentences(text, size) {
  const out = [];
  let current = "";
  for (const sentence of sentences(text)) {
    if (current && current.length + sentence.length > size) { out.push(current); current = ""; }
    current = current ? `${current} ${sentence}` : sentence;
  }
  if (current) out.push(current);
  return out;
}

export function exitKind(text) {
  if (/\bliquidated damages\b|\bpenalty\b|\bbreach fee\b|\blost profits?\b/i.test(text)) return "fee";
  if (/\b(sign[- ]?on|signing|retention|relocation|housing)\b[^.;]{0,40}\b(bonus|allowance|assistance|stipend|payment|money)\b|\b(bonus)\b/i.test(text)) return "bonus";
  if (/\b(visa|immigration|petition|sponsorship|green card|I-140|filing fees?)\b/i.test(text)) return "immigration";
  if (/\b(tuition|training|course|credential|certification|orientation|education)\b/i.test(text)) return "training";
  return "fee";
}

const money = (s) => Number(s.replace(/[$,\s]/g, ""));
const AMOUNT = /\$\s?\d[\d,]*(?:\.\d{1,2})?/g;
const YEAR = /\b(first|second|third|fourth|1st|2nd|3rd|4th|year (?:one|two|three|four|[1-4]))\b(?: year| twelve| 12)?/gi;
const YEAR_NO = { first: 1, "1st": 1, second: 2, "2nd": 2, third: 3, "3rd": 3, fourth: 4, "4th": 4, one: 1, two: 2, three: 3, four: 4 };

export function commitmentMonths(text) {
  const pattern = /\b(\d[\d,]*|one|two|three|four|five|six|twelve|eighteen|twenty[- ]four|thirty[- ]six|thirty|forty[- ]eight|sixty)\s*(?:\((\d[\d,]*)\)\s*)?(?:full |calendar |consecutive |continuous |paid |regular |straight[- ]time |scheduled |worked )*-?(month|year|hour)s?\b/gi;
  let best = null;
  for (const m of text.matchAll(pattern)) {
    const around = text.slice(Math.max(0, m.index - 110), m.index + m[0].length + 110);
    if (!/\b(commit\w*|term|period|complet\w*|obligation|minimum|at least|initial|prior to|before)\b/i.test(around)) continue;
    const value = m[2] ? money(m[2]) : (WORDS[m[1].toLowerCase()] ?? money(m[1]));
    const unit = m[3].toLowerCase();
    if (unit === "hour" && value < 500) continue;
    const months = unit === "year" ? value * 12 : unit === "hour" ? value / HOURS_PER_MONTH : value;
    if (months < 3 || months > 84) continue;
    if (!best || months > best.months) best = { months: Math.round(months * 10) / 10, from: m[0].trim(), estimated: unit === "hour" };
  }
  return best;
}

export function exitCost(clauses, exitClauses) {
  if (!exitClauses.length) return null;
  const joined = exitClauses.map((c) => c.text).join(" ");
  const all = clauses.map((c) => c.text).join(" ");
  const commitment = commitmentMonths(joined) || commitmentMonths(all);
  const amounts = [...joined.matchAll(AMOUNT)].map((m) => money(m[0])).filter((n) => n >= 250);
  const prorated = /\bpro[- ]?rat\w*|\b(?:reduc\w+|decreas\w+|declin\w+)\b[^.;]{0,60}\b(?:month|proportion|each|every)\b/i.test(joined) && !/\bnot (?:be )?(?:subject to )?pro[- ]?rat\w*|\bwithout pro[- ]?rat\w*/i.test(joined);
  let tiers = null;
  for (const clause of exitClauses) {
    const years = [...clause.text.matchAll(YEAR)].map((m) => YEAR_NO[(m[1].toLowerCase().replace("year ", ""))] || Number(m[1].slice(-1)));
    const list = [...clause.text.matchAll(AMOUNT)].map((m) => money(m[0])).filter((n) => n >= 250);
    if (years.length >= 2 && years.length === list.length) tiers = years.map((year, i) => ({ year, amount: list[i] })).sort((a, b) => a.year - b.year);
  }
  const uncapped = /\b(lost profits?|all damages|any (?:and all )?damages|replacement costs?|consequential damages)\b/i.test(joined);
  const amount = tiers ? tiers[0].amount : amounts.length ? Math.max(...amounts) : null;
  const months = commitment ? Math.ceil(commitment.months) : tiers ? tiers.length * 12 : null;
  return { amount, months, tiers, prorated: tiers ? false : prorated, uncapped, estimatedMonths: Boolean(commitment && commitment.estimated), commitmentText: commitment ? commitment.from : null };
}

// What leaving after `month` completed months would cost under the clause as read.
export function costAt(model, month) {
  if (!model || model.amount === null || !model.months) return null;
  if (month >= model.months) return 0;
  if (model.tiers) {
    const tier = model.tiers.find((t) => t.year === Math.floor(month / 12) + 1);
    return tier ? tier.amount : model.tiers[model.tiers.length - 1].amount;
  }
  return model.prorated ? Math.round(model.amount * (1 - month / model.months)) : model.amount;
}

function checkRule(rule, clause) {
  if (!rule.all.every((p) => re(p).test(clause.text))) return null;
  const list = sentences(clause.text);
  const mark = re(rule.mark);
  const candidates = list.filter((s) => mark.test(s) && !(rule.none || []).some((p) => re(p).test(s)));
  if (!candidates.length) return null;
  const evidence = candidates[0];
  if (rule.negatable && candidates.every((s) => NEGATION.test(s))) {
    return { ...base(rule, clause, evidence), level: "good", title: rule.goodTitle, why: "Good. Check that no other clause says the opposite.", ask: null, fact: null, laws: [], sources: [] };
  }
  const chosen = rule.negatable ? candidates.find((s) => !NEGATION.test(s)) : evidence;
  return base(rule, clause, chosen);
}

function base(rule, clause, evidence) {
  return { id: `${rule.id}-${clause.n}`, rule: rule.id, clause: clause.n, where: clauseName(clause), level: rule.level, title: rule.title, why: rule.why, ask: rule.ask || null, fact: rule.fact || null, laws: [], sources: [...(rule.sources || [])], evidence };
}

function applyFacts(finding, clause, facts) {
  if (finding.level === "good") return finding;
  if (finding.rule === "exit_fee") {
    finding.kind = exitKind(clause.text);
    finding.laws = exitFeeLaw(finding.kind, facts);
    finding.sources = [];
    if (finding.laws.some((l) => l.verdict === "bars")) finding.level = "red";
    else if (finding.laws.some((l) => l.verdict === "limits") && finding.kind === "bonus") finding.level = "ask";
  }
  if (finding.rule === "sponsorship_costs") {
    finding.laws = sponsorshipLaw(facts);
    finding.sources = [];
    if (finding.laws.some((l) => l.verdict === "bars")) finding.level = "red";
  }
  if (finding.rule === "pay_secrecy" && facts.employer === "public") {
    finding.level = "ask";
    finding.why = "The federal right to discuss pay covers private employers. Public hospitals follow state law, which we have not checked.";
  }
  return finding;
}

export function checkClause(text, facts, n = 1) {
  const clause = typeof text === "object" ? text : { n, label: null, heading: "", text: String(text || "").replace(/\s+/g, " ").trim() };
  const found = RULES.map((rule) => checkRule(rule, clause)).filter(Boolean).map((f) => applyFacts(f, clause, facts));
  const exit = found.find((f) => f.rule === "exit_fee" && f.kind === "immigration" && f.level !== "good");
  const costs = found.find((f) => f.rule === "sponsorship_costs" && f.level !== "good");
  if (exit && costs) {
    // The same sentence asks for sponsorship money back: one note with both laws.
    exit.laws = [...costs.laws, ...exit.laws];
    if (costs.level === "red") exit.level = "red";
    found.splice(found.indexOf(costs), 1);
  }
  return tidy(found);
}

function tidy(found) {
  const has = (rule) => found.some((f) => f.rule === rule && f.level !== "good");
  return found.filter((f) => {
    // One term, one note: drop the weaker twin in the same clause.
    if (f.rule === "forced_arbitration" && has("loser_pays")) return false;
    if (f.level === "good" && f.rule.startsWith("good_") === false && has(f.rule)) return false;
    if (f.rule === "good_sponsor_pays" && has("sponsorship_costs")) return false;
    if (f.rule === "sponsorship_costs" && f.level === "good" && found.some((g) => g.rule === "good_sponsor_pays")) return false;
    return true;
  }).sort((a, b) => LEVELS[a.level].order - LEVELS[b.level].order);
}

export function checkContract(text, facts) {
  const clauses = splitClauses(text);
  const findings = clauses.flatMap((clause) => checkClause(clause, facts));
  const exitClauses = clauses.filter((c) => findings.some((f) => f.clause === c.n && ["exit_fee", "open_ended_damages"].includes(f.rule) && f.level !== "good"));
  const whole = clauses.map((c) => c.text).join("\n");
  const missing = clauses.length ? MISSING.filter((m) => !re(m.present, m.caseSensitive ? "" : "i").test(whole)).map(({ id, title, ask }) => ({ id, title, ask })) : [];
  const counts = { red: 0, yellow: 0, ask: 0, good: 0 };
  for (const f of findings) counts[f.level] += 1;
  return { clauses, findings, missing, counts, exit: exitCost(clauses, exitClauses) };
}
