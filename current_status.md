# Center_Manager_App — Current Status

- **Last Updated**: `2026-12-21`
- **Status**: Active (Production local server + VPS deploy)
- **Version**: `1.0.0` (`VERSION`)
- **Primary Stack**: React 19, Vite, TypeScript, TailwindCSS v4 (`frontend/`) + Python FastAPI, Uvicorn, SQLite (`backend/`, `data/test_formatter.db`)
- **Launch Command**: `py main.py` (or `start.bat`; dev mode `py scripts/dev.py`)
- **Port / Startup**: `8000` (auto-launched at Windows Startup via `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\CenterManagerServer.vbs`)
- **Git Remote**: `origin` (`https://github.com/CallMeMrPenguin/Center_manager.git`, branch `main`)

## 1. Purpose & Core Capabilities
Full-stack tutoring center management system covering executive dashboard analytics, classes, schedules, attendance, students, teachers, courses, homework assignments, grading/analytics (NULL for unentered scores, 1-decimal truncation without rounding), document workspace, DOCX/Excel/PDF WebAssembly editors (`WordCraft`, `GridCraft`, `PdfCraft`), Whiteboard, and Test Formatter DOCX/Excel export, running both locally on Windows (port `8000`) and on VPS via Docker.

## 2. File & Directory Map
| Path | Purpose |
| :--- | :--- |
| `main.py` | Local desktop launcher (`os.chdir(ROOT)`, cleans temp dirs, starts Uvicorn reload on port `8000`, runs startup update check) |
| `start.bat` | Double-click Windows launcher calling `py main.py` |
| `updater.py` | In-place version updater checking GitHub releases |
| `VERSION` | Current app semantic version (`1.0.0`) |
| `backend/main.py` | FastAPI application entrypoint, mounts core + `documents` routers, static frontend, and local `workspace_files` |
| `backend/config/` | Runtime settings loader reading `configs/config.json` and internal Global Success `unit_config.py` lookup used by compiler & skill analytics |
| `backend/database/` | SQLite schema, connection utilities, and CRUD modules |
| `backend/middlewares/` | Auth and security middleware |
| `backend/routers/` | API routers (`center_manager`, `documents`, `assignments`, `seating`, `skill_analytics`, `sync`, `holidays`, `users`, `word_documents`, `system`, `system_compiler`, `auth_guard`) |
| `backend/services/` | Document compiler facade, DOCX/Excel export, temp cleanup, and HTTP sync |
| `frontend/src/components/layout/` | Shared `<PageHeader />` and `<KpiCard />` primitives enforcing uniform typography, borderless flat cards, and spacing across all tabs |
| `frontend/src/components/` | Modular barrel component directories (`button/`, `DataTable/`, `chart/`, `select/`, `datepicker/`, `modal/`, `tabs/`, `input/`, `toast/`, `timepicker/`, `seating/`) |
| `frontend/src/pages/dashboard/` | Executive dashboard with live KPIs, Today/Upcoming sessions timeline, 7-day weekly teaching load bar chart, academic tier breakdown + score trend sparkline, active classes overview, and attention radar (`hooks/useDashboardData.ts`, `components/DashboardAnalyticsRow.tsx`) |
| `frontend/src/pages/test-formatter/` | Responsive Test Formatter workspace (`hooks/useTestFormatter.ts`, `PdfPreviewPanel`, `ConfigDrawer`, `CompiledFilesBanner`, `FastJsonEditor`) that adapts cleanly across browser zoom levels |
| `frontend/src/pages/reports/` | Grade analytics & `Tiến Độ Học Tập` chart (`InteractiveChart`, `ChartSvgPlot`, `ChartControls`, `ChartHoverTooltip`, `utils/chartDataUtils.ts` with Auto/Session/Week/Month granularity, monotone cubic splines, sticky Y-axis, working horizontal zoom & pan, and series toggles) |
| `frontend/src/pages/` | Core business pages (`students`, `classes`, `schedule`, `teachers`, `courses`, `kiemtra`, `assignments`, `results`, `document-manager`, `users-roles`, `settings`, `word-editor`, `grid-editor`, `pdf-editor`, `canvas-board`, `ui-showcase`) |
| `frontend/public/{wordcraft,pdfcraft,gridcraft}/` | Gitignored runtime WebAssembly editor bundles (`WordCraft v0.21.0`, `PdfCraft v0.23.2`, `GridCraft v0.20.0`), synced via `scripts/sync_upstream_tools.py` |
| `configs/config.json` | Local runtime configuration (`files_dir`, theme, grade weights) |
| `data/test_formatter.db` | Local SQLite database (`34` tables, gitignored runtime state) |
| `workspace_files/` | Local generated/uploaded documents directory |
| `installer/` | Windows `.exe` installer build scripts |
| `scripts/` | Dev runner (`dev.py`), upstream editor syncer (`sync_upstream_tools.py` supporting `--check` and `--wasm-only`), and VPS deploy/ops scripts (`run_vps.sh`, `deploy_vps.sh`) |
| `docs/` | Architecture, VPS info, deployment guides, and roadmap (`Do_later.md`) |
| `tests/` | Automated pytest backend tests (`11` passing) and `frontend/src/__tests__/` Vitest tests (`8` passing) |

