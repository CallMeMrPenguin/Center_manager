# Center_Manager_App — Current Status

- **Last Updated**: `2026-12-24`
- **Status**: Active (Production local server + VPS deploy)
- **Version**: `1.0.0` (`VERSION`)
- **Primary Stack**: React 19, Vite, TypeScript, TailwindCSS v4 (`frontend/`) + Python FastAPI, Uvicorn, SQLite (`backend/`, `data/test_formatter.db`)
- **Launch Command**: `py main.py` (or `start.bat`; dev mode `py scripts/dev.py`)
- **Port / Startup**: `8000` (auto-launched at Windows Startup via `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\CenterManagerServer.vbs`)
- **Git Remote**: `origin` (`https://github.com/CallMeMrPenguin/Center_manager.git`, branch `main`)

## 1. Purpose & Core Capabilities
Full-stack tutoring center management system covering executive dashboard analytics, classes, schedules, attendance, students, teachers, homework assignments, grading/analytics (NULL for unentered scores, 1-decimal truncation without rounding), document workspace, DOCX/Excel/PDF WebAssembly editors (`WordCraft`, `GridCraft`, `PdfCraft`), Whiteboard, Quiz runner, and Test Formatter DOCX/Excel export, running both locally on Windows (port `8000`) and on VPS via Docker.

## 2. File & Directory Map
| Path | Purpose |
| :--- | :--- |
| `main.py` | Local desktop launcher (`os.chdir(ROOT)`, cleans temp dirs, starts Uvicorn reload on port `8000`, runs startup update check) |
| `start.bat` | Double-click Windows launcher calling `py main.py` |
| `updater.py` | In-place version updater checking GitHub releases |
| `VERSION` | Current app semantic version (`1.0.0`) |
| `backend/main.py` | FastAPI application entrypoint, mounts core + `documents` routers, static frontend, and local `workspace_files` |
| `backend/config/` | Runtime settings loader reading `configs/config.json` and internal Global Success `unit_config.py` lookup used by compiler & skill analytics |
| `backend/database/` | SQLite schema, connection utilities, analytics engine, and CRUD modules (`crud_users.py`, `crud_roles.py`, etc.) |
| `backend/middlewares/` | Auth and security middleware |
| `backend/routers/` | API routers (`center_manager`, `documents`, `assignments`, `seating`, `skill_analytics`, `sync`, `holidays`, `users`, `word_documents`, `system`, `system_compiler`, `auth_guard`) |
| `backend/services/` | Document compiler facade, DOCX/Excel export, temp cleanup, and HTTP sync |
| `frontend/src/components/layout/` | Shared `<PageHeader />` and `<KpiCard />` primitives enforcing uniform typography, borderless flat cards, and spacing across all tabs |
| `frontend/src/components/` | Modular barrel component directories (`button/`, `DataTable/`, `chart/`, `select/`, `datepicker/`, `modal/`, `tabs/`, `input/`, `toast/`, `timepicker/`, `seating/`) plus `Sidebar.tsx` (11 visible tabs including pinned `Whiteboard` + collapsed `Công cụ` group) and `MobileBottomDock.tsx` (4 primary tabs + `Thêm` sheet) |
| `frontend/src/pages/dashboard/` | Executive dashboard with live KPIs, Today/Upcoming sessions timeline, scaled 7-day weekly teaching load bar chart, academic tier breakdown + score trend sparkline, active classes overview, attention radar, and collapsible shift notes |
| `frontend/src/pages/test-formatter/` | Responsive Test Formatter workspace (`hooks/useTestFormatter.ts`, `PdfPreviewPanel`, `ConfigDrawer`, `CompiledFilesBanner`, `FastJsonEditor`) |
| `frontend/src/pages/reports/` | Grade analytics (`OverviewTab` with collapsible deep analysis, compact `Bảng Xếp Hạng`, fixed 2-3 col `Phân nhóm`, truncated `Phụ Đạo` topics + auto-resolved class, `So sánh lớp`, and `Tiến Độ Học Tập` chart) |
| `frontend/src/pages/` | Core business pages (`students`, `classes`, `schedule`, `teachers`, `assignments`, `results` [student portal], `document-manager`, `users-roles`, `settings`, plus collapsed tools `kiemtra`, `word-editor`, `grid-editor`, `pdf-editor`, `canvas-board`, and URL-only `courses` & `ui-showcase`) |
| `frontend/public/{wordcraft,pdfcraft,gridcraft}/` | Gitignored runtime WebAssembly editor bundles (`WordCraft v0.21.0`, `PdfCraft v0.23.2`, `GridCraft v0.20.0`), synced via `scripts/sync_upstream_tools.py` |
| `configs/config.json` | Local runtime configuration (`files_dir`, theme, grade weights) |
| `data/test_formatter.db` | Local SQLite database (`34` tables, gitignored runtime state) |
| `workspace_files/` | Local generated/uploaded documents directory |
| `installer/` | Windows `.exe` installer build scripts |
| `scripts/` | Dev runner (`dev.py`), upstream editor syncer (`sync_upstream_tools.py` supporting `--check` and `--wasm-only`), and VPS deploy/ops scripts (`run_vps.sh`, `deploy_vps.sh`) |
| `docs/` | Architecture, VPS info, deployment guides, and roadmap (`Do_later.md`) |
| `tests/` | Automated pytest backend tests (`11` passing) and `frontend/src/__tests__/` Vitest tests (`8` passing) |

