# Changelog

## 0.1.0 (beta, not audited, 2026-12-07)

- `solana-authority-audit <address>...`: upgradeable programs, SPL Token and Token-2022 mints (with every extension
  authority and Metaplex metadata), SPL stake pools, Squads v4 multisigs.
- Holder classification: disabled, single key, Squads v4 vault (derivation-confirmed), SPL Token multisig, unknown
  program. Grades A to E and ?, method in docs/METHOD.md.
- `keycheck`: local keypair file check that never prints or sends the secret.
- Read-only RPC client with retry on rate limits; mock-RPC tests; example run against public mainnet addresses.
