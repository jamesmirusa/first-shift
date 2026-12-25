// Registers this page's operations with the agent runtime. Each one calls the same method
// as the page's own controls. The rules stay in js/, not here.
import { App } from "./js/app.js";
import { STATES, VISAS, WORK } from "./js/law.js";
import { NURSE_STATES, getPath } from "./js/paths.js";
import { SharedReads } from "./js/shared-reads.js";

const page = () => App.page;

export function registerActions(actions) {
  actions.register({
    name: "get_contract_report", effect: "read",
    description: "Read the marked-up contract on this page: the visitor's situation, every note with its clause, evidence, law, sources and question to ask, what is not stated, and what leaving would cost. Notes name laws by number from the laws list. Personal details are hidden. Pass clause ids in clauses to read the full text of up to 8 clauses. Call it before answering about the contract, and again each turn.",
    inputSchema: { type: "object", additionalProperties: false, properties: { detail: { type: "string", enum: ["full", "summary"], description: "summary gives only the version, counts and titles." }, clauses: { type: "array", maxItems: 8, items: { type: "integer", minimum: 1, maximum: 500 }, description: "Clause ids from clauseIndex whose full text you need." } } },
    execute: (args) => page().reportForAi(args || {}),
  });
  actions.register({
    name: "set_situation", effect: "write",
    description: "Change the visitor's situation in the form and check the contract again. Call it only with facts the visitor gave. Returns the new counts.",
    inputSchema: { type: "object", additionalProperties: false, properties: {
      state: { type: "string", enum: Object.keys(STATES), description: "State where the visitor will work." },
      signDate: { type: "string", format: "date", description: "Signing date, YYYY-MM-DD." },
      visa: { type: "string", enum: Object.keys(VISAS), description: "eb3 is the immigrant visa, green card." },
      work: { type: "string", enum: Object.keys(WORK) },
      employer: { type: "string", enum: ["private", "public"] },
    } },
    execute: (args) => (Object.keys(args || {}).length ? page().setFacts(args) : { ok: false, reason: "Give at least one fact to change." }),
  });
  actions.register({
    name: "flag_clause", effect: "write",
    description: "Add your own note beside a clause when you see a problem the page's rules missed. The page keeps it only if quote is word for word in that clause. Read the clause text first with website_get_contract_report. Do not repeat a note that is already there.",
    inputSchema: { type: "object", additionalProperties: false, required: ["clause", "quote", "concern", "question"], properties: {
      clause: { type: "integer", minimum: 1, maximum: 500, description: "Clause id from clauseIndex." },
      quote: { type: "string", minLength: 1, maxLength: 400, description: "Exact words from that clause." },
      concern: { type: "string", minLength: 1, maxLength: 140, description: "The problem in one short plain sentence. Never say a term is illegal." },
      question: { type: "string", minLength: 1, maxLength: 240, description: "The question the visitor should ask, in English." },
    } },
    execute: (args) => page().flagClause(args),
  });
  actions.register({
    name: "focus_clause", effect: "write",
    description: "Scroll the page to one clause and mark it, so the visitor sees what you talk about. Use it once, for the clause that matters most in your answer.",
    inputSchema: { type: "object", additionalProperties: false, required: ["clause"], properties: { clause: { type: "integer", minimum: 1, maximum: 500, description: "Clause id from clauseIndex." } } },
    execute: (args) => page().focusClause(args),
  });
  actions.register({
    name: "compare_states", effect: "read",
    description: "Compare seven states for the exit charge in the contract on this page: is there a law against it on a signing date, and on which day the answer changes. Call it when the visitor asks where or when to sign.",
    inputSchema: { type: "object", additionalProperties: false, properties: { signDate: { type: "string", format: "date", description: "YYYY-MM-DD. The date in the form if left out." } } },
    execute: (args) => page().compareStates(args || {}),
  });
  actions.register({
    name: "show_safer_wording", effect: "write",
    description: "Show the contract on the page with safer wording in place of the marked terms, or return to the text as written. Returns the wording to ask for and what the same check says after it.",
    inputSchema: { type: "object", additionalProperties: false, required: ["show"], properties: { show: { type: "boolean" } } },
    execute: (args) => page().setChanges(args.show),
  });
  actions.register({
    name: "write_letter", effect: "write",
    description: "Write the letter of questions to the recruiter into the page's letter box, from the notes. Call it when the visitor asks for the letter. Leave out noteIds to include every point, or pass note ids from website_get_contract_report to choose. It replaces what is in the box. Nothing is sent.",
    inputSchema: { type: "object", additionalProperties: false, properties: { noteIds: { type: "array", maxItems: 40, items: { type: "string", maxLength: 60 } } } },
    execute: (args) => page().writeLetter(args || {}),
  });
  actions.register({
    name: "erase_contract", effect: "irreversible",
    description: "Erase the contract, its notes and the letter from this page. Call it only when the visitor asks. First call website_get_contract_report in the same turn for the version. The browser asks the visitor to confirm.",
    inputSchema: { type: "object", additionalProperties: false, required: ["expectedVersion"], properties: { expectedVersion: { type: "integer", minimum: 0, description: "version from website_get_contract_report in this turn." } } },
    execute: (args) => page().eraseContract(args),
  });
  actions.register({
    name: "show_path", effect: "write",
    description: "Show the nurse or doctor license path on the page, for one state for nurses. Call it when the visitor wants to see a path.",
    inputSchema: { type: "object", additionalProperties: false, properties: { path: { type: "string", enum: ["nurse", "doctor"] }, state: { type: "string", enum: Object.keys(NURSE_STATES), description: "Nurses only." } } },
    execute: (args) => page().showPath(args || {}),
  });
  actions.register({
    name: "set_document_ready", effect: "write",
    description: "Tick or untick a document in the list shown on the page, when the visitor says they have it or not. ids come from website_get_license_path for the path that is shown.",
    inputSchema: { type: "object", additionalProperties: false, required: ["id", "ready"], properties: { id: { type: "string", enum: [...getPath("nurse", "NY", "2026-12-24").documents, ...getPath("doctor", null, "2026-12-24").documents].map((d) => d.id) }, ready: { type: "boolean" } } },
    execute: (args) => page().setDocument(args),
  });
  for (const definition of SharedReads.definitions()) actions.register(definition);
}