## 3. Current State & Recently Completed Work
- **Full Visual UI Audit & P0/P1/P2 Cleanup Executed (`2026-12-24`)**:
  - **Runtime & Navigation Fixes**: Fixed lazy-loaded tab `<Suspense>` first-click freeze (promise caching in `tabPreloader.ts`, chunk-only prefetch in `useTabIdleWarmup.ts`, clean `TabWrapper.tsx`); fixed URL query param leakage across keep-alive tabs (`expectedTab` guards in `navigation.ts`, `classes`, `reports`, `kiemtra`, clean path pushes in `App.tsx`); trimmed Sidebar from 19 flat items to 11 visible tabs (keeping `Whiteboard` pinned under `Tài nguyên`) + collapsed `Công cụ` group (`Kiểm Tra & Quiz`, `Word`, `Excel`, `PDF`); restricted `Kết Quả Học Tập` (`results`) to Student role only; archived empty `Khóa Học` & dev `UI Showcase` from Sidebar (URL-only); made Sidebar collapse toggle permanently visible; removed redundant desktop footer & profile `Cấu hình` link; upgraded `MobileBottomDock` to 4 primary tabs + `Thêm` sheet with no idle opacity fade.
  - **DataTable, Students, Teachers, Classes, Schedule & Dashboard**: Removed dead `/` keycap, `Virtual` badge, hover-only `Xuất` animation, and manual `Căn Chỉnh` tab in `DataTable`; hid low-density columns by default (`Students`: `account`/`gender`/`dob`/`parents`; `Teachers`: `account`/`dob`; `Attendance`: `homework_2`/`score_discrepancy`) and wired `onRowDoubleClick` editing; defaulted `SessionOverviewBanner` & Seating `Chưa Xếp Chỗ` drawer to collapsed (`false`) so 12+ attendance rows and all 3 seating columns fit cleanly without clipping; fixed hover-only button labels (`Cấu Hình Điểm`, `Sơ Đồ Chấm`, `Lưu`, `Xóa Buổi`); replaced `ScheduleKpiCards` with compact `PageHeader` meta pills and tucked zoom controls; removed redundant Dashboard `Truy Cập Nhanh`, collapsed empty shift notes, hid empty `Chưa xếp phòng`, and fixed weekly load bar height contrast (`0` vs `1`).
  - **Reports, Results, Settings, Permissions & Login**: Fixed overlapping/crushed student names in `Reports -> Phân nhóm` (responsive 2–3 col grid + 2-line student rows); compacted `Bảng Xếp Hạng` (merged `Hạng` + `Đánh Giá`, moved `PD` predictions to tooltips) so `Tổng Điểm` fits inside `1440px`; removed duplicate Class dropdown and moved destructive `Đặt Lại Điểm Số` into a `⋮` overflow menu; collapsed `Đánh Giá` + `SummaryStrip` by default, stripped `"Chưa cập nhật"` filler from `StudentProfileHeader`, hid rankings when drilling into 1 student, truncated `Phụ Đạo` topics to top 3 + expand toggle, and auto-resolved class in `Kỹ năng & Unit`; fixed `Results` academic year mismatch (`getCurrentAcademicYear()`); overhauled `Settings` (Grade Weights, VPS Sync, and Updates at top borderless; deleted `AppearanceSettingsCard` & `ProfilesListCard`; collapsed FPS Debug, Diagnostics, Prediction Accuracy, and bulk account sync under `Nâng Cao & Chẩn Đoán Kỹ Thuật`); deduplicated roles & fixed admin lock in `PermissionsTab`; polished `LoginPage` and made `DocumentManager` `FolderTree` collapsible on `< lg`.
  - **Post-Audit Refinement Pass (`2026-12-24`)**:
    - **Full `Luyện Đề` (`mock_test`) Coverage**: Wired `mock_test` (`pred_mt`, `ema_mock_test`, `std_dev_mock_test`) across `SummaryStrip`, `InsightCommentary`, `ChartSvgPlot`/`buildForecastMarkers`, `useOverviewStats`/`overviewStatsHelpers` (dynamic grade weights + real period-over-period deltas), `useRankingColumns` sparkline, `ScoreFluctuationsSection`, `computeClassAnalyticsSd`, `distributionAnalytics` (removed erroneous `check_2` fallback), and `SessionOverviewBanner` (`useSessionOverview` + `Luyện Đề` alert card).
    - **Sidebar Concave Edge Toggle & Desktop Swipe Fix**: Replaced always-visible header button with hover-revealed circular toggle protruding half outside the right edge of `Sidebar.tsx` cradled by a smooth concave SVG border curve; restricted mobile `navIndicator` swipe arrows in `App.tsx` strictly to `isRealMobileDevice()` and replaced Dashboard's synthetic `PopStateEvent` with a clean `navigate-to-tab` custom event.
    - **Rank Icons, Phổ Điểm Tooltip & Modern Commentary**: Restored `tier.badge` rank icons cleanly in `StudentProfileHeader` (Reports & Results) and `Bảng Xếp Hạng` (`useRankingColumns.tsx`); redesigned `HistogramTooltip.tsx` to match `ChartHoverTooltip.tsx` borderless Light UI styling and lightened `Histogram3DChart` filter banner; completely rewrote `academicInsightEngine.ts` + `academicInsightHelpers.ts`, `distributionEvaluation.ts`, `DistributionCommentaryCard.tsx`, and backend `analytics_engine.py` recommendations around all 4 active grade pillars (`Từ Vựng`, `Ngữ Pháp`, `BTVN`, `Luyện Đề`), exam readiness vs theory gap, BTVN authenticity, and volatility/momentum quadrants.
    - **Schedule, Seating, Relationships & Class Header**: Defaulted `Lịch Học` (`schedule/index.tsx`) to current week (`'week'`) and enriched `VerticalTimelineSessionCard.tsx` interior with time+duration header, teacher/room/notes block, and visual attendance progress bar; added automatic `Vừa màn hình` (`ResizeObserver`) fit-scaling + zoom controls + compact `Dãy mới` strip in `SeatingChartTab.tsx` (extracted `SeatingUnassignedPanel.tsx`); redesigned `Nhóm Bạn & Xung Đột` (`RelationshipsTab` + 3 sections) into a 2-column borderless Light UI layout with zero icons; decluttered `ClassDetailHeader.tsx` into Back arrow + Title + inline text meta + compact DatePicker + single `Ghi Danh` CTA + `⋯` overflow menu (`Sửa thông tin lớp`, `Xóa buổi học`).
    - **`Quyền & Vai Trò` Speed Fix**: Eliminated O(N×M) unindexed `OR` SQL join and unconditional 100k-iteration PBKDF2 `hash_password("123456")` in `crud_users.py`, extracted `crud_roles.py` with one-time `_ensure_app_roles_table` guard (`get_users` ~`1.5ms`, `get_roles` ~`1.2ms`), removed hardcoded `forceRefresh: true` on roles/permissions in `api.ts`, hydrated `useUsersData.ts` from `dataCache`, eliminated duplicate `/api/roles` fetch in `PermissionsTab.tsx`, and added idle admin cache warmup in `useWarmupDataCache.ts`.
