# Backend tasks for Claude

These touch migrations, RLS, Edge Functions or AI calls, so DeepSeek must not do them (see `RULES.md`). Run them in a Claude Code session. Each is already a GitHub issue with full acceptance criteria.

| Issue | What | Unblocks |
|---|---|---|
| #360 | Community: `community_posts` and `community_reactions` tables, RLS, grants, guardrail pre-filter on post text, feed query by tab, report and hide | T27 (#361) |
| #362 | `coach-chat` Edge Function: Elite entitlement checked on the server, user text in delimited tags after the guardrail, model from `models.config.ts`, JSON Schema output (`reply`, `action`, `safety`), messages stored with RLS, rate limit | T28 (#363) |
| #364 (backend part) | Notification inbox table with RLS; `send-reminders` writes inbox items; push rules (max 3 a day, quiet hours 22:00–07:00, coach voice, no body data on the lock screen) | T29 |
| follow-up | Water: sync the device-only counter from T10 to the server (new table + RLS) | — |
| follow-up | A real `friendly` coach style (migration on `profiles.coach_style` + prompts), if the owner wants Kett to sound different from Drop | — |

Prompt for a Claude session:
```
Do GitHub issue #360 in Cyb3rWolf945/GymApp following CLAUDE.md. Read docs/DESIGN.md §5.10 and §6 and docs/design/playful/tasks/T27-community-ui.md (the UI that will use your API). Ship a PR to main.
```
