# Running the tasks in Antigravity

## 1. Clone and install
```
git clone https://github.com/Cyb3rWolf945/GymApp.git
cd GymApp
corepack enable
pnpm install
pnpm test
```
`pnpm test` must pass on `main` before the first task.

## 2. `.env` at the repo root
Copy `.env.example` to `.env` (it is git-ignored). For tasks T01–T26 these are enough:
```
EXPO_PUBLIC_SUPABASE_URL=<Supabase → Project Settings → API → Project URL>
EXPO_PUBLIC_SUPABASE_ANON_KEY=<Supabase → Project Settings → API → anon public>
MODEL_PROFILE=dev
APP_URL=http://localhost:8081
ALLOWED_ORIGINS=http://localhost:8081
EXPO_PUBLIC_DEV_GALLERY=1
```
Leave Stripe, Meta and the `service_role` key out: no task needs them, and the rules forbid touching that code. Never commit `.env`.

## 3. Antigravity settings (not in the repo)
| Setting | What for |
|---|---|
| GitHub fine-grained token, repo `Cyb3rWolf945/GymApp` only: Contents, Pull requests, Issues read/write | branches, PRs, merges |
| DeepSeek API key, in the MCP that calls the worker | the worker |
| Orchestrator model: Gemini Flash. Worker model: DeepSeek newest Flash | cost |

## 4. Start
Open the repo in Antigravity's orchestrator mode and paste the prompt in [`ORCHESTRATOR_PROMPT.md`](ORCHESTRATOR_PROMPT.md). It keeps its notes in `.orchestrator/` (git-ignored) and runs T01 → T26.

## What's in the repo for the agents
| Path | What |
|---|---|
| `docs/DESIGN.md` | the design spec |
| `docs/design/playful/tasks/` | task list (`README.md`), rules (`RULES.md`), one spec per task, this guide, the prompt, the diagram |
| `docs/design/playful/screens/each/` | one picture per screen (37) |
| `docs/design/playful/screens/*.jpg` | grouped overview pictures |
| `docs/design/playful/prototype/` | prototype source per screen (37) |
| `docs/design/playful/assets/` | finished SVGs: 40 mascots, 4 plates, 6 body figures, contact sheets |
| `docs/design/playful/tools/render-prototype-svg.js` | re-renders a prototype component to SVG |
