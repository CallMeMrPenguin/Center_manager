# Center_Manager_App — Project Agent Guide

## 1. Purpose & Stack
**Center Manager App** is a full-stack local desktop tutoring center, curriculum, and student grading platform.
- **Frontend**: React 19, Vite, TypeScript, TailwindCSS v4 (`frontend/src/`)
- **Backend**: Python FastAPI + SQLite (`backend/`, canonical DB folder `data/test_formatter.db`)
- **Port**: `8000` (runs at Windows Startup via `CenterManagerServer.vbs` -> `py main.py`)
- **Git Remote**: `origin` (`https://github.com/CallMeMrPenguin/Center_manager.git`, branch `main`)
- **Detailed Design & Coding Standards**: Read [.agents/AGENTS.md](./.agents/AGENTS.md) alongside [current_status.md](./current_status.md) before editing UI or backend modules (strict 400-line frontend / 500-line backend cap, borderless flat Light UI, `<DataTable />` 20 rows/page, NULL for missing grades, 1-decimal truncation, modular component barrel exports).

## 2. Shared Rules & Skills
- Inherit universal rules from [../.agents/rules/](../.agents/rules/) (`file-size-limits.md`, `current-status-protocol.md`, `git-auto-push.md`, `naming-standards.md`, `subagent-budget.md`, `no-unrequested-notes.md`, `zero-code-dumps.md`, and `docx-pywin32-only.md` when generating `.docx`).
- **Allowed skills** (resolved from `../.agents/skills/` via `.agents/skills.json`): `project-architect`, `folder-organizer`, `info-extraction`, `systematic-debugging`, `webapp-testing`, `code-review`, `simplify-code`, `perf-opt`, `security-audit`, `diff-review`, `shared-components`, `ui-standards`, `sqlite-d1`, `fastapi-python`, `pdf-toolkit`, `react-perf`, `react-patterns`, `react-transitions`, `web-ui-audit`, `mcq-item-design`, `test-analysis`, `testcreation`, `english-teaching-materials`, `excel-report`.
- **Disallowed skills**: `cf-worker-d1`, `playwright-tool`, `vercel-deploy`, `scroll-landing`.

## 3. Protected Paths & Git Hygiene
- Never commit `.auth_secret`, `data/test_formatter.db`, `archive/`, `backups/`, `temp/`, or `workspace_files/`.
- `data/` is the sole canonical SQLite database directory (`test_formatter.db`, `-wal`, `-shm`). Retired VPS/Docker/Vercel scripts & legacy 0-byte `.db` stubs live safely in `archive/` (gitignored).
- `configs/config.json` stores local runtime `files_dir` (`C:\Users\ACER\Desktop\Mr.P Projects\Center_Manager_App\workspace_files`). Stage only intended source/doc files explicitly before committing and pushing to `origin main`.
- Update `current_status.md` after every change.
