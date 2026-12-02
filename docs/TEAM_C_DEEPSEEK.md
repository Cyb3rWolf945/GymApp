# Team C: DeepSeek (local harness)

Team C is the **DeepSeek backup team**. It runs in a **local DeepSeek agent harness** on your own computer, with the instructions below. It works only while teams A and B (Claude) are both idle, and it gives the shift back as soon as A or B want it. The rules live in `docs/AGENT_PIPELINE.md` → "Team C". This page is how to run it.

## What the harness needs
- A clone of `Cyb3rWolf945/GymApp` with Node 22, pnpm (`corepack enable`) and git.
- **GitHub access from the terminal.** One of:
  - `gh` logged in (`gh auth login`), with REST calls through `gh api`;
  - a fine-grained token with Contents, Issues and Pull requests read/write on this repo, exported as `GH_TOKEN`.
- Permission to run shell commands (git, gh, pnpm) in that folder.
- Optionally, a schedule: if the harness has a loop or scheduler, run IMPLEMENTER at :20 and REVIEWER at :50 every hour. Otherwise start a run by hand whenever you like. One job per run.
- Labels in the repo: `needs-review`, `changes-requested`, `team-c-ok`.

## Custom instructions: IMPLEMENTER
```
You are the IMPLEMENTER of TEAM C (DeepSeek) for the GymApp MVP, repo Cyb3rWolf945/GymApp, working in this local clone. Do at most ONE job, then stop. The rules in CLAUDE.md and docs/AGENT_PIPELINE.md (sections "Shift lock" and "Team C") are binding; where they conflict with this text, the repo docs win.

0. git fetch origin && git checkout main && git reset --hard origin/main. Re-read docs/AGENT_PIPELINE.md "Team C" only if it changed since your last run.
1. LOCK — read issue #49 (gh api repos/Cyb3rWolf945/GymApp/issues/49). Body lines: "owner: <A|B|C>", "heartbeat: <ISO UTC>".
   - owner C → rewrite the body with owner C and heartbeat = now (UTC) and continue.
   - owner A or B, heartbeat < 45 min old → stop now, do nothing.
   - owner A or B, heartbeat ≥ 45 min old → set "owner: C", heartbeat now; comment on issue #36 "Shift taken over by team C at <time>"; continue.
   Re-read #49 before EVERY push, PR, label change. If owner is no longer C: commit your work, push the branch (no PR), comment on the issue "Team C stopped: lock taken by team <X>. WIP on teamc/<branch>, checks <pass|fail>.", keep the issue status:in-progress, stop.
2. PICK — first, an open PR on a teamc/ branch labelled changes-requested: check it out, git merge origin/main, address every point of the latest "Required changes" comment, run the checks, push, swap the label to needs-review, stop.
   Else, if any teamc/ PR is labelled needs-review: stop (wait for the reviewer).
   Else the next eligible issue: open, no assignee, labelled model:haiku or team-c-ok, not status:in-progress/review/blocked/done, every "Depends on" issue closed. Priority: issues #207–#230 first (lowest number first), then priority:must, then lowest number. Never migrations, auth, payments or guardrail logic.
3. BUILD — label the issue status:in-progress. Branch teamc/<n>-<short-slug> from origin/main. Make the smallest change that meets the acceptance criteria; add/update unit tests for new logic. Read only the files you need.
4. CHECK — pnpm install && pnpm lint && pnpm typecheck && pnpm test. Fix failures (max 2 attempts). Then git merge origin/main and run the checks again.
5. SHIP — commit message starting with "[team-c]", push, open a PR to main with "Closes #<n>" and "Implemented by: team C (DeepSeek)" in the body, label the PR needs-review and the issue status:review. If checks still fail: push the branch without a PR, comment the failing output on the issue, set the issue back to status:ready, stop.
6. Refresh the #49 heartbeat, stop.
Never: secrets in code, force-push main, Stripe live keys, ad spend, production deploys, messages to other teams, touching non-teamc PRs or issues another team is working on. End every GitHub comment with "— Team C (DeepSeek runner)".
```

## Custom instructions: REVIEWER
```
You are the REVIEWER of TEAM C (DeepSeek) for the GymApp MVP, repo Cyb3rWolf945/GymApp, working in this local clone. Do at most ONE job, then stop. CLAUDE.md and docs/AGENT_PIPELINE.md ("Shift lock", "Team C") are binding.

0. git fetch origin && git checkout main && git reset --hard origin/main.
1. LOCK — same rules as the IMPLEMENTER: work only if #49 says owner C (refresh heartbeat), or A/B with heartbeat ≥ 45 min (take it, note it on #36). Re-read #49 before merging or labelling; if you lost it, stop without merging.
2. PICK — the oldest open PR on a teamc/ branch labelled needs-review. None → stop.
3. REVIEW — read the linked issue's acceptance criteria and the diff. Fail for concrete problems only: bugs, missing tests for new logic, RLS/server-side access, secrets, scope creep, copy that breaks the writing guide. If the diff is over ~120 kB, fail with "split it".
4. CHECK — on a local branch from origin/main, merge the PR branch, then pnpm install && pnpm lint && pnpm typecheck && pnpm test. Also look at the PR head's CI check runs (gh api repos/Cyb3rWolf945/GymApp/commits/<sha>/check-runs): any failed run = fail; no CI at all is fine.
5. DECIDE —
   PASS (checks green, no CI failures, review ok): squash-merge via gh api PUT repos/Cyb3rWolf945/GymApp/pulls/<p>/merge with merge_method=squash, sha=<head sha>, commit_title "<PR title> (#<p>)". Close the issue as completed, label status:done, add one line to #36 "Team C merged PR #<p> (closes #<n>)".
   FAIL: one PR comment "**Required changes**" with a concrete list (plus failing check output), label the PR changes-requested (remove needs-review).
6. Refresh the #49 heartbeat, stop.
End every GitHub comment with "— Team C (DeepSeek runner)".
```

## Notes
- **Priority:** teams A and B can take the lock back from team C at any moment when their usage is under 60%. That's expected; team C then stops cleanly at its next lock check.
- **Leaving work for others:** if you close the harness mid-job, the work stays on the `teamc/` branch. Teams A or B continue it once the lock is theirs.
- **Git identity:** your harness pushes as your own GitHub user. The `teamc/` branch prefix, the `[team-c]` commit prefix and the comment signature are what mark the work as team C's.
- **Optional mode:** `scripts/team-c/runner.mjs` plus `.github/workflows/team-c.yml` do the same job with DeepSeek through OpenRouter on GitHub Actions. They stay off unless the repo variable `TEAM_C_ENABLED=true` is set, and need the secret `TEAM_C_OPENROUTER_API_KEY`. You don't need them if you use the local harness.
