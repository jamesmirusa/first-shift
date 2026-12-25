// Hides personal details before any contract text can reach an AI model. It is a filter,
// not a guarantee, so the page shows the visitor exactly what the model can read.
const RULES = [
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[email]"],
  [/\b\d{3}-\d{2}-\d{4}\b/g, "[ID number]"],
  [/(?:\+\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g, "[phone]"],
  [/\+\d[\d\s().-]{7,}\d/g, "[phone]"],
  [/\b[A-Z]{1,2}\d{6,9}[A-Z]?\b/g, "[ID number]"],
  [/\b(?:born|date of birth|DOB)[:\s]+[\w ,/.-]{6,20}\d{2,4}/gi, "[date of birth]"],
  [/\b\d{1,5}\s+(?:[A-Z][\w'.-]*\s+){1,4}(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln|Way|Broadway|Court|Ct)\b\.?/g, "[address]"],
  [/\b(Mr|Ms|Mrs|Miss|Mx|Dr)\.?\s+[A-Z][\w'’-]+(?:\s+[A-Z][\w'’-]+){0,2}/g, "[name]"],
];

// Names the contract itself defines, such as: Maria Santos ("Nurse").
export function definedNames(text) {
  const names = new Set();
  for (const m of String(text).matchAll(/([A-Z][\w'’-]+(?:\s+(?:[A-Z]\.|[A-Z][\w'’-]+)){1,3}),?\s*\(\s*(?:the\s+|hereinafter\s+)*["“']?(?:Nurse|Employee|Worker|Candidate|Beneficiary|You|Associate|Contractor)\b/g)) names.add(m[1].trim());
  for (const m of String(text).matchAll(/\b(?:Nurse|Employee|Candidate|Name)(?: Name)?:\s*([A-Z][\w'’-]+(?:\s+[A-Z][\w'’.-]+){1,3})/g)) names.add(m[1].trim());
  return [...names];
}

export function redact(text, names = []) {
  let out = String(text ?? "");
  for (const name of names) {
    if (!name || name.length < 3) continue;
    for (const part of [name, ...name.split(/\s+/).filter((p) => p.length > 2)]) {
      out = out.replace(new RegExp(`\\b${part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "g"), "[name]");
    }
  }
  for (const [pattern, label] of RULES) out = out.replace(pattern, label);
  return out.replace(/(?:\[name\]\s*){2,}/g, "[name] ").trim();
}
