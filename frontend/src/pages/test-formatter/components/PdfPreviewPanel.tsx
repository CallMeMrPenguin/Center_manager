import React from 'react';
import { Eye, RefreshCw, ZoomIn, ZoomOut, ExternalLink } from 'lucide-react';
import { Button } from '../../../components/button';

interface PdfPreviewPanelProps {
  pdfUrl: string | null;
  pdfLoading: boolean;
  pdfZoom: number;
  setPdfZoom: React.Dispatch<React.SetStateAction<number>>;
  handleGeneratePdfPreview: () => void;
  hasExercises: boolean;
}

export const PdfPreviewPanel: React.FC<PdfPreviewPanelProps> = ({
  pdfUrl,
  pdfLoading,
  pdfZoom,
  setPdfZoom,
  handleGeneratePdfPreview,
  hasExercises,
}) => {
  return (
    <section className="min-w-0 min-h-[420px] xl:min-h-0 flex flex-col bg-white rounded-2xl border-0 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
      <div className="min-h-12 px-4 py-2.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <span className="text-xs font-black uppercase tracking-wider text-slate-800 whitespace-nowrap">
          Xem Trước Bản In PDF
        </span>

        <div className="flex flex-wrap items-center gap-2 justify-end">
          <Button
            variant="primary"
            size="sm"
            type="button"
            onClick={handleGeneratePdfPreview}
            disabled={pdfLoading || !hasExercises}
            leftIcon={<RefreshCw size={12} className={pdfLoading ? 'animate-spin' : ''} />}
            className="whitespace-nowrap"
          >
            {pdfLoading ? 'Đang tạo PDF...' : 'Cập Nhật Xem Trước'}
          </Button>

          {pdfUrl && (
            <>
              <div className="flex items-center bg-slate-100 rounded-xl p-0.5 gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setPdfZoom((prev) => Math.max(prev - 10, 50))}
                  aria-label="Thu nhỏ"
                  className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white transition cursor-pointer border-0"
                >
                  <ZoomOut size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => setPdfZoom(100)}
                  title="Đặt lại 100%"
                  className="px-2 text-xs font-bold text-slate-700 font-mono min-w-[44px] text-center cursor-pointer border-0 bg-transparent"
                >
                  {pdfZoom}%
                </button>
                <button
                  type="button"
                  onClick={() => setPdfZoom((prev) => Math.min(prev + 10, 200))}
                  aria-label="Phóng to"
                  className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white transition cursor-pointer border-0"
                >
                  <ZoomIn size={13} />
                </button>
              </div>

              <Button
                variant="white"
                size="sm"
                type="button"
                onClick={() => window.open(pdfUrl, '_blank')}
                leftIcon={<ExternalLink size={12} />}
                className="whitespace-nowrap"
              >
                Mở tab mới
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-auto p-4 bg-slate-50/80 flex justify-center items-start">
        {pdfUrl ? (
          <div
            style={{
              width: `${pdfZoom}%`,
              minWidth: pdfZoom > 100 ? `${pdfZoom}%` : undefined,
              height: '100%',
              minHeight: '460px',
            }}
            className="transition-all duration-150 shadow-lg rounded-xl overflow-hidden bg-white shrink-0"
          >
            <iframe src={pdfUrl} title="Bản xem trước PDF" className="w-full h-full border-0" />
          </div>
        ) : (
          <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-slate-400 gap-3 text-center">
            <Eye size={34} className="opacity-40" />
            <p className="text-xs font-bold text-slate-500">Chưa có bản xem trước PDF</p>
            <Button
              variant="primary"
              size="md"
              type="button"
              onClick={handleGeneratePdfPreview}
              disabled={pdfLoading || !hasExercises}
            >
              Tạo bản xem trước ngay
            </Button>
          </div>
        )}
      </div>
    </section>
  );
};
