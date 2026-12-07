import { Keypair, PublicKey } from "@solana/web3.js";
import { Rpc, type Fetch } from "../src/rpc.js";
import { anchorDiscriminator } from "../src/layouts.js";

export interface Acc {
  owner: string;
  data: Uint8Array;
  executable?: boolean;
}

/** A mock RPC over a map of accounts; getSignaturesForAddress/getTransaction from `txs`. */
export function mockRpc(accounts: Record<string, Acc>, txs: Record<string, string[][]> = {}): Rpc & { methods: string[] } {
  const methods: string[] = [];
  const enc = (a: Acc | undefined) => (a ? { owner: a.owner, lamports: 1, executable: !!a.executable, data: [Buffer.from(a.data).toString("base64"), "base64"] } : null);
  const fetchFn: Fetch = async (_url, init) => {
    const { method, params } = JSON.parse(init.body);
    methods.push(method);
    let result: unknown;
    if (method === "getAccountInfo") result = { value: enc(accounts[params[0]]) };
    else if (method === "getMultipleAccounts") result = { value: params[0].map((k: string) => enc(accounts[k])) };
    else if (method === "getSignaturesForAddress") result = (txs[params[0]] ?? []).map((_k, i) => ({ signature: `${params[0]}#${i}` }));
    else if (method === "getTransaction") {
      const [addr, i] = String(params[0]).split("#");
      result = { transaction: { message: { accountKeys: txs[addr][Number(i)] } }, meta: {} };
    } else throw new Error("unexpected " + method);
    return { ok: true, status: 200, json: async () => ({ result }) };
  };
  const rpc = new Rpc("http://mock", fetchFn) as Rpc & { methods: string[] };
  rpc.methods = methods;
  return rpc;
}

export const k = () => Keypair.generate().publicKey.toBase58();
export const bytes = (pk: string) => new PublicKey(pk).toBytes();

export function u32(n: number) {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
}

export function programAccount(programdata: string): Uint8Array {
  return Buffer.concat([u32(2), bytes(programdata)]);
}

export function programData(authority: string | null): Uint8Array {
  return Buffer.concat([u32(3), Buffer.alloc(8), authority ? Buffer.concat([Buffer.from([1]), bytes(authority)]) : Buffer.alloc(33), Buffer.alloc(16)]);
}

export function mint(mintAuth: string | null, freeze: string | null, extensions: [number, Uint8Array][] = []): Uint8Array {
  const opt = (a: string | null) => (a ? Buffer.concat([u32(1), bytes(a)]) : Buffer.alloc(36));
  const base = Buffer.concat([opt(mintAuth), Buffer.alloc(8), Buffer.from([6, 1]), opt(freeze)]);
  if (!extensions.length) return base;
  const tlv = extensions.map(([t, v]) => {
    const h = Buffer.alloc(4);
    h.writeUInt16LE(t);
    h.writeUInt16LE(v.length, 2);
    return Buffer.concat([h, v]);
  });
  return Buffer.concat([base, Buffer.alloc(165 - 82), Buffer.from([1]), ...tlv]);
}

export function squadsMultisig(threshold: number, timeLock: number, members: string[], configAuthority: string | null = null): Uint8Array {
  const t = Buffer.alloc(2);
  t.writeUInt16LE(threshold);
  return Buffer.concat([
    anchorDiscriminator("Multisig"),
    Buffer.alloc(32),
    configAuthority ? bytes(configAuthority) : Buffer.alloc(32),
    t,
    u32(timeLock),
    Buffer.alloc(16),
    Buffer.from([0, 255]),
    u32(members.length),
    ...members.map((m) => Buffer.concat([bytes(m), Buffer.from([7])])),
  ]);
}

export function splMultisig(m: number, signers: string[]): Uint8Array {
  const d = Buffer.alloc(355);
  d[0] = m;
  d[1] = signers.length;
  d[2] = 1;
  signers.forEach((s, i) => Buffer.from(bytes(s)).copy(d, 3 + 32 * i));
  return d;
}
