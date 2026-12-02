# Team C: DeepSeek runner

Team C is a cheaper, scripted runner team. It uses a **DeepSeek model through OpenRouter** instead of Claude sessions. It takes the shift lock (#49) only when teams A and B are both idle for 45 minutes or more, for example when both accounts have used their 5-hour limit. Protocol: `docs/AGENT_PIPELINE.md` → "Team C".

## How it works
- **`scripts/team-c/runner.mjs implementer`:**
  1. Fix a team C PR labelled `changes-requested`, otherwise take the next eligible issue (`model:haiku`, or `team-c-ok`).
  2. Edit the code with **aider** (DeepSeek), then run lint, typecheck and tests, with one retry.
  3. Open a PR from `teamc/<n>-<slug>` and label it `needs-review`.
- **`scripts/team-c/runner.mjs reviewer`:**
  1. Take the oldest team C PR labelled `needs-review` and merge it onto `main` locally.
  2. Run the checks, then ask DeepSeek for a JSON verdict.
  3. Pass with green checks → squash-merge and close the issue. Otherwise → post a **Required changes** comment and label `changes-requested`.
- **Each run:** reads the #49 lock first, does at most one job and refreshes the heartbeat. It never hands the lock over; when it stops, A or B take over after 45 minutes.

## Setup (repo owner, about 10 minutes)
1. **Labels:** create `needs-review`, `changes-requested` and `team-c-ok` in the repo.
2. **OpenRouter key:** create a dedicated one for team C, **with a monthly spend limit** (e.g. $10). This is the budget cap. Add it as the repo secret `TEAM_C_OPENROUTER_API_KEY`.
3. **GitHub token (optional, recommended):** a fine-grained PAT with Contents, Issues and Pull requests read/write on this repo, saved as the secret `TEAM_C_GH_TOKEN`. Without it the workflow uses `GITHUB_TOKEN`, and PRs it opens won't trigger CI.
4. **Repo variables:**
   - `TEAM_C_ENABLED=true` turns it on;
   - optional `TEAM_C_MODEL` (default `deepseek/deepseek-v4.1-flash`);
   - optional `TEAM_C_PRIORITY` (e.g. `207-230`) for issues to take first.
5. **Test first:** run it once with **Actions → Team C → Run workflow** (role `implementer`). For a local dry run, set `TEAM_C_DRY_RUN=1 node scripts/team-c/runner.mjs implementer`: it prints what it would do and writes nothing to GitHub.

**Cost:** each scheduled run uses GitHub Actions minutes (about 48 runs a day). If Actions minutes are tight, run the same script from a cron on any small server instead. It needs `gh`, `pnpm`, Node 22 and `pip install aider-chat`.

## Using DeepSeek in an IDE agent instead (Cline, Roo Code)
If you'd rather drive team C by hand in an IDE agent with DeepSeek, use this as its custom instructions. It follows the same lock and labels:

```
You are a runner of TEAM C for the GymApp MVP (repo Cyb3rWolf945/GymApp), using DeepSeek. Do at most ONE job, then stop.
1. git fetch origin && git checkout main && git reset --hard origin/main. Read CLAUDE.md and docs/AGENT_PIPELINE.md ("Shift lock", "Team C"); they are binding.
2. Shift lock (issue #49): owner C → refresh heartbeat and work; owner A/B with heartbeat < 45 min → stop; ≥ 45 min → set "owner: C" + heartbeat now, note it in #36, then work. Re-read #49 before every push/merge.
3. IMPLEMENTER: fix a teamc/ PR labelled changes-requested, else take the next open issue labelled model:haiku or team-c-ok with no assignee and no open dependency. Branch teamc/<n>-<slug>, minimal change + tests, pnpm lint/typecheck/test green, PR with "Closes #<n>", label needs-review.
   REVIEWER: oldest teamc/ PR labelled needs-review. Check against the issue and CLAUDE.md, run the checks on the PR merged into main. Pass → squash-merge "<title> (#<p>)", close the issue, label status:done. Fail → one "Required changes" comment, label changes-requested.
4. No secrets, no migrations/auth/payments/guardrails, no Stripe live keys or ad spend, never force-push main. End GitHub comments with "— Team C (DeepSeek runner)".
```

## Limits
- DeepSeek handles small, well-specified issues well; bigger ones stay with teams A and B (Claude).
- There's no QA runner in team C. The REVIEWER's local checks are the gate.
