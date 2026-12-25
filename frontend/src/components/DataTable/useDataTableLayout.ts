import { useState, useCallback, useMemo } from 'react';
import { ColumnDef, VisibilityState, ColumnOrderState } from '@tanstack/react-table';
import { DragEndEvent } from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { showToast } from '../Toast';
import { isNameColumn } from '../../utils/vietnameseSort';
import { filterWithNearMatchFallback } from '../../utils/fuzzySearch';

export interface ResponsiveTableLayoutResult {
  columnWidths: Record<string, number | undefined>;
  tableMinWidth: number | undefined;
  needsHorizontalScroll: boolean;
}

const COMPACT_METRIC_COL_RE = /^(avg_|check_|homework|mock_test|grade|gender|student_count|weak_count|score_discrepancy|sessioncount|delta|baseline|current)/i;
const WIDE_TEXT_COL_RE = /^(notes|recommendation|weak_topics_list|unit_key|title|parents|enrolled_classes|classes|address|statuslabel)/i;

function getColumnHardMinWidth(col: any): number {
  const id = String(col.id || '');
  const low = id.toLowerCase();
  if (low === 'stt') return 46;
  if (low === 'actions') return 64;
  if (isNameColumn(col.columnDef) || ['student_name', 'full_name', 'name', 'ho_ten', 'hoten', 'display_name'].includes(low)) {
    return 126;
  }
  if (low === 'overallavg') return 132;
  if (WIDE_TEXT_COL_RE.test(low)) return 140;
  if (COMPACT_METRIC_COL_RE.test(low)) return 68;
  if (typeof col.columnDef?.minSize === 'number') {
    return Math.max(56, Math.min(col.columnDef.minSize, 130));
  }
  return 82;
}

/**
 * Computes responsive column widths that fill 100% of wide monitors proportionally
 * with ZERO unnecessary horizontal scrollbar, while keeping STT/Actions locked compact
 * and only activating horizontal scroll on genuinely narrow viewports.
 */
export function resolveDataTableColumnWidths(
  visibleFlatColumns: any[],
  columnSizing: Record<string, number>,
  callerExplicitSizes: Record<string, number>,
  containerWidth = 0
): ResponsiveTableLayoutResult {
  if (!visibleFlatColumns || visibleFlatColumns.length === 0) {
    return { columnWidths: {}, tableMinWidth: undefined, needsHorizontalScroll: false };
  }

  const meta = visibleFlatColumns.map((col: any) => {
    const id = String(col.id);
    const low = id.toLowerCase();
    const isStt = low === 'stt';
    const isActions = low === 'actions';
    const isLocked = isStt || isActions;
    const isName =
      isNameColumn(col.columnDef) ||
      ['student_name', 'full_name', 'name', 'ho_ten', 'hoten', 'display_name'].includes(low);
    const isWideText = WIDE_TEXT_COL_RE.test(low);
    const hardMin = getColumnHardMinWidth(col);

    const lockedWidth = isStt
      ? Math.min(columnSizing[id] || callerExplicitSizes[id] || 48, 56)
      : isActions
      ? Math.min(columnSizing[id] || callerExplicitSizes[id] || 72, 92)
      : 0;

    const preferred = isLocked
      ? lockedWidth
      : columnSizing[id]
      ? columnSizing[id]
      : callerExplicitSizes[id]
      ? callerExplicitSizes[id]
      : isName
      ? 190
      : isWideText
      ? 220
      : COMPACT_METRIC_COL_RE.test(low)
      ? 92
      : 120;

    return { col, id, low, isStt, isActions, isLocked, isName, isWideText, hardMin, lockedWidth, preferred };
  });

  const columnWidths: Record<string, number | undefined> = {};

  // Initial SSR / pre-measurement frame: lock narrow utility cols, keep elastic cols fluid at 100%
  if (containerWidth <= 0) {
    let hasFlex = false;
    meta.forEach((m) => {
      if (m.isLocked) {
        columnWidths[m.id] = m.lockedWidth;
      } else {
        columnWidths[m.id] = undefined;
        hasFlex = true;
      }
    });
    if (!hasFlex && meta.length > 0) columnWidths[meta[meta.length - 1].id] = undefined;
    return { columnWidths, tableMinWidth: undefined, needsHorizontalScroll: false };
  }

  const totalHardMin = meta.reduce((sum, m) => sum + (m.isLocked ? m.lockedWidth : m.hardMin), 0);

  // Genuine narrow viewport: activate horizontal scroll cleanly using compact hardMin / user widths
  if (containerWidth < totalHardMin) {
    let totalW = 0;
    meta.forEach((m) => {
      const w = m.isLocked
        ? m.lockedWidth
        : Math.max(m.hardMin, Math.min(m.preferred, m.isWideText || m.isName ? 220 : 140));
      columnWidths[m.id] = w;
      totalW += w;
    });
    return { columnWidths, tableMinWidth: totalW, needsHorizontalScroll: true };
  }

  // Fits inside viewport (desktop / 27" monitor): fill 100% proportionally with ZERO horizontal scrollbar
  const lockedTotal = meta.reduce((sum, m) => sum + (m.isLocked ? m.lockedWidth : 0), 0);
  const elasticCols = meta.filter((m) => !m.isLocked);
  const availableElastic = Math.max(0, containerWidth - lockedTotal);
  const elasticHardMinSum = elasticCols.reduce((sum, m) => sum + m.hardMin, 0);
  const surplus = Math.max(0, availableElastic - elasticHardMinSum);
  const totalPrefWeight = elasticCols.reduce((sum, m) => sum + m.preferred, 0) || 1;

  // Choose primary flexible absorber column (`undefined` width) so subpixel rounding never overflows 100%
  const absorber =
    elasticCols.find((m) => m.isName) ||
    elasticCols.find((m) => m.isWideText) ||
    elasticCols[elasticCols.length - 1];

  meta.forEach((m) => {
    if (m.isLocked) {
      columnWidths[m.id] = m.lockedWidth;
      return;
    }
    if (absorber && m.id === absorber.id) {
      columnWidths[m.id] = undefined;
      return;
    }
    const share = m.hardMin + (surplus * m.preferred) / totalPrefWeight;
    columnWidths[m.id] = Math.max(m.hardMin, Math.floor(share));
  });

  return { columnWidths, tableMinWidth: undefined, needsHorizontalScroll: false };
}

