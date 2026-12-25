# First Shift

Live site: https://jamesmirusa.github.io/first-shift/

![The contract on film, with the terms marked by the law of New York](docs/2-contract-on-film.webp)

First Shift checks a U.S. nursing job contract before the nurse signs it. It is for nurses recruited from other countries, and it also shows nurses and doctors trained abroad the official path to a U.S. license.

It is not legal advice. It matches known patterns and links every law, fee and exam rule to its source.

## What it does

- Marks clauses that can trap a worker: exit fees, held passports, unpaid overtime, loser-pays disputes and others. Each note says what the law says for that state, signing date and visa, and gives one question to ask.
- Draws what leaving would cost, month by month, from the amounts in the contract.
- Shows seven states on one timeline. Drag the signing date, and every row, note and number on the page follows.
- Rewrites the marked terms in safer wording and runs the same check again on the result.
- Compares two offers in one chart and one table.
- Writes the questions to the recruiter. The visitor sends the letter.
- Saves the dates that matter to a calendar file, and reads the main risks aloud in browsers that have a voice.
- Shows the steps, documents, official fees and recent changes for a nursing license (New York, California, Texas, Florida, Illinois) and for ECFMG certification, USMLE and residency.

The check works without an AI key and without a server. The contract stays in the browser tab.

![Seven states on one timeline of signing dates](docs/4-seven-states.webp)

## The opening film

Scrolling moves a camera through one night shift, from the contract under a desk lamp to the morning. `film/` holds frames rendered with Blender Cycles from a 3D scene made for this site. Nothing in it is stock footage or a generated picture. `js/film.js` blends the frames in WebGL and grades them with slope, offset and power, the color model that film graders use. The marks on the filmed page follow the paper with camera tracking data, and take their colors from the live check. With reduced motion turned on, the page shows one still frame.

## The agents

`first_shift.hocon` is the source of the network. `front_desk` talks with the visitor and calls three specialists.

| Agent | Job | Site actions |
| --- | --- | --- |
| `front_desk` | Talks with the visitor, in their language | `get_contract_report`, `set_situation`, `erase_contract` |
| `contract_reader` | Explains the notes and looks for problems the rules missed | `get_contract_report`, `flag_clause`, `check_contract_clause`, `compare_states`, `focus_clause` |
| `path_guide` | Exams, documents, fees and visas | `get_license_path`, `show_path`, `set_document_ready` |
| `letter_writer` | The letter to the recruiter | `get_contract_report`, `show_safer_wording`, `write_letter` |

Three rules keep the model honest:

1. The laws, amounts and notes come from code in `js/`, not from the model.
2. A note from an agent is added only if its quote is word for word in the clause. The page labels it as the AI's own.
3. Erasing the contract opens a dialog, and only the visitor can confirm it.

The page hides names, emails, phone numbers and ID numbers that it recognizes before any text goes to a model. The visitor can open the exact text the AI may read.

## Other sites can use it

- Any agent site can call the network at `<site>/first_shift`.
- The bridge shares two reads with every origin: `check_contract_clause` and `get_license_path`. They see only what the caller sends, never a contract on the page.
- `open-data/contract-rules.json` and `open-data/license-paths.json` hold the rules and paths as plain JSON.

## Run and test

```
node <agentify-website skill>/scripts/serve_site.mjs . --port 8091
node --test tests/*.test.mjs
node tools/build-open-data.mjs
node <agentify-website skill>/scripts/build_network.mjs first_shift.hocon --manifest agent-manifest.json
```

It is a static site. `runtime/` is the unchanged runtime from [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web).

## Limits

- State laws on exit charges are checked for New York, California and Connecticut, plus one Colorado rule on training costs. For other states the page says that it has not checked.
- The safer wording is a request to the employer. No lawyer has reviewed it.
- It reads English contracts. It cannot read a scanned PDF.
- Sources were last read on December 24, 2026. Laws and fees change.

## License

Apache License 2.0. `vendor/` holds PDF.js (Apache 2.0). `fonts/` holds Atkinson Hyperlegible Next and Source Serif 4 (SIL Open Font License).
