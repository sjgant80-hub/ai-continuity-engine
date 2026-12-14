# Follow-up: can the local fallback be made better? Bars written before the run

This is **not** one of the four sealed claims. K1 to K4 stay exactly as sealed (SEAL.json, commit 554b094), and their run
(data/run.json, data/tape.json) is not touched. This is a second, separate measurement, with its bars written here first, in a commit
that is on GitHub before any model is tuned.

## The defect it answers

In the sealed run, with every cloud provider gone, the local fallback (alias local-b) served all 24 tasks but 15 of 24 got worse, 12
contract checks broke, and its 3 in-flight requests that need the memory were answered 0 of 3 right. The sealed bar did not ask for
better; the page says so. This follow-up asks whether the defect can be reduced for real.

## The method

1. **A small open-weight model is tuned on made-up tasks, on a free GPU, public data only.** The tuning set is data/tune/train.jsonl:
   473 examples from 16 other made-up worlds (seeds 101 to 116; neither the practice seed nor the sealed seed), each with the exact system
   text and memory the engine sends and the right reply as the target, plus extra made-up policy questions and out-of-scope requests.
   Alias of the tuned model: **local-t**. Its base model is not named on this page.
2. **The held-out requests are never in training.** The 24 tasks of the sealed world and the 15 in-flight requests of the drills are the
   held-out set. `scripts/make-tune-set.mjs` drops every training example whose user text equals a held-out request (87 were dropped),
   and checks the written set again: it refuses to write one with a single equal text. The count is in data/tune/meta.json.
3. **The sealed code does the judging, unchanged.** The tuned model's replies to the held-out prompts are added to a copy of the sealed
   tape under the alias local-t, and `derive` (src/run.mjs, sealed) makes the run again. Nothing in src/ is edited.
4. **Whatever comes out is published, as it came out.**

## The bars (written before the run)

| id | bar | the sealed untuned local-b figure |
|----|-----|-----------------------------------|
| F1 | with every cloud provider gone and local-t as the destination, fewer than 15 of 24 tasks get worse | 15 of 24 |
| F2 | fewer than 12 contract checks broken | 12 |
| F3 | at least 2 of the 3 in-flight requests that need the memory are answered right, with the state carried | 0 of 3 |
| F4 | zero training examples equal a held-out request (data/tune/meta.json and test/tune.test.mjs) | n/a |

"Fixed" would be 0 of 24 worse, 0 contract checks broken and 3 of 3. That is stated, not a bar: it is what the work aims at, and the
numbers say how far it got. The candidate for the bars is the larger of two sizes tried with the same recipe; the smaller is reported
too and is not a candidate.

## What this does not show

- The tasks are made up, and the held-out ones come from the same generator as the training ones, with different customers, amounts,
  order numbers and memory. So it shows that a small model tuned on an operation's own kind of task can do that operation's tasks. It does
  not show that a small model is safe on tasks it was not tuned for.
- The tuned model's replies were made on a rented consumer GPU (a 24 GB RTX 3090 on a rented cloud box), not on the hardware a department would use. Quality is what is measured here.
  The time to switch to it on a laptop is not re-measured, and the sealed 46.4 s is for the untuned local model.
- One tuning run per size, one seed. A second run could land a little differently.
- No real customer, account or data was used.

## Status (14 December 2026, 19:25 UTC): run, and the bars pass

The free-GPU job never left its queue (it sat QUEUED for the whole four-hour window), so the same recipe, unchanged (r=16, alpha=32,
lr 2e-4, 3 epochs, seed 7, the same 473 examples, the same 78 held-out prompts, greedy replies), was run on a rented RTX 3090.
The only differences from the queued job: the working folder, adapters saved, and the two public base models fetched file by file
because the host's shared address was rate limited by the model hub's API. Training took about 5 minutes for the smaller size and
8 for the larger; the whole rented session, set-up and a failed first host included, cost about 14 US cents at the rented rate. The sealed deriver (`node scripts/followup.mjs make`)
then judged the replies with the sealed code, unchanged. Files: data/followup/ (replies, provenance, followup.json).

| | untuned local-b (sealed run) | tuned larger (local-t, the candidate) | tuned smaller (local-s, not a candidate) |
|---|---|---|---|
| tasks served | 24 | 24 | 24 |
| tasks right | n/a (served all 24) | 24 of 24 | 23 of 24 |
| tasks worse than the cloud run | 15 of 24 | **0 of 24** | 1 of 24 |
| contract checks broken | 12 | **0** | 0 |
| in-flight requests right, state carried | 0 of 3 | **3 of 3** | 3 of 3 |

F1 pass (0 < 15). F2 pass (0 < 12). F3 pass (3 >= 2). F4 pass (0 of 473 training examples equal a held-out request; checked by
test/tune.test.mjs). "Fixed", the stated aim, was reached on these made-up tasks for the larger size: 0 of 24 worse, 0 contract checks
broken, 3 of 3. This is what the caveats above are for: the held-out tasks come from the same generator as the training ones, one run
per size, one seed, and it says nothing about tasks the model was not tuned for. The sealed claims K1 to K4 are untouched.
