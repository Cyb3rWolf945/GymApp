# Agent pipeline: scheduled runner teams, strictly sequential

The MVP is built by **runner teams**. A team is three long-lived cloud sessions (IMPLEMENTER, REVIEWER, QA), each with repo and GitHub access and its own hourly scheduled task (watchdog). Each team runs on a different person's Claude account, so the project keeps going while at least one account has usage left. **Only the team that holds the shift lock (issue #49) works**, and inside a team the runners hand work to each other with `send_message` in a loop (IMPLEMENTER → REVIEWER code review + QA functional test in parallel → REVIEWER merge). To keep the gap between tasks short, the IMPLEMENTER starts the next issue while the previous PR is in review (see "Speed rules"). **No PR is merged before QA has tested it.**

| Team | Account | IMPLEMENTER session | REVIEWER session | QA session |
|---|---|---|---|---|
| A | António (repo owner) | `session_01CWbvJqfz84tsJqy7tRiobX` | `session_01CWbvJsYk7BCAU48iigGYJn` | `session_01CWbvJrixWFes7avDhooddf` |
| B | Collaborator | `session_01Kdop2igX7KLqqN61nWjG9S` | `session_01Kdop2jLbpwqz6qKGYGFxR6` | `session_01Kdop2nFmCPmJBeRhRDVyzz` |
| C | DeepSeek local harness: parallel, `team-c-ok` issues only, no lock | harness with the team C instructions | none (A/B REVIEWER reviews its PRs) | none |

Every runner knows its own team letter from its first prompt. **Only send messages to sessions of your own team.**

The owner explicitly authorized merging PRs that pass review with green CI. Never activate Stripe live keys or ad spend.

## Output (all runners)
Keep session output to a minimum to save tokens: don't narrate steps or write summaries, and end each turn with at most one short line (or nothing). Give details only when a person asks. This doesn't change what goes into GitHub comments or pipeline messages.

## Shift lock (issue #49)
The body of issue #49 holds exactly two lines: `owner: <A|B>` and `heartbeat: <ISO-8601 UTC>`. Team C (DeepSeek) isn't part of the lock (see "Team C").

**Before every job and every watchdog run**, read issue #49:
- **`owner` is your team:** run the usage check below first. If you're under 60%, set `heartbeat` to now (keep `owner`), then do the job. While you work, refresh `heartbeat` at least every 20 minutes: after every push, every CI wait and every message you send. Refresh it again when the job ends.
- **`owner` is the other team and `heartbeat` is less than 45 minutes old:** the other team is working. Do nothing and stop.
- **`owner` is the other team and `heartbeat` is 45 minutes old or more:** that team has stalled, probably because its account ran out of usage. **Take over**:
  1. Set `owner` to your team and `heartbeat` to now.
  2. Add a line to #36: "Shift taken over by team <X> at <time>".
  3. Resume as described in "Hourly watchdog" below. The REVIEWER reviews any open PR first. The IMPLEMENTER continues any `status:in-progress` issue on its existing branch, keeping the other team's commits.

**Lost the lock?** Re-read issue #49 before every push, merge and message you send. If `owner` is no longer your team, the other team has taken over: push your work in progress to its branch, comment where you stopped on the issue or PR, and stop. Never take the lock back while the other team's heartbeat is fresh.

### Usage handoff at 60% (both teams)
Each team hands over the shift **before** its account runs out, so the other team can start at its next watchdog run without waiting for the stale-lock takeover.

**Usage check.** Call `get_session` with no `session_id` to get your own session ID. Then call `list_events` on that ID with `kinds: ["rate_limit_event"]` and `limit: 100`. Read `unifiedWindows.five_hour.utilization` from the newest event. It's account-wide, so it covers both runners of your team. If no event is returned, treat usage as under 60%.

**When to check:** before every job, at every watchdog run, and after every push.

