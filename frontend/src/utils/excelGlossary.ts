import type ExcelJS from 'exceljs';
import { EXCEL_FONT, EXCEL_COLORS, solidFill, bottomHairline } from './excelStyles';
import {
  safeWorksheetName,
  writeTitleBanner,
  styleTableHeaderRow,
  computeAutoRowHeight,
  configureMinimalSheet,
} from './excelTheme';

interface GlossaryRow {
  term: string;
  plainName: string;
  explanation: string;
}

const REPORT_GLOSSARY_ROWS: GlossaryRow[] = [
  {
    term: 'EMA',
    plainName: 'Điểm phong độ gần nhất (Trung bình trượt hàm mũ)',
    explanation:
      'Điểm đánh giá năng lực hiện tại bằng cách ưu tiên các buổi kiểm tra mới nhất hơn các buổi cũ. Giúp nhận ra sớm khi học sinh mới tiến bộ hoặc mới sụt phong độ.',
  },
  {
    term: 'α (Alpha)',
    plainName: 'Hệ số ưu tiên điểm mới',
    explanation:
      'Mức trọng số dành cho bài kiểm tra gần nhất khi cập nhật điểm phong độ (ví dụ α = 0.30 cho từng chuyên đề và α = 0.50 cho tổng thể). α càng lớn thì điểm càng phản ánh sát buổi học mới nhất.',
  },
  {
    term: 'ω / w (Omega / Trọng số Năng lực)',
    plainName: 'Tỷ trọng các đầu điểm kiểm tra độc lập',
    explanation:
      'Tính riêng từ 3 bài kiểm tra trên lớp (mặc định: 30% Từ Vựng, 30% Ngữ Pháp, 40% Luyện Đề) và không gộp BTVN. Đầu điểm chưa nhập không tính 0 để tránh kéo tụt điểm thật.',
  },
  {
    term: 'Chuyên cần',
    plainName: 'Thói quen đi học & làm BTVN',
    explanation:
      'Đánh giá tách riêng khỏi Năng lực dựa trên tỷ lệ có mặt trên lớp (60%) kết hợp kết quả làm BTVN (40%), giúp phân biệt rõ thiếu kiến thức hay thiếu kỷ luật học tập.',
  },
  {
    term: 'σ (Sigma / SD)',
    plainName: 'Độ lệch chuẩn (Độ ổn định điểm số)',
    explanation:
      'Đo mức độ đồng đều hay trồi sụt giữa các buổi kiểm tra. σ nhỏ (< 1.0) nghĩa là phong độ ổn định; σ lớn (> 1.6) cho thấy điểm số dao động cao, dễ hụt khi gặp dạng bài lạ.',
  },
  {
    term: 'IQR (Q1 – Q3)',
    plainName: 'Khoảng điểm nhóm giữa (50% học sinh)',
    explanation:
      'Khoảng chênh lệch giữa mức điểm phân vị 25% (Q1) và 75% (Q3), thể hiện vùng điểm cốt lõi của nửa lớp ở giữa và không bị ảnh hưởng bởi vài điểm quá cao hoặc quá thấp.',
  },
  {
    term: 'PI (Performance Index)',
    plainName: 'Chỉ số năng lực tổng hợp (thang 0 – 100)',
    explanation:
      'Chỉ số năng lực học thuật tổng hợp từ 4 yếu tố: 45% phong độ gần nhất (EMA), 25% xu hướng, 15% độ ổn định và 15% điểm bình quân kỳ (tách riêng chuyên cần).',
  },
  {
    term: 'Xu Hướng (Slope)',
    plainName: 'Tốc độ tiến bộ / sụt giảm (điểm/buổi)',
    explanation:
      'Mức tăng hoặc giảm điểm trung bình qua từng buổi học. Dấu cộng (+) cho thấy đang tiến bộ, dấu trừ (−) cảnh báo cần sớm rà soát kiến thức.',
  },
  {
    term: 'Đạt Chuẩn 3 Buổi Liên Tiếp',
    plainName: 'Quy tắc công nhận vượt qua lỗ hổng',
    explanation:
      'Nếu học sinh từng làm bài yếu ở giai đoạn đầu nhưng đạt từ 6.5 điểm trở lên trong 3 buổi kiểm tra liên tiếp gần nhất của chủ đề đó, hệ thống công nhận học sinh đã vượt qua và không còn xếp vào danh sách cần phụ đạo.',
  },
  {
    term: 'Dự Báo Buổi Tới',
    plainName: 'Điểm ước tính buổi học tiếp theo',
    explanation:
      'Mức điểm dự kiến cho buổi kiểm tra sắp tới dựa trên chuỗi điểm thực tế gần đây, giúp giáo viên và nhân viên đặt mục tiêu ôn tập cụ thể cho từng học sinh.',
  },
  {
    term: 'Thang Màu Học Lực',
    plainName: 'Quy ước màu sắc trên bảng báo cáo',
    explanation:
      'Xanh lá: Giỏi / Nắm vững (≥ 8.0đ) · Xanh dương: Khá (6.5 – 7.9đ) · Vàng: Trung Bình / Cần củng cố (5.0 – 6.4đ) · Đỏ: Cần phụ đạo gấp (< 5.0đ). Mọi điểm số được cắt gọn đúng 1 chữ số thập phân (không làm tròn lên).',
  },
];

