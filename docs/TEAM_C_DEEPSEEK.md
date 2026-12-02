# Team C: DeepSeek (local harness, in parallel, small tasks)

Team C is a **local DeepSeek agent harness** on your own computer. It works **in parallel** with the Claude teams, but **only on issues labelled `team-c-ok`**: small, safe tasks. It never reviews or merges. The Claude REVIEWERs (teams A and B) review and merge its PRs. Rules: `docs/AGENT_PIPELINE.md` → "Team C".

## What the harness needs
- A clone of `Cyb3rWolf945/GymApp` with Node 22, pnpm (`corepack enable`) and git.
- GitHub access from the terminal: `gh auth login`, or a fine-grained token with Contents, Issues and Pull requests read/write in `GH_TOKEN`.
- Permission to run shell commands (git, gh, pnpm) in that folder.
- Runs: start one by hand, or have the harness loop or schedule it (e.g. every 30–60 min). One job per run.

## Custom instructions (paste into the DeepSeek harness)
```
You are TEAM C (DeepSeek) for the GymApp MVP, repo Cyb3rWolf945/GymApp, working in this local clone. You work in PARALLEL with the Claude teams, ONLY on issues labelled "team-c-ok". You never review or merge; the Claude reviewers do that. Do at most ONE job per run, then stop. CLAUDE.md and docs/AGENT_PIPELINE.md (section "Team C") are binding; if they conflict with this text, the repo docs win. Do NOT read or edit issue #49 (the Claude shift lock).

0. git fetch origin && git checkout main && git reset --hard origin/main.

1. FIX FIRST — list open PRs whose branch starts with "teamc/" and that have the label "changes-requested" (gh api "repos/Cyb3rWolf945/GymApp/pulls?state=open&per_page=50"). If any: take the oldest, check out its branch, run git merge origin/main, address EVERY point of the latest PR comment that contains "Required changes", run the checks (step 4), push, then replace the label "changes-requested" with "needs-review". Stop.

2. WAIT IF BUSY — if any open teamc/ PR has the label "needs-review", stop now (the Claude reviewers will get to it).

3. NEW TASK — pick the lowest-numbered open issue that: has the label "team-c-ok"; has no assignee; does not have status:in-progress, status:review, status:blocked or status:done; and every issue in its "Depends on" line is closed. None → stop.
   - Add the label status:in-progress (remove status:todo / status:ready).
   - git checkout -b teamc/<n>-<short-slug> origin/main
   - Read the issue and only the files you need (use grep / line ranges). Make the SMALLEST change that meets the acceptance criteria. Add or update unit tests for any new logic. Don't refactor or touch unrelated files. User-facing text: English, short, follow the writing guide in docs/SPEC.md.

4. CHECKS — pnpm install && pnpm lint && pnpm typecheck && pnpm test. Fix failures (max 2 attempts). Then git merge origin/main and run the checks again.
   - Still failing → commit, push the branch WITHOUT opening a PR, comment the failing output on the issue, set the issue back to status:ready (remove status:in-progress). Stop.

5. SHIP — commit with a message starting "[team-c] " (e.g. "[team-c] feat: small bar weight input (#221)"), push, open a PR to main:
   title: the issue title; body: "Closes #<n>\n\nImplemented by: team C (DeepSeek). Local checks: lint, typecheck, test pass.\n\n— Team C (DeepSeek)".
   Label the PR "needs-review"; change the issue label status:in-progress → status:review. Stop.

NEVER: work on an issue without "team-c-ok"; push to any branch that doesn't start with teamc/; merge or approve PRs; force-push main; commit secrets or .env files; touch migrations, auth, payments, guardrails, Edge Functions, Stripe keys, ads or deploys. End every GitHub comment with "— Team C (DeepSeek)".
```

## How it fits with the Claude teams
- **Claude teams A and B** keep taking turns through the #49 lock. They skip `team-c-ok` issues and **review team C's PRs** (`teamc/…` with `needs-review`), one per run, after their own PR.
  - Pass → squash-merge and close the issue.
  - Fail → a "**Required changes**" comment plus the `changes-requested` label, and team C fixes it on its next run.
- **Only one team C PR waits for review at a time**, so the queue stays short.
- **Getting more work:** the owner or a Claude REVIEWER adds `team-c-ok` to new small issues (`model:haiku`, about 3 files or fewer, no migrations, auth, payments, guardrails or Edge Functions).
- **Stalled issues:** if team C leaves an issue `status:in-progress` for 24 hours, a Claude team may take it over.

## Optional: script mode
`scripts/team-c/runner.mjs` and `.github/workflows/team-c.yml` are an older, OpenRouter-based variant. They're **off by default** (repo variable `TEAM_C_ENABLED`) and not needed with the local harness.
