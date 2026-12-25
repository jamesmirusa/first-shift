// The licence and visa paths, as data. Every step names its sources.
// need: "required" by a law, board or exam body, or "usual" for the normal order.
export const NURSE_STATES = {
  NY: {
    name: "New York", fee: 143, feeNote: "License and first registration",
    education: "TruMerit verifies your nursing education for the state, or your school sends Form 2F and the transcript directly. Foreign licenses go on Form 3F.",
    english: "The state's page names no general English test for the license. The visa certificate has its own English rule.",
    ssn: "Not required. If you have a Social Security number you must give it.",
    extra: "State-approved courses in infection control and in child abuse identification and reporting.",
    evaluation: { label: "TruMerit verification for New York", amount: 425 },
    sources: ["ny-rn", "ny-rn-faq", "tm-cvs"],
  },
  CA: {
    name: "California", fee: 750, feeNote: "Exam application for international graduates",
    education: "The Board reviews your records itself. They must come from the school, with a certified English translation. Theory and clinical practice in each subject must have been taken together, so check this before you pay.",
    english: "The Board asks for TOEFL if your program was not taught in English. The scores on its page use the old TOEFL scale, so ask the Board which scores it accepts now.",
    ssn: "A Social Security number or ITIN is needed. The Board does not process an application without one.",
    extra: "Fingerprints.",
    evaluation: null,
    sources: ["ca-rn", "ca-rn-faq"],
  },
  TX: {
    name: "Texas", fee: 75, feeNote: "Exam application, state law exam included. The page shows no separate fee for international graduates",
    education: "A full education report from an approved service: TruMerit, ERES, Josef Silny or The Evaluation Company.",
    english: "Needed if your program was not in English. IELTS 6.5 with 7 in speaking, or TOEFL iBT 4.5 with 4.5 in speaking and 3.5 in the rest, or OET, PTE or MET at the listed scores.",
    ssn: "Not a barrier. There is a separate fingerprint route for people without one.",
    extra: "The Nursing Jurisprudence Exam and a fingerprint check. You must have practiced as a nurse, or graduated, in the last four years.",
    evaluation: { label: "TruMerit CES professional report", amount: 485 },
    sources: ["tx-rn", "tx-english", "tx-ces", "tx-fees", "tx-ssn", "tm-ces"],
  },
  FL: {
    name: "Florida", fee: 110, feeNote: "Exam application",
    education: "A full review by an agency on the Board's list, such as TruMerit, ERES or Josef Silny.",
    english: "Needed if textbooks and teaching were not in English. IELTS 6.5 with 7.0 in speaking, OET 300, or TOEFL 4.5 on the new scale, among others.",
    ssn: "Not needed to apply or take the exam. Needed before the license is issued.",
    extra: "Livescan fingerprints. After three failed attempts in a row, a remedial course.",
    evaluation: { label: "TruMerit CES professional report", amount: 485 },
    sources: ["fl-rn", "fl-app", "fl-edu", "tm-ces"],
  },
  IL: {
    name: "Illinois", fee: 107, feeNote: "Exam application. The license fee is separate, listed as $50",
    education: "An evaluation from TruMerit, ERES, Josef Silny, The Evaluation Company or IEE. Applications go through Continental Testing Services.",
    english: "Needed if English is not your first language. Two official pages list different scores, so confirm them with Continental Testing Services first.",
    ssn: "Without one, you file the state's affidavit.",
    extra: "Fingerprints taken within 60 days before you apply. You have three years to finish the application.",
    evaluation: { label: "TruMerit CES professional report", amount: 485 },
    sources: ["il-cts", "il-app", "il-fee", "tm-ces"],
  },
};

export const nclexFee = (today) => (today >= "2027-02-01" ? 350 : 200);

