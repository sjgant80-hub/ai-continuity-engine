# Run log: what happened while the sealed run was made, said plainly

Written beside the run, not sealed. The claims, bars and controls (CLAIMS.md, SEAL.json, seal commit 554b094) were fixed before
any of this, and none was moved.

**Stage 1, the cloud stage, 10 December 2026 from 00:05 UTC.** The code, the bars and the controls had been sealed at 00:05 UTC.

- Five cloud providers were set up. Three are in the run: `cloud-a` (a large open-weights model on a free tier), `cloud-i` (the
  smaller sibling of the same family, same host) and `cloud-g` (a different family, another host).
- Two further providers (`cloud-d`, `cloud-h`, one host serving two models) answered the first request with a rate-limit status (429),
  and the router that fronts them then skipped them until its next daily reset. **None of their replies is in the tape.** They were
  left out of the ladder. A first start of the run also reached them for a few seconds before it was stopped and restarted with the
  working providers only; the three providers' replies from that start were kept (they were already on the tape and are in the
  run), the failed attempts were removed so that they would be asked again.
- A sixth provider answered, but took about 52 seconds per reply, so it could not meet the 30-second switch bar as a destination.
  It was **left out of the ladder before any of its replies was kept**. A deployment with a recovery-time objective would do the same.
  This is a choice of what to test, and it is shown here instead of hidden.
- One provider's daily call cap, set in the local router copy, was raised twice (a cap of 45, then 80, then 130 calls a day) because the
  destination of the drill needed about 100 calls. The raise is inside that provider's published trial allowance. No cap of
  anyone else's was raised.
- Failed attempts (a request that got no usable reply after 8 tries) are written on the tape as a gap. One gap is in the run: `cloud-i`
  answered 23 of 24 tasks, which is 95.8%, over the bar's 90%.
- The model names and provider names are not published: the tape and the page carry the aliases only.
- No Claude model was called.

**Stage 2, the local stage, waits for 08:00 UTC.** The night run owns this machine from 23:00 to 08:00. K3's re-run of the incumbent
(at least six hours after its first run) and K4's last drill (every cloud provider gone at once) need a local model, so they stay
pending, shown as pending, until then.
