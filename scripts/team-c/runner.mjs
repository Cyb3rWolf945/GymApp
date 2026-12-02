#!/usr/bin/env node
// Team C runner: a scripted IMPLEMENTER / REVIEWER that uses a DeepSeek model through OpenRouter.
// One job per run, then exit. Protocol: docs/AGENT_PIPELINE.md ("Shift lock", "Team C").
// Usage: node scripts/team-c/runner.mjs implementer|reviewer
// Env:
//   GH_TOKEN            token with contents/issues/pull-requests write on the repo (used by `gh api`)
//   OPENROUTER_API_KEY  key for openrouter.ai (use a dedicated key with a spend limit)
//   TEAM_C_MODEL        OpenRouter model id (default deepseek/deepseek-v4.1-flash)
//   TEAM_C_DRY_RUN=1    print what would happen; no writes to GitHub, no pushes
//   TEAM_C_PRIORITY     comma-separated issue numbers to take first (e.g. "207-230")
/* global fetch */
import { execFileSync, spawnSync } from 'node:child_process';

const REPO = 'Cyb3rWolf945/GymApp';
const LOCK_ISSUE = 49;
const STATUS_ISSUE = 36;
const STALE_MIN = 45;
const MODEL = process.env.TEAM_C_MODEL || 'deepseek/deepseek-v4.1-flash';
const DRY = process.env.TEAM_C_DRY_RUN === '1';
const SIGN = '\n\n— Team C (DeepSeek runner)';
const role = process.argv[2];
if (!['implementer', 'reviewer'].includes(role)) {
  console.error('usage: runner.mjs implementer|reviewer');
  process.exit(2);
}

// ---------- helpers ----------
const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts }).trim();
const tryRun = (cmd, args) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, shell: false });
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}` };
};
const gh = (method, path, body) => {
  if (DRY && method !== 'GET') {
    console.log(`[dry-run] gh ${method} ${path}`, body ? JSON.stringify(body).slice(0, 200) : '');
    return {};
  }
  const args = ['api', '-X', method, `repos/${REPO}/${path}`];
  if (body) args.push('--input', '-');
  const out = execFileSync('gh', args, { encoding: 'utf8', input: body ? JSON.stringify(body) : undefined, maxBuffer: 64 * 1024 * 1024 });
  return out.trim() ? JSON.parse(out) : {};
};
const comment = (n, text) => gh('POST', `issues/${n}/comments`, { body: text + SIGN });
const setLabels = (n, add = [], remove = []) => {
  for (const l of remove) {
    try { gh('DELETE', `issues/${n}/labels/${encodeURIComponent(l)}`); } catch { /* label not present */ }
  }
  if (add.length) gh('POST', `issues/${n}/labels`, { labels: add });
};
const now = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
const log = (...a) => console.log(`[team-c ${role}]`, ...a);

async function llm(system, user, { json = false, maxTokens = 4000 } = {}) {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      ...(json ? { response_format: { type: 'json_object' } } : {}),
    }),
  });
  if (res.status === 402) { log('OpenRouter budget exhausted; exiting without refreshing the lock'); process.exit(0); }
  if (!res.ok) throw new Error(`OpenRouter ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  log(`llm tokens in=${data.usage?.prompt_tokens} out=${data.usage?.completion_tokens}`);
  return data.choices[0].message.content;
}

// ---------- shift lock ----------
function readLock() {
  const body = gh('GET', `issues/${LOCK_ISSUE}`).body ?? '';
  const owner = /owner:\s*([A-Z])/.exec(body)?.[1];
  const hb = /heartbeat:\s*(\S+)/.exec(body)?.[1];
  return { owner, heartbeat: hb ? new Date(hb) : new Date(0), body };
}
function writeLock(owner) {
  const { body } = readLock();
  const rest = body.split('\n').filter((l) => !/^(owner|heartbeat):/.test(l)).join('\n');
  gh('PATCH', `issues/${LOCK_ISSUE}`, { body: `owner: ${owner}\nheartbeat: ${now()}\n${rest}` });
}
function acquireLock() {
  const { owner, heartbeat } = readLock();
  const ageMin = (Date.now() - heartbeat.getTime()) / 60000;
  if (owner === 'C') { writeLock('C'); return true; }
  if (ageMin < STALE_MIN) { log(`team ${owner} holds a fresh lock (${ageMin.toFixed(0)} min); exiting`); return false; }
  writeLock('C');
  comment(STATUS_ISSUE, `Shift taken over by team C at ${now()} (team ${owner}'s heartbeat was ${ageMin.toFixed(0)} min old).`);
  return true;
}
function stillMine() {
  const { owner } = readLock();
  if (owner !== 'C') { log(`lock moved to team ${owner}; stopping`); return false; }
  writeLock('C');
  return true;
}