/**
 * Appends a standardized, staff-friendly Glossary worksheet as the last sheet
 * of every Báo Cáo Học Tập / Báo Cáo Thống Kê Excel workbook.
 */
export function appendReportGlossarySheet(
  workbook: ExcelJS.Workbook,
  usedNames?: Set<string>
): ExcelJS.Worksheet {
  const sheetName = safeWorksheetName('Chú Giải Thuật Ngữ', usedNames);
  const ws = workbook.addWorksheet(sheetName);

  const headers = ['Thuật Ngữ / Ký Hiệu', 'Tên Tiếng Việt Dễ Hiểu', 'Ý Nghĩa & Cách Đọc Cho Nhân Viên'];
  const colWidths = [24, 34, 72];
  colWidths.forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  const headerRowNum = writeTitleBanner(
    ws,
    'CHÚ GIẢI THUẬT NGỮ & CHỈ SỐ BÁO CÁO HỌC TẬP',
    'Giải thích ngắn gọn các chỉ số thống kê và quy tắc đánh giá đang áp dụng trong hệ thống',
    headers.length
  );

  const hRow = ws.getRow(headerRowNum);
  headers.forEach((h, i) => {
    hRow.getCell(i + 1).value = h;
  });
  styleTableHeaderRow(hRow, headers.length, new Set([1, 2, 3]));

  REPORT_GLOSSARY_ROWS.forEach((item, idx) => {
    const row = ws.getRow(headerRowNum + 1 + idx);
    const vals = [item.term, item.plainName, item.explanation];
    row.height = computeAutoRowHeight(vals, colWidths, 28, 120);
    const rowBg = idx % 2 === 1 ? EXCEL_COLORS.zebraBg : EXCEL_COLORS.white;

    const c1 = row.getCell(1);
    c1.value = item.term;
    c1.fill = solidFill(EXCEL_COLORS.blueBg);
    c1.border = bottomHairline();
    c1.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.blueText } };
    c1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: true };

    const c2 = row.getCell(2);
    c2.value = item.plainName;
    c2.fill = solidFill(rowBg);
    c2.border = bottomHairline();
    c2.font = { name: EXCEL_FONT, size: 10, bold: true, color: { argb: EXCEL_COLORS.ink } };
    c2.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };

    const c3 = row.getCell(3);
    c3.value = item.explanation;
    c3.fill = solidFill(rowBg);
    c3.border = bottomHairline();
    c3.font = { name: EXCEL_FONT, size: 9.5, color: { argb: EXCEL_COLORS.body } };
    c3.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
  });

  configureMinimalSheet(ws, headerRowNum);
  return ws;
}