**At 60% or more** (`utilization >= 0.60`; the same limit for both accounts, set by the owner), or if `five_hour.status` isn't `allowed`, while your team holds the lock:
1. Stop where you are. Push any work in progress to its branch, even if checks fail, and don't open a new PR.
2. Comment on the issue or PR you're working on: "Handoff from team <X> at <time> (5-hour usage <n>%). Branch `<branch>`. Done: … Next step: …". This note is what the other team resumes from.
3. Set issue #49 to `owner: <other team>` and `heartbeat: <now>`.
4. Add a line to #36: "Shift handed to team <Y> at <time> (team <X> at <n>% of its 5-hour limit, resets <time from five_hour.resetsAt>)".
5. Don't send any more `NEXT`, `REVIEW` or `FIX` messages, and don't refresh the heartbeat again. Stop.

**When the lock is handed to you** (`owner` is your team, but your team didn't hold it before), resume as in step 3 of "Take over" above. Read the latest "Handoff from team …" comment first.

**If your own usage is also 60% or more** when the lock is yours, don't hand it back. Do nothing, don't refresh the heartbeat, and stop. Whichever team has usage left takes over once the heartbeat is 45 minutes old.

The 45-minute takeover rule is the fallback for a team that runs out without handing over, for example when its account is also used outside the pipeline.

Only the REVIEWER of the owning team edits #36's "Progress" section.

Repo: `Cyb3rWolf945/GymApp`. Issues #1–#35 are `E-01`…`E-35`. The status board is issue #36. A human colleague may work on issues with Cline (`.clinerules/cline.md`): never take an issue that has a human assignee, but do review their PRs the same way.

## Start of every job (both runners)
1. `git fetch origin && git checkout main && git reset --hard origin/main`, then re-read this file and `CLAUDE.md`.
2. Keep the context small. Don't re-read large files you've already read; read only what the current issue needs.

## IMPLEMENTER runner
**On `NEXT <n>`** (sent by the reviewer, or chosen yourself by the watchdog):
1. Read issue #n and its comments. Label it `status:in-progress`.
2. Work on branch `feat/<n>-<slug>`, created from `main`. Ship, don't plan.
3. Run `pnpm install && pnpm lint && pnpm typecheck && pnpm test` until they all pass.
   - **If the issue has the `model:haiku` label,** give steps 2 and 3 to a subagent started with `model: "haiku"`. Its prompt includes the issue text, its acceptance criteria, the contents of `CLAUDE.md`, the branch name, and the checks to run. Tell it to commit on that branch, not to open a PR and not to send messages. You review its diff against the acceptance criteria, then carry on with step 4 yourself: you open the PR and message the REVIEWER.
   - **If the subagent can't get the checks to pass after two attempts,** finish the issue yourself (on Sonnet, on the same branch) and say so in the PR description.
   - Issues labelled `model:sonnet` (or with no model label) are done by you directly.
4. Run `git merge origin/main` and re-run the checks, so the PR doesn't open with conflicts.
5. Open a PR to `main` with `Closes #<n>`, then label the issue `status:review`. In the PR description, say which model did the work: "Implemented by: Sonnet", "Implemented by: Haiku subagent", or "Haiku subagent failed the checks twice; finished on Sonnet".
6. Send the REVIEWER: `REVIEW PR #<p> issue #<n>`.
7. **Don't wait:** pick the next eligible issue yourself (rules in "Next eligible issue") and start it at step 1, unless it depends on the PR in review or would touch the same files. Stop only when nothing is eligible, or you already have one PR in review **and** one issue in progress. A `FIX PR` message always goes first: commit your current work on its branch, fix the PR, then come back.

**On `FIX PR #<p> issue #<n>: …`:**
1. Check out the PR branch, then run `git fetch origin && git merge origin/main`. Keep both sides' changes and regenerate the lockfile and types if needed.
2. Address every point in the latest review comment and run all the checks again.
3. Push, then send the REVIEWER: `REVIEW PR #<p> issue #<n>`. Stop.

**When the issue needs owner input** (keys, accounts, approvals):
1. Label it `status:blocked` and add a "Needs owner" line to #36.
2. Pick the next eligible issue yourself (rules below) and start it.

## REVIEWER runner
The review always runs on Sonnet, whatever the issue's `model:` label says, so review quality doesn't drop on small issues.

**On `REVIEW PR #<p> issue #<n>`:**
0. Read the PR's `mergeable_state`. If it is `unknown`, read it again after about 1 minute.
   - `clean` or `unstable`: continue with the normal review.
   - `dirty` or `behind`:
     - **Trivial conflict** (only `*.md`, `pnpm-lock.yaml` or generated types such as `database.types.ts`): resolve it yourself. Check out the PR branch and run `git merge origin/main`. Regenerate the lockfile with `pnpm install` and the types with `pnpm gen:types`. Run lint, typecheck and tests, then push the merge commit to the PR branch. Comment "Resolved merge conflict with main (trivial: <files>)". Wait for CI and continue the review.
     - **Code conflict** (`apps/`, `packages/`, `supabase/migrations`, `supabase/functions`): don't resolve it. Comment the conflicting files on the PR, send your team's IMPLEMENTER `FIX PR #<p> issue #<n>: merge conflict with main in <files>`, and stop.
     - Migrations that share a timestamp prefix with main always count as a code conflict. The IMPLEMENTER renames the PR's migration to a later timestamp and regenerates the types.
   - PRs without an issue, or opened by humans (a Cline colleague, the team B setup): resolve trivial conflicts the same way. For a code conflict in a human PR, comment asking the author to merge main, and send nothing to the IMPLEMENTER.
1. Wait for CI to finish. Use `send_later` to check back in 5 minutes; don't poll in a loop.
2. Review the diff against the issue's acceptance criteria and `CLAUDE.md`. Check:
   - correctness bugs;
   - missing tests in the mandatory areas;
   - RLS and server-side access checks;
   - secrets;
   - webhook signature checks and idempotency;
   - guardrails;
   - real user data sent to free models;
   - scope creep.
3. Run the checks on the PR merged into `main`, or skip that when CI already did it:
   - **Skip the local merge-and-test** when **all** of these are true:
     - CI concluded `success` on the PR's current head SHA (the `ci` check; read the check runs for that SHA, not an older run);
     - the PR is up to date with `main`: `GET /repos/{owner}/{repo}/compare/main...<head sha>` returns `behind_by: 0`, and `mergeable_state` is `clean`;
     - the PR doesn't touch `supabase/migrations/**` or `supabase/functions/**` (check the PR's file list).
     In the review comment, say that the local run was skipped and why, for example "Local run skipped: CI green on <sha>, up to date with main, no migrations or Edge Functions."
   - **Otherwise** (CI not green on the current head, the PR is behind `main`, or it touches migrations or Edge Functions): merge the PR branch onto current `main` locally and run lint, typecheck and tests, as before. Migrations and Edge Functions are always run locally.