// ---------- checks ----------
function runChecks() {
  for (const [cmd, args] of [['pnpm', ['install', '--frozen-lockfile']], ['pnpm', ['lint']], ['pnpm', ['typecheck']], ['pnpm', ['test']]]) {
    const r = tryRun(cmd, args);
    if (!r.ok) return { ok: false, out: `$ ${cmd} ${args.join(' ')}\n${r.out.slice(-6000)}` };
  }
  return { ok: true, out: '' };
}

// ---------- code edits with aider ----------
function aider(message) {
  const args = ['--model', `openrouter/${MODEL}`, '--yes-always', '--no-auto-commits', '--no-show-model-warnings', '--no-pretty', '--no-stream', '--read', 'CLAUDE.md', '--message', message];
  const r = tryRun('aider', args);
  log(`aider exit ok=${r.ok}`);
  return r.ok;
}

// ---------- issue selection ----------
function parseRange(spec) {
  const out = [];
  for (const part of (spec || '').split(',').map((s) => s.trim()).filter(Boolean)) {
    const [a, b] = part.split('-').map(Number);
    if (b) for (let i = a; i <= b; i++) out.push(i); else out.push(a);
  }
  return out;
}
function nextIssue() {
  const issues = gh('GET', 'issues?state=open&per_page=100').filter((i) => !i.pull_request);
  const names = (i) => i.labels.map((l) => l.name);
  const eligible = issues.filter((i) => {
    const l = names(i);
    if (i.assignees?.length) return false;
    if (l.some((x) => ['status:blocked', 'status:in-progress', 'status:review', 'status:done', 'status:tracking'].includes(x))) return false;
    if (!(l.includes('model:haiku') || l.includes('team-c-ok'))) return false;
    const dep = /Depends on:([^\n]*)/i.exec(i.body ?? '')?.[1] ?? '';
    const openDeps = [...dep.matchAll(/#(\d+)/g)].map((m) => Number(m[1])).filter((n) => issues.some((x) => x.number === n));
    return openDeps.length === 0;
  });
  const prio = parseRange(process.env.TEAM_C_PRIORITY);
  const rank = (i) => {
    const p = prio.indexOf(i.number);
    const must = names(i).includes('priority:must') ? 0 : 1;
    return [p === -1 ? 1 : 0, p === -1 ? 0 : p, must, i.number];
  };
  eligible.sort((a, b) => {
    const ra = rank(a), rb = rank(b);
    for (let k = 0; k < ra.length; k++) if (ra[k] !== rb[k]) return ra[k] - rb[k];
    return 0;
  });
  return eligible[0];
}

// ---------- roles ----------
async function implementer() {
  const prs = gh('GET', 'pulls?state=open&per_page=50').filter((p) => p.head.ref.startsWith('teamc/'));
  const toFix = prs.find((p) => p.labels.some((l) => l.name === 'changes-requested'));
  if (toFix) return fixPr(toFix);
  if (prs.some((p) => p.labels.some((l) => l.name === 'needs-review'))) { log('a team C PR is waiting for review; nothing to do'); return; }
  const issue = nextIssue();
  if (!issue) { log('no eligible issue'); return; }
  const n = issue.number;
  const slug = issue.title.toLowerCase().replace(/^\[[^\]]*\]\s*/, '').replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/-+$/, '');
  const branch = `teamc/${n}-${slug}`;
  log(`taking #${n} on ${branch}`);
  setLabels(n, ['status:in-progress'], ['status:ready', 'status:todo']);
  sh('git', ['checkout', '-B', branch, 'origin/main']);
  const task = `Implement GitHub issue #${n} in this repo. Follow CLAUDE.md. Keep the change minimal and scoped to the issue; add or update unit tests for new logic.\n\nTitle: ${issue.title}\n\n${issue.body ?? ''}`;
  aider(task);
  let checks = runChecks();
  if (!checks.ok) { aider(`The checks fail. Fix them without widening scope:\n${checks.out}`); checks = runChecks(); }
  const changed = sh('git', ['status', '--porcelain']);
  if (!stillMine()) { if (changed) pushWip(n, branch, checks.ok); return; }
  if (!changed) { comment(n, 'Team C could not produce a change for this issue; leaving it for teams A/B.'); setLabels(n, ['status:ready'], ['status:in-progress']); return; }
  sh('git', ['add', '-A']);
  sh('git', ['commit', '-m', `[team-c] feat: ${issue.title.replace(/^\[[^\]]*\]\s*/, '')} (#${n})\n\nImplemented by team C (DeepSeek, ${MODEL}).`]);
  if (DRY) { log('[dry-run] would push and open a PR'); return; }
  sh('git', ['push', '-u', 'origin', branch, '--force-with-lease']);
  if (!checks.ok) {
    comment(n, `Team C pushed work in progress to \`${branch}\` but the checks still fail:\n\n\`\`\`\n${checks.out.slice(-3000)}\n\`\`\`\nLeaving it for teams A/B.`);
    setLabels(n, ['status:ready'], ['status:in-progress']);
    return;
  }
  const pr = gh('POST', 'pulls', { title: `[team-c] feat: ${issue.title.replace(/^\[[^\]]*\]\s*/, '')}`, head: branch, base: 'main', body: `Closes #${n}\n\nImplemented by: team C (DeepSeek, \`${MODEL}\`). Local checks (lint, typecheck, test) pass.${SIGN}` });
  setLabels(pr.number, ['needs-review']);
  setLabels(n, ['status:review'], ['status:in-progress']);
  log(`opened PR #${pr.number}`);
}

