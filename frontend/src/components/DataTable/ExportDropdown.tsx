import React, { useState, useRef, useEffect } from 'react';
import { Download, FileSpreadsheet, FileText, ImageIcon } from 'lucide-react';
import { Table } from '@tanstack/react-table';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatExportTimestamp } from '../../utils';
import { getColumnHeaderText } from './types';
import {
  EXCEL_FONT,
  EXCEL_COLORS,
  createExcelWorkbook,
  solidFill,
  bottomHairline,
  configureMinimalSheet,
  writeTitleBanner,
  styleTableHeaderRow,
  applyScoreCellStyle,
  applyPercentCellStyle,
  applySemanticTextStyle,
  applyTrendCellStyle,
  autoFitColumns,
  computeAutoRowHeight,
  downloadExcelWorkbook,
} from '../../utils/excelTheme';

interface ExportDropdownProps<TData> {
  table: Table<TData>;
  filename: string;
  exportVisibleColumnsOnly?: boolean;
  onExportExcel?: (info?: { visibleColumnIds?: string[]; visibleColumns?: any[]; rows?: any[] }) => void;
  onExportPdf?: (info?: { visibleColumnIds?: string[]; visibleColumns?: any[]; rows?: any[]; headers?: string[] }) => void;
  onExportDocx?: () => void;
  onExportPng?: (info?: { visibleColumnIds?: string[]; visibleColumns?: any[]; rows?: any[]; headers?: string[] }) => void;
}

const SCORE_HEADER_RE = /từ vựng|ngữ pháp|btvn|luyện đề|check\s*[12]|điểm|đầu vào|hiện tại|ema/i;
const STATUS_HEADER_RE = /trạng thái|điểm danh|đánh giá|xếp loại|hạng|chuyên cần|mức độ|tỷ lệ nắm vững|vai trò|giới tính|kỹ năng/i;
const TREND_HEADER_RE = /xu hướng|biến động/i;
const COUNT_RISK_HEADER_RE = /số chuyên đề|cần phụ đạo/i;
const TAG_HEADER_RE = /^(tài khoản|tên đăng nhập|lớp học|lớp|khối|khối lớp)$/i;
const LEFT_HEADER_RE = /họ và tên|học sinh|tên hiển thị|tên|ghi chú|địa chỉ|trường|email|phụ huynh|nội dung|chuyên đề|định hướng|unit/i;

function prettifyTitle(filename: string): string {
  const clean = filename.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  return clean ? clean.toUpperCase() : 'BÁO CÁO DỮ LIỆU';
}

