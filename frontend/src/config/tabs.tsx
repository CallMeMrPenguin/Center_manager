import React, { lazy } from 'react';
import {
  FileCode, Settings as SettingsIcon, FolderOpen, LucideIcon,
  LayoutDashboard, Users, UserCheck, Briefcase, ClipboardList, Award,
  BarChart3, CalendarCheck, UserCog, FileCheck, GraduationCap,
  Sparkles, FileText, FileSpreadsheet
} from 'lucide-react';

import { PdfIcon } from '../components/icons/PdfIcon';
import { WhiteboardIcon } from '../components/icons/WhiteboardIcon';

import { TAB_MODULE_LOADERS } from '../utils/tabPreloader';

const TestFormatter = lazy(TAB_MODULE_LOADERS['formatter']);
const Settings = lazy(TAB_MODULE_LOADERS['settings']);
const DocumentManager = lazy(TAB_MODULE_LOADERS['file-manager']);
const CanvasBoardPage = lazy(TAB_MODULE_LOADERS['canvas-board']);
const WordEditorPage = lazy(TAB_MODULE_LOADERS['word-editor']);
const PDFEditorPage = lazy(TAB_MODULE_LOADERS['pdf-editor']);
const GridEditorPage = lazy(TAB_MODULE_LOADERS['grid-editor']);
const DashboardPage = lazy(TAB_MODULE_LOADERS['dashboard']);
const StudentsPage = lazy(TAB_MODULE_LOADERS['students']);
const TeachersPage = lazy(TAB_MODULE_LOADERS['teachers']);
const ClassesPage = lazy(TAB_MODULE_LOADERS['classes']);
const CoursesPage = lazy(TAB_MODULE_LOADERS['courses']);
const KiemTraPage = lazy(TAB_MODULE_LOADERS['kiemtra']);
const SchedulePage = lazy(TAB_MODULE_LOADERS['schedule']);
const ReportsPage = lazy(TAB_MODULE_LOADERS['reports']);
const UIShowcasePage = lazy(TAB_MODULE_LOADERS['ui-showcase']);
const ResultsPage = lazy(TAB_MODULE_LOADERS['results']);
const AssignmentsPage = lazy(TAB_MODULE_LOADERS['assignments']);
const UsersRolesPage = lazy(TAB_MODULE_LOADERS['users-roles']);


export interface TabDefinition {
  id: string;
  label: string;
  icon: LucideIcon | React.ComponentType<any>;
  section: 'none' | 'main' | 'assessments' | 'resources' | 'finance' | 'analytics' | 'settings';
  render: (props: {
    isActive?: boolean;
  }) => React.ReactNode;
}

// Auto-detect environment:
// 1. If VITE_APP_MODE is explicitly set, honor it.
// 2. Otherwise auto-detect: if domain is not localhost/127.0.0.1 (e.g. remote web domain), default to Web mode.
const isRunningOnWeb = typeof window !== 'undefined' && 
  window.location.hostname !== 'localhost' && 
  window.location.hostname !== '127.0.0.1' &&
  !window.location.hostname.startsWith('192.168.');

export const isLocalMode = import.meta.env.VITE_APP_MODE === 'local'
  ? true
  : (import.meta.env.VITE_APP_MODE === 'web' ? false : !isRunningOnWeb);

export const TAB_DEFINITIONS: TabDefinition[] = [
  {
    id: 'dashboard',
    label: 'Bảng Điều Khiển',
    icon: LayoutDashboard,
    section: 'none',
    render: () => <DashboardPage />
  },
  {
    id: 'students',
    label: 'Học Sinh',
    icon: Users,
    section: 'main',
    render: () => <StudentsPage />
  },
  {
    id: 'classes',
    label: 'Lớp Học',
    icon: GraduationCap,
    section: 'main',
    render: () => <ClassesPage />
  },
  {
    id: 'schedule',
    label: 'Lịch Học',
    icon: CalendarCheck,
    section: 'main',
    render: () => <SchedulePage />
  },
  {
    id: 'teachers',
    label: 'Nhân Sự',
    icon: UserCheck,
    section: 'main',
    render: () => <TeachersPage />
  },
  {
    id: 'courses',
    label: 'Khóa Học',
    icon: Briefcase,
    section: 'main',
    render: () => <CoursesPage />
  },
  {
    id: 'kiemtra',
    label: 'Kiểm Tra & Quiz',
    icon: FileCheck,
    section: 'assessments',
    render: () => <KiemTraPage />
  },
  // --- Local Desktop Only Tabs (Soạn đề & Tài nguyên offline) ---
  ...(isLocalMode ? [
    {
      id: 'formatter',
      label: 'Trình Tạo Đề Thi',
      icon: FileCode,
      section: 'assessments' as const,
      render: () => <TestFormatter />
    },
  ] : []),
  {
    id: 'assignments',
    label: 'Bài Tập Về Nhà',
    icon: ClipboardList,
    section: 'assessments',
    render: () => <AssignmentsPage />
  },
  {
    id: 'results',
    label: 'Kết Quả Học Tập',
    icon: Award,
    section: 'assessments',
    render: () => <ResultsPage />
  },
  // --- Local Resources Only Tabs ---
  ...(isLocalMode ? [
    {
      id: 'file-manager',
      label: 'Tài Liệu',
      icon: FolderOpen,
      section: 'resources' as const,
      render: () => <DocumentManager />
    },
  ] : []),
  {
    id: 'word-editor',
    label: 'Trình Soạn Thảo',
    icon: FileText,
    section: 'resources',
    render: (props) => <WordEditorPage isActive={props.isActive} />
  },
  {
    id: 'grid-editor',
    label: 'Bảng Tính (Excel)',
    icon: FileSpreadsheet,
    section: 'resources',
    render: (props) => <GridEditorPage isActive={props.isActive} />
  },
  {
    id: 'pdf-editor',
    label: 'PDF Editor',
    icon: PdfIcon,
    section: 'resources',
    render: (props) => <PDFEditorPage isActive={props.isActive} />
  },
  {
    id: 'canvas-board',
    label: 'Whiteboard',
    icon: WhiteboardIcon,
    section: 'resources',
    render: (props) => <CanvasBoardPage isActive={props.isActive} />
  },

  {
    id: 'reports',
    label: 'Báo Cáo Thống Kê',
    icon: BarChart3,
    section: 'main',
    render: () => <ReportsPage />
  },
  {
    id: 'users-roles',
    label: 'Quyền & Vai Trò',
    icon: UserCog,
    section: 'settings',
    render: () => <UsersRolesPage />
  },
  ...(isLocalMode ? [
    {
      id: 'ui-showcase',
      label: 'UI Showcase',
      icon: Sparkles,
      section: 'settings' as const,
      render: () => <UIShowcasePage />
    }
  ] : []),
  {
    id: 'settings',
    label: 'Cấu Hình Hệ Thống',
    icon: SettingsIcon,
    section: 'settings',
    render: () => <Settings />
  }
];
