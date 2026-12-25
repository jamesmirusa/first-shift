// The same contract in every state we checked, along the signing date. Each track is a state,
// each segment is a span of dates with one answer. The answers come from the engine, not from
// a table, so they follow the visitor's own contract, visa and type of job.
import { checkContract } from "./engine.js";
import { DATES, STATES } from "./law.js";

export const TRACKS = ["NY", "CA", "CT", "CO", "TX", "FL", "IL"];
export const RANGE = { from: "2026-09-01", to: "2027-03-31" };
const DAY = 86400000;
export const toDay = (iso) => Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${RANGE.from}T00:00:00Z`)) / DAY);
export const fromDay = (n) => new Date(Date.parse(`${RANGE.from}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
export const SPAN = toDay(RANGE.to);

// "against": a law is written against an exit charge in this contract. "limits": allowed under
// conditions. "outside": the state has such a law, but not for this date. "unchecked": we did
// not check the state. "none": no exit charge found.
export function exitAnswer(text, facts) {
  const notes = checkContract(text, facts).findings.filter((f) => f.rule === "exit_fee" && f.level !== "good");
  if (!notes.length) return "none";
  const verdicts = new Set(notes.flatMap((f) => f.laws.filter((l) => !/^Federal/.test(l.law)).map((l) => l.verdict)));
  if (verdicts.has("bars")) return "against";
  if (verdicts.has("limits")) return "limits";
  if (verdicts.has("not_covered")) return "outside";
  return "unchecked";
}

export function stateTracks(text, facts) {
  const cuts = [...new Set([RANGE.from, ...Object.values(DATES)])].filter((d) => d >= RANGE.from && d <= RANGE.to).sort();
  return TRACKS.map((state) => {
    const segments = [];
    cuts.forEach((from, i) => {
      const answer = exitAnswer(text, { ...facts, state, signDate: from });
      const last = segments[segments.length - 1];
      const to = cuts[i + 1] || RANGE.to;
      if (last && last.answer === answer) last.to = to; else segments.push({ from, to, answer });
    });
    return { state, name: STATES[state], segments };
  });
}

// Known official dates a visitor can put in a calendar.
export const DEADLINES = [
  { id: "nclex-fee", who: "nurse", date: "2027-01-31", title: "Last day of the $200 NCLEX registration fee", note: "From February 1, 2027 the U.S. registration fee is $350.", sources: ["nclex-fee-change"] },
  { id: "ny-law", who: "both", date: "2026-12-19", title: "New York's Trapped at Work Act starts", note: "It covers agreements made or changed from this day.", sources: ["ny-taw"] },
  { id: "ca-law", who: "both", date: "2027-01-01", title: "California's ban on exit charges starts", note: "It covers contracts made from this day.", sources: ["ca-1697"] },
  { id: "match-reg", who: "doctor", date: "2027-01-29", title: "Standard registration for the 2027 Match ends", note: "Check the time on the official calendar.", sources: ["nrmp-dates"] },
  { id: "pathway", who: "doctor", date: "2027-01-31", title: "ECFMG Pathway applications and OET scores due", note: "For the 2027 Match.", sources: ["ecfmg-pathways"] },
  { id: "rank", who: "doctor", date: "2027-03-03", title: "Rank order lists due, 9 pm Eastern", note: "For the 2027 Match.", sources: ["nrmp-dates"] },
  { id: "match-day", who: "doctor", date: "2027-03-19", title: "Match Day", note: "Results of the 2027 Match.", sources: ["nrmp-dates"] },
];
export function deadlinesFor(path, today) { return DEADLINES.filter((d) => (d.who === "both" || d.who === path) && d.date >= today).sort((a, b) => a.date.localeCompare(b.date)); }

export function calendarFile(items) {
  const esc = (s) => s.replace(/([\\;,])/g, "\\$1");
  const next = (iso) => new Date(Date.parse(`${iso}T00:00:00Z`) + DAY).toISOString().slice(0, 10).replaceAll("-", "");
  const events = items.map((d) => ["BEGIN:VEVENT", `UID:${d.id}@first-shift`, "DTSTAMP:20261225T000000Z", `DTSTART;VALUE=DATE:${d.date.replaceAll("-", "")}`, `DTEND;VALUE=DATE:${next(d.date)}`, `SUMMARY:${esc(d.title)}`, `DESCRIPTION:${esc(d.note)}`, "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-P7D", `DESCRIPTION:${esc(d.title)}`, "END:VALARM", "END:VEVENT"].join("\r\n"));
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//First Shift//Deadlines//EN", ...events, "END:VCALENDAR", ""].join("\r\n");
}
