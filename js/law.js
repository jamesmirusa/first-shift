// What the law says about an exit charge or a sponsorship cost, given the state, the
// signing date and the visa. Pure functions: no page, no model.
export const DATES = { nyStart: "2026-12-19", ctStart: "2026-10-01", caStart: "2027-01-01" };

export const STATES = {
  NY: "New York", CA: "California", CT: "Connecticut", CO: "Colorado", TX: "Texas", FL: "Florida", IL: "Illinois", OTHER: "Another state", UNKNOWN: "Not sure yet",
};
export const VISAS = {
  eb3: "Immigrant visa, green card (EB-3)", h1b: "H-1B", tn: "TN (Canada or Mexico)", unknown: "Not sure",
};
export const WORK = { employee: "Employee", contractor: "Independent contractor", unknown: "Not sure" };

// verdict: "bars" (the law is written against this term), "limits" (allowed only under
// conditions), "not_covered" (the law exists but not for this contract), "info".
export function exitFeeLaw(kind, facts) {
  const { state, signDate, visa, work } = facts;
  const out = [];
  const contractor = work === "contractor";
  if (state === "NY") {
    if (signDate < DATES.nyStart) {
      out.push({ law: "New York, Trapped at Work Act", verdict: "not_covered", text: "This law covers agreements made or changed on or after December 19, 2026. Yours is dated earlier, so it applies only if the terms are amended. Other New York law may still help you.", sources: ["ny-taw"] });
    } else if (contractor) {
      out.push({ law: "New York, Trapped at Work Act", verdict: "info", text: "This law speaks of employees. If you are truly an independent contractor it may not cover you, but many people called contractors are employees by law. Get advice.", sources: ["ny-1052"] });
    } else if (kind === "bonus") {
      out.push({ law: "New York, Trapped at Work Act", verdict: "limits", text: "Paying back a sign-on bonus or relocation money can be allowed if you resign. It is not allowed if you are let go for a reason other than misconduct, or if the job was misrepresented.", sources: ["ny-1052", "ny-taw"] });
    } else if (kind === "training") {
      out.push({ law: "New York, Trapped at Work Act", verdict: "limits", text: "Only the cost of a credential you can take to another employer may be charged back, in a separate written contract, with a fixed amount that shrinks over time, and not if you are let go without misconduct. Orientation and employer-specific training do not qualify.", sources: ["ny-1052", "ny-taw"] });
    } else {
      out.push({ law: "New York, Trapped at Work Act", verdict: "bars", text: `An employer may not require you, as a condition of the job, to agree to pay if you leave before a set time. Such a promise is void and the rest of the contract stays valid.${kind === "immigration" ? " The Labor Department's page does not discuss visa costs by name, so ask about that point." : ""}`, sources: ["ny-taw", "ny-1052"] });
    }
  }
  if (state === "CA") {
    if (signDate < DATES.caStart) {
      out.push({ law: "California, AB 692 as amended by AB 1697", verdict: "not_covered", text: "The new ban covers contracts made on or after January 1, 2027. A contract signed before that day is outside it, so the signing date matters. Other California law may still apply.", sources: ["ca-1697"] });
    } else if (kind === "bonus" || kind === "training") {
      out.push({ law: "California, AB 692 as amended by AB 1697", verdict: "limits", text: "Repayment of a sign-on type bonus or of a transferable credential is allowed only under strict conditions, such as a separate agreement and an amount that shrinks over time.", sources: ["ca-1697"] });
    } else {
      out.push({ law: "California, AB 692 as amended by AB 1697", verdict: "bars", text: "A contract may not charge a worker a fee, penalty or cost because the job ends. The law names quit fees, replacement costs, visa costs, liquidated damages and lost profit.", sources: ["ca-1697"] });
    }
  }
  if (state === "CT") {
    if (signDate < DATES.ctStart) {
      out.push({ law: "Connecticut, employment promissory notes", verdict: "not_covered", text: "The wider rule covers notes signed on or after October 1, 2026. An older rule covered larger employers only. Get advice on an older note.", sources: ["ct-12"] });
    } else if (contractor) {
      out.push({ law: "Connecticut, employment promissory notes", verdict: "info", text: "We have not confirmed how this rule treats independent contractors. Get advice.", sources: ["ct-12"] });
    } else if (visa === "h1b" && kind === "immigration") {
      out.push({ law: "Connecticut, employment promissory notes", verdict: "limits", text: "Connecticut makes an exception for repaying an H-1B visa fee the employer paid. Federal H-1B rules below still limit it.", sources: ["ct-122"] });
    } else {
      out.push({ law: "Connecticut, employment promissory notes", verdict: "bars", text: "An employer may not require, as a condition of the job, an agreement to pay the employer if you leave before a stated time. Such a note is void. Money advanced to you is an exception.", sources: ["ct-12"] });
    }
  }
  if (state === "CO" && kind === "training") {
    out.push({ law: "Colorado, C.R.S. 8-2-113", verdict: "limits", text: "Only reasonable costs of training that differs from normal on-the-job training may be recovered, and the amount must shrink month by month over two years.", sources: ["co-8-2-113"] });
  }
  if (visa === "h1b") {
    out.push({ law: "Federal H-1B rule", verdict: "bars", text: "An H-1B employer may not make you pay a penalty for leaving before an agreed date. It may ask only for genuine liquidated damages, a fair estimate of real harm fixed at the start. State law decides which one a term is.", sources: ["cfr-655-731", "dol-62h"] });
  }
  if (!["NY", "CA", "CT"].includes(state) && !(state === "CO" && kind === "training")) {
    out.push({ law: STATES[state] && !["OTHER", "UNKNOWN"].includes(state) ? STATES[state] : "Your state", verdict: "info", text: state === "UNKNOWN" ? "Choose the state where you will work. In some states the answer changes completely." : "We have not checked this state's law on exit charges. That does not mean the term is allowed.", sources: [] });
  }
  if (kind === "fee" || kind === "immigration") {
    out.push({ law: "What courts have said", verdict: "info", text: "In 2019 a federal court in New York ruled that a clause charging nurses up to $25,000 for leaving early was an unenforceable penalty, and an appeals court agreed in 2020. The same judge also found a violation of the federal anti-trafficking law. That second finding was vacated in 2022 as part of a settlement.", sources: ["paguirigan-2019", "paguirigan-2020", "paguirigan-2022"] });
  }
  return out;
}

export function sponsorshipLaw(facts) {
  if (facts.visa === "h1b") {
    return [{ law: "Federal H-1B rule", verdict: "bars", text: "An H-1B worker can never be required to pay the petition's training or fraud-prevention fees. The employer's own lawyer and filing costs may not cut your pay below the required wage.", sources: ["dol-62h", "cfr-655-731"] }];
  }
  if (facts.visa === "tn") {
    return [{ law: "TN status", verdict: "info", text: "We have not checked a payment rule for TN jobs. Ask for each cost in writing.", sources: [] }];
  }
  return [{ law: "Federal green card rule, 20 CFR 656.12", verdict: facts.visa === "eb3" ? "bars" : "info", text: "For a green card job, the employer may not seek or take payment from you for getting the labor certification, including its own lawyer and recruiting costs. The Labor Department says this covers Schedule A, the route used for nurses. We could not confirm that it covers later steps, such as the I-140 petition, exam or travel costs.", sources: ["cfr-656-12", "dol-656-faq"] }];
}
