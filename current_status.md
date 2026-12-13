# Center_Manager_App — Current Status

- **Last Updated**: `2026-12-13`
- **Status**: Active (Production local server + VPS deploy)
- **Version**: `1.0.0` (`VERSION`)
- **Primary Stack**: React 19, Vite, TypeScript, TailwindCSS v4 (`frontend/`) + Python FastAPI, Uvicorn, SQLite (`backend/`, `data/test_formatter.db`)
- **Launch Command**: `py main.py` (or `start.bat`; dev mode `py scripts/dev.py`)
- **Port / Startup**: `8000` (auto-launched at Windows Startup via `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\CenterManagerServer.vbs`)
- **Git Remote**: `origin` (`https://github.com/CallMeMrPenguin/Center_manager.git`, branch `main`)

## 1. Project Purpose
Full-stack tutoring center management system covering classes, schedules, attendance, students, teachers, courses, grading/analytics (NULL for unentered scores, 1-decimal truncation without rounding), question bank, vocabulary lists, document workspace, and DOCX/Excel export, running both locally on Windows (port `8000`) and on VPS via Docker.

## 2. File & Directory Map
| Path | Purpose |
| :--- | :--- |
| `main.py` | Local desktop launcher (`os.chdir(ROOT)`, cleans temp dirs, starts Uvicorn reload on port `8000`, runs startup update check) |
| `start.bat` | Double-click Windows launcher calling `py main.py` |
| `updater.py` | In-place version updater checking GitHub releases |
| `VERSION` | Current app semantic version (`1.0.0`) |
| `backend/main.py` | FastAPI application entrypoint, mounts routers, static frontend, and local `workspace_files` |
| `backend/config/` | Runtime settings loader reading `configs/config.json` |
| `backend/database/` | SQLite schema, connection utilities, and CRUD modules |
| `backend/middlewares/` | Auth and security middleware |
| `backend/routers/` | API routers (`center_manager`, `documents`, `questions`, `vocabulary`, `system`, `system_compiler`, `auth_guard`) |
| `backend/services/` | Document compiler facade, DOCX/Excel export, temp cleanup, and HTTP sync |
| `frontend/src/` | React 19 UI organized into modular barrel directories (`theme/`, `components/button/`, `DataTable/`, `chart/`, `select/`, `datepicker/`, `modal/`, `tabs/`, `input/`, `toast/`, `pages/`, `hooks/`, `api/`, `context/`, `utils/`) |
| `configs/config.json` | Local runtime configuration (`files_dir` pointing to `C:\Users\ACER\Desktop\Mr.P Projects\Center_Manager_App\workspace_files`, theme, grade weights) |
| `data/test_formatter.db` | Local SQLite database (`34` tables, gitignored runtime state) |
| `workspace_files/` | Local generated/uploaded documents directory |
| `installer/` | Windows `.exe` installer build scripts |
| `scripts/` | Dev runner (`dev.py`) and VPS deployment/ops shell scripts |
| `docs/` | Architecture, VPS info, deployment guides, and roadmap (`Do_later.md`) |
| `tests/` | Automated pytest backend tests |
| `AGENTS.md` / `.agents/AGENTS.md` / `.agents/skills.json` | Project agent rules, detailed UI/architecture standards, and allowed skills |

## 3. Recent Changes
- `2026-12-13`: Relocated project from `C:\Users\ACER\Desktop\Center_Manager_App` into `C:\Users\ACER\Desktop\Mr.P Projects\Center_Manager_App`.
- `2026-12-13`: Updated `configs/config.json` (`files_dir`) and Windows Startup `CenterManagerServer.vbs` to the new `Mr.P Projects` path.
- `2026-12-13`: Onboarded into the `Mr.P Projects` central Architect hub with root `AGENTS.md`, `.agents/skills.json`, and `current_status.md`.

## 4. Known Gaps / Pending Work
- Three legacy zero-byte database files (`center.db`, `center_manager.db`, `test_formatter.db`) remain at the repo root alongside `backend/center_manager.db` (actual live DB is `data/test_formatter.db`); audit and prune only with explicit user confirmation.
- `disposable_files/` holds legacy prototypes/one-off scripts that can be reviewed for archival or removal when requested.
