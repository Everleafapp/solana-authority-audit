# Security

**Solana Authority Audit is beta software and has not been audited.** It only reads public chain data and never
signs or sends transactions (`src/rpc.ts` refuses any RPC method that is not a read).

## Reporting a vulnerability

Email **leaf@everleaf-app.xyz**. Of most interest: a wrong reading that makes a risky setup look safer than it is, and
any way `keycheck` could leak a secret.

## keycheck and your keys

`keycheck` reads a keypair file into memory, derives its public key, overwrites the buffers it used, and returns the
public key and findings only. It makes network calls only when you pass `--against`, and then sends only those
public addresses. It cannot protect a key that is already exposed (for example a world-readable file on a shared
machine): it tells you, and you should move funds to a new key.

## Limits

A grade describes how an authority is held on-chain at one moment. It is not a judgement of a project and it can be
wrong where the tool does not recognise a holder; those show as `?`.
