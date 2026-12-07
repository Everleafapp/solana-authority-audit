/**
 * Who holds an authority, and how. Every case is decided from on-chain data; a Squads vault counts as such only when
 * a multisig seen in the key's recent transactions derives to exactly this address.
 */
import { PublicKey } from "@solana/web3.js";
import { SQUADS_V4, SYSTEM, TOKEN, TOKEN_2022, parseSplMultisig, parseSquadsMultisig, squadsVault, type SplMultisig, type SquadsMultisig } from "./layouts.js";
import type { Rpc } from "./rpc.js";

export type Holder =
  | { kind: "none" }
  | { kind: "wallet"; note: string }
  | { kind: "squads-vault"; multisig: string; vaultIndex: number; config: SquadsMultisig }
  | { kind: "squads-multisig"; config: SquadsMultisig }
  | { kind: "spl-multisig"; config: SplMultisig }
  | { kind: "program-account"; owner: string }
  | { kind: "pda-unknown"; note: string }
  | { kind: "unknown"; note: string };

export interface HolderOptions {
  /** How many recent transactions of a key to read when looking for its Squads multisig. */
  squadsLookback?: number;
}

export async function classifyHolder(rpc: Rpc, address: string | null, opts: HolderOptions = {}): Promise<Holder> {
  if (address === null) return { kind: "none" };
  const acc = await rpc.account(address);
  if (acc && acc.owner === SQUADS_V4) {
    const config = parseSquadsMultisig(acc.data);
    if (config) return { kind: "squads-multisig", config };
  }
  if (acc && (acc.owner === TOKEN || acc.owner === TOKEN_2022)) {
    const config = parseSplMultisig(acc.data);
    if (config) return { kind: "spl-multisig", config };
  }
  if (acc && acc.owner !== SYSTEM) return { kind: "program-account", owner: acc.owner };
  // System-owned or empty: a key, or a PDA of some program (Squads vaults are system-owned PDAs).
  const squads = await findSquadsVault(rpc, address, opts.squadsLookback ?? 10);
  if (squads) return squads;
  if (!PublicKey.isOnCurve(new PublicKey(address).toBytes())) {
    return { kind: "pda-unknown", note: "off the Ed25519 curve: a program-derived address, but the program is not recognised" };
  }
  return { kind: "wallet", note: "one Ed25519 key; its public key is on-chain, as every Solana address is" };
}

async function findSquadsVault(rpc: Rpc, address: string, lookback: number): Promise<Holder | null> {
  if (lookback <= 0) return null;
  if (PublicKey.isOnCurve(new PublicKey(address).toBytes())) return null;
  let sigs: string[] = [];
  try {
    sigs = await rpc.signatures(address, lookback);
  } catch {
    return null;
  }
  const candidates = new Set<string>();
  for (const s of sigs) {
    let keys: string[] = [];
    try {
      keys = await rpc.transactionKeys(s);
    } catch {
      continue;
    }
    if (!keys.includes(SQUADS_V4)) continue;
    for (const k of keys) if (k !== address && k !== SQUADS_V4) candidates.add(k);
  }
  const list = [...candidates];
  const accs = await rpc.accounts(list.slice(0, 100));
  for (const [i, acc] of accs.entries()) {
    if (!acc || acc.owner !== SQUADS_V4) continue;
    const config = parseSquadsMultisig(acc.data);
    if (!config) continue;
    for (let v = 0; v < 8; v++) {
      if (squadsVault(list[i], v) === address) return { kind: "squads-vault", multisig: list[i], vaultIndex: v, config };
    }
  }
  return null;
}