// Lock lost mid-job: keep the work on its branch (no PR) so the other team can continue it.
function pushWip(n, branch, ok) {
  sh('git', ['add', '-A']);
  tryRun('git', ['commit', '-m', `[team-c] wip: team C stopped on #${n} (lock taken)`]);
  if (DRY) { log('[dry-run] would push WIP'); return; }
  tryRun('git', ['push', '-u', 'origin', branch, '--force-with-lease']);
  const { owner } = readLock();
  comment(n, `Team C stopped: lock taken by team ${owner}. WIP on \`${branch}\`, checks ${ok ? 'pass' : 'fail'}.`);
}

async function fixPr(pr) {
  log(`fixing PR #${pr.number}`);
  sh('git', ['fetch', 'origin', pr.head.ref]);
  sh('git', ['checkout', '-B', pr.head.ref, `origin/${pr.head.ref}`]);
  tryRun('git', ['merge', '--no-edit', 'origin/main']);
  const comments = gh('GET', `issues/${pr.number}/comments?per_page=100`);
  const last = [...comments].reverse().find((c) => c.body.includes('Required changes'));
  aider(`Address every point of this review on the current branch. Keep scope minimal.\n\n${last?.body ?? 'See the PR comments.'}`);
  const checks = runChecks();
  sh('git', ['add', '-A']);
  tryRun('git', ['commit', '-m', `[team-c] fix: address review on #${pr.number}`]);
  if (!stillMine()) { if (!DRY) tryRun('git', ['push', 'origin', pr.head.ref]); return; }
  if (DRY) { log('[dry-run] would push fix'); return; }
  sh('git', ['push', 'origin', pr.head.ref]);
  if (!checks.ok) { comment(pr.number, `Checks still fail after the fix attempt:\n\n\`\`\`\n${checks.out.slice(-3000)}\n\`\`\``); return; }
  setLabels(pr.number, ['needs-review'], ['changes-requested']);
}

