import React, { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import {
  useReactTable, getCoreRowModel, getPaginationRowModel, getSortedRowModel,
  getFilteredRowModel, getGroupedRowModel, getExpandedRowModel, ColumnDef,
  SortingState, ColumnFiltersState, RowSelectionState, GroupingState,
  ExpandedState, ColumnPinningState, ColumnOrderState, PaginationState, Table,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import { RefreshCw, AlertCircle } from 'lucide-react';
import { vietnameseNameSortingFn, isNameColumn } from '../../utils/vietnameseSort';
import { DataTableProps } from './types';
import { DataTableHeader } from './DataTableHeader';
import { DataTableToolbar } from './DataTableToolbar';
import { DataTablePagination } from './DataTablePagination';
import { DataTableBody } from './DataTableBody';
import {
  useDataTableLayout,
  resolveDataTableColumnWidths,
  fastGlobalRowFilter,
} from './useDataTableLayout';

export function DataTable<TData>({
  data, columns, loading = false, loadingMessage = 'Đang tải dữ liệu...',
  emptyMessage = 'Không tìm thấy dữ liệu phù hợp.', pageSize = 20, showPagination = true,
  enableGlobalSearch = true, enableColumnVisibility = true, enableRowSelection = false,
  enableColumnResizing = true, enableColumnReorder = true, enableGrouping = false,
  enableRowExpansion = false, enableColumnPinning = false, enableMultiSort = true,
  enableVirtualization, enableExport = true, stickyHeader = true, stickyFirstColumn = false,
  initialSorting = [], initialColumnVisibility = {}, initialColumnPinning = {},
  initialColumnAlignments = {}, onRowClick, onRowDoubleClick, onSelectionChange,
  onColumnVisibilityChange, renderSubComponent,
  onExportExcel, onExportDocx, onExportPdf, onExportPng, toolbarLeft, toolbarRight,
  extraMenuActions, searchPlaceholder = 'Tìm kiếm...', exportFilename = 'export',
  exportVisibleColumnsOnly = false, tableId, borderless = false, getRowClassName, tableMeta,
}: DataTableProps<TData>) {
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(0);

  useEffect(() => {
    const el = tableScrollRef.current;
    if (!el) return;
    let rafId = 0;
    const measure = () => {
      const nextW = Math.floor(el.clientWidth);
      if (nextW > 0) {
        setContainerWidth((prev) => (Math.abs(prev - nextW) > 1 ? nextW : prev));
      }
    };
    measure();
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(measure);
    });
    ro.observe(el);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [loading, data.length]);

  const {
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
  } = useDataTableLayout({
    tableId,
    exportFilename,
    columns,
    initialColumnVisibility,
    initialColumnAlignments,
    tableScrollRef,
  });

  const [sorting, setSorting] = useState<SortingState>(initialSorting);
  useEffect(() => {
    onColumnVisibilityChange?.(columnVisibility);
  }, [columnVisibility, onColumnVisibilityChange]);

  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [grouping, setGrouping] = useState<GroupingState>([]);
  const [expanded, setExpanded] = useState<ExpandedState>({});
  const [columnPinning, setColumnPinning] = useState<ColumnPinningState>(() => ({
    left: stickyFirstColumn && columns[0] ? [String((columns[0] as any).accessorKey || (columns[0] as any).id)] : [],
    ...initialColumnPinning,
  }));
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize });

  // Track which column IDs actually had an explicit `size` passed by the caller
  // (TanStack Table injects a default size=150 onto every columnDef internally).
  const callerExplicitSizes = useMemo(() => {
    const map: Record<string, number> = {};
    columns.forEach((col: any) => {
      const id = String(col.id || col.accessorKey || '');
      if (id && typeof col.size === 'number') {
        map[id] = id.toLowerCase() === 'stt' ? Math.min(col.size, 52) : col.size;
      }
    });
    return map;
  }, [columns]);

  // No dedicated checkbox or expand column: clicking row auto-expands and uses fixed highlight selection
  const finalColumns = useMemo<ColumnDef<TData, any>[]>(() => {
    return columns.map((col) => {
      const isName = isNameColumn(col);
      return isName && !col.sortingFn ? { ...col, sortingFn: vietnameseNameSortingFn } : col;
    });
  }, [columns]);

  const table: Table<TData> = useReactTable({
    data,
    columns: finalColumns,
    meta: tableMeta,
    state: {
      sorting, columnFilters, globalFilter, columnVisibility,
      rowSelection, grouping, expanded, columnPinning,
      columnOrder, columnSizing, pagination,
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    onColumnVisibilityChange: (updater) => {
      setColumnVisibility((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        saveLayoutToStorage(columnSizing, next, columnOrder, columnAlignments);
        return next;
      });
    },
    onRowSelectionChange: (updater) => {
      setRowSelection((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        if (onSelectionChange) {
          const rowsById = table.getCoreRowModel().rowsById;
          const selectedRows = Object.keys(next)
            .filter((k) => next[k])
            .map((k) => rowsById[k]?.original)
            .filter(Boolean);
          onSelectionChange(selectedRows as TData[]);
        }
        return next;
      });
    },
    onGroupingChange: setGrouping,
    onExpandedChange: setExpanded,
    onColumnPinningChange: setColumnPinning,
    onColumnOrderChange: (updater) => {
      setColumnOrder((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        saveLayoutToStorage(columnSizing, columnVisibility, next, columnAlignments);
        return next;
      });
    },
    onColumnSizingChange: (updater) => {
      setColumnSizing((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        saveLayoutToStorage(next, columnVisibility, columnOrder, columnAlignments);
        return next;
      });
    },
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getGroupedRowModel: enableGrouping ? getGroupedRowModel() : undefined,
    getExpandedRowModel: enableRowExpansion ? getExpandedRowModel() : undefined,
    enableColumnResizing,
    columnResizeMode: 'onChange',
    enableMultiSort,
    enableRowSelection,
    globalFilterFn: fastGlobalRowFilter,
  });

  const allRows = table.getRowModel().rows;
  const useVirt = enableVirtualization ?? (!showPagination && allRows.length > 50);

  const rowVirtualizer = useVirtualizer({
    count: allRows.length,
    getScrollElement: () => tableScrollRef.current,
    estimateSize: () => 44,
    overscan: 8,
    enabled: useVirt,
  });

  const virtualItems = useVirt ? rowVirtualizer.getVirtualItems() : null;
  const totalVirtualSize = useVirt ? rowVirtualizer.getTotalSize() : 0;
  const paddingTop = virtualItems && virtualItems.length > 0 ? virtualItems[0].start : 0;
  const paddingBottom = virtualItems && virtualItems.length > 0 ? totalVirtualSize - virtualItems[virtualItems.length - 1].end : 0;

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  // Use getVisibleLeafColumns() so <colgroup>, widths, and body cells always follow columnOrder + pinning
  const visibleFlatColumns = table.getVisibleLeafColumns();
  const columnOrderKey = visibleFlatColumns.map((c: any) => c.id).join('|');
  const orderedHeaderIds = useMemo(
    () => table.getHeaderGroups()[0]?.headers.map((h: any) => h.id) || [],
    [table, columnOrder, columnVisibility]
  );

  const {
    columnWidths: resolvedColumnWidths,
    tableMinWidth: totalMinTableWidth,
    needsHorizontalScroll,
  } = useMemo(
    () => resolveDataTableColumnWidths(visibleFlatColumns, columnSizing, callerExplicitSizes, containerWidth),
    [visibleFlatColumns, columnSizing, callerExplicitSizes, containerWidth]
  );

  const totalFiltered = table.getFilteredRowModel().rows.length;
  const hasActiveFilter = globalFilter !== '' || columnFilters.length > 0;
  const selectedCount = useMemo(
    () => Object.keys(rowSelection).filter((k) => rowSelection[k]).length,
    [rowSelection]
  );

  const handleClearSelection = useCallback(() => {
    table.resetRowSelection();
  }, [table]);

  return (
    <div className={`flex flex-col w-full h-full min-h-0 bg-white dark:bg-[#0c0f1e] ${borderless ? '' : 'rounded-2xl border-0 overflow-hidden shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)]'}`}>
      <DataTableToolbar
        table={table}
        globalFilter={globalFilter}
        setGlobalFilter={setGlobalFilter}
        enableGlobalSearch={enableGlobalSearch}
        searchPlaceholder={searchPlaceholder}
        borderless={borderless}
        toolbarLeft={toolbarLeft}
        toolbarRight={toolbarRight}
        extraMenuActions={extraMenuActions}
        selectedCount={selectedCount}
        onClearSelection={handleClearSelection}
        totalFiltered={totalFiltered}
        hasActiveFilter={hasActiveFilter}
        onClearFilters={() => {
          setGlobalFilter('');
          setColumnFilters([]);
        }}
        useVirt={useVirt}
        loading={loading}
        enableRowSelection={enableRowSelection}
        enableExport={enableExport}
        enableColumnVisibility={enableColumnVisibility}
        exportFilename={exportFilename}
        exportVisibleColumnsOnly={exportVisibleColumnsOnly}
        columnAlignments={columnAlignments}
        onToggleAlignment={(colId) => {
          setColumnAlignments((prev) => {
            const newAlign: 'center' | 'left' = prev[colId] === 'left' ? 'center' : 'left';
            const next: Record<string, 'center' | 'left'> = { ...prev, [colId]: newAlign };
            saveLayoutToStorage(columnSizing, columnVisibility, columnOrder, next);
            return next;
          });
        }}
        onAutoFitColumnWidths={() => handleAutoFitColumnWidths(visibleFlatColumns)}
        onResetColumnWidths={handleResetColumnWidths}
        onMoveColumn={(colId, dir) => {
          const allLeafIds = table.getAllLeafColumns().map((c: any) => c.id) as string[];
          const curr = columnOrder.length
            ? [...columnOrder.filter((id) => allLeafIds.includes(id)), ...allLeafIds.filter((id) => !columnOrder.includes(id))]
            : allLeafIds;
          const idx = curr.indexOf(colId);
          if (idx === -1) return;
          const target = dir === 'up' ? idx - 1 : idx + 1;
          if (target < 0 || target >= curr.length) return;
          const next: ColumnOrderState = [...curr];
          const [moved] = next.splice(idx, 1);
          next.splice(target, 0, moved);
          setColumnOrder(next);
          saveLayoutToStorage(columnSizing, columnVisibility, next, columnAlignments);
        }}
        onExportExcel={onExportExcel}
        onExportDocx={onExportDocx}
        onExportPdf={onExportPdf}
        onExportPng={onExportPng}
      />

      {loading && allRows.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-slate-400 gap-3 py-16">
          <RefreshCw className="h-6 w-6 text-indigo-400 animate-spin" />
          <span className="text-xs font-bold">{loadingMessage}</span>
        </div>
      ) : allRows.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-slate-400 gap-3 py-16 text-center px-4">
          <AlertCircle className="h-9 w-9 text-indigo-400/40" />
          {typeof emptyMessage === 'string' ? <p className="text-sm font-black text-slate-400">{emptyMessage}</p> : emptyMessage}
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setGlobalFilter('');
                setColumnFilters([]);
              }}
              className="text-xs text-indigo-500 hover:text-indigo-400 underline cursor-pointer"
            >
              Xóa bộ lọc
            </button>
          )}
        </div>
      ) : (
        <div className="relative flex-1 min-h-0 flex flex-col">
          <div
            ref={tableScrollRef}
            className={`w-full relative ${needsHorizontalScroll ? 'overflow-x-auto' : 'overflow-x-hidden'} ${useVirt ? 'overflow-y-auto flex-1 min-h-0' : 'overflow-y-visible'}`}
            style={{ overscrollBehaviorX: 'contain', WebkitOverflowScrolling: 'touch' }}
          >
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={(event) => handleDragEnd(event, table.getAllLeafColumns() as any)}
            >
              <SortableContext items={orderedHeaderIds} strategy={horizontalListSortingStrategy}>
                <table
                  className="text-left text-sm data-table-main"
                  style={{
                    tableLayout: 'fixed',
                    minWidth: totalMinTableWidth ? `${totalMinTableWidth}px` : undefined,
                    width: '100%',
                    borderCollapse: 'separate',
                    borderSpacing: 0,
                  }}
                >
                  <colgroup>
                    {visibleFlatColumns.map((col: any) => {
                      const w = resolvedColumnWidths[col.id];
                      return <col key={col.id} style={w ? { width: `${w}px` } : undefined} />;
                    })}
                  </colgroup>

                  <DataTableHeader
                    headerGroups={table.getHeaderGroups()}
                    sorting={sorting}
                    tableMeta={tableMeta}
                    borderless={borderless}
                    stickyHeader={stickyHeader}
                    enableColumnReorder={enableColumnReorder}
                    enableColumnResizing={enableColumnResizing}
                    isResizingColumn={table.getState().columnSizingInfo.isResizingColumn !== false}
                    columnAlignments={columnAlignments}
                    onAutoFitColumn={handleAutoFitSingleColumn}
                    resolvedColumnWidths={resolvedColumnWidths}
                  />

                  <DataTableBody<TData>
                    allRows={allRows}
                    visibleFlatColumns={visibleFlatColumns}
                    columnOrderKey={columnOrderKey}
                    virtualItems={virtualItems}
                    useVirt={useVirt}
                    paddingTop={paddingTop}
                    paddingBottom={paddingBottom}
                    columnAlignments={columnAlignments}
                    enableRowSelection={enableRowSelection}
                    setRowSelection={setRowSelection}
                    onRowClick={onRowClick}
                    onRowDoubleClick={onRowDoubleClick}
                    renderSubComponent={renderSubComponent}
                    getRowClassName={getRowClassName}
                    resolvedColumnWidths={resolvedColumnWidths}
                  />
                </table>
              </SortableContext>
            </DndContext>
          </div>

          {showPagination && !useVirt && (
            <DataTablePagination
              table={table}
              totalFiltered={totalFiltered}
              borderless={borderless}
            />
          )}
        </div>
      )}
    </div>
  );
}