export function nursePath(stateCode, today) {
  const st = NURSE_STATES[stateCode] || NURSE_STATES.NY;
  const fee = nclexFee(today);
  const steps = [
    { id: "n-state", title: "Choose the state first", need: "required", text: `Each state board sets its own rules for the exam and the license. You are looking at ${st.name}.`, detail: [["Education check", st.education], ["English", st.english], ["Social Security number", st.ssn], ["Also asked", st.extra]], sources: [...st.sources, "nclex-faq"] },
    { id: "n-apply", title: `Apply to ${st.name}`, need: "required", text: "Send the application and have your school and every licensing authority send your records directly. Records you carry yourself are usually not accepted.", detail: [["State fee", `$${st.fee}. ${st.feeNote}.`]], sources: st.sources },
    { id: "n-register", title: "Register for the NCLEX-RN", need: "required", text: today >= "2027-02-01" ? "The U.S. registration fee is $350." : "The U.S. registration fee is $200 if you register before February 1, 2027, and $350 from that day. The registration day decides, not the exam day.", detail: [["Taking it abroad", "Adds a $150 international scheduling fee, plus VAT in some countries. Test centers include India, the Philippines, the UK, Mexico and Türkiye."], ["To book a seat", "You need the Authorization to Test email, which follows the board's approval."], ["If you do not pass", "At least 45 days between attempts. Some states are stricter."]], sources: ["nclex-fees", "nclex-fee-change", "nclex-faq", "nclex-bulletin", "nclex-centers"] },
    { id: "n-exam", title: "Take the exam and get the license", need: "required", text: "Bring your passport. First and last name must match your registration. The current test plan runs from April 1, 2026 to March 31, 2029.", detail: [], sources: ["nclex-bulletin", "nclex-plan"] },
    { id: "n-offer", title: "Check the job contract before you sign", need: "usual", text: "Run the offer through the contract check on this page. A long commitment with a large exit charge is easier to refuse now than later.", detail: [], sources: ["nyag-acs"], link: "#check" },
    { id: "n-petition", title: "The employer files the immigrant petition", need: "required", text: "Nursing is on the government's shortage list, called Schedule A, so the employer files Form I-140 without the usual test of the job market. You need one of three: a CGFNS certificate, a full license in the state where you will work, or an NCLEX-RN pass.", detail: [["Who pays for the labor certification", "The employer. It may not ask you for that money."], ["The wait", "The January 2027 Visa Bulletin could finish cases started before August 15, 2024 for most countries, November 15, 2023 for the Philippines and May 22, 2014 for India. These dates move, and can move back."], ["H-1B", "Not the usual route for general nursing jobs. Canadian and Mexican citizens may have the TN route."]], sources: ["cfr-656-5", "cfr-656-15", "dol-656-faq", "visa-bulletin", "tn"] },
    { id: "n-visascreen", title: "Get the VisaScreen certificate", need: "required", text: "Nurses need a health care worker certificate for a work visa. TruMerit, the new name of CGFNS International, issues VisaScreen. It checks your education, licenses, English and exam.", detail: [["Fee", "$740. The certificate is valid for five years."], ["English for exams from May 12, 2026", "IELTS 6.5 with 7 in speaking, TOEFL iBT 4.5 with 4.5 in speaking and 3.5 in the rest, OET 360 in speaking, 340 reading, 350 writing, 320 listening. At-home tests are not accepted."], ["Exempt from the English test", "Graduates of programs taught in English in Australia, Canada except Quebec, Ireland, New Zealand, the UK and the U.S."]], sources: ["cfr-212-15", "tm-visascreen", "tm-fees", "tm-faq", "hrsa-english"] },
    { id: "n-visa", title: "Visa interview and arrival", need: "required", text: "Bring civil documents, the medical exam, VisaScreen and the job offer. Some countries are under an entry suspension, so read the box on recent changes first.", detail: [], sources: ["proc-10998", "iv-pause"] },
  ];
  const costs = [
    { label: `${st.name} application`, amount: st.fee },
    ...(st.evaluation ? [st.evaluation] : []),
    { label: "NCLEX-RN registration", amount: fee },
    { label: "NCLEX international scheduling", amount: 150, optional: "abroad" },
    { label: "VisaScreen", amount: 740 },
  ];
  return { path: "nurse", state: stateCode, stateName: st.name, steps, costs, notCounted: "English test, translations, school and licensing fees, fingerprints, medical exam, travel.", documents: NURSE_DOCS };
}

