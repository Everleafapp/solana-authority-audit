/**
 * Account layouts this tool reads, each checked against its program's source on 2026-12-07:
 *
 * - Upgradeable BPF loader (bincode): Program = u32 2 | programdata; ProgramData = u32 3 | slot u64 |
 *   Option<authority> (u8 + 32).
 * - SPL Token / Token-2022 Mint (82 bytes): COption<mint authority> (u32 + 32) | supply u64 | decimals u8 |
 *   initialized u8 | COption<freeze authority>. Token-2022 mints with extensions: account type byte at 165, then
 *   TLV entries (type u16, length u16, value) from 166. Extension numbers and the position of their authority fields
 *   from solana-program/token-2022 interface/src/extension.
 * - SPL Token / Token-2022 Multisig (355 bytes): m u8 | n u8 | initialized u8 | signers [32; 11].
 * - Metaplex Token Metadata: key u8 | update authority (32) | mint (32) | ...
 * - Squads v4 Multisig (Anchor): 8-byte discriminator | create_key | config_authority | threshold u16 | time_lock u32
 *   | transaction_index u64 | stale_transaction_index u64 | Option<rent_collector> | bump u8 | Vec<Member{key,
 *   permissions u8}>. Vault PDA: ["multisig", multisig, "vault", index u8]. From Squads-Protocol/v4.
 * - SPL Stake Pool (borsh): account_type u8 (1) | manager | staker | stake_deposit_authority | ... | sol deposit and
 *   withdraw authorities after variable-length fields. From solana-program/stake-pool program/src/state.rs.
 */
import { createHash } from "node:crypto";
import { PublicKey } from "@solana/web3.js";

export const LOADER_V3 = "BPFLoaderUpgradeab1e11111111111111111111111";
export const TOKEN = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
export const TOKEN_2022 = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
export const METAPLEX = "metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s";
export const SQUADS_V4 = "SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf";
export const STAKE_POOL = "SPoo1Ku8WFXoNDMHPsrGSTSG1Y47rzgn41SLUNakuHy";
export const SYSTEM = "11111111111111111111111111111111";

const ZERO = new Uint8Array(32);
const key = (d: Uint8Array, at: number) => new PublicKey(d.subarray(at, at + 32)).toBase58();
const isZero = (d: Uint8Array, at: number) => d.subarray(at, at + 32).every((b, i) => b === ZERO[i]);
const u32 = (d: Uint8Array, at: number) => new DataView(d.buffer, d.byteOffset).getUint32(at, true);
const u16 = (d: Uint8Array, at: number) => new DataView(d.buffer, d.byteOffset).getUint16(at, true);

export function programDataOf(d: Uint8Array): string | null {
  return d.length >= 36 && u32(d, 0) === 2 ? key(d, 4) : null;
}

/** undefined: not ProgramData; null: no authority (immutable). */
export function programDataAuthority(d: Uint8Array): string | null | undefined {
  if (d.length < 13 || u32(d, 0) !== 3) return undefined;
  if (d[12] === 0) return null;
  return d[12] === 1 && d.length >= 45 ? key(d, 13) : undefined;
}

export interface MintInfo {
  mintAuthority: string | null;
  freezeAuthority: string | null;
  supply: bigint;
  decimals: number;
}

export function parseMint(d: Uint8Array): MintInfo | null {
  if (d.length < 82 || d[45] !== 1) return null;
  const opt = (at: number) => (u32(d, at) === 1 ? key(d, at + 4) : null);
  return { mintAuthority: opt(0), freezeAuthority: opt(46), supply: new DataView(d.buffer, d.byteOffset).getBigUint64(36, true), decimals: d[44] };
}

/** Token-2022 extension numbers (ExtensionType) with authority fields, and their names. */
export const EXTENSION_NAMES: Record<number, string> = {
  1: "TransferFeeConfig",
  3: "MintCloseAuthority",
  4: "ConfidentialTransferMint",
  10: "InterestBearingConfig",
  12: "PermanentDelegate",
  14: "TransferHook",
  16: "ConfidentialTransferFeeConfig",
  18: "MetadataPointer",
  19: "TokenMetadata",
  20: "GroupPointer",
  21: "TokenGroup",
  22: "GroupMemberPointer",
  25: "ScaledUiAmount",
  26: "Pausable",
  28: "PermissionedBurn",
};

/** Role names of the 32-byte authority fields in each extension, by byte offset in the extension value. */
const EXTENSION_AUTHORITIES: Record<number, [number, string][]> = {
  1: [
    [0, "transfer fee config authority"],
    [32, "withheld fee withdraw authority"],
  ],
  3: [[0, "mint close authority"]],
  4: [[0, "confidential transfer authority"]],
  10: [[0, "interest rate authority"]],
  12: [[0, "permanent delegate (can move or burn anyone's tokens)"]],
  14: [[0, "transfer hook authority"]],
  16: [[0, "confidential transfer fee authority"]],
  18: [[0, "metadata pointer authority"]],
  19: [[0, "token metadata update authority"]],
  20: [[0, "group pointer authority"]],
  21: [[0, "token group update authority"]],
  22: [[0, "group member pointer authority"]],
  25: [[0, "scaled UI amount authority"]],
  26: [[0, "pause authority"]],
  28: [[0, "permissioned burn authority"]],
};