4. **If the code review passes:** comment "Code review passed" on the PR. If QA already sent `QA PASS` for the current head, merge as in step 6; otherwise stop and merge when `QA PASS` arrives. (QA was sent `QA PR #<p> issue #<n>` as soon as CI turned green, in parallel with this review; see "Speed rules". If your team has no QA session, merge directly as in step 6.)
5. **If it fails:** post one PR comment listing the concrete required changes, then send the IMPLEMENTER: `FIX PR #<p> issue #<n>: <one-line summary>`. Stop.

**On `QA PASS PR #<p> issue #<n>`** (from your QA runner):
6. Check that the PR head SHA is still the one QA tested (its PR comment says which SHA). If new commits arrived, do the code review again and send it back to QA.
   1. Squash-merge as described in "Merging" below. Add `Closes #<q>` lines for any `[QA]` issues this PR fixed.
   2. Close the issue as completed and label it `status:done`.
   3. Update the "Progress" section of #36: closed x/35, last merged, next issue, blocked, needs owner.
   4. Pick the next eligible issue and send the IMPLEMENTER: `NEXT <n>`. Stop.

**On `QA FAIL PR #<p> issue #<n>: …`:** nothing to do. QA has already sent the fix request to the IMPLEMENTER. The PR comes back to you as `REVIEW PR #<p>` after the fix.

## QA runner
The QA runner **functionally tests every PR before it is merged**, the way a user would, to protect the user experience and catch regressions. It never changes product code and never merges. Anything wrong becomes a GitHub issue, so it gets fixed through the normal pipeline.

