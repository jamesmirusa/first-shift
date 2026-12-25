// Writes the visitor's questions to the recruiter from the findings. Nothing is sent.
import { LEVELS } from "./rules.js";
const listPlaces = (places) => {
  if (places.length === 1) return places[0];
  const all = places.every((w) => w.startsWith("Clause ")) ? places.map((w) => w.slice(7)) : places;
  return `${all === places ? "" : "Clauses "}${all.slice(0, -1).join(", ")} and ${all.at(-1)}`;
};

export function buildLetter(report, { include = null, extra = [], wording = null } = {}) {
  const picked = report.findings
    .filter((f) => f.ask && f.level !== "good" && (!include || include.includes(f.id)))
    .sort((a, b) => LEVELS[a.level].order - LEVELS[b.level].order || a.clause - b.clause);
  // The same question about several clauses is asked once.
  const points = [];
  for (const f of picked) {
    const same = points.find((p) => p.title === f.title && p.ask === f.ask);
    if (same) { if (!same.places.includes(f.where)) same.places.push(f.where); } else points.push({ title: f.title, places: [f.where], ask: f.ask });
  }
  for (const p of points) p.about = `${listPlaces(p.places)}, ${p.title.charAt(0).toLowerCase()}${p.title.slice(1)}`;
  for (const m of report.missing) if (!include || include.includes(m.id)) points.push({ about: `Not stated: ${m.title.charAt(0).toLowerCase()}${m.title.slice(1)}`, ask: m.ask });
  const swaps = (wording || []).filter((c) => !include || c.ids.some((id) => include.includes(id)));
  for (const x of extra) points.push({ about: x.where, ask: x.question });
  if (!points.length) return "";
  return [
    "Hello,",
    "Thank you for the offer. Before I sign, I need clear written answers to the points below. Please reply by email and send me a corrected contract where a term changes.",
    ...points.map((p, i) => `${i + 1}. ${p.about}.\n${p.ask}`),
    ...(swaps.length ? [`This is the wording I am asking for:\n${swaps.map((c) => `${c.where}: ${c.after}`).join("\n")}`] : []),
    "I will also have the contract reviewed before I sign it. Please confirm that the offer stays open while I do that.",
    "Kind regards,",
  ].join("\n\n");
}
