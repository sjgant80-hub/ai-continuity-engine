# AI Continuity Engine

**Live: https://sjgant80-hub.github.io/ai-continuity-engine/**

What happens when your AI supplier disappears tomorrow? This is a tested disaster-recovery plan for the AI an operation
runs on, not an API fallback. It keeps one signed **continuity bundle** (agent definitions, memory and state, tool
permissions, business rules, task specifications, benchmark and behavioural contracts), runs the same task suite on
several models, and when a provider vanishes it switches to another provider or a local model, carries the state across,
and writes a **degradation report** naming exactly which tasks and contracts got worse.

Everything on the page is a function of a seed and a tape of model replies. The claims were written down and sealed
before the run: [CLAIMS.md](CLAIMS.md), [SEAL.json](SEAL.json).

| claim | what it says |
|---|---|
| K1 | one signed bundle exports and re-imports byte for byte; every single-field edit is refused by the check named for it |
| K2 | six behavioural contracts, as data, run on any model's reply; deliberately broken replies are caught exactly |
| K3 | the same suite on 3 or more models, a capability matrix per task and per contract, dated receipts, a drift check |
| K4 | four ways a provider vanishes, a switch inside the time bar, the state carried, a degradation report; a plain fallback misses it |

All four claims were ruled on after the sealed run (the cloud stage on 10 Dec 2026 00:06 UTC, the local stage the same day after 08:00 UTC): K1 to K4 pass. A pass is not a promise that a local model is good: with every cloud provider gone, the work moved to a local model in 46 s with nothing unserved, and 15 of the 24 tasks got worse. The report says so; that is what it is for. The page has the worked example, the numbers and the limits.

## Re-run it

```
node --test test/*.test.mjs        # the tests, the page and its ship gate
node scripts/seal.mjs --check      # nothing sealed has changed since the seal
node scripts/run.mjs --check       # the run, made again from data/tape.json with no model, is the committed run
node scripts/gates.mjs --witness <witness.mjs> --check   # the mutation gate, every file clean
```

## What is in it

- `src/` the kernels, each mutation-gated: `answer` (the one answer format and parser), `contracts`, `synth` (a made-up
  refunds desk), `bundle`, `edit` (the single-field adversary), `prompt`, `matrix`, `failover`, `run`, `claims`, `exposure` (what a bad day costs, from your own figures), `offline` (what the service worker keeps for a day with no network)
- `vendor/` copied byte for byte and pinned in `vendor/PROVENANCE.json`: the learned-state ledger and the roll engine
  (from `git-revert-for-ai`), the rotation law and the fail-closed privacy rule of the estate's router (pure functions,
  no key, no address), and LIGHT's SHA-256. LIGHT's dictionary is not vendored.
- `data/` the sealed run: `tape.json` (every model reply), `run.json`, `rows.json`, `bundle.json` (the signed bundle)

## Limits, plainly

The outage is simulated: nothing was switched off at any provider. The tasks are made up and the suite is small. No real
customer's accounts or data were used. The signature is a textbook hash-based scheme, not a standard one, and the demo key
is public. Nothing here makes anyone compliant with any regulation. MIT licence, holder Simon Gant. Supplied by
[AI Native Solutions](https://www.ai-nativesolutions.com). Powered by the Konomi architecture, created by Thomas Frumkin.