export function ExportDropdown<TData>({
  table,
  filename,
  exportVisibleColumnsOnly = false,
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

  const rawCols = exportVisibleColumnsOnly
    ? table.getVisibleLeafColumns()
    : table.getAllLeafColumns();

  const exportCols = rawCols.filter(
    (col) => col.id !== 'select' && col.id !== '_expander' && col.id !== 'actions'
  );

  const getHeaders = () =>
    exportCols.map((col) => {
      const h = getColumnHeaderText(col, table);
      return h.trim().toLowerCase() === 'stt' ? 'STT' : h;
    });

  const getExportRows = () => {
    const rows = table.getSortedRowModel().rows;
    return rows.map((row, exportIdx) =>
      exportCols.map((col) => {
        if (col.id.toLowerCase() === 'stt') return exportIdx + 1;
        const customExport = (col.columnDef as any)?.meta?.exportValue;
        if (typeof customExport === 'function') return customExport(row.original, exportIdx);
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
        visibleColumnIds: exportCols.map((col) => col.id),
        visibleColumns: exportCols,
        rows: table.getSortedRowModel().rows,
      });
      setOpen(false);
      return;
    }

    const headers = getHeaders();
    const rows = getExportRows();

    try {
      const workbook = await createExcelWorkbook();
      const ws = workbook.addWorksheet('Dữ Liệu');
      const colCount = Math.max(1, headers.length);

      const nowStr = new Date().toLocaleString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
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
      headers.forEach((h, idx) => {
        hRow.getCell(idx + 1).value = h;
      });
      styleTableHeaderRow(hRow, colCount, leftCols);

      // Compute column widths first so row heights account for exact wrapping
      const colWidths = autoFitColumns(ws, headers, rows);

      rows.forEach((r, rIdx) => {
        const row = ws.getRow(headerRowNum + 1 + rIdx);
        row.height = computeAutoRowHeight(r, colWidths, 24);
        const isZebra = rIdx % 2 === 1;
        const rowBg = isZebra ? EXCEL_COLORS.zebraBg : EXCEL_COLORS.white;

        r.forEach((rawVal, cIdx) => {
          const colNum = cIdx + 1;
          const cell = row.getCell(colNum);
          const headerName = headers[cIdx] || '';
          const isStt = headerName.toUpperCase() === 'STT';
          const strVal = rawVal === null || rawVal === undefined ? '' : String(rawVal).trim();
          const isNumericStr = strVal !== '' && !/^0\d+/.test(strVal) && !isNaN(Number(strVal));
          const numVal = isNumericStr ? Number(strVal) : null;

          cell.value = numVal !== null ? numVal : strVal || '-';
          const isNameHeader = /^(họ và tên|học sinh|tên hiển thị)$/i.test(headerName.trim());
          cell.font = {
            name: EXCEL_FONT,
            size: 10,
            bold: isNameHeader,
            color: {
              argb: isStt
                ? EXCEL_COLORS.muted
                : isNameHeader
                ? EXCEL_COLORS.ink
                : EXCEL_COLORS.body,
            },
          };
          cell.fill = solidFill(rowBg);
          cell.border = bottomHairline();
          const needsWrap = strVal.includes('\n') || strVal.length > Math.max(18, (colWidths[cIdx] || 20) - 3);
          cell.alignment = {
            vertical: 'middle',
            horizontal: leftCols.has(colNum) ? 'left' : 'center',
            wrapText: needsWrap,
          };

          if (isStt) return;

          if (SCORE_HEADER_RE.test(headerName) && numVal !== null && numVal > 0 && numVal <= 10) {
            applyScoreCellStyle(cell, numVal);
          } else if (TREND_HEADER_RE.test(headerName)) {
            applyTrendCellStyle(cell, strVal);
          } else if (COUNT_RISK_HEADER_RE.test(headerName)) {
            const countNum = numVal ?? parseInt(strVal, 10);
            if (!isNaN(countNum)) {
              if (countNum >= 5) {
                cell.fill = solidFill(EXCEL_COLORS.roseBg);
                cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.roseText } };
              } else if (countNum >= 1) {
                cell.fill = solidFill(EXCEL_COLORS.amberBg);
                cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.amberText } };
              } else {
                cell.fill = solidFill(EXCEL_COLORS.emeraldBg);
                cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.emeraldText } };
              }
            }
          } else if (STATUS_HEADER_RE.test(headerName)) {
            const pctMatch = strVal.match(/^(\d+(?:\.\d+)?)%/);
            if (pctMatch) {
              applyPercentCellStyle(cell, parseFloat(pctMatch[1]));
            } else {
              applySemanticTextStyle(cell, strVal);
            }
          } else if (TAG_HEADER_RE.test(headerName.trim()) && strVal && strVal !== '-') {
            if (/chưa xếp lớp/i.test(strVal)) {
              cell.fill = solidFill(EXCEL_COLORS.slateBg);
              cell.font = { name: EXCEL_FONT, size: 10, color: { argb: EXCEL_COLORS.muted } };
            } else if (/tài khoản|tên đăng nhập/i.test(headerName)) {
              cell.fill = solidFill(EXCEL_COLORS.indigoBg);
              cell.font = { name: EXCEL_FONT, size: 9.5, bold: true, color: { argb: EXCEL_COLORS.indigoText } };
            } else {
              cell.fill = solidFill(EXCEL_COLORS.blueBg);
              cell.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.blueText } };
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
      configureMinimalSheet(ws, headerRowNum);

      await downloadExcelWorkbook(workbook, `${filename} - ${formatExportTimestamp()}.xlsx`);
    } catch (err) {
      console.error('ExcelJS export failed, falling back to XLSX:', err);
      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Data');
      XLSX.writeFile(wb, `${filename} - ${formatExportTimestamp()}.xlsx`);
    }
    setOpen(false);
  };

  const exportPDF = () => {
    if (onExportPdf) {
      onExportPdf({
        visibleColumnIds: exportCols.map((col) => col.id),
        visibleColumns: exportCols,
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
    doc.save(`${filename} - ${formatExportTimestamp()}.pdf`);
    setOpen(false);
  };

  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Xuất dữ liệu"
        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-transparent hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 text-xs font-bold border-0 shadow-none transition cursor-pointer shrink-0"
      >
        <Download size={14} className="text-emerald-600 shrink-0" />
        <span>Xuất</span>
      </button>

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
                  visibleColumnIds: exportCols.map((col) => col.id),
                  visibleColumns: exportCols,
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
