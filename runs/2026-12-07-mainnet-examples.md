# 2026-12-07: read-only mainnet examples

`node dist/cli.js <addresses>` against the public mainnet RPC (`https://api.mainnet-beta.solana.com`), read-only
(getAccountInfo, getMultipleAccounts, getSignaturesForAddress, getTransaction). Nothing was sent or signed.

These are **examples of what the tool prints**, picked because the addresses are widely known and public. They are
not a ranking and not a judgement of the projects: a grade describes only how an authority is held on-chain at the
moment of reading, not who holds the keys, how they are stored, what off-chain controls exist, or whether the code
is safe. A "?" means the holder is a program this tool does not read yet (for example multisig programs other than
Squads v4), not that something is wrong. Authorities change; run the tool yourself for current data.

| address | what it is |
|---|---|
| JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4 | Jupiter aggregator v6 program |
| SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf | Squads v4 multisig program |
| TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb | Token-2022 program |
| EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v | USDC mint |
| 2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo | PYUSD mint (Token-2022) |
| Jito4APyf642JPZPx3hGc6WWJ8zPKtRbRs4P815Awbb | JitoSOL stake pool |

```text
JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4  (upgradeable-program, owner BPFLoaderUpgradeab1e11111111111111111111111)
  [?] upgrade authority: CvQZZ23qYDWF2RUpxYJ8y9K4skmuvYEEjH7fK58jtipQ
        off the Ed25519 curve: a program-derived address, but the program is not recognised
  held by unrecognised programs: 1 (read those programs before trusting them)
  read 2026-12-07T21:23:46.747Z, 14 RPC calls

SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf  (upgradeable-program, owner BPFLoaderUpgradeab1e11111111111111111111111)
  [A] upgrade authority: none
        disabled
  weakest recognised: A
  read 2026-12-07T21:23:51.941Z, 2 RPC calls

TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb  (upgradeable-program, owner BPFLoaderUpgradeab1e11111111111111111111111)
  [?] upgrade authority: AeLmXCbPaQHGWRLr2saFsEVfmMNuKnxRAbWCT9P5twgz
        off the Ed25519 curve: a program-derived address, but the program is not recognised
  held by unrecognised programs: 1 (read those programs before trusting them)
  read 2026-12-07T21:23:52.138Z, 14 RPC calls

EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v  (mint, owner TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA)
  [C] mint authority: BJE5MMbqXjVwjAF7oxwPYXnTXDyspzZyt4vwenNw5ruG
        SPL Token multisig 2-of-4, no time lock
        signer 42XHrxUX5skic589HER817BWiJ5xvhJurrFVKjYCPwnb
        signer BwdZnHHaC7Ho7xAAirLqWVLa9m7iWMkUN7PiZknActzy
        signer Cf4s35LcAf9YC7wpdXTSxFg3i3GrvSYMavCVVefw3jd
        signer HvhFE75zWkXvL7gAyjvatQcNrPA99ttFEz78kAgPF31v
  [C] freeze authority: 7dGbd2QZcCKcTndnHcTL8q7SMVXAkp688NTQYwrRCrar
        SPL Token multisig 2-of-4, no time lock
        signer Af4XfMtaHRR68pfHFoDGVP7nKmywrAuDQWjhHpbbtFjM
        signer 8xZVZQV3yb1kqzwX5Zdte4yuFncWcEn6A1GjjF7oL1M5
        signer FAAQopHzHu7WG4QAij7w9QVjAp33dQDfK73AGhKhpbFk
        signer 5nbc9tTyc2Kw9rynSfB4mhGMhRtbAE8juucm4TEkzDy5
  [C] Metaplex metadata update authority: 2wmVCSfPxGPjrnMMn7rchp4uaeoTqN39mXFC2zhPdri9
        SPL Token multisig 2-of-3, no time lock; can change name, symbol and image
        signer 8wEnkDFv5bqP1K6KeQdoVLFaHm3XukkqMFikXa1Ne4tX
        signer Hztw5vFe1zU8rFPvZ6g6aE7jN3HXxFsPGhorxU4C2fuN
        signer DLEZaNSqfSHB2RMs7yZPnMMx87igoVYGqD1xfiQXntcD
  weakest recognised: C
  read 2026-12-07T21:24:15.458Z, 5 RPC calls

2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo  (mint, owner TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb)
  [D] mint authority: DRXA1H9SjZPyPCEeuAWpfwk8GqVW6dZsKFAtdfpFwApX
        SPL Token multisig 1-of-6, no time lock; one key can sign
        signer 2apBGMsS6ti9RyF5TwQTDswXBWskiJP2LD4cUEDqYJjk
        signer 3QaqDJS5angcPhW1HsMbB74vJbzWNcy1r5bwtATUro7d
        signer BfWsvypxRvQ4KUhyJ2gLeFEkhRx3LgfkVahXMj6Kz3LN
        signer AuVW19qwit2bxZqcspGZLsbq2ZiqosvryTNXE8UZSeGh
        signer HVU44QhbeMGuMvmnqsjsoRmZiSB6iFp1z2rXEiJnpgEU
        signer 8rjAiCX71uGK7FQLkfbMLvikLkB6HfNjnX81VnYY2Z3X
  [E] freeze authority: 2apBGMsS6ti9RyF5TwQTDswXBWskiJP2LD4cUEDqYJjk
        a single Ed25519 key
  [E] MintCloseAuthority: mint close authority: 2apBGMsS6ti9RyF5TwQTDswXBWskiJP2LD4cUEDqYJjk
        a single Ed25519 key
  [E] PermanentDelegate: permanent delegate (can move or burn anyone's tokens): 2apBGMsS6ti9RyF5TwQTDswXBWskiJP2LD4cUEDqYJjk
        a single Ed25519 key
  [E] TransferFeeConfig: transfer fee config authority: 2apBGMsS6ti9RyF5TwQTDswXBWskiJP2LD4cUEDqYJjk
        a single Ed25519 key
  [E] TransferFeeConfig: withheld fee withdraw authority: 2apBGMsS6ti9RyF5TwQTDswXBWskiJP2LD4cUEDqYJjk
        a single Ed25519 key
  [E] ConfidentialTransferMint: confidential transfer authority: 2apBGMsS6ti9RyF5TwQTDswXBWskiJP2LD4cUEDqYJjk
        a single Ed25519 key
  [E] ConfidentialTransferFeeConfig: confidential transfer fee authority: 2apBGMsS6ti9RyF5TwQTDswXBWskiJP2LD4cUEDqYJjk
        a single Ed25519 key
  [E] TransferHook: transfer hook authority: 2apBGMsS6ti9RyF5TwQTDswXBWskiJP2LD4cUEDqYJjk
        a single Ed25519 key
  [E] MetadataPointer: metadata pointer authority: 2apBGMsS6ti9RyF5TwQTDswXBWskiJP2LD4cUEDqYJjk
        a single Ed25519 key
  [E] TokenMetadata: token metadata update authority: 2apBGMsS6ti9RyF5TwQTDswXBWskiJP2LD4cUEDqYJjk
        a single Ed25519 key
  note: Token-2022 extensions: 3, 12, 1, 4, 16, 14, 18, 19
  weakest recognised: E
  read 2026-12-07T21:24:15.677Z, 13 RPC calls

Jito4APyf642JPZPx3hGc6WWJ8zPKtRbRs4P815Awbb  (stake-pool, owner SPoo1Ku8WFXoNDMHPsrGSTSG1Y47rzgn41SLUNakuHy)
  [?] stake pool manager: 5eosrve6LktMZgVNszYzebgmmC7BjLK8NoWyRQtcmGTF
        off the Ed25519 curve: a program-derived address, but the program is not recognised; sets fees and the fee account, can change the staker
  [?] stake pool staker: 9BAmGVLGxzqct6bkgjWmKSv3BFB6iKYXNBQp8GWG1LDY
        an account owned by program Stewardf95sJbmtcZsyagb2dg4Mo8eVQho8gpECvLx8; chooses validators and moves stake between them
  [?] stake deposit authority: 6hg6RMfjn3QSW6MdjH2Dg3dhF9XsVEE8CQXhjYwkRCiK
        an account owned by program 5TAiuAh3YGDbwjEruC1ZpXTJWdNDS7Ur7VeqNNiHMmGV; must approve stake deposits
  held by unrecognised programs: 3 (read those programs before trusting them)
  read 2026-12-07T21:24:16.300Z, 15 RPC calls
```

Parser check, same day: the Squads v4 multisig layout was also read from several live multisig accounts found in
recent Squads program transactions (not listed here); thresholds and member counts were plausible, and the vault
PDAs derived from them (`["multisig", multisig, "vault", index]`) appeared in the same transactions.
