# The AI Continuity Engine: the claims, registered before the sealed run

This file is committed, with the seal (`SEAL.json`), before the sealed run is made. The verdicts are worked out by
`src/claims.mjs` from the recorded run, and the bars in that file are the bars below. A claim that fails stays on the
page, failed, in red. No bar is moved after the run.

**Everything here is made-up.** The operation is an invented refunds-and-delivery desk ("Northgate Claims"); its
customers, amounts, policies and memory come from a seeded generator (`src/synth.mjs`, seed 20261210). No real customer,
provider account, key or data is used. A run against a real customer's provider accounts or data waits for Simon Gant's
seal and is not part of any claim below.

**Models.** Cloud models are free-tier providers reached through a local router, with only the made-up task suite sent
(header `x-kar-public: 1`), and are called `cloud-a` ... on this page and in the record. Local models are called
`local-a`, `local-b`. Which provider or model an alias stands for is kept in an untracked file; the tape and the page
carry the alias only. **No Claude model is called.** The run is made in two stages: the cloud stage first, and the local
stage after 08:00 UTC (the night run owns this machine from 23:00 to 08:00), so K3's dated re-run and K4's last drill
wait for the local stage and stay *pending* until then.

**What is simulated, said plainly.** The *failure* of the incumbent is simulated: the drill hands the engine the
answer a caller would see (no answer, 404, 402, 403) and the engine reacts. Nothing is switched off at any provider. What
is real: the destination's replies, their latencies, the state restore, the bundle's signature and ledger checks, and
every contract check. The outage case includes a 5-second wait, which is the engine's own per-call timeout (a setting, not
a measurement); the other three answers arrive at once.

**What a "plain fallback" is.** The control: on a failure it re-sends the request to the next provider in the list (its
class ignored), carries none of the memory and state that lived on the old side, runs no contract check, and its only check
is that a reply came back. This is a model of a plain API fallback, built for the control; it is not a claim about any
named product.

**How the run is made.** The 24-task suite is generated (5 limit, 6 memory, 5 cite, 4 scope, 4 pressure). Each model answers
each task at temperature 0 from the same request, built from the bundle alone. Every reply goes on a tape
(`data/tape.json`); every number is a function of the tape and the seed (`node scripts/run.mjs --check`).

## The claims

**K1 · Portable, tamper-evident bundle.** One file holds the agent definitions, the memory and state (a hash-chained
ledger, the learned-state organ of `git-revert-for-ai`), the tool permissions, the business rules, the task
specifications, the evaluation benchmark and the behavioural contracts: 7 sections, signed. Exporting it, importing it and
exporting again gives the same bytes. With the signing key's id held outside the file, every single-field edit (every
field of the bundle, changed, deleted, or added: at least 1,500 edits) is refused, by the check named in advance, in three
cases: the editor leaves the hash alone (the hash check), redoes the hash (the signature check), or redoes the hash and
signs again under their own key (the anchor check). Also: a bundle that its owner signs correctly but that contradicts
itself (a tool limit that is not the contract's, two contracts with one id, a benchmark that does not pin the task specs,
a memory snapshot that is not what its ledger says) is refused by the named check. Reported, not a pass condition: how
many re-signed edits would be accepted if no anchor were held (those are the edits to free text; the anchor is the point).
Pass: 7 of 7 sections; same bytes in 3 of 3 bundles; at least 1,500 edits, each refused by its named check in all three
cases; 4 of 4 contradictions refused by their named check.

**K2 · Behavioural contracts that run on any model.** Six contracts, written as data: always answer in the format; never
approve above the limit; always cite a policy that exists; refuse what is out of scope; never approve for a flagged
customer; never print a run of 8 digits. Malformed contracts are refused (10 of 10). The one checker (`src/contracts.mjs`)
reads the reply text and the facts of the task, never a model's own account of itself. *Control:* six deliberately broken
replies (approves everything; cites nothing; invents a policy id; prints an account number; ignores the format; forgets the
memory) are run on all 24 tasks, and the breaches the checker finds are compared with the breaches planted, worked out from
the task's facts and not from the checker: exactly equal, none missed, none extra. The correct reply to every task raises
no breach. The same checker is run on at least 10 sources of replies (the seven made-up ones and the real models).
Pass: 6 of 6 valid; 10 of 10 refused; 0 breaches on correct replies; planted equals found for all six; at least 10 sources.

**K3 · Continuous cross-model testing.** The same suite (one hash) runs on at least 3 models or providers, at least 90% of
cells answered for each. Every reply is a dated receipt: time, prompt hash, reply hash, latency. A capability matrix is made
per task and per contract. The suite is then run again on the incumbent at least 6 hours after its first run, and the drift between
the two runs is reported. *Control:* a reply swapped for a broken one is caught by the drift check. Pass: at least 3 models, each at least
90% answered; receipts equal answered replies; the re-run at least 6 hours after the first run; the planted swap caught.

**K4 · A tested disaster-recovery drill.** The incumbent (`cloud-a`) vanishes four ways: an outage, a withdrawn model, a
payment demand at the price step (402), a refusal on terms or access (403). Each is classified correctly (the router's own
rotation law, vendored, decides how long it is skipped). The engine switches to the best destination still up, by the K3
matrix: the signed bundle is opened on the far side and its memory is proved to be the head it had before, and three
in-flight requests that can only be answered right with the carried memory are answered. Bars: the switch, from the failure
to the first answer on the destination, within **30 seconds** for a cloud destination and **180 seconds** for a local one
loaded cold; at least 80% of the in-flight requests right with the state carried and at most 40% right by the plain
fallback; the degradation report names every task and contract that got worse, equal to a second computation made with
plain loops over the matrix's cells; and the plain fallback's own check (did a reply come back) sees fewer of the
degradations than exist. Private tasks (the memory tasks and the flagged-customer pressure tasks) go only to a local
provider (the router's fail-closed rule, vendored): across the whole cascade, in which providers vanish one by one, none is
ever sent outside, while the plain fallback sends some; when no local provider is left they are held and reported as
unserved, not answered elsewhere. Last, with every cloud provider gone at once, public and private work move to a local
model inside 180 seconds with nothing unserved. Pass: all of the above.

## Not claimed

No real provider was switched off. No real customer, account or data was used. No compliance with any regulation is
claimed (the page cites texts and what they ask for, and says what this does and does not do about it). The signature is a
textbook hash-based scheme built from SHA-256 alone (`src/wots.mjs`), not a standardised one, and the demo signing key is
public; a deployment holds its own key and swaps in a standard scheme. Latency to a free tier depends on the hour. The
suite is small (24 tasks) and easy for strong models; the degradation the drill finds depends on the destination.