export interface ExtensionAuthority {
  extension: string;
  type: number;
  role: string;
  /** null: the field is set to none (all zeros). */
  authority: string | null;
}

export interface Extensions {
  types: number[];
  authorities: ExtensionAuthority[];
  /** TransferHook program id, if any: it runs on every transfer. */
  transferHookProgram: string | null;
}

export function parseMintExtensions(d: Uint8Array): Extensions {
  const out: Extensions = { types: [], authorities: [], transferHookProgram: null };
  if (d.length <= 166 || d[165] !== 1) return out;
  let o = 166;
  while (o + 4 <= d.length) {
    const type = u16(d, o);
    const len = u16(d, o + 2);
    const v = o + 4;
    if (type === 0 || v + len > d.length) break;
    out.types.push(type);
    for (const [at, role] of EXTENSION_AUTHORITIES[type] ?? []) {
      if (at + 32 <= len) out.authorities.push({ extension: EXTENSION_NAMES[type], type, role, authority: isZero(d, v + at) ? null : key(d, v + at) });
    }
    if (type === 14 && len >= 64 && !isZero(d, v + 32)) out.transferHookProgram = key(d, v + 32);
    o = v + len;
  }
  return out;
}

export function metaplexMetadataAddress(mint: string): string {
  return PublicKey.findProgramAddressSync([Buffer.from("metadata"), new PublicKey(METAPLEX).toBuffer(), new PublicKey(mint).toBuffer()], new PublicKey(METAPLEX))[0].toBase58();
}

export function metaplexUpdateAuthority(d: Uint8Array): string | null {
  return d.length >= 65 && d[0] === 4 ? key(d, 1) : null;
}

export function anchorDiscriminator(name: string): Uint8Array {
  return createHash("sha256").update(`account:${name}`).digest().subarray(0, 8);
}

export interface SquadsMultisig {
  configAuthority: string | null;
  threshold: number;
  timeLock: number;
  members: { key: string; initiate: boolean; vote: boolean; execute: boolean }[];
}

export function parseSquadsMultisig(d: Uint8Array): SquadsMultisig | null {
  const disc = anchorDiscriminator("Multisig");
  if (d.length < 8 + 64 + 2 + 4 + 16 + 1 || !disc.every((b, i) => d[i] === b)) return null;
  let o = 8 + 32;
  const configAuthority = isZero(d, o) ? null : key(d, o);
  o += 32;
  const threshold = u16(d, o);
  const timeLock = u32(d, o + 2);
  o += 2 + 4 + 8 + 8;
  o += d[o] === 1 ? 33 : 1; // rent_collector
  o += 1; // bump
  const n = u32(d, o);
  o += 4;
  if (o + 33 * n > d.length) return null;
  const members = [];
  for (let i = 0; i < n; i++, o += 33) {
    const p = d[o + 32];
    members.push({ key: key(d, o), initiate: (p & 1) !== 0, vote: (p & 2) !== 0, execute: (p & 4) !== 0 });
  }
  return { configAuthority, threshold, timeLock, members };
}

export function squadsVault(multisig: string, index: number): string {
  return PublicKey.findProgramAddressSync([Buffer.from("multisig"), new PublicKey(multisig).toBuffer(), Buffer.from("vault"), Buffer.from([index])], new PublicKey(SQUADS_V4))[0].toBase58();
}

export interface StakePoolInfo {
  manager: string;
  staker: string;
  stakeDepositAuthority: string;
  solDepositAuthority: string | null;
  solWithdrawAuthority: string | null;
}

export function parseStakePool(d: Uint8Array): StakePoolInfo | null {
  if (d.length < 400 || d[0] !== 1) return null;
  const manager = key(d, 1);
  const staker = key(d, 33);
  const stakeDepositAuthority = key(d, 65);
  let o = 1 + 32 * 3 + 1 + 32 * 5 + 8 * 3 + 48 + 16; // through epoch_fee
  const futureFee = () => {
    o += d[o] === 0 ? 1 : 17;
  };
  const optKey = (): string | null => {
    if (d[o] === 1) {
      const k = key(d, o + 1);
      o += 33;
      return k;
    }
    o += 1;
    return null;
  };
  futureFee(); // next_epoch_fee
  optKey(); // preferred deposit validator
  optKey(); // preferred withdraw validator
  o += 16 + 16; // stake deposit and withdrawal fees
  futureFee(); // next stake withdrawal fee
  o += 1; // stake referral fee
  const solDepositAuthority = optKey();
  o += 16 + 1; // sol deposit fee, sol referral fee
  const solWithdrawAuthority = optKey();
  return { manager, staker, stakeDepositAuthority, solDepositAuthority, solWithdrawAuthority };
}

export function stakePoolDefaultDepositAuthority(pool: string): string {
  return PublicKey.findProgramAddressSync([new PublicKey(pool).toBuffer(), Buffer.from("deposit")], new PublicKey(STAKE_POOL))[0].toBase58();
}

export interface SplMultisig {
  m: number;
  signers: string[];
}

export function parseSplMultisig(d: Uint8Array): SplMultisig | null {
  if (d.length !== 355 || d[2] !== 1) return null;
  const m = d[0];
  const n = d[1];
  if (n < 1 || n > 11 || m < 1 || m > n) return null;
  return { m, signers: Array.from({ length: n }, (_, i) => key(d, 3 + 32 * i)) };
}
