/**
 * keycheck: look at a local keypair file without ever sending or printing the secret. It reads the file, checks that
 * the secret matches the public key stored with it, checks file permissions, and (optionally) asks the chain, by
 * public key only, which of the given programs, mints or pools this key holds an authority over.
 *
 * Output contains the public key and findings only. The secret stays in this process's memory and is overwritten
 * before the function returns.
 */
import { readFileSync, statSync } from "node:fs";
import { createPrivateKey, createPublicKey } from "node:crypto";
import { PublicKey } from "@solana/web3.js";
import { audit } from "./audit.js";
import type { Rpc } from "./rpc.js";

export interface KeycheckResult {
  publicKey: string;
  consistent: boolean;
  fileMode: string;
  warnings: string[];
  holds: { target: string; role: string }[];
}

function ed25519Public(seed: Uint8Array): Uint8Array {
  const pkcs8 = Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), Buffer.from(seed)]);
  const pub = createPublicKey(createPrivateKey({ key: pkcs8, format: "der", type: "pkcs8" })).export({ format: "der", type: "spki" });
  pkcs8.fill(0);
  return new Uint8Array(pub.subarray(pub.length - 32));
}

export async function keycheck(path: string, rpc: Rpc | null, targets: string[]): Promise<KeycheckResult> {
  const warnings: string[] = [];
  const st = statSync(path);
  const mode = (st.mode & 0o777).toString(8).padStart(3, "0");
  if (st.mode & 0o077) warnings.push(`file mode ${mode}: readable by other users of this machine; use chmod 600`);
  let raw: Buffer | null = readFileSync(path);
  let bytes: Uint8Array;
  try {
    const arr = JSON.parse(raw.toString("utf8"));
    if (!Array.isArray(arr) || arr.length !== 64 || !arr.every((x) => Number.isInteger(x) && x >= 0 && x < 256)) throw new Error();
    bytes = Uint8Array.from(arr);
    arr.fill(0);
  } catch {
    throw new Error("not a Solana keypair file (a JSON array of 64 bytes)");
  } finally {
    raw.fill(0);
    raw = null;
  }
  const stored = bytes.slice(32);
  const derived = ed25519Public(bytes.subarray(0, 32));
  bytes.fill(0);
  const consistent = Buffer.from(stored).equals(Buffer.from(derived));
  if (!consistent) warnings.push("the public half of the file does not match its secret: the file is corrupt or not a keypair");
  const publicKey = new PublicKey(derived).toBase58();
  warnings.push("an Ed25519 key: its public key is on-chain once used, which matters if large quantum computers arrive");
  const holds: KeycheckResult["holds"] = [];
  if (rpc) {
    for (const t of targets) {
      const r = await audit(rpc, t, { squadsLookback: 0 });
      for (const f of r.findings) {
        if (f.authority === publicKey) holds.push({ target: t, role: f.role });
        const cfg = f.holder.kind === "squads-vault" || f.holder.kind === "squads-multisig" ? f.holder.config : null;
        if (cfg?.members.some((m) => m.key === publicKey)) holds.push({ target: t, role: `${f.role} (member of its Squads multisig)` });
        if (f.holder.kind === "spl-multisig" && f.holder.config.signers.includes(publicKey)) holds.push({ target: t, role: `${f.role} (signer of its SPL Token multisig)` });
        if (cfg?.configAuthority === publicKey) holds.push({ target: t, role: `${f.role} (config authority of its Squads multisig)` });
      }
    }
  }
  return { publicKey, consistent, fileMode: mode, warnings, holds };
}
