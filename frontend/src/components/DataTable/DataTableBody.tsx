import React, { Fragment, useRef, useCallback } from 'react';
import { flexRender, Row, RowSelectionState } from '@tanstack/react-table';
import { isNameColumn } from '../../utils/vietnameseSort';

interface DataTableRowProps<TData> {
  row: Row<TData>;
  rowIdx: number;
  visibleFlatColumns: any[];
  columnOrderKey: string;
  isSelected: boolean;
  isExpanded: boolean;
  isInteractive: boolean;
  customRowClass?: string;
  columnAlignments: Record<string, 'center' | 'left'>;
  resolvedColumnWidths: Record<string, number | undefined>;
  onHandleRowClick: (e: React.MouseEvent<HTMLTableRowElement>, row: Row<TData>, rowIdx: number) => void;
  onRowDoubleClick?: (row: TData) => void;
  renderSubComponent?: (props: { row: Row<TData> }) => React.ReactNode;
}

const DataTableRowInner = <TData,>({
  row,
  rowIdx,
  visibleFlatColumns: _visibleFlatColumns,
  columnOrderKey: _columnOrderKey,
  isSelected,
  isExpanded,
  isInteractive,
  customRowClass,
  columnAlignments,
  resolvedColumnWidths,
  onHandleRowClick,
  onRowDoubleClick,
  renderSubComponent,
}: DataTableRowProps<TData>) => {
  const visibleCells = row.getVisibleCells();

  return (
    <Fragment>
      <tr
        data-selected={isSelected ? 'true' : 'false'}
        data-expanded={isExpanded ? 'true' : 'false'}
        onClick={(e) => onHandleRowClick(e, row, rowIdx)}
        onDoubleClick={() => onRowDoubleClick?.(row.original)}
        className={`group divide-x divide-slate-100/80 ${
          isSelected
            ? 'bg-blue-100/80'
            : isExpanded
            ? 'bg-blue-50/70'
            : rowIdx % 2 === 1
            ? 'bg-slate-50/75'
            : 'bg-white'
        } ${isInteractive ? 'cursor-pointer' : ''} ${customRowClass || ''}`}
      >
        {visibleCells.map((cell: any) => {
          const colId = String(cell.column.id || '');
          const isStt = colId.toLowerCase() === 'stt';
          const isPersonName =
            isNameColumn(cell.column.columnDef) ||
            ['student_name', 'full_name', 'name', 'ho_ten', 'hoten'].includes(colId.toLowerCase());
          const colAlign =
            columnAlignments[colId] ||
            (cell.column.columnDef as any)?.meta?.align ||
            (isPersonName ? 'left' : 'center');
          const isCentered = isStt ? true : colAlign === 'center';
          const colWidth = resolvedColumnWidths[colId];

          return (
            <td
              key={cell.id}
              data-col-id={colId}
              style={colWidth ? { width: `${colWidth}px` } : undefined}
              className={`py-2.5 ${isStt ? 'px-1.5' : 'px-2 sm:px-3'} text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-semibold ${
                cell.column.getIsPinned() ? 'sticky bg-inherit z-10' : ''
              }`}
            >
              <div
                className={`w-full flex items-center ${
                  isCentered ? 'justify-center text-center' : 'justify-start text-left'
                }`}
              >
                {flexRender(cell.column.columnDef.cell, cell.getContext())}
              </div>
            </td>
          );
        })}
      </tr>

      {isExpanded && renderSubComponent && (
        <tr className="bg-slate-50/70 border-b border-slate-200">
          <td colSpan={visibleCells.length} className="p-0">
            {renderSubComponent({ row })}
          </td>
        </tr>
      )}
    </Fragment>
  );
};

const MemoizedDataTableRow = React.memo(DataTableRowInner, (prev, next) => {
  return (
    prev.row.original === next.row.original &&
    prev.rowIdx === next.rowIdx &&
    prev.visibleFlatColumns === next.visibleFlatColumns &&
    prev.columnOrderKey === next.columnOrderKey &&
    prev.isSelected === next.isSelected &&
    prev.isExpanded === next.isExpanded &&
    prev.customRowClass === next.customRowClass &&
    prev.columnAlignments === next.columnAlignments &&
    prev.resolvedColumnWidths === next.resolvedColumnWidths &&
    prev.onHandleRowClick === next.onHandleRowClick &&
    prev.onRowDoubleClick === next.onRowDoubleClick
  );
}) as typeof DataTableRowInner;