const NURSE_DOCS = [
  { id: "d-passport", title: "Passport, with the same name as your exam registration", from: "Your government", sends: "you" },
  { id: "d-transcript", title: "Nursing school transcript", from: "Every nursing school you attended", sends: "issuer" },
  { id: "d-license", title: "Validation of every nursing license, past and present", from: "Each licensing authority", sends: "issuer" },
  { id: "d-english", title: "English score", from: "The testing agency", sends: "issuer" },
  { id: "d-secondary", title: "Secondary school diploma, unless you finished more than 10 years ago", from: "Your school", sends: "you" },
  { id: "d-name", title: "Proof of any name change, such as a marriage certificate", from: "Your government", sends: "you" },
  { id: "d-translation", title: "Certified English translations", from: "A professional translator", sends: "you" },
  { id: "d-fingerprints", title: "Fingerprints, in the states that ask", from: "An approved vendor", sends: "issuer" },
  { id: "d-offer", title: "Job offer and a contract you have checked", from: "The employer", sends: "you" },
  { id: "d-civil", title: "Birth, marriage and police certificates for the visa", from: "Authorities in each country you lived in", sends: "you" },
];

export function doctorPath() {
  const steps = [
    { id: "m-school", title: "Check your medical school", need: "required", text: "Find your school in the World Directory of Medical Schools and open its Sponsor Notes. The ECFMG note must be there and must cover your graduation year. Without it you cannot be certified.", detail: [], sources: ["wdoms", "ecfmg-req", "ecfmg-cert"] },
    { id: "m-account", title: "Open MyIntealth and apply for ECFMG Certification", need: "required", text: "You prove your identity in an online notary session, then apply. ECFMG must accept the application before your first exam.", detail: [["Fees", "$110 for the account, $580 for the application, $220 to verify the diploma and transcript."], ["Skip this", "EPIC is a separate service. You do not need it for certification."]], sources: ["ecfmg-account", "ecfmg-fees", "ecfmg-epic"] },
    { id: "m-step1", title: "Pass Step 1 and Step 2 CK, in either order", need: "required", text: "Since January 12, 2026 you register for every Step with the FSMB, not ECFMG. Step 1 is pass or fail. Step 2 CK needs 218.", detail: [["Fees", "$695 for each. Outside the U.S. and Canada add $210 for Step 1 and $235 for Step 2 CK, plus tax in India."], ["Attempts", "Four per Step in total, and no more than three in 12 months."], ["Seven years", "All the exam requirements must be met within seven years of the first pass."]], sources: ["ecfmg-fsmb", "usmle-start", "usmle-fees", "usmle-region", "usmle-scores", "usmle-questions", "usmle-bulletin", "ecfmg-seven"] },
    { id: "m-pathway", title: "Show clinical and communication skills", need: "required", text: "You need one ECFMG Pathway and the OET Medicine exam. Pathway 1 is for doctors who held a full license abroad at any time on or after January 1, 2022. Others depend on your school, and Pathway 6 uses an evaluation by licensed physicians.", detail: [["For the 2027 Match", "Pathway applications and OET scores are due January 31, 2027. We found no published rules for the 2028 Match yet."], ["OET Medicine", "At least 350 in listening, reading and speaking and 300 in writing, in one sitting."], ["Fee", "$945 for the Pathway. OET is paid to OET."]], sources: ["ecfmg-pathways", "ecfmg-oet", "ecfmg-fees"] },
    { id: "m-cert", title: "Receive the ECFMG Certificate", need: "required", text: "Your final diploma must be verified by the school itself. You need the certificate to start an accredited residency, to take Step 3 and to be licensed.", detail: [], sources: ["ecfmg-cert", "ecfmg-verify"] },
    { id: "m-match", title: "Apply through ERAS and the Match", need: "usual", text: "For the 2027 Match, standard registration ends January 29, rank lists are due March 3 at 9 pm Eastern and Match Day is March 19. If you are starting now, plan for a later year.", detail: [["The odds, honestly", "In the 2026 Main Match, 6,733 of 11,944 active applicants who were not U.S. citizens and graduated abroad matched to a first-year position. That is 56.4 percent."], ["Fees", "$185 for the ERAS token, $11 for each of the first 30 programs per specialty, then $30 each. $85 for Match registration."]], sources: ["nrmp-dates", "nrmp-2026", "nrmp-fees", "eras-dates", "eras-fees", "ecfmg-fees"] },
    { id: "m-visa", title: "Get the residency visa", need: "required", text: "There are two main routes. The J-1 is sponsored by ECFMG. It needs a Statement of Need from your country's health ministry, sent directly, and usually brings a two-year return rule. For an H-1B you normally need Step 3 first.", detail: [["J-1 fee", "$370, plus $220 to the government."]], sources: ["cfr-62-27", "ecfmg-j1", "j1-waiver", "uscis-afm", "ecfmg-fees"] },
    { id: "m-licence", title: "Finish training and get the state license", need: "required", text: "Step 3 is given only in the U.S. and its territories and needs a 200. New York asks for three years of postgraduate training from graduates of most foreign schools. California asks for 24 months.", detail: [["Step 3 fee", "$955."], ["Without a U.S. residency", "Texas and Florida have limited routes for experienced doctors with a job offer. The conditions are strict and do not give you a visa."]], sources: ["usmle-scores", "usmle-bulletin", "usmle-fees", "ny-md", "ca-md", "tx-md", "fl-md"] },
  ];
  const costs = [
    { label: "MyIntealth account", amount: 110 },
    { label: "ECFMG application", amount: 580 },
    { label: "Diploma and transcript verification", amount: 220 },
    { label: "Step 1", amount: 695 },
    { label: "Step 2 CK", amount: 695 },
    { label: "Exam region fees, Step 1 and Step 2 CK", amount: 445, optional: "abroad" },
    { label: "ECFMG Pathway", amount: 945 },
  ];
  return { path: "doctor", state: null, stateName: null, steps, costs, notCounted: "OET Medicine, translations, school fees, ERAS and Match fees, Step 3, visa and travel.", documents: DOCTOR_DOCS };
}

