import { ComponentType } from 'react';

const HEAVY_TAB_IMPORTERS: Record<string, () => Promise<{ default: ComponentType<any> }>> = {
  kiemtra: () => import('../pages/kiemtra'),
  formatter: () => import('../pages/test-formatter'),
  'word-editor': () => import('../pages/word-editor'),
  'pdf-editor': () => import('../pages/pdf-editor'),
  'grid-editor': () => import('../pages/grid-editor'),
  'canvas-board': () => import('../pages/canvas-board'),
  'ui-showcase': () => import('../pages/ui-showcase'),
};

// All core tabs are statically bundled now (0ms switch, no Suspense wait).
export const CORE_PREMOUNT_TABS: string[] = [];

export const HEAVY_ISOLATED_TABS: string[] = Object.keys(HEAVY_TAB_IMPORTERS);

export function prefetchTabChunk(tabId: string): void {
  const importer = HEAVY_TAB_IMPORTERS[tabId];
  if (!importer) return;
  importer().catch(() => {});
}
