/**
 * The grading method. A grade describes how an authority is held, from on-chain data only; it says nothing about the
 * people behind the keys, how they store them, or whether the code is safe.
 *
 *   A  none: the authority is disabled (immutable program, no mint or freeze authority, field set to none)
 *   B  a Squads multisig with threshold >= 2, a time lock > 0 and no config authority
 *   C  a Squads multisig with threshold >= 2 and no time lock, and no config authority; or an SPL Token multisig
 *      with m >= 2 (no time lock exists for those)
 *   D  a multisig that one key can drive: threshold 1, or a Squads config authority that can change members alone
 *   E  one Ed25519 key (a wallet)
 *   ?  held by a program or an address this tool does not recognise: read that program before trusting it
 *
 * Quantum note: every Ed25519 public key on Solana is visible on-chain (an address is a public key), so a single key
 * (E) is exposed to an attacker able to run Shor's algorithm; a multisig needs `threshold` of its keys.
 */
import type { Holder } from "./holder.js";

export type Grade = "A" | "B" | "C" | "D" | "E" | "?";

export interface Graded {
  grade: Grade;
  reason: string;
}

export function grade(h: Holder): Graded {
  switch (h.kind) {
    case "none":
      return { grade: "A", reason: "disabled" };
    case "wallet":
      return { grade: "E", reason: "a single Ed25519 key" };
    case "squads-vault":
    case "squads-multisig": {
      const c = h.config;
      const voters = c.members.filter((m) => m.vote).length;
      const desc = `Squads v4 ${c.threshold}-of-${voters}${c.timeLock > 0 ? `, time lock ${c.timeLock} s` : ", no time lock"}`;
      if (c.configAuthority) return { grade: "D", reason: `${desc}; config authority ${c.configAuthority} can change members and threshold alone` };
      if (c.threshold < 2) return { grade: "D", reason: `${desc}; one key can approve` };
      return c.timeLock > 0 ? { grade: "B", reason: desc } : { grade: "C", reason: desc };
    }
    case "spl-multisig": {
      const c = h.config;
      const desc = `SPL Token multisig ${c.m}-of-${c.signers.length}, no time lock`;
      return c.m >= 2 ? { grade: "C", reason: desc } : { grade: "D", reason: `${desc}; one key can sign` };
    }
    case "program-account":
      return { grade: "?", reason: `an account owned by program ${h.owner}` };
    case "pda-unknown":
    case "unknown":
      return { grade: "?", reason: h.note };
  }
}
