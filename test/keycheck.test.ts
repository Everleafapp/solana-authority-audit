import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, chmodSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { Keypair } from "@solana/web3.js";
import { keycheck } from "../src/keycheck.js";
import { LOADER_V3, SYSTEM } from "../src/layouts.js";
import { k, mockRpc, programAccount, programData } from "./helpers.js";

function keyFile(kp: Keypair, mode = 0o600): { dir: string; path: string } {
  const dir = mkdtempSync(join(tmpdir(), "keycheck-"));
  const path = join(dir, "test.keypair.json");
  writeFileSync(path, JSON.stringify([...kp.secretKey]));
  chmodSync(path, mode);
  return { dir, path };
}

test("keycheck: public key, consistency, mode warning, no secret in the result", async () => {
  const kp = Keypair.generate();
  const { dir, path } = keyFile(kp, 0o644);
  try {
    const r = await keycheck(path, null, []);
    assert.equal(r.publicKey, kp.publicKey.toBase58());
    assert.equal(r.consistent, true);
    assert.ok(r.warnings.some((w) => w.includes("644")));
    const out = JSON.stringify(r);
    const secretHex = Buffer.from(kp.secretKey.subarray(0, 32)).toString("hex");
    assert.ok(!out.includes(secretHex));
    assert.ok(!out.includes(String([...kp.secretKey.subarray(0, 8)])));
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("keycheck: a tampered public half is reported", async () => {
  const kp = Keypair.generate();
  const bad = Uint8Array.from(kp.secretKey);
  bad[40] ^= 1;
  const dir = mkdtempSync(join(tmpdir(), "keycheck-"));
  const path = join(dir, "bad.keypair.json");
  writeFileSync(path, JSON.stringify([...bad]), { mode: 0o600 });
  try {
    const r = await keycheck(path, null, []);
    assert.equal(r.consistent, false);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("keycheck: finds the authority the key holds, sending only public addresses", async () => {
  const kp = Keypair.generate();
  const me = kp.publicKey.toBase58();
  const p = k();
  const pd = k();
  const rpc = mockRpc({ [p]: { owner: LOADER_V3, data: programAccount(pd), executable: true }, [pd]: { owner: LOADER_V3, data: programData(me) }, [me]: { owner: SYSTEM, data: new Uint8Array() } });
  const sent: string[] = [];
  const orig = rpc.call.bind(rpc);
  rpc.call = (async (m: string, params: unknown[]) => {
    sent.push(JSON.stringify(params));
    return orig(m, params);
  }) as typeof rpc.call;
  const { dir, path } = keyFile(kp);
  try {
    const r = await keycheck(path, rpc, [p]);
    assert.deepEqual(r.holds, [{ target: p, role: "upgrade authority" }]);
    const secretHex = Buffer.from(kp.secretKey.subarray(0, 32)).toString("hex");
    assert.ok(sent.every((s) => !s.includes(secretHex) && !s.includes(path)));
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("keycheck CLI prints no secret bytes", () => {
  const kp = Keypair.generate();
  const { dir, path } = keyFile(kp);
  try {
    const out = execFileSync(process.execPath, [join(process.cwd(), "build/src/cli.js"), "keycheck", path, "--json"], { encoding: "utf8" });
    assert.ok(out.includes(kp.publicKey.toBase58()));
    assert.ok(!out.includes(Buffer.from(kp.secretKey.subarray(0, 32)).toString("hex")));
    assert.ok(!out.includes(String([...kp.secretKey.subarray(0, 6)])));
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("keycheck refuses a file that is not a keypair", async () => {
  const dir = mkdtempSync(join(tmpdir(), "keycheck-"));
  const path = join(dir, "x.json");
  writeFileSync(path, "[1,2,3]", { mode: 0o600 });
  try {
    await assert.rejects(keycheck(path, null, []), /not a Solana keypair/);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