export function fastGlobalRowFilter(row: any, _columnId: string, filterValue: string): boolean {
  const q = String(filterValue || '').trim().toLowerCase();
  if (!q) return true;
  const orig = row.original;
  if (!orig) return false;
  let joined = '';
  for (const key in orig) {
    const v = orig[key];
    if (v !== null && v !== undefined) {
      const s = String(v);
      if (s.toLowerCase().includes(q)) return true;
      joined += s + ' ';
    }
  }
  if (q.length < 3) return false;
  return filterWithNearMatchFallback([joined], q, (item) => item).results.length > 0;
}

interface UseDataTableLayoutProps<TData> {
  tableId?: string;
  exportFilename: string;
  columns: ColumnDef<TData, any>[];
  initialColumnVisibility?: VisibilityState;
  initialColumnAlignments?: Record<string, 'center' | 'left'>;
  tableScrollRef: React.RefObject<HTMLDivElement | null>;
}

export function useDataTableLayout<TData>({
  tableId,
  exportFilename,
  columns,
  initialColumnVisibility = {},
  initialColumnAlignments = {},
  tableScrollRef,
}: UseDataTableLayoutProps<TData>) {
  const storageKey = `dt_layout_${tableId || exportFilename}`;

  const savedLayout = useMemo(() => {
    if (!storageKey) return null;
    try {
      const item = localStorage.getItem(storageKey);
      if (!item) return null;
      const parsed = JSON.parse(item);
      if (parsed?.sizing) {
        const cleanSizing: Record<string, number> = {};
        Object.entries(parsed.sizing).forEach(([k, v]) => {
          if (k === 'select' || k === '_expander') return;
          const num = Number(v);
          const matchedCol = columns.find((c: any) => (c.id || c.accessorKey) === k) as any;
          const isStt = k.toLowerCase() === 'stt';
          const max = isStt ? 64 : (typeof matchedCol?.maxSize === 'number' ? matchedCol.maxSize : 350);
          if (!isNaN(num) && num > 30) {
            cleanSizing[k] = Math.min(num, max);
          }
        });
        parsed.sizing = cleanSizing;
      }
      if (Array.isArray(parsed?.order)) {
        parsed.order = parsed.order.filter((id: string) => id !== 'select' && id !== '_expander');
      }
      return parsed;
    } catch (e) {
      return null;
    }
  }, [storageKey, columns]);

  const [columnSizing, setColumnSizing] = useState<Record<string, number>>(() => savedLayout?.sizing || {});
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(() => {
    const baseVis = { ...initialColumnVisibility, ...(savedLayout?.visibility || {}) };
    columns.forEach((col: any) => {
      const id = col.id || col.accessorKey;
      if (id && baseVis[id] === undefined) baseVis[id] = true;
    });
    return baseVis;
  });
  const [columnOrder, setColumnOrder] = useState<ColumnOrderState>(() => savedLayout?.order || []);
  const [columnAlignments, setColumnAlignments] = useState<Record<string, 'center' | 'left'>>(() => {
    const baseAlign: Record<string, 'center' | 'left'> = { ...(initialColumnAlignments || {}) };
    columns.forEach((col: any) => {
      const id = col.id || col.accessorKey;
      if (id && col.meta?.align && !baseAlign[id]) baseAlign[id] = col.meta.align;
    });
    return { ...baseAlign, ...(savedLayout?.alignments || {}) };
  });

  const saveLayoutToStorage = useCallback(
    (sizing: Record<string, number>, vis: VisibilityState, ord: ColumnOrderState, align: Record<string, 'center' | 'left'>) => {
      if (!storageKey) return;
      try {
        localStorage.setItem(storageKey, JSON.stringify({ sizing, visibility: vis, order: ord, alignments: align }));
      } catch (e) {}
    },
    [storageKey]
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent, currentColumns: Array<{ id: string }>) => {
      const { active, over } = event;
      if (over && active.id !== over.id) {
        setColumnOrder((prev: ColumnOrderState) => {
          const allIds = currentColumns.map((c) => c.id);
          const currentOrder = prev.length
            ? [...prev.filter((id) => allIds.includes(id)), ...allIds.filter((id) => !prev.includes(id))]
            : allIds;
          const oldIndex = currentOrder.indexOf(String(active.id));
          const newIndex = currentOrder.indexOf(String(over.id));
          if (oldIndex !== -1 && newIndex !== -1) {
            const next: ColumnOrderState = arrayMove(currentOrder, oldIndex, newIndex);
            saveLayoutToStorage(columnSizing, columnVisibility, next, columnAlignments);
            return next;
          }
          return currentOrder;
        });
      }
    },
    [columnSizing, columnVisibility, columnAlignments, saveLayoutToStorage]
  );

  const handleAutoFitColumnWidths = useCallback(
    (visibleFlatColumns: Array<{ id: string }>) => {
      const tableEl = tableScrollRef.current?.querySelector('table');
      if (!tableEl) return;
      const newSizing: Record<string, number> = {};
      visibleFlatColumns.forEach((col) => {
        const cells = Array.from(tableEl.querySelectorAll(`[data-col-id="${col.id}"]`));
        let maxW = 40;
        cells.forEach((cell) => {
          const innerEl = cell.firstElementChild as HTMLElement | null;
          const contentW = innerEl ? Math.max(innerEl.scrollWidth || 0, innerEl.offsetWidth || 0) : 0;
          const textLen = (cell.textContent || '').trim().length;
          const estimated = Math.max(contentW, textLen * 8.5 + 20);
          if (estimated > maxW) maxW = estimated;
        });
        const matchedCol = columns.find((c: any) => (c.id || c.accessorKey) === col.id) as any;
        const maxLimit = typeof matchedCol?.maxSize === 'number' ? matchedCol.maxSize : 250;
        const minLimit = typeof matchedCol?.minSize === 'number' ? matchedCol.minSize : 45;
        newSizing[col.id] = Math.min(Math.max(maxW + 10, minLimit), maxLimit);
      });
      setColumnSizing(newSizing);
      saveLayoutToStorage(newSizing, columnVisibility, columnOrder, columnAlignments);
      showToast('Đã tự căn chỉnh kích thước các cột vừa nội dung', 'success');
    },
    [tableScrollRef, columns, columnVisibility, columnOrder, columnAlignments, saveLayoutToStorage]
  );

  const handleResetColumnWidths = useCallback(() => {
    setColumnSizing({});
    setColumnOrder([]);
    setColumnAlignments({ ...(initialColumnAlignments || {}) });
    const defaultVis: VisibilityState = { ...initialColumnVisibility };
    columns.forEach((col: any) => {
      const id = col.id || col.accessorKey;
      if (id && defaultVis[id] === undefined) defaultVis[id] = true;
    });
    setColumnVisibility(defaultVis);
    if (storageKey) localStorage.removeItem(storageKey);
    showToast('Đã đặt lại giao diện cột về mặc định', 'info');
  }, [columns, storageKey, initialColumnVisibility, initialColumnAlignments]);

  const handleAutoFitSingleColumn = useCallback(
    (colId: string) => {
      const tableEl = tableScrollRef.current?.querySelector('table');
      if (!tableEl) return;
      const cells = Array.from(tableEl.querySelectorAll(`[data-col-id="${colId}"]`));
      let maxW = 50;
      cells.forEach((c) => {
        const textLen = (c.textContent || '').trim().length;
        const est = Math.max(c.scrollWidth || 0, textLen * 9 + 32);
        if (est > maxW) maxW = est;
      });
      setColumnSizing((prev) => ({ ...prev, [colId]: Math.min(Math.max(maxW + 12, 60), 400) }));
    },
    [tableScrollRef]
  );

  return {
    columnSizing,
    setColumnSizing,
    columnVisibility,
    setColumnVisibility,
    columnOrder,
    setColumnOrder,
    columnAlignments,
    setColumnAlignments,
    saveLayoutToStorage,
    handleDragEnd,
    handleAutoFitColumnWidths,
    handleAutoFitSingleColumn,
    handleResetColumnWidths,
  };
}
