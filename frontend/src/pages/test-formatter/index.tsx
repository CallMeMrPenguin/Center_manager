import React, { useRef } from 'react';
import PromptManager from '../../components/PromptManager';
import { FileText, Download, Settings, ChevronRight, Upload, AlertCircle, FileCode, CheckCircle } from 'lucide-react';
import { Button } from '../../components/button';
import { PageHeader } from '../../components/layout';
import { DEFAULT_TEST_FORMATTER_PROMPTS } from './constants';
import { ConfigDrawer } from './components/ConfigDrawer';
import { ExportModal } from './components/ExportModal';
import { FastJsonEditor } from './components/FastJsonEditor';
import { CompiledFilesBanner } from './components/CompiledFilesBanner';
import { PdfPreviewPanel } from './components/PdfPreviewPanel';
import { useTestFormatter } from './hooks/useTestFormatter';

export default function TestFormatter() {
  const tf = useTestFormatter();
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const docxInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="h-full w-full bg-[#f1f5f9] flex flex-col p-4 sm:p-6 gap-4 relative overflow-y-auto xl:overflow-hidden select-none text-slate-900 font-sans">
      <input ref={jsonInputRef} type="file" accept=".json" onChange={tf.handleDirectFileUpload} className="hidden" />
      <input ref={docxInputRef} type="file" accept=".docx" onChange={tf.handleDocxFileUpload} className="hidden" />

      <ConfigDrawer
        showConfig={tf.showConfig}
        setShowConfig={tf.setShowConfig}
        activeProfile={tf.activeProfile}
        handleProfileChange={tf.handleProfileChange}
        handleDeleteProfile={tf.handleDeleteProfile}
        profiles={tf.profiles}
        layout={tf.layout}
        setLayout={tf.setLayout}
        mixOptions={tf.mixOptions}
        setMixOptions={tf.setMixOptions}
      />

      <ExportModal
        showExportModal={tf.showExportModal}
        setShowExportModal={tf.setShowExportModal}
        exportConfig={tf.exportConfig}
        setExportConfig={tf.setExportConfig}
        isExporting={tf.isExporting}
        handleExportPlatform={tf.handleExportPlatform}
      />

      <PageHeader
        title="Trình Tạo Đề Thi"
        actions={
          <>
            <Button
              variant={tf.showConfig ? 'primary' : 'white'}
              size="md"
              type="button"
              onClick={() => tf.setShowConfig(!tf.showConfig)}
              leftIcon={<Settings size={14} />}
              className="whitespace-nowrap shrink-0"
            >
              Căn Lề & Chữ
            </Button>

            <PromptManager
              storageKey="prompts_test_formatter"
              tabTitle="Trình Tạo Đề Thi"
              defaultPrompts={DEFAULT_TEST_FORMATTER_PROMPTS}
            />

            <Button
              variant="white"
              size="md"
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              leftIcon={<Upload size={14} />}
              className="whitespace-nowrap shrink-0"
            >
              Nạp JSON
            </Button>

            <Button
              variant="white"
              size="md"
              type="button"
              onClick={() => docxInputRef.current?.click()}
              leftIcon={<Upload size={14} className="text-amber-500" />}
              className="whitespace-nowrap shrink-0"
            >
              Nhập DOCX
            </Button>

            <div className="relative" ref={tf.exportMenuRef}>
              <Button
                variant="primary"
                size="md"
                type="button"
                loading={tf.compiling}
                onClick={() => tf.setShowExportMenu(!tf.showExportMenu)}
                leftIcon={!tf.compiling ? <Download size={14} /> : undefined}
                rightIcon={
                  <ChevronRight
                    size={12}
                    className={`transform transition-transform ${tf.showExportMenu ? 'rotate-90' : ''}`}
                  />
                }
                className="whitespace-nowrap shrink-0"
              >
                Xuất Đề Thi
              </Button>

              {tf.showExportMenu && (
                <div className="absolute right-0 mt-2 w-56 bg-white border-0 rounded-2xl z-40 p-1.5 flex flex-col gap-1 shadow-2xl animate-mac-dropdown">
                  <button
                    type="button"
                    onClick={() => {
                      tf.setShowExportMenu(false);
                      tf.handleCompileAndDownload();
                    }}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition w-full text-left cursor-pointer border-0"
                  >
                    <FileText size={14} className="text-blue-600 shrink-0" />
                    <span>Tập tin Word (.docx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      tf.setShowExportMenu(false);
                      tf.setShowExportModal(true);
                    }}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition w-full text-left cursor-pointer border-0"
                  >
                    <FileCode size={14} className="text-emerald-600 shrink-0" />
                    <span>Bảng tính Excel / CSV</span>
                  </button>
                </div>
              )}
            </div>
          </>
        }
      />

      <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-2 gap-4">
        <section className="min-w-0 min-h-[380px] xl:min-h-0 flex flex-col bg-white rounded-2xl border-0 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
          <div className="min-h-12 px-4 py-2.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <span className="text-xs font-black uppercase tracking-wider text-slate-800">
              Dữ Liệu Đề Thi (JSON)
            </span>

            {tf.jsonError ? (
              <div className="flex items-center gap-1.5 text-rose-600 bg-rose-50 px-2.5 py-1 rounded-full font-bold text-[11px] max-w-full">
                <AlertCircle size={12} className="shrink-0" />
                <span className="truncate max-w-[260px]" title={tf.jsonError}>{tf.jsonError}</span>
              </div>
            ) : tf.exercisesData.length > 0 ? (
              <div className="flex items-center gap-1.5 text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full font-bold text-[11px] shrink-0">
                <CheckCircle size={12} className="shrink-0" />
                <span>Hợp lệ ({tf.exercisesData.length} câu)</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0">
                <AlertCircle size={12} className="shrink-0" />
                <span>Trống</span>
              </div>
            )}
          </div>

          <div className="flex-1 relative flex flex-col min-h-0 bg-white overflow-hidden">
            <FastJsonEditor initialValue={tf.jsonText} onParsedDataChange={tf.handleParsedDataChange} />
          </div>

          <CompiledFilesBanner
            lastCompiledFiles={tf.lastCompiledFiles}
            setLastCompiledFiles={tf.setLastCompiledFiles}
            triggerDownload={tf.triggerDownload}
          />
        </section>

        <PdfPreviewPanel
          pdfUrl={tf.pdfUrl}
          pdfLoading={tf.pdfLoading}
          pdfZoom={tf.pdfZoom}
          setPdfZoom={tf.setPdfZoom}
          handleGeneratePdfPreview={tf.handleGeneratePdfPreview}
          hasExercises={tf.exercisesData.length > 0}
        />
      </div>
    </div>
  );
}