- **Previous Milestones**: Updated WebAssembly editors (`WordCraft v0.21.0`, `PdfCraft v0.23.2`, `GridCraft v0.20.0`), removed unused `question-bank`/`vocabulary-bank`/`unit-config`, fixed Test Formatter zoom layout, redesigned `Tiến Độ Học Tập` chart, and overhauled the Main Dashboard.

## 4. Known Issues, Gaps & Pending Work
- Three legacy zero-byte database files (`center.db`, `center_manager.db`, `test_formatter.db`) remain at the repo root alongside `backend/center_manager.db` (actual live DB is `data/test_formatter.db`); audit and prune only with explicit user confirmation.
- `disposable_files/` holds legacy prototypes/one-off scripts that can be reviewed for archival or removal when requested.
- Database table for roles currently contains both `"Quản Lý"` and `"Quản lý"` rows (deduplicated cleanly in UI by `PermissionsTab.tsx`); old duplicate DB row can be pruned via Settings/Roles UI anytime.

## 5. Active Runtime, Data & Integration Dependencies
- Local server port `8000` (`py main.py` via Windows Startup `CenterManagerServer.vbs`).
- Gitignored local state/secrets: `.auth_secret`, `data/test_formatter.db`, `configs/config.json`, `workspace_files/`, `backups/`, `frontend/public/{wordcraft,pdfcraft,gridcraft}/`.

