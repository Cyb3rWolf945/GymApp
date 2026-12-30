# Orchestration pattern (Magentic-style)

One orchestrator plans, briefs, reviews and merges, and keeps two ledgers. One worker implements. The repo is the only source of truth.

```mermaid
flowchart TB
    subgraph REPO["GymApp repo (single source)"]
        SPECS["tasks/README.md<br/>RULES.md<br/>T01–T26.md"]
        RES["DESIGN.md<br/>screens · prototype · assets"]
    end

    subgraph ORCH["Orchestrator · Gemini Flash (Antigravity)"]
        TL["Task ledger<br/>status per task,<br/>PR, decisions, follow-ups"]
        PL["Progress ledger<br/>current task, next step,<br/>blockers, fix rounds"]
        BRIEF["Brief<br/>brief-T&lt;nn&gt;.md (≤60 lines)"]
        REVIEW["PR review<br/>a. CI green<br/>b. allowed files only<br/>c. Done when<br/>d. 5 values<br/>e. PR body"]
        FIX["Fix list<br/>fix-T&lt;nn&gt;.md"]
    end

    subgraph WORKER["Worker · DeepSeek Flash (via MCP)"]
        IMPL["Implements the task<br/>+ tests"]
        CHECKS["lint · typecheck ·<br/>test · web export"]
        PR["Opens the PR<br/>needs-review"]
    end

    GH["GitHub<br/>PR + CI"]
    MAIN["main"]
    OWNER["Owner<br/>only when blocked"]

    SPECS --> BRIEF
    RES -. "only what the task names" .-> BRIEF
    TL --> BRIEF
    BRIEF -- "WORKER PROMPT" --> IMPL
    SPECS --> IMPL
    RES --> IMPL
    IMPL --> CHECKS --> PR --> GH
    GH -- "diff + CI" --> REVIEW
    REVIEW -- "fail (≤2 rounds)" --> FIX
    FIX -- "FIX PROMPT" --> IMPL
    REVIEW -- "pass + CI green<br/>AUTO_MERGE=yes" --> MAIN
    MAIN -- "squash merge" --> TL
    TL -- "next task<br/>T01 → T26" --> PL
    PL --> BRIEF
    REVIEW -- "blocked / supabase /<br/>auth / payments" --> OWNER
```
