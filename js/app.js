// The page object. Buttons, forms and the agents all call the same methods here.
import { checkContract, checkClause, costAt, LIMITS } from "./engine.js";
import { LEVELS } from "./rules.js";
import { STATES, VISAS, WORK } from "./law.js";
import { sourceList } from "./sources.js";
import { SAMPLE_CONTRACT, SECOND_EXAMPLE } from "./sample.js";
import { redact, definedNames } from "./redact.js";
import { buildLetter } from "./letter.js";
import { redline } from "./redline.js";
import { stateTracks, exitAnswer, toDay, fromDay, SPAN, RANGE, deadlinesFor, calendarFile } from "./timeline.js";
import { Film } from "./film.js";
import { Story } from "./story.js";
import { getPath, pathTotal, NURSE_STATES, CHANGES } from "./paths.js";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") node.className = value;
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (key in node && key !== "list") node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
};
const usd = (n) => `$${Number(n).toLocaleString("en-US")}`;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const longDate = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
const plain = (value) => JSON.parse(JSON.stringify(value));
const VERDICTS = { bars: "Against this term", limits: "Allowed only with conditions", not_covered: "Does not cover this contract", info: "Good to know" };

class Page {
  constructor() {
    this.text = "";
    this.isSample = false;
    this.facts = { state: "NY", signDate: today(), visa: "eb3", work: "employee", employer: "private" };
    this.path = { path: "nurse", state: "NY", abroad: true };
    this.ready = new Set();
    this.flags = [];
    this.month = 0;
    this.version = 0;
    this.letterEdited = false;
    this.firstPaint = true;
    this.showChanges = false;
    this.offerA = null;
  }

  start() {
    this.fillSelect($("f-state"), STATES, this.facts.state);
    this.fillSelect($("f-visa"), VISAS, this.facts.visa);
    this.fillSelect($("f-work"), WORK, this.facts.work);
    this.fillSelect($("path-state"), Object.fromEntries(Object.entries(NURSE_STATES).map(([k, v]) => [k, v.name])), "NY");
    $("f-date").value = this.facts.signDate;
    $("facts").addEventListener("submit", (e) => e.preventDefault());
    $("facts").addEventListener("change", (e) => { if (e.target.value) this.setFacts({ [e.target.name]: e.target.value }); });
    $("open-input").addEventListener("click", () => { $("intake").hidden = false; $("contract-text").focus(); $("intake").scrollIntoView({ block: "center", behavior: this.motion() }); });
    $("play-story").addEventListener("click", () => this.story.play());
    for (const b of document.querySelectorAll("[data-film-state]")) b.addEventListener("click", () => this.setFacts({ state: b.dataset.filmState }));
    $("as-written").addEventListener("click", () => this.setChanges(false));
    $("as-changed").addEventListener("click", () => this.setChanges(true));
    $("letter-wording").addEventListener("change", () => { this.letterEdited = false; this.renderLetter(); });
    $("keep-offer").addEventListener("click", () => this.keepOffer());
    $("drop-offer").addEventListener("click", () => { this.offerA = null; this.renderExit(); });
    $("second-example").addEventListener("click", () => { if (!this.offerA) this.keepOffer(); this.loadContract(SECOND_EXAMPLE, true); });
    $("save-dates").addEventListener("click", () => this.saveDates());
    $("listen").hidden = !("speechSynthesis" in window); $("listen").addEventListener("click", () => this.listen());
    $("cancel-input").addEventListener("click", () => { $("intake").hidden = true; $("open-input").focus(); });
    $("run-check").addEventListener("click", () => this.runFromForm());
    $("contract-file").addEventListener("change", (e) => this.readFile(e.target.files[0]));
    $("only-marked").addEventListener("change", (e) => $("sheet").classList.toggle("marked-only", e.target.checked));
    $("erase").addEventListener("click", () => { if (this.text && window.AssistantReview) window.AssistantReview(); else this.eraseContract({ expectedVersion: this.version }); });
    $("letter-text").addEventListener("input", () => { this.letterEdited = true; });
    $("copy-letter").addEventListener("click", () => this.copyLetter());
    for (const button of document.querySelectorAll("[data-path]")) button.addEventListener("click", () => this.showPath({ path: button.dataset.path }));
    $("path-state").addEventListener("change", (e) => this.showPath({ state: e.target.value }));
    $("abroad").addEventListener("change", (e) => { this.path.abroad = e.target.checked; this.renderCosts(); });
    this.film = new Film($("film"));
    this.story = new Story(this);
    this.loadContract(SAMPLE_CONTRACT, true);
    this.renderPath();
    this.film.start();
    this.watch();
  }