## 6. Recent Change Log
- `2026-12-24`: Completed 11-item post-audit refinement pass (`Luyện Đề` full coverage, concave hover sidebar toggle, desktop swipe arrow fix, restored rank icons, unified `HistogramTooltip`, modern 4-pillar academic commentary rewrite, `Lịch Học` weekly default & enriched cards, `Sơ Đồ Lớp` fit-to-screen zoom, icon-free 2-column `Nhóm Bạn & Xung Đột`, decluttered `ClassDetailHeader`, and sub-3ms `Quyền & Vai Trò` optimization); verified build, Vitest (`8/8`), and pytest (`11/11`).
- `2026-12-24`: Executed full P0/P1/P2 UI audit cleanup across navigation shell, lazy-tab mounting, URL isolation, DataTable, Dashboard, Classes, Seating, Schedule, Students, Teachers, Reports, Results, Document Manager, Users/Roles, Settings, and Login; verified build (`tsc -b && vite build`), Vitest (`8/8`), and pytest (`11/11`).
- `2026-12-21`: Enabled shared `testcreation` (`/testcreation` master orchestrator + IELTS difficulty estimator + self-learning memory) and aligned `.agents/skills.json` to the standard `entries`/`include_only` schema.
- `2026-12-18`: Enabled shared `info-extraction` skill in `.agents/skills.json` and `AGENTS.md` and aligned with universal `.agents/rules/file-size-limits.md`.
- `2026-12-16`: Updated WordCraft (`v0.21.0`), PdfCraft (`v0.23.2`), GridCraft (`v0.20.0`) + VPS `--wasm-only` sync; removed `question-bank`, `vocabulary-bank`, `unit-config` tabs; fixed Test Formatter zoom layout; redesigned `Tiến Độ Học Tập` chart for large data ranges; overhauled Main Dashboard; unified UI headers, KPI cards, tables, and buttons across all tabs.
- `2026-12-13`: Relocated project into `C:\Users\ACER\Desktop\Mr.P Projects\Center_Manager_App`, updated `configs/config.json` and Windows Startup script, onboarded root `AGENTS.md`, `.agents/skills.json`, and `current_status.md`.
