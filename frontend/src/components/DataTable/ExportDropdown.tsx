import React, { useState, useRef, useEffect } from 'react';
import { Download, FileSpreadsheet, FileText, ImageIcon } from 'lucide-react';
import { Button } from '../button';
import { Table } from '@tanstack/react-table';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatExportTimestamp } from '../../utils';
import { getColumnHeaderText } from './types';
import {
  EXCEL_FONT,
  EXCEL_COLORS,
  solidFill,
  bottomHairline,
  configureMinimalSheet,
  writeTitleBanner,
  styleTableHeaderRow,
  applyScoreCellStyle,
  applySemanticTextStyle,
  applyTrendCellStyle,
  autoFitColumns,
  downloadExcelWorkbook,
} from '../../utils/excelTheme';

interface ExportDropdownProps<TData> {
  table: Table<TData>;
  filename: string;
  onExportExcel?: (info?: { visibleColumnIds?: string[]; visibleColumns?: any[]; rows?: any[] }) => void;
  onExportPdf?: (info?: { visibleColumnIds?: string[]; visibleColumns?: any[]; rows?: any[]; headers?: string[] }) => void;
  onExportDocx?: () => void;
  onExportPng?: (info?: { visibleColumnIds?: string[]; visibleColumns?: any[]; rows?: any[]; headers?: string[] }) => void;
}

const SCORE_HEADER_RE = /từ vựng|ngữ pháp|btvn|luyện đề|check\s*[12]|điểm|đầu vào|hiện tại|ema/i;
const STATUS_HEADER_RE = /trạng thái|điểm danh|đánh giá|xếp loại|hạng|chuyên cần/i;
const TREND_HEADER_RE = /xu hướng|biến động/i;
const LEFT_HEADER_RE = /họ và tên|tên|ghi chú|địa chỉ|trường|email|vai trò|phụ huynh|nội dung/i;

function prettifyTitle(filename: string): string {
  const clean = filename.replace(/[_-]+/g, ' ').trim();
  return clean ? clean.toUpperCase() : 'BÁO CÁO DỮ LIỆU';
}

