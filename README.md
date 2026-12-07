# Solana Authority Audit

See who can upgrade, mint, freeze or reconfigure a Solana program or token, and how each of those keys is held. One
command, read-only, no keys needed.

> **Beta. Not audited.** It reads public chain data and can be wrong about what it does not recognise; check anything
> important yourself. See [SECURITY.md](SECURITY.md).

## Who it is for

- **Holders and integrators** who want to know, before depositing or listing, whether one key can upgrade a program,
  mint more of a token, freeze accounts or move anyone's tokens.
- **Teams** checking their own setup: is the upgrade authority really the multisig they think, with the threshold and
  time lock they think?

## What it reads

| target | authorities |
|---|---|
| upgradeable program (loader v3) | upgrade authority, or none (immutable) |
| SPL Token or Token-2022 mint | mint, freeze; Metaplex metadata update authority |
| Token-2022 extensions | transfer fee config and withdraw, close, confidential transfer (and fee), interest rate, permanent delegate, transfer hook, metadata and group pointers, token metadata and group update, scaled UI amount, pause, permissioned burn |
| SPL stake pool | manager, staker, stake deposit authority (if not the default), SOL deposit and withdraw authorities |
| Squads v4 multisig | threshold, voters, time lock, config authority |

For each authority it then works out **how it is held**: nobody (disabled), one Ed25519 key, a Squads v4 vault (found
through the key's recent transactions and confirmed by deriving the vault address), an SPL Token multisig, or a program
it does not recognise. Layouts were checked against each program's source on 2026-12-07 (see `src/layouts.ts`).

## Grades

A grade describes how an authority is held on-chain, nothing more: not who holds the keys, how they are stored, or
whether the code is safe.

| grade | meaning |
|---|---|
| A | disabled: nobody can use it |
| B | Squads multisig, threshold 2 or more, a time lock, no config authority |
| C | Squads multisig, threshold 2 or more, no time lock; or an SPL Token multisig with m of 2 or more |
| D | a multisig one key can drive (threshold 1, or a Squads config authority) |
| E | one Ed25519 key |
| ? | a program or address this tool does not recognise: read that program yourself |

Every Solana address is an Ed25519 public key, visible on-chain. An attacker able to run Shor's algorithm on a large
enough quantum computer could derive a single key (E); a multisig needs that many of its keys. The method is in
[docs/METHOD.md](docs/METHOD.md).

## Quick start

Node 20.19 or later.

```sh
npm ci
npm run build
node dist/cli.js <program or mint address> [more addresses] [--rpc https://your-rpc] [--json]
```

The default RPC is the public mainnet endpoint, which rate-limits; the tool retries, but your own RPC is faster.
Example output, against a few well-known public addresses, is in [runs/](runs/).

### keycheck: your own key file, locally

```sh
node dist/cli.js keycheck ~/.config/solana/id.json [--against <program or mint>...]
```

Reads a Solana keypair file **on your machine** and prints its public key, whether the file is consistent (secret
matches public half), whether its permissions let other users read it, and, with `--against`, which of the given
programs, mints or pools that key controls. It never prints, logs or sends the secret: only the public addresses you
pass with `--against` go to the RPC, and without `--against` it makes no network call at all. Tests check this
(`test/keycheck.test.ts`).

## Library

Not on npm. From a checkout, after `npm run build`:

```ts
import { Rpc, audit } from "./dist/index.js";
const report = await audit(new Rpc("https://api.mainnet-beta.solana.com"), "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v");
```

## Not covered yet

- Multisig programs other than Squads v4 and SPL Token multisig (they show as `?`).
- Loader v4 programs, Anchor IDL authorities, program-specific admin keys inside a program's own accounts.
- A Squads vault is recognised only if its multisig appears in the vault's recent transactions (`--lookback`, default
  10); otherwise it shows as `?`.

## License

MIT. See [LICENSE](LICENSE).
