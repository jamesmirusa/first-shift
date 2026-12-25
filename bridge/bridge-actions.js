// The reads this site shares with every other agent site. Both return only public rules and
// the caller's own input. Nothing here can see a visitor's contract on the page.
import { SharedReads } from "../js/shared-reads.js";
export function registerActions(actions) {
  for (const definition of SharedReads.definitions({ availability: "bridge", callerOrigins: ["*"] })) actions.register(definition);
}