interface DataTableBodyProps<TData> {
  allRows: Row<TData>[];
  visibleFlatColumns: any[];
  columnOrderKey: string;
  virtualItems: any[] | null;
  useVirt: boolean;
  paddingTop: number;
  paddingBottom: number;
  columnAlignments: Record<string, 'center' | 'left'>;
  enableRowSelection?: boolean;
  setRowSelection?: React.Dispatch<React.SetStateAction<RowSelectionState>>;
  onRowClick?: (row: TData) => void;
  onRowDoubleClick?: (row: TData) => void;
  renderSubComponent?: (props: { row: Row<TData> }) => React.ReactNode;
  getRowClassName?: (row: TData, index: number) => string | undefined;
  resolvedColumnWidths: Record<string, number | undefined>;
}

function DataTableBodyInner<TData>({
  allRows,
  visibleFlatColumns,
  columnOrderKey,
  virtualItems,
  useVirt,
  paddingTop,
  paddingBottom,
  columnAlignments,
  enableRowSelection = false,
  setRowSelection,
  onRowClick,
  onRowDoubleClick,
  renderSubComponent,
  getRowClassName,
  resolvedColumnWidths,
}: DataTableBodyProps<TData>) {
  const lastSelectedIdxRef = useRef<number | null>(null);

  const renderedRows =
    useVirt && virtualItems && virtualItems.length > 0
      ? virtualItems.map((vi) => allRows[vi.index])
      : allRows;

  const isInteractive = Boolean(onRowClick || renderSubComponent || enableRowSelection);

  const handleRowClick = useCallback(
    (e: React.MouseEvent<HTMLTableRowElement>, row: Row<TData>, rowIdx: number) => {
      const target = e.target as HTMLElement;
      if (target.closest('button, a, input, select, textarea, [role="button"], label')) {
        return;
      }

      // Multi-select fixed highlight via Ctrl/Cmd+Click or Shift+Click
      if (enableRowSelection && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        row.toggleSelected();
        lastSelectedIdxRef.current = rowIdx;
        return;
      }

      if (enableRowSelection && e.shiftKey && lastSelectedIdxRef.current !== null && setRowSelection) {
        e.preventDefault();
        const start = Math.min(lastSelectedIdxRef.current, rowIdx);
        const end = Math.max(lastSelectedIdxRef.current, rowIdx);
        const rangeNext: RowSelectionState = {};
        for (let i = start; i <= end; i++) {
          const r = allRows[i];
          if (r) rangeNext[r.id] = true;
        }
        setRowSelection((prev) => ({ ...prev, ...rangeNext }));
        return;
      }

      if (onRowClick) {
        onRowClick(row.original);
        return;
      }

      if (renderSubComponent) {
        const willExpand = !row.getIsExpanded();
        row.toggleExpanded(willExpand);
        if (enableRowSelection && setRowSelection) {
          setRowSelection(willExpand ? { [row.id]: true } : {});
          lastSelectedIdxRef.current = willExpand ? rowIdx : null;
        }
        return;
      }

      if (enableRowSelection) {
        row.toggleSelected();
        lastSelectedIdxRef.current = rowIdx;
      }
    },
    [allRows, enableRowSelection, onRowClick, renderSubComponent, setRowSelection]
  );

  return (
    <tbody className="divide-y divide-slate-100 font-semibold">
      {useVirt && paddingTop > 0 && (
        <tr>
          <td style={{ height: paddingTop }} colSpan={visibleFlatColumns.length} />
        </tr>
      )}

      {renderedRows.map((row, rowIdx) => {
        if (!row) return null;
        const customRowClass = getRowClassName ? getRowClassName(row.original, row.index) : undefined;
        return (
          <MemoizedDataTableRow<TData>
            key={row.id}
            row={row}
            rowIdx={rowIdx}
            visibleFlatColumns={visibleFlatColumns}
            columnOrderKey={columnOrderKey}
            isSelected={row.getIsSelected()}
            isExpanded={row.getIsExpanded()}
            isInteractive={isInteractive}
            customRowClass={customRowClass}
            columnAlignments={columnAlignments}
            resolvedColumnWidths={resolvedColumnWidths}
            onHandleRowClick={handleRowClick}
            onRowDoubleClick={onRowDoubleClick}
            renderSubComponent={renderSubComponent}
          />
        );
      })}

      {useVirt && paddingBottom > 0 && (
        <tr>
          <td style={{ height: paddingBottom }} colSpan={visibleFlatColumns.length} />
        </tr>
      )}
    </tbody>
  );
}

export const DataTableBody = React.memo(DataTableBodyInner) as typeof DataTableBodyInner;