## 3. Current State & Recently Completed Work
- **WebAssembly Editors Updated**: Synced latest upstream releases locally (`WordCraft v0.21.0`, `PdfCraft v0.23.2`, `GridCraft v0.20.0`); added `--wasm-only` mode to `scripts/sync_upstream_tools.py`, wired it into `scripts/run_vps.sh` and `scripts/deploy_vps.sh`, and gitignored the >100 MB WASM bundles so Git pushes stay fast and below GitHub's 100 MB file limit.
- **Removed Unused Tabs & Content**: Deleted `question-bank`, `vocabulary-bank`, and `unit-config` frontend tabs, pages, preloader/warmup entries, unused API methods, and dead `preloadedQuestions` plumbing; unmounted unused `questions` and `vocabulary` routers in `backend/main.py` while keeping internal `backend/config/unit_config.py` intact for compiler and skill analytics.
- **Test Formatter Responsive Layout Fixed**: Moved actions to a full-width wrapping `<PageHeader />`, added `xl:grid-cols-2` responsive stacking with `min-w-0` panels, fixed fixed-height `h-14` overflow bugs, fixed PDF zoom scaling beyond 100%, added outside-click closing for Export menu, and added Escape/backdrop dismissal for `ConfigDrawer`.
- **Learning Progress Chart (`Tiến Độ Học Tập`) Redesigned for Large Ranges**: Added Auto/Buổi/Tuần/Tháng granularity aggregation, Fritsch-Carlson monotone cubic curves (zero overshoot), working horizontal zoom (100%–400%) with drag-to-pan and sticky left Y-axis, adaptive dot density for dense timelines, single mathematical crosshair scrubber, viewport-clamped tooltip, and interactive series toggles.
- **Executive Main Dashboard Redesign**: Replaced minimal stat boxes with live 4-card executive KPIs, deterministic-color Today/Upcoming session schedule, interactive 7-day weekly teaching load bar chart, academic tier stacked breakdown with recent score trend sparkline, enriched active classes grid, and academic + status attention radar.
- **Cross-Tab UI Harmonization**: Introduced shared `<PageHeader />` and `<KpiCard />`, updated `<DataTable />` to borderless flat shadow styling, removed double-card/border-in-border wrappers, unified buttons onto `<Button />` and `<SinglePenButton />`, fixed invisible light-mode text in Student Assignments view, removed emoji/bullet clutter in Document Manager, and aligned `users-roles` top navigation onto `<VercelTabs />`.

## 4. Known Issues, Gaps & Pending Work
- Three legacy zero-byte database files (`center.db`, `center_manager.db`, `test_formatter.db`) remain at the repo root alongside `backend/center_manager.db` (actual live DB is `data/test_formatter.db`); audit and prune only with explicit user confirmation.
- `disposable_files/` holds legacy prototypes/one-off scripts that can be reviewed for archival or removal when requested.
- Live headless Chrome visual spot-check was skipped in this session because Chrome remote debugging (`DevToolsActivePort`) was not active; TypeScript build (`tsc -b && vite build`), Vitest (`8/8`), and pytest (`11/11`) all verified green.

## 5. Active Runtime, Data & Integration Dependencies
- Local server port `8000` (`py main.py` via Windows Startup `CenterManagerServer.vbs`).
- Gitignored local state/secrets: `.auth_secret`, `data/test_formatter.db`, `configs/config.json`, `workspace_files/`, `backups/`, `frontend/public/{wordcraft,pdfcraft,gridcraft}/`.

## 6. Recent Change Log
- `2026-12-21`: Enabled shared `testcreation` (`/testcreation` master orchestrator + IELTS difficulty estimator + self-learning memory) and aligned `.agents/skills.json` to the standard `entries`/`include_only` schema.
- `2026-12-18`: Enabled shared `info-extraction` skill in `.agents/skills.json` and `AGENTS.md` and aligned with universal `.agents/rules/file-size-limits.md`.
- `2026-12-16`: Updated WordCraft (`v0.21.0`), PdfCraft (`v0.23.2`), GridCraft (`v0.20.0`) + VPS `--wasm-only` sync; removed `question-bank`, `vocabulary-bank`, `unit-config` tabs; fixed Test Formatter zoom layout; redesigned `Tiến Độ Học Tập` chart for large data ranges; overhauled Main Dashboard; unified UI headers, KPI cards, tables, and buttons across all tabs.
- `2026-12-13`: Relocated project into `C:\Users\ACER\Desktop\Mr.P Projects\Center_Manager_App`, updated `configs/config.json` and Windows Startup script, onboarded root `AGENTS.md`, `.agents/skills.json`, and `current_status.md`.
