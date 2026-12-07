import { test } from "node:test";
import assert from "node:assert/strict";
import { PublicKey } from "@solana/web3.js";
import { audit } from "../src/audit.js";
import { LOADER_V3, SQUADS_V4, SYSTEM, TOKEN, TOKEN_2022, STAKE_POOL, squadsVault, stakePoolDefaultDepositAuthority } from "../src/layouts.js";
import { k, mint, mockRpc, programAccount, programData, splMultisig, squadsMultisig } from "./helpers.js";

const wallet = () => ({ owner: SYSTEM, data: new Uint8Array() });

test("immutable program grades A", async () => {
  const p = k();
  const pd = k();
  const rpc = mockRpc({ [p]: { owner: LOADER_V3, data: programAccount(pd), executable: true }, [pd]: { owner: LOADER_V3, data: programData(null) } });
  const r = await audit(rpc, p);
  assert.equal(r.kind, "upgradeable-program");
  assert.equal(r.findings[0].grade, "A");
  assert.equal(r.worst, "A");
});

test("a wallet upgrade authority grades E", async () => {
  const p = k();
  const pd = k();
  const w = k();
  const rpc = mockRpc({ [p]: { owner: LOADER_V3, data: programAccount(pd), executable: true }, [pd]: { owner: LOADER_V3, data: programData(w) }, [w]: wallet() });
  const r = await audit(rpc, p);
  assert.equal(r.findings[0].authority, w);
  assert.equal(r.findings[0].grade, "E");
});

test("a Squads vault is recognised only when the multisig derives to it", async () => {
  const p = k();
  const pd = k();
  const ms = k();
  const vault = squadsVault(ms, 0);
  const accounts = {
    [p]: { owner: LOADER_V3, data: programAccount(pd), executable: true },
    [pd]: { owner: LOADER_V3, data: programData(vault) },
    [ms]: { owner: SQUADS_V4, data: squadsMultisig(3, 86_400, [k(), k(), k(), k(), k()]) },
  };
  const r = await audit(mockRpc(accounts, { [vault]: [[k(), SQUADS_V4, ms, vault]] }), p);
  assert.equal(r.findings[0].holder.kind, "squads-vault");
  assert.equal(r.findings[0].grade, "B");
  assert.match(r.findings[0].reason, /3-of-5, time lock 86400 s/);
  // Without a transaction linking them, the PDA stays unrecognised.
  const r2 = await audit(mockRpc(accounts), p);
  assert.equal(r2.findings[0].grade, "?");
  assert.equal(r2.worst, null);
  assert.equal(r2.unrecognised, 1);
});

test("Squads grades: no time lock C, threshold 1 D, config authority D", async () => {
  const m = [k(), k(), k()];
  for (const [cfg, want] of [
    [squadsMultisig(2, 0, m), "C"],
    [squadsMultisig(1, 600, m), "D"],
    [squadsMultisig(2, 600, m, k()), "D"],
  ] as const) {
    const ms = k();
    const r = await audit(mockRpc({ [ms]: { owner: SQUADS_V4, data: cfg } }), ms);
    assert.equal(r.kind, "squads-multisig");
    assert.equal(r.findings[0].grade, want);
  }
});

test("mint: authorities, SPL multisig and Token-2022 extensions", async () => {
  const mintAddr = k();
  const msig = k();
  const delegate = k();
  const hookProgram = k();
  const ext: [number, Uint8Array][] = [
    [12, new PublicKey(delegate).toBytes()],
    [14, Buffer.concat([Buffer.alloc(32), new PublicKey(hookProgram).toBytes()])],
    [3, Buffer.alloc(32)],
  ];
  const rpc = mockRpc({
    [mintAddr]: { owner: TOKEN_2022, data: mint(msig, null, ext) },
    [msig]: { owner: TOKEN, data: splMultisig(2, [k(), k(), k()]) },
    [delegate]: wallet(),
  });
  const r = await audit(rpc, mintAddr);
  assert.equal(r.kind, "mint");
  const by = Object.fromEntries(r.findings.map((f) => [f.role, f]));
  assert.equal(by["mint authority"].grade, "C");
  assert.equal(by["freeze authority"].grade, "A");
  assert.equal(by["PermanentDelegate: permanent delegate (can move or burn anyone's tokens)"].grade, "E");
  assert.equal(by["TransferHook: transfer hook authority"].grade, "A");
  assert.equal(by["MintCloseAuthority: mint close authority"].authority, null);
  assert.ok(r.notes.some((n) => n.includes(hookProgram)));
  assert.equal(r.worst, "E");
});

test("stake pool: manager, staker, non-default deposit authority", async () => {
  const pool = k();
  const manager = k();
  const staker = k();
  const d = Buffer.alloc(611);
  d[0] = 1;
  Buffer.from(new PublicKey(manager).toBytes()).copy(d, 1);
  Buffer.from(new PublicKey(staker).toBytes()).copy(d, 33);
  Buffer.from(new PublicKey(stakePoolDefaultDepositAuthority(pool)).toBytes()).copy(d, 65);
  const r = await audit(mockRpc({ [pool]: { owner: STAKE_POOL, data: d }, [manager]: wallet(), [staker]: wallet() }), pool);
  assert.equal(r.kind, "stake-pool");
  assert.deepEqual(
    r.findings.map((f) => f.role),
    ["stake pool manager", "stake pool staker"],
  );
});

test("only read methods are ever called", async () => {
  const p = k();
  const rpc = mockRpc({});
  const r = await audit(rpc, p);
  assert.equal(r.kind, "missing");
  await assert.rejects(rpc.call("sendTransaction", []), /refusing/);
  assert.ok(rpc.methods.every((m) => m.startsWith("get")));
});
