#!/usr/bin/env node
/**
 *   solana-authority-audit <address>... [--rpc URL] [--json] [--lookback N]
 *   solana-authority-audit keycheck <keypair.json> [--against <address>...] [--rpc URL] [--json]
 *
 * Read-only. The default RPC is the public mainnet endpoint; pass your own with --rpc. keycheck sends only the
 * public key's targets' addresses to the RPC (never the key file), and only when --against is given.
 */
import { audit, formatReport } from "./audit.js";
import { keycheck } from "./keycheck.js";
import { Rpc } from "./rpc.js";

const DEFAULT_RPC = "https://api.mainnet-beta.solana.com";

function take(args: string[], name: string): string | undefined {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return undefined;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
}

function takeAll(args: string[], name: string): string[] {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return [];
  const vals: string[] = [];
  let j = i + 1;
  while (j < args.length && !args[j].startsWith("--")) vals.push(args[j++]);
  args.splice(i, j - i);
  return vals;
}

async function main(argv: string[]): Promise<number> {
  const args = [...argv];
  const json = args.includes("--json");
  if (json) args.splice(args.indexOf("--json"), 1);
  const rpcUrl = take(args, "rpc") ?? DEFAULT_RPC;
  const lookback = Number(take(args, "lookback") ?? 10);
  if (args[0] === "keycheck") {
    const against = takeAll(args, "against");
    const file = args[1];
    if (!file) throw new Error("usage: keycheck <keypair.json> [--against <address>...]");
    const r = await keycheck(file, against.length ? new Rpc(rpcUrl) : null, against);
    if (json) console.log(JSON.stringify(r, null, 2));
    else {
      console.log(`public key  ${r.publicKey}`);
      console.log(`consistent  ${r.consistent ? "yes" : "NO"}`);
      console.log(`file mode   ${r.fileMode}`);
      for (const w of r.warnings) console.log(`warning     ${w}`);
      for (const h of r.holds) console.log(`holds       ${h.role} of ${h.target}`);
      if (against.length && !r.holds.length) console.log("holds       no authority over the given addresses");
    }
    return r.consistent ? 0 : 1;
  }
  if (!args.length || args[0].startsWith("--")) {
    console.error("usage: solana-authority-audit <address>... [--rpc URL] [--json] [--lookback N]\n       solana-authority-audit keycheck <keypair.json> [--against <address>...]");
    return 2;
  }
  const rpc = new Rpc(rpcUrl);
  const reports = [];
  for (const a of args) reports.push(await audit(rpc, a, { squadsLookback: lookback }));
  if (json) console.log(JSON.stringify(reports, (_k, v) => (typeof v === "bigint" ? v.toString() : v), 2));
  else console.log(reports.map(formatReport).join("\n\n"));
  return 0;
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (e) => {
    console.error(`solana-authority-audit: ${(e as Error).message}`);
    process.exit(2);
  },
);
