# How the page was read cold, and what was changed

This is a record of a test of the page. It is not a reference from customers: **the readers were simulated.**

## What was done

1. **Simulated buyers.** Three roles (the head of security of a government department; the finance director of a large
   utility; the head of operations of a public-sector casework service) were each played by two local models, a larger
   and a smaller, on one laptop. Each was given the whole text of the page, every expander opened, and asked for the same
   five things: what it is, what they did not understand, what they did not believe, what is missing for their seat, and
   whether they would take it to a pilot. No cloud model took part. An earlier round (9-10 December) used three other
   simulated readers; its gaps were fixed in commit `ae78c81`.
2. **Every control clicked.** In a real browser: the three tamper buttons and the verify button on the bundle; the reply
   ruler on a deliberately broken reply; the drill with a provider ticked; the judge-again button; the cost calculator
   (every replacement, and a negative input, which it refuses); every link on the page (none dead).
3. **The gates.** The page must pass the house standard's ship gate (at most 1,250 words before any click, no paragraph
   over 45 words, nothing dead): it does, at 1,248.

## What the simulated readers found, and what was done

| They said | What was done |
|---|---|
| They could not place "sealed", "tamper-evident", "mutation gate". | Defined in the page's list of words, in plain words (fixed). |
| "The pass marks were fixed before the run" read to one reader as a reason to doubt. | Said outright, in the same list: that is what stops anyone, the supplier included, moving a bar after seeing the result (fixed). |
| No idea what a task or a contract looks like for a pilot. | The roll-out now shows a real task and a real contract, copied live from the recorded bundle (fixed). |
| Nothing on encryption and keys during a failover. | Answered in the security questions: the bundle and tape are signed, not encrypted; keep them under your own encryption; the signing key never travels (fixed). |
| Cost, pricing, service levels, support. | **Open, and deliberate.** No prices or service levels are on the page: they are the owner's to set per deployment. The page says so. The cost calculator uses only the buyer's own figures. |
| Independent audit, real customer data, a successful pilot elsewhere. | **Open.** None exists. The page says so under the risks and in the limits. A run on a customer's own providers waits for the owner's seal. |
| A step-by-step integration guide for a live casework service. | **Open.** The page gives the roll-out and says plainly what this build does not have: no hosted service, no dashboard, no hook into live traffic. |

The six verdicts split three "yes, with conditions" and three "no". Every condition and every "no" rested on the same three
missing things above (independent review, real data, prices), which editing the page cannot supply and which it states.

## Objections that were misreads, and not acted on

The smaller local model in particular misread or invented: a figure ("1241 of 1998 edits") that is not on the page; "keeps 15
of 24 tasks running" (15 of 24 got worse, which the page says); that a cost analysis was missing from a page with a
calculator. These were not taken as findings. A simulated reader is a test of whether a plain page can be misread, not
a judge of the product.

## Gaps found by clicking through

- The sovereign drill's honest result (with every cloud provider gone, 15 of 24 tasks got worse on the local model, and
  none of the 3 memory-needing requests was answered right there) was only inside an expander, while the visible claim
  summary was all good news. The visible summary now says it (fixed).
- The K3 card reads "119 dated receipts over 1 UTC dates". That sentence is made by the sealed claims code, which
  cannot be changed after the seal, so the grammar stays (**open, cosmetic**).

## A second walk, after the elite pass (14 December 2026)

The page was read cold again by the same three simulated buyers (a security lead, a finance director, a service owner), and every
control was clicked again in a real browser at desktop and phone width. This time each reader had a hard window, so a slow
reader cannot hang the walk.

- **The windows.** Run on a small model on the shared laptop CPU, each reader was given 15 minutes for a 12,000-word page and
  none of the first two finished: both windows ran out with no report. That is recorded here as it happened. The same page text
  (public text only, with the public header, no key and no private data) was then read through the free cloud rung of the
  router, each reader held to a 4-minute window, and each answered in under a minute. The readers are simulated, by a model.
- **What they found that was real, and was fixed.** The first number on the page ("165 of 1998 → 0 of 1998") and the line
  "point at a face" were cryptic to two readers. The first number's label now says what is being counted (edits accepted with
  only the signature checked, then with the key held outside the file checked too), and the crystal line now says to hover or
  touch it to read a claim.
- **What they said that stays open, because it is true.** No cost model for their own operation until they run their own tasks
  (the calculator needs their figures); no independent audit, accreditation or standard signature scheme; no dashboard,
  hosted service or live-traffic hook, so a non-engineer cannot run it; the memory holds whole numbers only; and "15 of 24 got
  worse" on a total cloud loss is a service that carries on but is wrong more often. The page says each of these in words. One
  reader read the in-flight figures as contradictory; they count different things (the four named drills, and the sovereign
  drill's own 3 requests), and the page states them separately.
- **Misreads not acted on.** Two reports mixed their own drafting notes into the answer or stopped before the verdict; one
  called "48 degradations named" an overstatement because a single drill names 8 tasks (the 48 is tasks and contract checks
  over four drills). Not taken as findings.
- **Controls.** The three tamper buttons, verify, rule-on-reply, the drill, judge-again and the cost calculator all work, at
  1024 px and 375 px. At 375 px the first number was cut off and one button and one list overflowed: fixed. The page also opens
  with no network after one visit (checked in a headless browser with the network switched off).

## Limits of this test

Simulated readers, not customers; small and cloud models; two passes. It shows the page can be read and that its controls work, not
that it will persuade a department. A real buyer's questions are the next test.
