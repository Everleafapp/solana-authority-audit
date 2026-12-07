/** A small read-only JSON-RPC client. It only ever calls read methods. */

export interface AccountData {
  owner: string;
  lamports: number;
  executable: boolean;
  data: Uint8Array;
}

export type Fetch = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{ ok: boolean; status: number; json(): Promise<any> }>;

const READ_METHODS = new Set(["getAccountInfo", "getMultipleAccounts", "getSignaturesForAddress", "getTransaction", "getGenesisHash", "getSlot"]);

export class Rpc {
  calls = 0;
  constructor(
    readonly url: string,
    private readonly fetchFn: Fetch = globalThis.fetch as unknown as Fetch,
  ) {}

  /** Retries on HTTP 429 (public endpoints rate-limit): waits retryMs, then doubles, up to `retries` times. */
  retries = 6;
  retryMs = 1000;

  async call<T>(method: string, params: unknown[]): Promise<T> {
    if (!READ_METHODS.has(method)) throw new Error(`refusing non-read method ${method}`);
    this.calls++;
    let res;
    for (let attempt = 0, wait = this.retryMs; ; attempt++, wait *= 2) {
      res = await this.fetchFn(this.url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: this.calls, method, params }),
      });
      if (res.status !== 429 || attempt >= this.retries) break;
      await new Promise((r) => setTimeout(r, wait));
    }
    if (!res.ok) throw new Error(`${method}: HTTP ${res.status}`);
    const body = await res.json();
    if (body.error) throw new Error(`${method}: ${body.error.message ?? JSON.stringify(body.error)}`);
    return body.result as T;
  }

  async account(address: string): Promise<AccountData | null> {
    const r = await this.call<{ value: any }>("getAccountInfo", [address, { encoding: "base64", commitment: "confirmed" }]);
    return decode(r.value);
  }

  async accounts(addresses: string[]): Promise<(AccountData | null)[]> {
    if (addresses.length === 0) return [];
    const r = await this.call<{ value: any[] }>("getMultipleAccounts", [addresses, { encoding: "base64", commitment: "confirmed" }]);
    return r.value.map(decode);
  }

  async signatures(address: string, limit: number): Promise<string[]> {
    const r = await this.call<{ signature: string }[]>("getSignaturesForAddress", [address, { limit, commitment: "confirmed" }]);
    return r.map((s) => s.signature);
  }

  /** The account keys of a transaction, static and loaded. */
  async transactionKeys(signature: string): Promise<string[]> {
    let r: any;
    try {
      r = await this.call<any>("getTransaction", [signature, { encoding: "json", commitment: "confirmed", maxSupportedTransactionVersion: 1 }]);
    } catch {
      // RPCs that do not know v1 transactions yet
      r = await this.call<any>("getTransaction", [signature, { encoding: "json", commitment: "confirmed", maxSupportedTransactionVersion: 0 }]);
    }
    if (!r) return [];
    const keys: string[] = [...r.transaction.message.accountKeys];
    const loaded = r.meta?.loadedAddresses;
    if (loaded) keys.push(...loaded.writable, ...loaded.readonly);
    return keys;
  }
}

function decode(v: any): AccountData | null {
  if (!v) return null;
  return { owner: v.owner, lamports: v.lamports, executable: v.executable, data: Uint8Array.from(Buffer.from(v.data[0], "base64")) };
}
