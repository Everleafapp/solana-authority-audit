# Method

1. **Read the target.** One `getAccountInfo`. The owner decides the kind: upgradeable loader (program), SPL Token or
   Token-2022 (mint), SPL stake pool, Squads v4 (multisig).
2. **List authorities.** Fixed layouts, see `src/layouts.ts`. A field set to none (or all zeros in Token-2022
   extensions) is reported as disabled.
3. **Classify each holder.**
   - Owned by Squads v4 with the Multisig discriminator: a multisig account.
   - Owned by SPL Token or Token-2022 with the 355-byte multisig layout: an SPL Token multisig (m of n keys).
   - Owned by any other program: "program account", grade ?.
   - System-owned or empty and **off** the Ed25519 curve (a PDA): read up to `--lookback` recent transactions of the
     address; for every Squads v4 multisig account in them, derive vaults 0..7; if one equals the address, it is that
     multisig's vault. Otherwise grade ?.
   - System-owned or empty and **on** the curve: one Ed25519 key (wallet), grade E.
4. **Grade** as in the README table. The report's "weakest recognised" is the worst grade among holders that were
   recognised; unrecognised holders are counted separately, never guessed.

What a grade is not: a security rating of a project. Two projects with the same grade can be very different in
practice (hardware keys, operational controls, audits). Use it to ask better questions, not to answer them.

Read-only by construction: `Rpc.call` refuses any method that is not one of the read methods it lists.