  // One entrance per clause and section, when it is first seen.
  watch() {
    const seen = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { e.target.classList.add("is-seen"); seen.unobserve(e.target); } }, { rootMargin: "0px 0px -18% 0px" });
    this.observe = (nodes) => nodes.forEach((n) => (this.motion() === "auto" ? n.classList.add("is-seen") : seen.observe(n)));
    this.observe([...document.querySelectorAll(".clause, .timeline, .leaving, .steps > li")]);
    const bar = document.querySelector(".top"), film = $("film"); const solid = () => bar.classList.toggle("is-solid", film.getBoundingClientRect().bottom < innerHeight - 30); addEventListener("scroll", solid, { passive: true }); solid();
    addEventListener("pointermove", (e) => { const s = $("check"); const r = s.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) { s.style.setProperty("--mx", `${e.clientX - r.left}px`); s.style.setProperty("--my", `${e.clientY - r.top}px`); } }, { passive: true });
  }

  motion() { return matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"; }
  fillSelect(select, options, value) {
    select.replaceChildren(...Object.entries(options).map(([key, label]) => el("option", { value: key, selected: key === value }, label)));
  }

  // ---- contract
  runFromForm() {
    const result = this.loadContract($("contract-text").value);
    if (!result.ok) { $("intake-message").textContent = result.reason; $("contract-text").focus(); return; }
    $("intake-message").textContent = "";
    $("intake").hidden = true;
    $("check").scrollIntoView({ behavior: this.motion() });
  }

  async readFile(file) {
    if (!file) return;
    const say = (m) => { $("intake-message").textContent = m; };
    try {
      if (file.size > 20_000_000) { say("This file is larger than 20 MB. Paste the text instead."); return; }
      say("Reading the file…");
      let text;
      if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") {
        const { readPdf } = await import("./pdf-text.js");
        text = await readPdf(await file.arrayBuffer());
        if (text.replace(/\s/g, "").length < 100) { say("This PDF looks like a scan, so there is no text to read. Paste the text, or ask the recruiter for the original file."); return; }
      } else text = await file.text();
      $("contract-text").value = text;
      say(`Read ${file.name}. Look it over, then check it.`);
    } catch (error) {
      console.error(error);
      say("This file could not be read. Paste the text instead.");
    }
  }

  loadContract(text, isSample = false) {
    const clean = String(text || "").trim();
    if (clean.length < LIMITS.minChars) return { ok: false, field: "text", reason: "Paste more of the contract. There is too little text to check." };
    if (clean.length > LIMITS.maxChars) return { ok: false, field: "text", reason: `This is longer than ${LIMITS.maxChars.toLocaleString("en-US")} characters. Paste the agreement without the handbook.` };
    this.text = clean;
    this.isSample = isSample;
    this.flags = [];
    this.month = 0;
    this.letterEdited = false;
    this.recheck();
    return { ok: true, version: this.version };
  }

  setFacts(change) {
    const allowed = { state: STATES, visa: VISAS, work: WORK, employer: { private: 1, public: 1 } };
    for (const [key, value] of Object.entries(change)) {
      if (key === "signDate") {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) return { ok: false, field: key, reason: "Give the signing date as YYYY-MM-DD." };
      } else if (!allowed[key] || !(value in allowed[key])) return { ok: false, field: key, reason: `${value} is not an option for ${key}.` };
    }
    Object.assign(this.facts, change);
    for (const [key, id] of [["state", "f-state"], ["signDate", "f-date"], ["visa", "f-visa"], ["work", "f-work"], ["employer", "f-employer"]]) $(id).value = this.facts[key];
    this.recheck();
    return { ok: true, facts: plain(this.facts), counts: plain(this.report.counts), version: this.version };
  }

  recheck() {
    this.version += 1;
    this.names = definedNames(this.text);
    this.report = checkContract(this.text, this.facts);
    this.renderContract();
  }

  checkErase({ expectedVersion }) {
    if (!this.text) return { ok: false, reason: "There is no contract on the page to erase." };
    if (expectedVersion !== this.version) return { ok: false, reason: "The contract changed since it was read. Read the report again first." };
    return { ok: true };
  }

  eraseContract(args) {
    const check = this.checkErase(args);
    if (!check.ok) return check;
    this.text = ""; this.isSample = false; this.flags = []; this.letterEdited = false;
    $("contract-text").value = ""; $("contract-file").value = "";
    this.recheck();
    return { ok: true, erased: true, note: "The contract, the notes and the letter are gone from this page. Text already sent to an AI provider in the chat is not affected." };
  }

  flagClause({ clause, quote, concern, question }) {
    const target = this.report.clauses[clause - 1];
    if (!target) return { ok: false, field: "clause", reason: `There is no clause with id ${clause}.` };
    const norm = (s) => s.replace(/\s+/g, " ").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").trim().toLowerCase();
    if (norm(quote).length < 12 || !norm(redact(target.text, this.names)).includes(norm(quote))) return { ok: false, field: "quote", reason: "These words are not in that clause, so the page did not add the note. Quote the clause exactly." };
    if (this.flags.length >= 12) return { ok: false, reason: "There are already 12 notes from the agents." };
    this.flags.push({ clause, where: this.where(target), quote, concern, question });
    this.version += 1;
    this.renderContract();
    return { ok: true, added: { clause, concern }, version: this.version };
  }

  where(clause) { return clause.label ? `Clause ${clause.label}` : `Paragraph ${clause.n}`; }

  // What an AI model may read: notes with short evidence, all redacted. Each law is listed
  // once and notes point to it by number, which keeps a model call small and cheap.
  reportForAi({ clauses = [], detail = "full" } = {}) {
    const hide = (s) => redact(s, this.names);
    const facts = plain(this.facts);
    if (!this.text) return { hasContract: false, facts, version: this.version, today: today(), note: "No contract is on the page. Ask the visitor to paste it with the Check my contract button." };
    const r = this.report;
    const base = { hasContract: true, isMadeUpExample: this.isSample, version: this.version, today: today(), facts, counts: plain(r.counts) };
    if (detail === "summary") return { ...base, notes: r.findings.map((f) => ({ where: f.where, level: LEVELS[f.level].label, title: f.title })) };
    const laws = [];
    const lawNumber = (l) => {
      let at = laws.findIndex((x) => x.law === l.law && x.text === l.text);
      if (at < 0) at = laws.push({ n: laws.length + 1, law: l.law, meaning: VERDICTS[l.verdict], text: l.text, sources: sourceList(l.sources).slice(0, 2).map((s) => s.url) }) - 1;
      return at + 1;
    };
    return {
      ...base,
      notes: r.findings.map((f) => ({ id: f.id, clause: f.clause, where: f.where, level: LEVELS[f.level].label, title: f.title, evidence: hide(f.evidence).slice(0, 240), laws: f.laws.map(lawNumber), fact: f.fact, ask: f.ask, sources: f.laws.length ? undefined : sourceList(f.sources).slice(0, 2).map((s) => s.url) })),
      laws,
      notStated: r.missing.map((m) => m.title),
      agentNotes: plain(this.flags),
      costOfLeaving: this.exitForAi(),
      clauseIndex: r.clauses.slice(0, 80).map((c) => `${c.n}: ${this.where(c)}${c.heading ? `, ${hide(c.heading)}` : ""}`),
      clauseText: clauses.filter((n) => r.clauses[n - 1]).slice(0, 8).map((n) => ({ id: n, text: hide(r.clauses[n - 1].text).slice(0, 2400) })),
      limits: "Pattern check, not legal advice. A clause with no note is not proven safe.",
    };
  }

  exitForAi() {
    const x = this.report.exit;
    if (!x) return { found: false };
    const marks = x.months ? [0, 6, 12, 18, 24, 30, 36, 48, 60].filter((m) => m <= x.months) : [];
    return { found: true, statedAmount: x.amount === null ? null : usd(x.amount), commitmentMonths: x.months, shrinksEachMonth: x.prorated, noLimitOnTop: x.uncapped, afterMonths: marks.map((m) => ({ month: m, cost: costAt(x, m) === null ? null : usd(costAt(x, m)) })) };
  }

  // ---- rendering the contract
  renderContract() {
    const r = this.report;
    const has = Boolean(this.text);
    this.changed = has ? redline(this.text, this.facts) : null;
    this.renderFilm();
    this.renderTimeline();
    this.renderOutcome();
    $("contract-origin").textContent = !has ? "Nothing here yet. Use Check my contract at the top." : this.isSample ? "This is a made-up example, so you can see how it works. Change the state or the date and watch the notes change." : `Your contract, ${r.clauses.length} parts, checked for ${STATES[this.facts.state]} and signing on ${longDate(this.facts.signDate)}.`;
    $("erase").hidden = !has;
    $("only-marked").parentElement.hidden = !has;
    $("counts").replaceChildren(...(has ? Object.entries(LEVELS).filter(([k]) => r.counts[k]).map(([k, v]) => el("li", {}, this.band(k, `${v.label}: ${r.counts[k]}`))) : []));
    this.lawShown = new Map();
    $("sheet").replaceChildren(...r.clauses.map((c) => this.clauseRow(c)));
    if (this.observe) this.observe([...$("sheet").children]);
    this.renderMissing();
    this.renderExit();
    this.renderLetter();
    $("ai-view").textContent = JSON.stringify(this.reportForAi(), null, 2);
  }

  band(level, text) { return el("span", { class: `band band-${level}` }, text); }

  clauseRow(clause) {
    const notes = this.report.findings.filter((f) => f.clause === clause.n);
    const flags = this.flags.filter((f) => f.clause === clause.n);
    const marked = notes.length + flags.length > 0;
    return el("div", { class: `clause${marked ? " is-marked" : ""}`, id: `clause-${clause.n}` },
      el("div", { class: "paper" },
        clause.heading || clause.label ? el("h3", {}, [clause.label ? `${clause.label}.` : "", clause.heading].filter(Boolean).join(" ")) : null,
        this.showChanges ? this.changedText(clause) : this.markedText(clause.text, notes)),
      el("div", { class: "notes" }, ...notes.map((f) => this.note(f)), ...flags.map((f) => el("article", { class: "note note-agent" }, this.band("agent", "Agent's note"), el("h4", {}, f.concern), el("p", {}, `“${f.quote}”`), el("p", { class: "ask" }, f.question), el("p", { class: "small" }, "Suggested by the AI and found word for word in this clause. No rule on this page confirms it.")))));
  }

  changedText(clause) {
    const p = el("p"); let rest = clause.text;
    for (const c of this.changed.changes.filter((x) => x.clause === clause.n)) {
      const at = rest.indexOf(c.before); if (at < 0) continue;
      p.append(rest.slice(0, at), el("del", {}, c.before), " ", el("ins", {}, c.after)); rest = rest.slice(at + c.before.length);
    }
    p.append(rest); return p;
  }

  markedText(text, notes) {
    const p = el("p");
    const spans = [];
    for (const f of notes) {
      const at = text.indexOf(f.evidence);
      if (at < 0 || spans.some((s) => at < s.end && at + f.evidence.length > s.at)) continue;
      spans.push({ at, end: at + f.evidence.length, level: f.level });
    }
    spans.sort((a, b) => a.at - b.at);
    let i = 0;
    for (const s of spans) { p.append(text.slice(i, s.at), el("mark", { class: `mark-${s.level}` }, text.slice(s.at, s.end))); i = s.end; }
    p.append(text.slice(i));
    return p;
  }

  note(f) {
    // A law already explained beside an earlier clause is named here, not repeated.
    const fresh = f.laws.filter((l) => !this.lawShown.has(l.law + l.text));
    const repeated = f.laws.filter((l) => !fresh.includes(l));
    for (const l of fresh) this.lawShown.set(l.law + l.text, f);
    const again = repeated.filter((l) => l.verdict !== "info");
    const sources = sourceList([...new Set([...f.sources, ...fresh.flatMap((l) => l.sources)])]);
    return el("article", { class: `note note-${f.level}` },
      this.band(f.level, LEVELS[f.level].label),
      el("h4", {}, f.title),
      el("p", {}, f.why),
      fresh.length || again.length ? el("ul", { class: "laws" }, ...again.map((l) => el("li", {}, el("strong", {}, `${l.law}. `), el("span", { class: `verdict verdict-${l.verdict}` }, `${VERDICTS[l.verdict]}. `), el("a", { href: `#clause-${this.lawShown.get(l.law + l.text).clause}` }, `Explained beside ${this.lawShown.get(l.law + l.text).where.toLowerCase()}`), ".")), ...fresh.map((l) => el("li", {}, el("strong", {}, `${l.law}. `), el("span", { class: `verdict verdict-${l.verdict}` }, `${VERDICTS[l.verdict]}. `), l.text))) : null,
      f.fact ? el("p", {}, f.fact) : null,
      f.ask ? el("p", { class: "ask" }, f.ask) : null,
      sources.length ? el("p", { class: "small" }, "Sources: ", ...this.links(sources)) : f.level === "good" || f.laws.length ? null : el("p", { class: "small" }, "Our caution. No law is cited for this one."));
  }

  links(sources) {
    return sources.flatMap((s, i) => [i ? ", " : "", el("a", { href: s.url, rel: "noopener", target: "_blank", title: `${s.publisher}. Read ${longDate(s.checked)}` }, s.title)]);
  }

  renderMissing() {
    const m = this.report.missing;
    $("missing").replaceChildren(...(m.length ? [el("h3", {}, "Not stated in this contract"), el("ul", {}, ...m.map((x) => el("li", {}, el("strong", {}, `${x.title}. `), x.ask)))] : []));
  }

  renderLetter() {
    if (this.letterEdited) return;
    $("letter-text").value = this.text ? buildLetter(this.report, { extra: this.flags, wording: $("letter-wording").checked ? this.changed.changes : null }) : "";
  }

  // ---- the film and the state timeline
  renderFilm() {
    // The filmed page is the made-up example, so its marks use that text with the visitor's facts.
    const example = checkContract(SAMPLE_CONTRACT, this.facts); const order = ["red", "yellow", "ask", "good"]; const levels = {};
    for (const f of example.findings) { const n = f.where.replace(/\D/g, ""); if (f.level !== "good" && (!levels[n] || order.indexOf(f.level) < order.indexOf(levels[n]))) levels[n] = f.level; }
    this.film.setLevels(levels);
    const law = example.findings.find((f) => f.rule === "exit_fee").laws[0]; const answer = exitAnswer(SAMPLE_CONTRACT, this.facts);
    const says = { against: "a law is against this term.", limits: "allowed only with limits.", outside: "the law does not cover this signing date.", unchecked: "we have not checked this state's law on exit charges." }[answer];
    $("film-verdict").replaceChildren(el("strong", {}, "$24,000 to leave in the first year. "), `${law.law}: `, el("span", { class: `says-${answer}` }, says), ` Signing on ${longDate(this.facts.signDate)}.`);
    for (const b of document.querySelectorAll("[data-film-state]")) b.setAttribute("aria-pressed", String(b.dataset.filmState === this.facts.state));
  }

  renderTimeline() {
    const box = $("timeline"); const has = Boolean(this.text);
    const tracks = stateTracks(this.text || " ", this.facts); const pc = (d) => `${(toDay(d) / SPAN) * 100}%`;
    const day = Math.min(SPAN, Math.max(0, toDay(this.facts.signDate)));
    const months = []; for (let d = new Date(`${RANGE.from}T00:00:00Z`); d < new Date(`${RANGE.to}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 1)) months.push(d.toISOString().slice(0, 10));
    const answers = { against: "a law is against it", limits: "allowed with limits", outside: "the law starts later", unchecked: "not checked", none: "no exit charge found" };
    if (!this.lanes) {
      this.playhead = el("input", { type: "range", min: 0, max: SPAN, step: 1, class: "playhead", "aria-label": "Signing date" });
      this.playhead.addEventListener("input", () => { if (this.scrub) cancelAnimationFrame(this.scrub); this.movePlayhead(Number(this.playhead.value)); this.scrub = requestAnimationFrame(() => this.setFacts({ signDate: fromDay(Number(this.playhead.value)) })); });
      this.lanes = el("div", { class: "lanes" }); this.ruler = el("div", { class: "ruler" }, ...months.map((m) => el("span", { style: `left:${pc(m)}` }, new Date(`${m}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", year: m.slice(5, 7) === "01" || m === RANGE.from ? "numeric" : undefined }))));
      this.needle = el("div", { class: "needle", "aria-hidden": "true" }, el("b")); box.replaceChildren(this.ruler, this.lanes, this.needle, this.playhead);
    }
    this.lanes.replaceChildren(...tracks.map((t) => {
      const now = t.segments.find((s) => this.facts.signDate >= s.from && this.facts.signDate < s.to) || t.segments[this.facts.signDate < RANGE.from ? 0 : t.segments.length - 1];
      return el("div", { class: `lane${t.state === this.facts.state ? " is-mine" : ""}` },
        el("button", { type: "button", "aria-pressed": String(t.state === this.facts.state), "aria-label": `${t.name}: ${answers[now.answer]}`, onclick: () => { this.setFacts({ state: t.state }); this.lanes.querySelector(".is-mine button")?.focus({ preventScroll: true }); } }, t.name),
        el("div", { class: "clips", "aria-hidden": "true" }, ...(has ? t.segments : []).map((s) => el("span", { class: `clip a-${s.answer}${s === now ? " is-now" : ""}`, style: `left:${pc(s.from)};width:${((toDay(s.to) - toDay(s.from)) / SPAN) * 100}%` }, el("em", {}, { against: "Law against it", limits: "Limits", outside: "Not covered yet", unchecked: "Not checked", none: "No charge" }[s.answer])))));
    }));
    this.playhead.value = day; this.movePlayhead(day);
  }

  movePlayhead(day) {
    const box = $("timeline"); box.style.setProperty("--at", day / SPAN); this.needle.firstChild.textContent = longDate(fromDay(day)).replace(/, (\d{4})$/, ", $1"); this.playhead.setAttribute("aria-valuetext", longDate(fromDay(day)));
  }

  // ---- safer wording
  setChanges(show) {
    if (show && !this.text) return { ok: false, reason: "There is no contract on the page yet." };
    this.showChanges = Boolean(show);
    $("as-written").setAttribute("aria-pressed", String(!this.showChanges)); $("as-changed").setAttribute("aria-pressed", String(this.showChanges));
    this.renderContract();
    return { ok: true, showing: this.showChanges ? "safer wording" : "as written", changes: this.showChanges ? this.changed.changes.map((c) => ({ where: c.where, ask: c.after })) : undefined, countsAsWritten: plain(this.report.counts), countsWithChanges: plain(this.changed.after.counts), note: "Suggested wording to ask for. Not legal advice, and the other side has not agreed to it." };
  }

  renderOutcome() {
    const box = $("outcome"); box.hidden = !(this.showChanges && this.changed);
    $("sheet").classList.toggle("is-changed", !box.hidden);
    if (box.hidden) return;
    const b = this.report, a = this.changed.after, cost = (r) => (r.exit && r.exit.amount !== null ? usd(r.exit.amount) : "none");
    const cell = (label, x, y) => el("div", {}, el("dt", {}, label), el("dd", {}, el("s", {}, String(x)), " ", el("strong", {}, String(y))));
    box.replaceChildren(el("p", {}, "If they accept this wording, the same check would say:"), el("dl", {}, cell("Laws against a term", b.counts.red, a.counts.red), cell("Red flags", b.counts.yellow, a.counts.yellow), cell("Highest exit charge", cost(b), cost(a))), el("p", { class: "small" }, "This is wording to ask for. It is not legal advice, and a lawyer should read the final contract."));
  }

  focusClause({ clause }) {
    const node = $(`clause-${clause}`); if (!node) return { ok: false, field: "clause", reason: `There is no clause with id ${clause}.` };
    if ($("only-marked").checked && !node.classList.contains("is-marked")) { $("only-marked").checked = false; $("sheet").classList.remove("marked-only"); }
    for (const n of document.querySelectorAll(".clause.is-focus")) n.classList.remove("is-focus");
    node.classList.add("is-focus", "is-seen"); node.scrollIntoView({ block: "center", behavior: this.motion() });
    return { ok: true, shown: this.where(this.report.clauses[clause - 1]) };
  }

  compareStates({ signDate = this.facts.signDate } = {}) {
    if (!this.text) return { ok: false, reason: "There is no contract on the page yet." };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(signDate)) return { ok: false, field: "signDate", reason: "Give the date as YYYY-MM-DD." };
    const words = { against: "A law is written against this exit charge", limits: "Allowed only with conditions", outside: "The state's law does not cover this signing date", unchecked: "Not checked, which does not mean allowed", none: "No exit charge found" };
    return { question: "Is there a state law against the exit charge in this contract?", signDate, states: stateTracks(this.text, this.facts).map((t) => ({ state: t.name, answer: words[exitAnswer(this.text, { ...this.facts, state: t.state, signDate })], changesOn: t.segments.slice(1).map((s) => ({ date: s.from, then: words[s.answer] })) })), limits: "Pattern check, not legal advice." };
  }

  listen() {
    const s = speechSynthesis; const b = $("listen"); if (s.speaking) { s.cancel(); b.textContent = "Listen to the main risks"; return; }
    const top = this.report.findings.filter((f) => f.level === "red" || f.level === "yellow").slice(0, 5); const words = top.length ? top.map((f) => `${f.where}. ${f.title}. ${f.why}`).join(" ") : "We found no red flags. That does not prove the contract is safe.";
    const u = new SpeechSynthesisUtterance(words); u.lang = "en-US"; u.rate = 0.95; u.onend = u.onerror = () => { b.textContent = "Listen to the main risks"; }; b.textContent = "Stop reading"; s.speak(u);
  }

  // ---- two offers
  keepOffer() {
    if (!this.text) return;
    this.offerA = { exit: this.report.exit, counts: plain(this.report.counts), name: this.offerName() }; this.renderExit();
  }
  offerName() { const m = this.text.match(/\bbetween ([A-Z][\w&'’.-]*(?: [A-Z][\w&'’.-]*){0,4})/); return m ? m[1] : "This contract"; }
  renderOffers() {
    const a = this.offerA; $("drop-offer").hidden = !a; $("keep-offer").hidden = Boolean(a) || !this.text; $("second-example").hidden = Boolean(a) && !this.isSample;
    if (!a || !this.text) { $("offers-table").replaceChildren(); return; }
    const b = { exit: this.report.exit, counts: this.report.counts, name: this.offerName() }; const money = (x, m) => { const v = x && costAt(x, m); return !x ? "$0" : v === null || v === undefined ? "Not clear" : usd(v); };
    const rows = [["Leaving in the first month", (o) => money(o.exit, 0)], ["Leaving after 12 months", (o) => money(o.exit, 12)], ["Leaving after 24 months", (o) => money(o.exit, 24)], ["Commitment", (o) => (o.exit && o.exit.months ? `${o.exit.months} months` : "None found")], ["Losses with no limit", (o) => (o.exit && o.exit.uncapped ? "Yes" : "No")], ["Laws against a term", (o) => String(o.counts.red)], ["Red flags", (o) => String(o.counts.yellow)]];
    $("offers-table").replaceChildren(el("table", {}, el("thead", {}, el("tr", {}, el("th"), el("th", { scope: "col", class: "offer-a" }, `A. ${a.name}`), el("th", { scope: "col", class: "offer-b" }, `B. ${b.name}`))), el("tbody", {}, ...rows.map(([t, f]) => el("tr", {}, el("th", { scope: "row" }, t), el("td", {}, f(a)), el("td", {}, f(b)))))));
  }

  saveDates() {
    const items = deadlinesFor(this.path.path, today()); const url = URL.createObjectURL(new Blob([calendarFile(items)], { type: "text/calendar" })); const a = el("a", { href: url, download: "first-shift-dates.ics" }); a.click(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  // ---- cost of leaving
  renderExit() {
    this.renderOffers();
    const x = this.report.exit;
    const box = $("exit");
    if (!this.text) { box.replaceChildren(el("p", {}, "Check a contract to see this.")); return; }
    if (!x) { box.replaceChildren(el("p", {}, "We found no charge for leaving in this text. Check the attachments and any separate note you are asked to sign.")); return; }
    if (x.amount === null || !x.months) {
      box.replaceChildren(el("p", {}, x.amount === null ? "The contract charges you for leaving but gives no amount we could read. Ask for the figure in writing before you sign." : `The contract names ${usd(x.amount)}, but we could not read how long the commitment lasts. Ask for the last date in writing.`));
      return;
    }
    this.month = Math.min(this.month, x.months);
    const output = el("output", { class: "exit-number", htmlFor: "month" });
    const words = el("p", { class: "exit-words" });
    const slider = el("input", { type: "range", id: "month", min: 0, max: x.months, step: 1, value: this.month });
    const chart = el("div", { class: "exit-chart" });
    const update = () => {
      this.month = Number(slider.value);
      const cost = costAt(x, this.month);
      output.textContent = usd(cost);
      words.textContent = this.month >= x.months ? "The commitment is over." : `if you leave ${this.month === 0 ? "in the first month" : `after ${this.month} ${this.month === 1 ? "month" : "months"}`}, as the contract is written${x.uncapped ? ", plus losses it does not limit" : ""}.`;
      slider.setAttribute("aria-valuetext", `${this.month} months, ${usd(cost)}`);
      chart.replaceChildren(this.exitChart(x));
    };
    slider.addEventListener("input", () => { chart.classList.add("is-drawn"); update(); });
    const red = this.report.findings.find((f) => f.rule === "exit_fee" && f.level === "red");
    const bar = red && red.laws.find((l) => l.verdict === "bars");
    box.replaceChildren(
      el("div", { class: "exit-read" }, output, words, el("label", { htmlFor: "month" }, "Months worked before you leave"), slider,
        bar ? el("p", { class: "exit-law" }, `${bar.law}: ${bar.text}`) : el("p", { class: "exit-law" }, "The amount on paper is not always the amount a court would allow. Get advice before you pay.")),
      chart,
      el("p", { class: "small" }, `Read from the contract: ${x.commitmentText || "the yearly amounts"}, ${x.tiers ? "a different amount each year" : x.prorated ? "shrinking each month" : "the same amount until the end"}.${x.estimatedMonths ? " Hours were turned into months at 36 paid hours a week." : ""}`));
    update();
  }

  exitChart(x) {
    const W = 720, H = 240, L = 76, R = 16, T = 16, B = 34;
    const other = this.offerA && this.offerA.exit && this.offerA.exit.months && this.offerA.exit.amount !== null ? this.offerA.exit : null;
    const span = Math.max(x.months, other ? other.months : 0), top = Math.max(x.amount, other ? other.amount : 0);
    const px = (m) => L + (m / span) * (W - L - R);
    const py = (v) => T + (1 - v / top) * (H - T - B);
    const NS = "http://www.w3.org/2000/svg";
    const s = (tag, attrs, text) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); if (text) n.textContent = text; return n; };
    const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `Cost of leaving, from ${usd(x.amount)} at the start to $0 after ${x.months} months` });
    const trace = (o) => { let d = ""; for (let m = 0; m < o.months; m += 1) { const y = py(costAt(o, m)), y2 = o.prorated ? py(costAt(o, m + 1) ?? 0) : y; d += `${m ? "L" : "M"}${px(m).toFixed(1)},${y.toFixed(1)} L${px(m + 1).toFixed(1)},${y2.toFixed(1)} `; } return `${d}L${px(o.months).toFixed(1)},${py(0).toFixed(1)}`; };
    const line = trace(x);
    for (const part of [1, 0.5]) { svg.append(s("line", { x1: L, x2: W - R, y1: py(top * part), y2: py(top * part), class: "grid" }), s("text", { x: L - 8, y: py(top * part) + 5, "text-anchor": "end" }, usd(Math.round(top * part)))); }
    svg.append(s("path", { d: `${line} L${px(x.months)},${py(0)} L${L},${py(0)} Z`, class: "area" }), other ? s("path", { d: trace(other), class: "line-a" }) : s("g", {}), s("path", { d: line, class: "line", pathLength: 1 }), s("line", { x1: L, x2: W - R, y1: py(0), y2: py(0), class: "axis" }));
    const step = span > 30 ? 12 : span > 12 ? 6 : 3;
    for (let m = 0; m <= span; m += step) svg.append(s("text", { x: px(m), y: H - 10, "text-anchor": m === 0 ? "start" : m === span ? "end" : "middle" }, m === 0 ? "Start" : `${m} mo`));
    const cx = px(this.month), cy = py(costAt(x, this.month));
    svg.append(s("line", { x1: cx, x2: cx, y1: T, y2: py(0), class: "cursor" }), s("circle", { cx, cy, r: 7, class: "dot" }));
    return svg;
  }

  // ---- letter
  writeLetter({ noteIds = null } = {}) {
    if (!this.text) return { ok: false, reason: "There is no contract on the page yet." };
    const known = new Set([...this.report.findings.map((f) => f.id), ...this.report.missing.map((m) => m.id)]);
    const bad = (noteIds || []).filter((id) => !known.has(id));
    if (bad.length) return { ok: false, field: "noteIds", reason: `Unknown note ids: ${bad.join(", ")}.` };
    const letter = buildLetter(this.report, { include: noteIds && noteIds.length ? noteIds : null, extra: this.flags });
    if (!letter) return { ok: false, reason: "There is nothing to ask about." };
    this.letterEdited = false;
    $("letter-text").value = letter;
    return { ok: true, letter: redact(letter, this.names), note: "The letter is in the box under Questions to send before you sign. The page sent nothing." };
  }

  async copyLetter() {
    const box = $("letter-text");
    try { await navigator.clipboard.writeText(box.value); $("letter-message").textContent = "Copied. Paste it into your email."; } catch { box.focus(); box.select(); $("letter-message").textContent = "Your browser did not allow copying. The text is selected, so copy it by hand."; }
  }

  // ---- path
  showPath({ path = this.path.path, state = this.path.state }) {
    if (!["nurse", "doctor"].includes(path)) return { ok: false, field: "path", reason: "Choose nurse or doctor." };
    if (!NURSE_STATES[state]) return { ok: false, field: "state", reason: `We have license steps for ${Object.values(NURSE_STATES).map((s) => s.name).join(", ")} only.` };
    this.path.path = path; this.path.state = state;
    this.renderPath();
    return { ok: true, shown: { path, state: path === "nurse" ? NURSE_STATES[state].name : null } };
  }

  setDocument({ id, ready }) {
    const doc = getPath(this.path.path, this.path.state, today()).documents.find((d) => d.id === id);
    if (!doc) return { ok: false, field: "id", reason: "That document is not in the list shown on the page." };
    if (ready) this.ready.add(id); else this.ready.delete(id);
    this.renderDocs();
    return { ok: true, id, ready };
  }

  renderPath() {
    const model = getPath(this.path.path, this.path.state, today());
    for (const b of document.querySelectorAll("[data-path]")) b.setAttribute("aria-pressed", String(b.dataset.path === this.path.path));
    $("path-state").value = this.path.state;
    $("path-state-label").hidden = this.path.path === "doctor";
    $("steps").replaceChildren(...model.steps.map((s) => el("li", { id: s.id },
      el("h3", {}, s.title),
      el("p", {}, s.text, s.link ? " " : "", s.link ? el("a", { href: s.link }, "Go to the contract check") : ""),
      s.detail.length ? el("dl", {}, ...s.detail.map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, v)))) : null,
      el("p", { class: "small" }, s.need === "usual" ? "Usual order, not a legal step. " : "", "Sources: ", ...this.links(sourceList(s.sources))))));
    $("changes").replaceChildren(...CHANGES.filter((c) => c.who === "both" || c.who === this.path.path).map((c) => el("details", {}, el("summary", {}, c.title), el("p", {}, c.text), el("p", { class: "small" }, "Sources: ", ...this.links(sourceList(c.sources))))));
    this.renderDocs();
    this.renderCosts();
    $("dates").replaceChildren(...deadlinesFor(this.path.path, today()).map((d) => el("li", {}, el("time", { dateTime: d.date }, longDate(d.date)), el("span", {}, d.title, ". ", ...this.links(sourceList(d.sources))))));
    if (this.observe) this.observe([...$("steps").children]);
  }

  renderDocs() {
    const docs = getPath(this.path.path, this.path.state, today()).documents;
    $("docs").replaceChildren(...docs.map((d) => el("li", {}, el("label", {},
      el("input", { type: "checkbox", checked: this.ready.has(d.id), onchange: (e) => { const keep = d.id; this.setDocument({ id: keep, ready: e.target.checked }); document.querySelector(`[data-doc="${keep}"]`)?.focus(); }, "data-doc": d.id }),
      el("span", {}, el("strong", {}, d.title), el("span", { class: "doc-from" }, `${d.from === "You" ? "" : `${d.from}. `}${d.sends === "issuer" ? "They must send it directly." : "You provide it."}${d.note ? ` ${d.note}` : ""}`))))));
    $("docs-progress").textContent = `${docs.filter((d) => this.ready.has(d.id)).length} of ${docs.length} ready. The list clears when you close the tab.`;
  }

  renderCosts() {
    const model = getPath(this.path.path, this.path.state, today());
    const rows = model.costs.filter((c) => !c.optional || this.path.abroad);
    $("costs").replaceChildren(el("table", {}, el("tbody", {}, ...rows.map((c) => el("tr", {}, el("th", { scope: "row" }, c.label), el("td", {}, usd(c.amount))))), el("tfoot", {}, el("tr", {}, el("th", { scope: "row" }, "Listed here"), el("td", {}, usd(pathTotal(model, this.path.abroad)))))), el("p", { class: "small" }, `Not counted: ${model.notCounted}`));
  }
}

export { checkClause };
export class App { static page = new Page(); }
if (typeof document !== "undefined" && document.getElementById("sheet")) App.page.start();