export function ExportDropdown<TData>({
  table,
  filename,
  onExportExcel,
  onExportPdf,
  onExportDocx,
  onExportPng,
}: ExportDropdownProps<TData>) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    if (open) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const visibleCols = table
    .getVisibleLeafColumns()
    .filter((col) => col.id !== 'select' && col.id !== '_expander' && col.id !== 'actions');

  const getHeaders = () => visibleCols.map((col) => getColumnHeaderText(col, table));

  const getExportRows = () => {
    const rows = table.getFilteredRowModel().rows;
    return rows.map((row) =>
      visibleCols.map((col) => {
        const customExport = (col.columnDef as any)?.meta?.exportValue;
        if (typeof customExport === 'function') return customExport(row.original, row.index);
        const val = row.getValue(col.id);
        if (val === null || val === undefined) return '';
        if (typeof val === 'object') return JSON.stringify(val);
        return String(val);
      })
    );
  };

  const exportExcel = async () => {
    if (onExportExcel) {
      onExportExcel({
        visibleColumnIds: visibleCols.map((col) => col.id),
        visibleColumns: visibleCols,
        rows: table.getSortedRowModel().rows,
      });
      setOpen(false);
      return;
    }

    const headers = getHeaders();
    const rows = getExportRows();

    try {
      const ExcelJSModule = await import('exceljs');
      const ExcelJS = (ExcelJSModule as any).default || ExcelJSModule;
      const workbook = new ExcelJS.Workbook();
      const ws = workbook.addWorksheet('Dữ Liệu');
      const colCount = Math.max(1, headers.length);

      const nowStr = new Date().toLocaleString('vi-VN', {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
      });
      const headerRowNum = writeTitleBanner(
        ws,
        prettifyTitle(filename),
        `Xuất lúc ${nowStr}   ·   Tổng số: ${rows.length} dòng`,
        colCount
      );

      const leftCols = new Set<number>();
      headers.forEach((h, i) => {
        if (LEFT_HEADER_RE.test(h)) leftCols.add(i + 1);
      });

      const hRow = ws.getRow(headerRowNum);
      headers.forEach((h, idx) => { hRow.getCell(idx + 1).value = h; });
      styleTableHeaderRow(hRow, colCount, leftCols);

      rows.forEach((r, rIdx) => {
        const row = ws.getRow(headerRowNum + 1 + rIdx);
        row.height = 24;
        const isZebra = rIdx % 2 === 1;
        const rowBg = isZebra ? EXCEL_COLORS.zebraBg : EXCEL_COLORS.white;

        r.forEach((rawVal, cIdx) => {
          const colNum = cIdx + 1;
          const cell = row.getCell(colNum);
          const headerName = headers[cIdx] || '';
          const strVal = rawVal === null || rawVal === undefined ? '' : String(rawVal).trim();
          const numVal = strVal !== '' && !isNaN(Number(strVal)) ? Number(strVal) : null;

          cell.value = numVal !== null ? numVal : strVal;
          cell.font = {
            name: EXCEL_FONT,
            size: 10,
            bold: /họ và tên|tên/i.test(headerName),
            color: { argb: /họ và tên|tên/i.test(headerName) ? EXCEL_COLORS.ink : EXCEL_COLORS.body },
          };
          cell.fill = solidFill(rowBg);
          cell.border = bottomHairline();
          cell.alignment = {
            vertical: 'middle',
            horizontal: leftCols.has(colNum) ? 'left' : 'center',
            wrapText: strVal.length > 36,
          };

          if (SCORE_HEADER_RE.test(headerName) && numVal !== null && numVal > 0 && numVal <= 10) {
            applyScoreCellStyle(cell, numVal);
          } else if (TREND_HEADER_RE.test(headerName)) {
            applyTrendCellStyle(cell, strVal);
          } else if (STATUS_HEADER_RE.test(headerName)) {
            if (strVal.endsWith('%')) {
              const pct = parseFloat(strVal);
              if (!isNaN(pct)) {
                cell.fill = solidFill(pct >= 90 ? EXCEL_COLORS.emeraldBg : pct >= 75 ? EXCEL_COLORS.amberBg : EXCEL_COLORS.roseBg);
                cell.font = {
                  name: EXCEL_FONT,
                  size: 10,
                  bold: true,
                  color: { argb: pct >= 90 ? EXCEL_COLORS.emeraldText : pct >= 75 ? EXCEL_COLORS.amberText : EXCEL_COLORS.roseText },
                };
              }
            } else {
              applySemanticTextStyle(cell, strVal);
            }
          }
        });
      });

      if (rows.length > 0) {
        ws.autoFilter = {
          from: { row: headerRowNum, column: 1 },
          to: { row: headerRowNum + rows.length, column: colCount },
        };
      }
      autoFitColumns(ws, headers, rows);
      configureMinimalSheet(ws, headerRowNum);

      await downloadExcelWorkbook(workbook, `${filename}_${formatExportTimestamp()}.xlsx`);
    } catch (err) {
      console.error('ExcelJS export failed, falling back to XLSX:', err);
      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Data');
      XLSX.writeFile(wb, `${filename}_${formatExportTimestamp()}.xlsx`);
    }
    setOpen(false);
  };

  const exportPDF = () => {
    if (onExportPdf) {
      onExportPdf({
        visibleColumnIds: visibleCols.map((col) => col.id),
        visibleColumns: visibleCols,
        rows: table.getSortedRowModel().rows,
        headers: getHeaders(),
      });
      setOpen(false);
      return;
    }
    const headers = getHeaders();
    const rows = getExportRows();
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(12);
    doc.text(filename, 14, 15);
    autoTable(doc, {
      head: [headers],
      body: rows,
      startY: 22,
      styles: { fontSize: 8, cellPadding: 3 },
      headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });
    doc.save(`${filename}.pdf`);
    setOpen(false);
  };

  return (
    <div className="relative shrink-0" ref={ref}>
      <Button
        variant="white"
        size="sm"
        type="button"
        onClick={() => setOpen((v) => !v)}
        leftIcon={<Download size={13} className="text-emerald-600 shrink-0" />}
        title="Xuất dữ liệu"
        className="shrink-0"
      >
        Xuất
      </Button>

      {open && (
        <div className="absolute right-0 top-full mt-2 z-50 w-44 bg-white rounded-2xl shadow-[0_12px_32px_rgba(15,23,42,0.14),0_2px_8px_rgba(15,23,42,0.06)] border-0 p-1.5 space-y-1">
          <button
            type="button"
            onClick={exportExcel}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs rounded-xl hover:bg-emerald-50 text-emerald-700 font-bold transition cursor-pointer border-0 bg-transparent"
          >
            <FileSpreadsheet size={14} />
            <span>Excel (.xlsx)</span>
          </button>

          {onExportDocx && (
            <button
              type="button"
              onClick={() => {
                onExportDocx();
                setOpen(false);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs rounded-xl hover:bg-blue-50 text-blue-700 font-bold transition cursor-pointer border-0 bg-transparent"
            >
              <FileText size={14} />
              <span>Word (.docx)</span>
            </button>
          )}

          {onExportPng && (
            <button
              type="button"
              onClick={() => {
                onExportPng({
                  visibleColumnIds: visibleCols.map((col) => col.id),
                  visibleColumns: visibleCols,
                  rows: table.getSortedRowModel().rows,
                  headers: getHeaders(),
                });
                setOpen(false);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs rounded-xl hover:bg-purple-50 text-purple-700 font-bold transition cursor-pointer border-0 bg-transparent"
            >
              <ImageIcon size={14} />
              <span>Ảnh Báo Cáo (.jpg)</span>
            </button>
          )}

          <button
            type="button"
            onClick={exportPDF}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs rounded-xl hover:bg-rose-50 text-rose-700 font-bold transition cursor-pointer border-0 bg-transparent"
          >
            <FileText size={14} />
            <span>PDF (.pdf)</span>
          </button>
        </div>
      )}
    </div>
  );
}