const DOCTOR_DOCS = [
  { id: "p-passport", title: "Current passport. Your name at ECFMG, FSMB and the test center must match it exactly", from: "Your government", sends: "you" },
  { id: "p-diploma", title: "Final medical diploma, in the original language. Upload a copy, never mail the original", from: "Your medical school", sends: "you" },
  { id: "p-transcript", title: "Final transcript. ECFMG asks the school for it", from: "Your medical school", sends: "issuer" },
  { id: "p-translation", title: "Official English translations. You may not translate your own documents", from: "A professional translator or official", sends: "you" },
  { id: "p-name", title: "Proof that links the names, if your diploma shows another one", from: "Your government or a court", sends: "you" },
  { id: "p-license", title: "Proof of your license abroad, for Pathway 1", from: "The licensing authority", sends: "issuer", note: "Check the Pathway page for the exact form." },
  { id: "p-letters", title: "Recommendation letters for ERAS", from: "Each writer, through the AAMC portal", sends: "issuer" },
  { id: "p-mspe", title: "Medical school performance evaluation (MSPE)", from: "Your medical school, or you if it does not use the portal", sends: "issuer" },
  { id: "p-need", title: "Statement of Need for a J-1", from: "Your country's Ministry of Health", sends: "issuer" },
  { id: "p-cv", title: "CV with no unexplained gaps", from: "You", sends: "you" },
];

export const CHANGES = [
  { title: "NCLEX costs more from February 1, 2027", text: "The U.S. registration fee goes from $200 to $350.", who: "nurse", sources: ["nclex-fee-change", "nclex-fees"] },
  { title: "Doctors register for USMLE with FSMB", text: "ECFMG stopped handling exam registration on January 12, 2026.", who: "doctor", sources: ["ecfmg-fsmb"] },
  { title: "Entry is suspended for some countries", text: "A proclamation in force since January 1, 2026 limits visas for citizens of a list of countries. The page we read lists no exception for nurses or doctors. Check your country on the official page.", who: "both", sources: ["proc-10998"] },
  { title: "The 75-country immigrant visa pause ended", text: "The State Department says it has not been in effect since August 21, 2026, after a court order. The case may continue.", who: "both", sources: ["iv-pause"] },
  { title: "The $100,000 payment for some new H-1B petitions", text: "It was extended to September 2027 on paper. Courts have blocked it and appeals are open, according to legal news. We found no official page that confirms today's status.", who: "both", sources: ["h1b-proc", "h1b-courts"] },
];

export function getPath(path, state, today) {
  return path === "doctor" ? doctorPath() : nursePath(state, today);
}
export function pathTotal(model, abroad) {
  return model.costs.filter((c) => !c.optional || abroad).reduce((sum, c) => sum + c.amount, 0);
}