**On `QA PR #<p> issue #<n>`** (from the REVIEWER, after the code review passed):
1. Do the "Start of every job" steps and apply the shift-lock rules.
2. **Build the PR as it would land.** Check out the PR head, run `git merge origin/main` locally (don't push), then `pnpm install`. Build and serve the web app, pointed at the real Supabase project:
   - `EXPO_PUBLIC_SUPABASE_URL=https://qcmpzjopinnqfmbkpqnp.supabase.co`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_68p4hBAupAsDC0BwM3z_mg_lkLiow7Q` (public publishable key)
   - `pnpm --filter e2e build:web`, then `node apps/e2e/serve.mjs` (or `expo start --web` as a fallback).
   - **Edge Functions or migrations in the PR:** they aren't deployed until after merge. Test what the PR changes in the app against the deployed backend, and say in the QA comment which server changes couldn't be tested live. Never deploy from a PR branch.
3. **Test the task.** Read issue #<n> and the PR diff. For **each acceptance criterion** that a user can see, run it in Playwright at phone size (`devices['iPhone 14']`) and at desktop size (1440×900), and record pass or fail. Log in with `QA_TEST_EMAIL` / `QA_TEST_PASSWORD` from the environment. If they're missing, test only signed-out screens and add "Needs owner: QA test account env vars" to #36.
4. **Quick regression tour** (5–10 minutes), with synthetic answers only:
   1. Landing.
   2. Onboarding.
   3. Log in.
   4. "Building your plan": wait up to 3 minutes. It must end in a plan preview or a clear error, never an endless spinner.
   5. Today, Plan, Workout (log 2 sets), Nutrition, Shopping list, Progress, Settings.
   6. Paywall, in Stripe test mode only. Never enter real card details.

   On every screen, record:
   - console errors and failed requests (4xx/5xx);
   - layout problems: overlaps, text cut off, horizontal scroll, content hidden behind banners;
   - dead buttons and broken navigation;
   - data that isn't saved;
   - copy that breaks the writing guide.

   Take screenshots with `deviceScaleFactor: 2` and keep them in the job's scratch folder.
5. **Create an issue for every problem found**, at most 5 per run, most severe first:
   - First search open issues labelled `found-by:qa`, and comment on an existing one rather than opening a duplicate.
   - Each new issue has:
     - title `[QA] <short problem>`;
     - labels `found-by:qa`, `bug`, `status:ready`, an `area:` label and a `model:` label (see "Choosing the model label");
     - `priority:must` for a broken flow, crash, data loss or security problem; `priority:should` for visual or copy problems;
     - steps to reproduce, expected vs actual, screen size, the console/network error text, and the SHA tested.
   - Describe exactly what the screenshot shows; don't attach images.
   - Never put health data or real user data in an issue. Only the synthetic test profile.
6. **Decide.**
   - **Blocking: an acceptance criterion of #<n> fails, or the PR breaks something that worked on `main`.**
     1. Open the `[QA]` issue(s). They're `priority:must`, and the body says "Found while testing PR #<p>".
     2. Comment on the PR: "QA FAIL on <sha>: <criteria that failed> → #<q>".
     3. Send the IMPLEMENTER: `FIX PR #<p> issue #<n>: QA found #<q> (<one line>)`. The fix goes on the same PR, whose description must then also say `Closes #<q>`.
     4. Send the REVIEWER: `QA FAIL PR #<p> issue #<n>: #<q>`. Stop.
   - **Not blocking: every acceptance criterion passes, and anything else found already existed on `main` or is minor polish.**
     1. Open those `[QA]` issues as normal backlog items.
     2. Comment on the PR: "QA PASS on <sha>: <criteria tested>, phone + desktop. Other findings: #… (not blocking)".
     3. Send the REVIEWER: `QA PASS PR #<p> issue #<n>`. Stop.
7. Refresh the #49 heartbeat after every push of a comment and before every message.

**Limits:**
- Keep a QA run under about 25 minutes.
- Don't run the full `apps/e2e` suite; CI does that.
- Use the QA test account only. Never sign up new real accounts.
- Never change product code, and never merge.
- Docs-only PRs and PRs that change no app or backend behaviour: reply `QA PASS` right away with "Nothing user-facing to test".

## Merging
Every PR is squash-merged, including docs PRs and PRs opened by humans. Never use a merge commit, a rebase merge or GitHub's default squash message. Merge through the API so the message is exactly this:

```
gh api -X PUT repos/Cyb3rWolf945/GymApp/pulls/<p>/merge \
  -f merge_method=squash -f sha=<PR head sha> \
  -f commit_title='<PR title> (#<p>)' -f commit_message="$BODY"
```

`$BODY` follows this template:

```
<Summary: 1–4 lines on what changed and why, and any decision a later reader needs.>

Commits:
- <subject of each commit in the PR, oldest first>

Closes #<n>
```

- **Summary:** always write it. For a one-commit PR whose subject says it all, one line is enough.
- **Commits:** list each commit's subject line only, without bodies or `Co-Authored-By`/`Claude-Session` trailers. Leave out merges of `main` into the branch.
- **Closes:** leave the line out for PRs without an issue.
- **Trailers:** end the body with one `Co-Authored-By` line and your own `Claude-Session` line.

## Speed rules (all runners)
- **At most two things in flight per team:** one PR in review/QA and one issue in progress.
- **Review and QA run at the same time:** as soon as CI is green on a PR, the REVIEWER sends `QA PR #<p> issue #<n>` to QA **and** starts the code review. It merges only when **both** the code review passed and QA sent `QA PASS`. Either one failing → `FIX PR`.
- **No `NEXT` if the IMPLEMENTER is already working:** after a merge, the REVIEWER sends `NEXT <n>` only when no issue of its team is `status:in-progress`.
- **Check every handoff:** after sending `REVIEW`, `QA PR`, `FIX PR` or `NEXT`, use `send_later` to check back in 20 minutes. If the receiver hasn't acted (no new label, comment or commit), send the message once more and note it in #36.
- **Don't idle on CI:** while waiting for CI, check back with `send_later` every 5 minutes; never poll in a loop.

## Hourly watchdog (scheduled task on each runner)
0. Apply the shift-lock rules above first, including the usage check. If the other team holds a fresh lock, or you just handed it over, stop.
1. If you are in the middle of a job, carry on.
2. If the pipeline has stalled (no open PR or `status:in-progress` issue updated in the last 45 minutes), restart it:
   - the REVIEWER reviews any open PR, or sends `NEXT <n>`;
   - the IMPLEMENTER resumes an unfinished `status:in-progress` issue of its own;
   - the QA runner finishes a QA job it had started (and then sends `QA PASS` or `QA FAIL`), otherwise does nothing. It never starts a QA run on its own;
   - the REVIEWER also checks for a PR stuck "sent to QA" for more than 45 minutes, and re-sends it to QA. Do the same for any handoff with no reaction after 30 minutes.
3. Otherwise do nothing and stop. Keep this cheap.

## Choosing the model label
Every issue carries one label:
- `model:haiku`: copy and text changes, docs, config, and small bug fixes that touch about 3 files or fewer, with **no** migrations, auth, payments or guardrail logic.
- `model:sonnet`: everything else.

## Next eligible issue
- Open, and every `Depends on: E-xx` issue is closed.
- No human assignee, and not `status:blocked`.
- Skip issues labelled `team-c-ok`; they belong to team C (see "Team C").
- Order: `found-by:qa` bugs with `priority:must` first, then `priority:must` before `should`, then lower `day:`, then lowest number.
- `day:` only sets the order. Never skip or postpone an eligible issue because of its `day:` label: if a `day:3` issue is the only eligible one, take it now.
- If nothing is eligible, write "Pipeline idle: waiting on …" in #36 and stop.

## Conventions
- In code, `OPENROUTER_API_KEY` comes from the environment. In the agent environment, set it to `proxy-injected`; the network proxy injects the real key. Never commit keys.
- Use `MODEL_PROFILE=dev` (free models, synthetic data only) for every test. `prod` is only for production.
- End every GitHub comment with:

```
---
_Generated by [Claude Code](https://claude.ai/code)_
```

## Team C (DeepSeek, parallel, small tasks only)
Team C is a **local DeepSeek agent harness** (see `docs/TEAM_C_DEEPSEEK.md`). It is **not** part of the shift lock: it works **in parallel** with teams A and B, but only on issues labelled **`team-c-ok`**. Teams A and B (Claude) keep taking turns through the lock as before. They **review and merge** team C's PRs, because team C never merges.

### Who does what
| | Teams A and B (Claude, take turns via #49) | Team C (DeepSeek, in parallel) |
|---|---|---|
| Shift lock #49 | Used as before | **Ignored.** Never reads or edits it. |
| Issues it implements | Every eligible issue **except** `team-c-ok` | **Only** `team-c-ok` issues |
| Reviews and merges | **Its own PRs and team C's PRs** | Never reviews or merges anything |
| Messages | `send_message` inside its own team | None. Labels and PR comments only. |
| Branches | `feat/<n>-<slug>` | `teamc/<n>-<slug>`, commits prefixed `[team-c]` |

### `team-c-ok` label
- **The owner or a Claude REVIEWER** adds it, only to **small** issues: `model:haiku`, about 3 files or fewer, and no migrations, auth, payments, guardrails or Edge Functions.
- **Teams A and B** never implement a `team-c-ok` issue. Their "Next eligible issue" skips it, unless it has been `status:in-progress` on a `teamc/` branch with no update for 24 hours. Then they remove `team-c-ok`, comment "Taken over from team C", and continue the branch.

### Team C's loop (one job per run, any time)
1. **Fix first:** take the oldest open `teamc/` PR labelled `changes-requested`. Merge `origin/main` into it, address every point of the latest "**Required changes**" comment, and run the checks. Push, swap the label to `needs-review`, and stop.
2. **New work:** take the lowest-numbered open issue that:
   - has the `team-c-ok` label and no assignee;
   - isn't `status:in-progress`, `status:review`, `status:blocked` or `status:done`;
   - has all its dependencies closed.

   Then:
   1. Label it `status:in-progress`.
   2. Branch `teamc/<n>-<slug>` from `origin/main`.
   3. Make the smallest change that meets the acceptance criteria, with tests for new logic.
   4. Run `pnpm install && pnpm lint && pnpm typecheck && pnpm test`, then `git merge origin/main` and run the checks again.
   5. Open a PR with `Closes #<n>`, labelled `needs-review`, and label the issue `status:review`. Stop.
3. If the checks still fail after 2 attempts, push the branch without a PR, comment the failure on the issue, set it back to `status:ready`, and stop.
4. **At most one open `teamc/` PR labelled `needs-review` at a time**, so reviews don't pile up. If one is waiting, don't start new work; only fix `changes-requested` PRs.

### Claude REVIEWER duties for team C PRs (teams A and B)
1. **When:** at every job **and** at every watchdog run while your team holds the lock, look for open `teamc/` PRs labelled `needs-review`, oldest first. Review **one per run, between your own reviews**. Your own team's PR in review comes first.
2. **Review:** same bar as any PR. Follow REVIEWER steps 0–3, including trivial-conflict resolution, the local checks when CI is unavailable, and the merge rules in "Merging". QA is skipped while it's paused.
3. **Pass:** squash-merge, close the issue and label it `status:done`. Add one line to #36: "Merged team C PR #<p>".
4. **Small fix needed** (≈ ≤ 20 lines, no migrations, auth, payments or guardrails): **fix it yourself** on the `teamc/` branch. Commit with a `[team-a fix]` or `[team-b fix]` prefix, run the checks on the PR merged into `main`, push, then merge as in step 3. Team C PRs are meant to land quickly, not wait for another DeepSeek run.
5. **Bigger problems or a code conflict:** one "**Required changes**" comment with a concrete list, then replace `needs-review` with `changes-requested`. **Don't** send FIX to your own IMPLEMENTER; team C fixes its own PRs.
6. **Small issues for team C:** add `team-c-ok` to new small issues that meet the criteria above, so team C always has work.

### Safety (team C)
- Never: secrets in code, force-pushing `main`, Stripe live keys, ad spend, production deploys, or touching branches and PRs other than its own `teamc/` ones.
- End every GitHub comment with "— Team C (DeepSeek)".