async function reviewer() {
  const prs = gh('GET', 'pulls?state=open&sort=created&direction=asc&per_page=50')
    .filter((p) => p.head.ref.startsWith('teamc/') && p.labels.some((l) => l.name === 'needs-review'));
  const pr = prs[0];
  if (!pr) { log('nothing to review'); return; }
  const n = /Closes #(\d+)/.exec(pr.body ?? '')?.[1];
  const issue = n ? gh('GET', `issues/${n}`) : null;
  const diff = execFileSync('gh', ['api', `repos/${REPO}/pulls/${pr.number}`, '-H', 'Accept: application/vnd.github.v3.diff'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (diff.length > 120000) { comment(pr.number, '**Required changes**\n- The diff is too large for team C review; split it.'); setLabels(pr.number, ['changes-requested'], ['needs-review']); return; }
  // Local checks on the PR merged into main.
  sh('git', ['fetch', 'origin', pr.head.ref]);
  sh('git', ['checkout', '-B', 'teamc-review', 'origin/main']);
  const merged = tryRun('git', ['merge', '--no-edit', `origin/${pr.head.ref}`]);
  const checks = merged.ok ? runChecks() : { ok: false, out: 'Merge conflict with main.' };
  const verdictRaw = await llm(
    'You are a strict code reviewer for a TypeScript monorepo (Expo app, Supabase, Next.js admin). Review the diff against the issue acceptance criteria and the repo rules: correctness, tests for new logic, RLS and server-side access checks, no secrets, no scope creep. Reply ONLY with JSON: {"verdict":"pass"|"fail","required_changes":[string]}. Fail only for concrete problems.',
    `Issue #${n ?? '?'}: ${issue?.title ?? ''}\n${issue?.body ?? ''}\n\nLocal checks: ${checks.ok ? 'pass' : 'FAIL\n' + checks.out.slice(-3000)}\n\nDiff:\n${diff}`,
    { json: true, maxTokens: 1500 },
  );
  let verdict;
  try { verdict = JSON.parse(verdictRaw); } catch { verdict = { verdict: 'fail', required_changes: ['Reviewer output was not valid JSON; re-run review.'] }; }
  // CI gate: no failing check run on the head commit (missing CI is fine while Actions is down).
  const runs = gh('GET', `commits/${pr.head.sha}/check-runs?per_page=100`).check_runs ?? [];
  const ciFailed = runs.filter((r) => r.status === 'completed' && ['failure', 'timed_out', 'cancelled'].includes(r.conclusion)).map((r) => r.name);
  if (ciFailed.length) verdict = { verdict: 'fail', required_changes: [...(verdict.required_changes ?? []), `CI failing: ${ciFailed.join(', ')}`] };
  if (!stillMine()) return;
  if (verdict.verdict === 'pass' && checks.ok) {
    gh('PUT', `pulls/${pr.number}/merge`, { merge_method: 'squash', sha: pr.head.sha, commit_title: `${pr.title} (#${pr.number})`, commit_message: `Implemented and reviewed by team C (DeepSeek).\n\n${n ? `Closes #${n}` : ''}` });
    if (n) { gh('PATCH', `issues/${n}`, { state: 'closed', state_reason: 'completed' }); setLabels(Number(n), ['status:done'], ['status:review']); }
    comment(STATUS_ISSUE, `Team C merged PR #${pr.number}${n ? ` (closes #${n})` : ''}.`);
    log(`merged #${pr.number}`);
  } else {
    const items = [...(checks.ok ? [] : ['Local checks fail (see below).']), ...(verdict.required_changes ?? [])];
    comment(pr.number, `**Required changes**\n${items.map((x) => `- ${x}`).join('\n')}${checks.ok ? '' : `\n\n\`\`\`\n${checks.out.slice(-3000)}\n\`\`\``}`);
    setLabels(pr.number, ['changes-requested'], ['needs-review']);
    log(`changes requested on #${pr.number}`);
  }
}

// ---------- main ----------
try {
  sh('git', ['fetch', 'origin']);
  if (!acquireLock()) process.exit(0);
  if (role === 'implementer') await implementer(); else await reviewer();
  if (readLock().owner === 'C') writeLock('C');
} catch (e) {
  console.error(e);
  process.exit(1);
}
