/** Audit one address: a program, a mint, a stake pool or a Squads multisig. */
import { grade, type Grade } from "./grade.js";
import { classifyHolder, type Holder, type HolderOptions } from "./holder.js";
import {
  LOADER_V3,
  METAPLEX,
  STAKE_POOL,
  SQUADS_V4,
  TOKEN,
  TOKEN_2022,
  metaplexMetadataAddress,
  metaplexUpdateAuthority,
  parseMint,
  parseMintExtensions,
  parseSquadsMultisig,
  parseStakePool,
  programDataAuthority,
  programDataOf,
  stakePoolDefaultDepositAuthority,
} from "./layouts.js";
import type { Rpc } from "./rpc.js";

export interface Finding {
  role: string;
  authority: string | null;
  holder: Holder;
  grade: Grade;
  reason: string;
  note?: string;
}

export interface Report {
  address: string;
  kind: "upgradeable-program" | "program" | "mint" | "stake-pool" | "squads-multisig" | "unknown" | "missing";
  owner: string | null;
  findings: Finding[];
  notes: string[];
  /** The weakest grade among findings whose holder was recognised (A best, E worst). */
  worst: Grade | null;
  /** Findings held by programs or addresses this tool does not recognise (grade ?). */
  unrecognised: number;
  readAt: string;
  rpcCalls: number;
}

const ORDER: Grade[] = ["A", "B", "C", "D", "E", "?"];

export async function audit(rpc: Rpc, address: string, opts: HolderOptions = {}): Promise<Report> {
  const start = rpc.calls;
  const r: Report = { address, kind: "unknown", owner: null, findings: [], notes: [], worst: null, unrecognised: 0, readAt: new Date().toISOString(), rpcCalls: 0 };
  const acc = await rpc.account(address);
  const add = async (role: string, authority: string | null, note?: string) => {
    const holder = await classifyHolder(rpc, authority, opts);
    const g = grade(holder);
    r.findings.push({ role, authority, holder, grade: g.grade, reason: g.reason, ...(note ? { note } : {}) });
  };
  if (!acc) {
    r.kind = "missing";
    r.notes.push("no account at this address");
  } else {
    r.owner = acc.owner;
    if (acc.owner === LOADER_V3 && programDataOf(acc.data)) {
      r.kind = "upgradeable-program";
      const pd = programDataOf(acc.data)!;
      const pdAcc = await rpc.account(pd);
      const auth = pdAcc ? programDataAuthority(pdAcc.data) : undefined;
      if (auth === undefined) r.notes.push(`program data ${pd} could not be read`);
      else await add("upgrade authority", auth);
    } else if (acc.executable) {
      r.kind = "program";
      r.notes.push(`owned by loader ${acc.owner}: not upgradeable through loader v3`);
    } else if (acc.owner === TOKEN || acc.owner === TOKEN_2022) {
      const mint = parseMint(acc.data);
      if (!mint) {
        r.notes.push("a token account, not a mint");
      } else {
        r.kind = "mint";
        await add("mint authority", mint.mintAuthority);
        await add("freeze authority", mint.freezeAuthority);
        if (acc.owner === TOKEN_2022) {
          const ext = parseMintExtensions(acc.data);
          for (const e of ext.authorities) await add(`${e.extension}: ${e.role}`, e.authority);
          if (ext.transferHookProgram) r.notes.push(`transfer hook program ${ext.transferHookProgram} runs on every transfer: audit it too`);
          if (ext.types.length) r.notes.push(`Token-2022 extensions: ${ext.types.join(", ")}`);
        }
        const md = await rpc.account(metaplexMetadataAddress(address));
        if (md && md.owner === METAPLEX) {
          const ua = metaplexUpdateAuthority(md.data);
          if (ua) await add("Metaplex metadata update authority", ua, "can change name, symbol and image");
        }
      }
    } else if (acc.owner === STAKE_POOL) {
      const pool = parseStakePool(acc.data);
      if (pool) {
        r.kind = "stake-pool";
        await add("stake pool manager", pool.manager, "sets fees and the fee account, can change the staker");
        await add("stake pool staker", pool.staker, "chooses validators and moves stake between them");
        const def = stakePoolDefaultDepositAuthority(address);
        if (pool.stakeDepositAuthority !== def) await add("stake deposit authority", pool.stakeDepositAuthority, "must approve stake deposits");
        if (pool.solDepositAuthority) await add("SOL deposit authority", pool.solDepositAuthority, "must approve SOL deposits");
        if (pool.solWithdrawAuthority) await add("SOL withdraw authority", pool.solWithdrawAuthority, "must approve SOL withdrawals");
      }
    } else if (acc.owner === SQUADS_V4) {
      const ms = parseSquadsMultisig(acc.data);
      if (ms) {
        r.kind = "squads-multisig";
        const g = grade({ kind: "squads-multisig", config: ms });
        r.findings.push({ role: "multisig", authority: address, holder: { kind: "squads-multisig", config: ms }, grade: g.grade, reason: g.reason });
      }
    }
    if (r.kind === "unknown") r.notes.push(`owned by ${acc.owner}: not a kind this tool reads`);
  }
  const known = r.findings.map((f) => f.grade).filter((g) => g !== "?");
  r.worst = known.length ? known.sort((a, b) => ORDER.indexOf(b) - ORDER.indexOf(a))[0] : null;
  r.unrecognised = r.findings.length - known.length;
  r.rpcCalls = rpc.calls - start;
  return r;
}

export function formatReport(r: Report): string {
  const lines = [`${r.address}  (${r.kind}${r.owner ? `, owner ${r.owner}` : ""})`];
  for (const f of r.findings) {
    lines.push(`  [${f.grade}] ${f.role}: ${f.authority ?? "none"}`);
    lines.push(`        ${f.reason}${f.note ? `; ${f.note}` : ""}`);
    if (f.holder.kind === "squads-vault") lines.push(`        vault ${f.holder.vaultIndex} of multisig ${f.holder.multisig}`);
    if (f.holder.kind === "spl-multisig") for (const k of f.holder.config.signers) lines.push(`        signer ${k}`);
    if (f.holder.kind === "squads-vault" || f.holder.kind === "squads-multisig") {
      for (const m of f.holder.config.members) lines.push(`        member ${m.key} ${[m.initiate && "initiate", m.vote && "vote", m.execute && "execute"].filter(Boolean).join("+")}`);
    }
  }
  for (const n of r.notes) lines.push(`  note: ${n}`);
  if (r.worst) lines.push(`  weakest recognised: ${r.worst}`);
  if (r.unrecognised) lines.push(`  held by unrecognised programs: ${r.unrecognised} (read those programs before trusting them)`);
  lines.push(`  read ${r.readAt}, ${r.rpcCalls} RPC calls`);
  return lines.join("\n");
}
