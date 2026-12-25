// The one-minute tour. The page plays itself, with subtitles, using the real controls.
const wait = (ms, run) => new Promise((done) => { const t0 = performance.now(); const tick = () => { if (run.stopped || performance.now() - t0 >= ms) done(); else requestAnimationFrame(tick); }; tick(); });
const smooth = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

export class Story {
  constructor(page) {
    this.page = page; this.box = document.getElementById("subtitles"); this.line = this.box.querySelector("p");
    this.box.querySelector("button").addEventListener("click", () => this.stop());
    for (const type of ["wheel", "touchmove", "keydown", "mousedown"]) addEventListener(type, (e) => { if (this.run && !this.box.contains(e.target)) this.stop(); }, { passive: true });
  }

  say(text) { this.line.textContent = text; }
  stop() { if (this.run) this.run.stopped = true; }

  async glide(y, ms) {
    const run = this.run, from = scrollY, t0 = performance.now(); if (matchMedia("(prefers-reduced-motion: reduce)").matches) { scrollTo({ top: y, behavior: "instant" }); return; }
    await new Promise((done) => { const step = (now) => { if (run.stopped) return done(); const t = Math.min(1, (now - t0) / ms); scrollTo({ top: from + (y - from) * smooth(t), behavior: "instant" }); if (t < 1) requestAnimationFrame(step); else done(); }; requestAnimationFrame(step); });
  }
  top(id, gap = 90) { return document.getElementById(id).getBoundingClientRect().top + scrollY - gap; }

  async play() {
    if (this.run) return; const page = this.page, run = this.run = { stopped: false }, keep = { ...page.facts }, film = page.film; this.box.hidden = false; document.documentElement.classList.add("is-touring");
    const go = async (steps) => { for (const s of steps) { if (run.stopped) return; await s(); } };
    try {
      await go([
        () => { page.setFacts({ state: "NY" }); if (page.showChanges) page.setChanges(false); this.say("3 AM. A contract is waiting for a signature."); },
        () => this.glide(film.scrollFor(0.34), 6000),
        () => { this.say("First Shift reads it and marks the terms that can trap a nurse."); return this.glide(film.scrollFor(0.5), 4500); },
        () => wait(2200, run),
        () => { page.setFacts({ state: "CA", signDate: "2026-12-31" }); this.say("In California, on December 31, the new law does not cover this contract."); return wait(4200, run); },
        () => { this.say("Sign one day later, and it does."); page.setFacts({ signDate: "2027-01-01" }); return wait(3600, run); },
        () => { this.say("The shift goes on until morning."); return this.glide(film.scrollFor(1), 8000); },
        () => wait(1200, run),
        () => { this.say("Seven states, one contract. The signing date moves the answer."); return this.glide(this.top("states"), 2200); },
        async () => { for (let d = 60; d <= 140 && !run.stopped; d += 2) { page.setFacts({ signDate: new Date(Date.UTC(2026, 8, 1 + d)).toISOString().slice(0, 10) }); await wait(55, run); } },
        () => { this.say("Each note gives the reason and one question to ask, with the law and its source where there is one."); return this.glide(this.top("clause-5", innerHeight * 0.25), 2600); },
        () => wait(3000, run),
        () => { this.say("Ask for safer wording, and the same check runs again."); page.setChanges(true); return this.glide(this.top("check"), 1800); },
        () => wait(4200, run),
        () => { page.setChanges(false); this.say("See what leaving would cost in any month."); const y = [...document.querySelectorAll(".leaving")][0].getBoundingClientRect().top + scrollY - 80; return this.glide(y, 2600); },
        async () => { const m = document.getElementById("month"); if (!m) return; for (let i = 0; i <= 26 && !run.stopped; i += 1) { m.value = i; m.dispatchEvent(new Event("input", { bubbles: true })); await wait(110, run); } },
        () => { this.say("Then follow the official path to a license, for nurses and for doctors."); return this.glide(this.top("path", 60), 3200); },
        () => wait(3600, run),
      ]);
    } finally {
      this.box.hidden = true; document.documentElement.classList.remove("is-touring"); page.setFacts(keep); if (page.showChanges) page.setChanges(false); this.run = null;
    }
  }
}
