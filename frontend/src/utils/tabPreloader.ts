import { ComponentType } from 'react';

function loadWithRetry<T>(importer: () => Promise<T>, retries = 2, delayMs = 800): Promise<T> {
  return importer().catch((err) => {
    if (retries <= 0) throw err;
    return new Promise((resolve) => setTimeout(resolve, delayMs)).then(() =>
      loadWithRetry(importer, retries - 1, Math.round(delayMs * 1.5))
    );
  });
}

const RAW_TAB_IMPORTERS: Record<string, () => Promise<{ default: ComponentType<any> }>> = {
  dashboard: () => import('../pages/dashboard'),
  students: () => import('../pages/students'),
  classes: () => import('../pages/classes'),
  schedule: () => import('../pages/schedule'),
  teachers: () => import('../pages/teachers'),
  courses: () => import('../pages/courses'),
  kiemtra: () => import('../pages/kiemtra'),
  assignments: () => import('../pages/assignments'),
  results: () => import('../pages/results'),
  reports: () => import('../pages/reports'),
  'users-roles': () => import('../pages/users-roles'),
  settings: () => import('../pages/settings'),
  formatter: () => import('../pages/test-formatter'),
  'file-manager': () => import('../pages/document-manager'),
  'word-editor': () => import('../pages/word-editor'),
  'pdf-editor': () => import('../pages/pdf-editor'),
  'grid-editor': () => import('../pages/grid-editor'),
  'canvas-board': () => import('../pages/canvas-board'),
  'ui-showcase': () => import('../pages/ui-showcase'),
};

const cachedModulePromises = new Map<string, Promise<{ default: ComponentType<any> }>>();

function loadTabModule(tabId: string): Promise<{ default: ComponentType<any> }> {
  const existing = cachedModulePromises.get(tabId);
  if (existing) return existing;

  const importer = RAW_TAB_IMPORTERS[tabId];
  const promise = loadWithRetry(importer).catch((err) => {
    cachedModulePromises.delete(tabId);
    throw err;
  });
  cachedModulePromises.set(tabId, promise);
  return promise;
}

export const TAB_MODULE_LOADERS: Record<string, () => Promise<{ default: ComponentType<any> }>> =
  Object.keys(RAW_TAB_IMPORTERS).reduce((acc, tabId) => {
    acc[tabId] = () => loadTabModule(tabId);
    return acc;
  }, {} as Record<string, () => Promise<{ default: ComponentType<any> }>>);

export const CORE_PREMOUNT_TABS: string[] = [
  'students',
  'classes',
  'schedule',
  'teachers',
  'assignments',
  'results',
  'reports',
  'file-manager',
  'users-roles',
  'settings',
];

export const HEAVY_ISOLATED_TABS: string[] = [
  'canvas-board',
  'word-editor',
  'pdf-editor',
  'grid-editor',
  'formatter',
  'ui-showcase',
];

export function prefetchTabChunk(tabId: string): void {
  if (!RAW_TAB_IMPORTERS[tabId]) return;
  loadTabModule(tabId).catch(() => {});
}
