import { useState, useEffect, useRef } from 'react';
import { api } from '../../../api';
import { LayoutSettings } from '../../../types';
import { useConfirm } from '../../../components/ConfirmDialog';
import { showToast } from '../../../components/Toast';
import { cleanOptionPrefix } from '../../../utils';
import { DEFAULT_LAYOUT } from '../constants';

export function useTestFormatter() {
  const confirm = useConfirm();
  const [jsonText, setJsonText] = useState<string>('{\n  "data": []\n}');
  const [exercisesData, setExercisesData] = useState<any[]>([]);
  const [jsonError, setJsonError] = useState<string | null>(null);

  const [layout, setLayout] = useState<LayoutSettings>(DEFAULT_LAYOUT);
  const [profiles, setProfiles] = useState<Record<string, LayoutSettings>>({});
  const [activeProfile, setActiveProfile] = useState<string>('Mặc định');
  const [showConfig, setShowConfig] = useState<boolean>(false);

  const [numVersions] = useState<number>(1);
  const [mixOptions, setMixOptions] = useState<boolean>(true);
  const [grade] = useState<string>('');
  const [unit] = useState<string>('');
  const [saveToDocs] = useState<boolean>(false);
  const [saveFolderId] = useState<string>('');

  const [compiling, setCompiling] = useState<boolean>(false);
  const [showExportMenu, setShowExportMenu] = useState<boolean>(false);
  const [showExportModal, setShowExportModal] = useState<boolean>(false);
  const [lastCompiledFiles, setLastCompiledFiles] = useState<any[]>([]);

  const [pdfLoading, setPdfLoading] = useState<boolean>(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfZoom, setPdfZoom] = useState<number>(100);

  const [exportConfig, setExportConfig] = useState<{
    platform: 'kahoot' | 'quizizz' | 'excel_full';
    defaultTime: number;
    defaultPoints: number;
    testTitle: string;
  }>({
    platform: 'kahoot',
    defaultTime: 30,
    defaultPoints: 1,
    testTitle: 'English Test',
  });
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const exportMenuRef = useRef<HTMLDivElement>(null);

  const loadProfiles = async () => {
    try {
      const res = await api.getProfiles();
      if (res) setProfiles(res);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadProfiles();
  }, []);

  useEffect(() => {
    if (!showExportMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showExportMenu]);

  const handleProfileChange = (name: string) => {
    setActiveProfile(name);
    if (name === 'Mặc định') setLayout(DEFAULT_LAYOUT);
    else if (profiles[name]) setLayout(profiles[name]);
  };

  const handleDeleteProfile = async () => {
    if (activeProfile === 'Mặc định') return;
    const isConfirmed = await confirm({
      title: 'Xóa cấu hình?',
      message: `Bạn có muốn xóa cấu hình '${activeProfile}'?`,
      confirmText: 'Xóa',
      cancelText: 'Hủy bỏ',
      type: 'danger',
    });
    if (!isConfirmed) return;
    try {
      await api.deleteProfile(activeProfile);
      showToast(`Đã xóa cấu hình '${activeProfile}'`, 'success');
      setActiveProfile('Mặc định');
      setLayout(DEFAULT_LAYOUT);
      loadProfiles();
    } catch (e: any) {
      showToast('Lỗi xóa cấu hình: ' + e, 'error');
    }
  };

  const handleParsedDataChange = (data: any[], error: string | null) => {
    setExercisesData(data);
    setJsonError(error);
  };

  const handleDirectFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      setJsonText(event.target?.result as string);
      showToast(`Đã nạp tệp: ${file.name}`, 'success');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDocxFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      showToast(`Đang tải lên và chuyển đổi tệp: ${file.name}...`, 'warning');
      const uploadRes = await api.uploadFile(file);
      if (uploadRes.success && uploadRes.filename) {
        const convertRes = await api.convertDocx(uploadRes.filename);
        if (convertRes.success && convertRes.exercises) {
          const cleaned = Array.isArray(convertRes.exercises)
            ? convertRes.exercises.map((ex: any) => ({
                ...ex,
                o: Array.isArray(ex.o) ? ex.o.map((o: any) => cleanOptionPrefix(String(o))) : ex.o,
                k: Array.isArray(ex.k)
                  ? ex.k.map((sub: any) => ({
                      ...sub,
                      o: Array.isArray(sub.o) ? sub.o.map((o: any) => cleanOptionPrefix(String(o))) : sub.o,
                    }))
                  : ex.k,
              }))
            : convertRes.exercises;
          setJsonText(JSON.stringify(cleaned, null, 2));
          showToast(`Đã chuyển đổi thành công tệp ${file.name} sang JSON!`, 'success');
        } else {
          showToast('Chuyển đổi thất bại.', 'error');
        }
      }
    } catch (err: any) {
      showToast('Lỗi chuyển đổi DOCX: ' + (err.message || err), 'error');
    } finally {
      e.target.value = '';
    }
  };

  const triggerDownload = (url: string, filename: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCompileAndDownload = async () => {
    if (jsonError || exercisesData.length === 0) {
      showToast('Vui lòng sửa lỗi JSON trước khi biên dịch', 'error');
      return;
    }
    try {
      setCompiling(true);
      showToast('Đang tạo file Word...', 'warning');
      const res = await api.compileTest(
        exercisesData, layout, numVersions, mixOptions, grade, unit, saveToDocs, saveFolderId || null
      );
      if (res.success) {
        const filesList = res.files && res.files.length > 0 ? res.files : [{ filename: res.filename, filepath: res.filepath }];
        setLastCompiledFiles(filesList);
        filesList.forEach((fileItem: any, i: number) => {
          const fname = typeof fileItem === 'string' ? fileItem : fileItem.filename || res.filename;
          if (fname) setTimeout(() => triggerDownload(api.downloadFileUrl(fname), fname), i * 300);
        });
        showToast(`Đã tạo và tải xuống thành công ${filesList.length} đề thi!`, 'success');
      }
    } catch (e: any) {
      showToast('Lỗi biên dịch đề thi: ' + e, 'error');
    } finally {
      setCompiling(false);
    }
  };

  const handleExportPlatform = async () => {
    if (jsonError || exercisesData.length === 0) {
      showToast('Vui lòng nhập danh sách câu hỏi hợp lệ trước', 'error');
      return;
    }
    try {
      setIsExporting(true);
      showToast('Đang xuất bảng tính...', 'warning');
      const res = await api.exportTestExcelCsv(
        exercisesData,
        exportConfig.platform === 'excel_full' ? 'xlsx' : exportConfig.platform,
        exportConfig.defaultTime,
        numVersions, mixOptions, grade, unit, saveToDocs, saveFolderId || null
      );
      if (res.success) {
        const filesList = res.files && res.files.length > 0 ? res.files : [{ filename: res.filename, filepath: res.filepath }];
        setLastCompiledFiles(filesList);
        filesList.forEach((fileItem: any, i: number) => {
          const fname = typeof fileItem === 'string' ? fileItem : fileItem.filename || res.filename;
          if (fname) setTimeout(() => triggerDownload(api.downloadFileUrl(fname), fname), i * 300);
        });
        showToast(`Đã xuất và tải xuống thành công ${filesList.length} bảng tính!`, 'success');
        setShowExportModal(false);
      }
    } catch (e: any) {
      showToast('Xuất bảng tính thất bại: ' + (e.message || e), 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleGeneratePdfPreview = async () => {
    if (jsonError || exercisesData.length === 0) {
      showToast('Vui lòng nhập danh sách câu hỏi hợp lệ trước', 'error');
      return;
    }
    try {
      setPdfLoading(true);
      setPdfUrl(null);
      showToast('Đang tạo bản xem trước PDF...', 'warning');
      const res = await api.previewPdf(exercisesData, layout, numVersions, mixOptions, grade, unit);
      setPdfUrl(`${res.url}?t=${Date.now()}`);
      showToast('Tạo PDF xem trước thành công!', 'success');
    } catch (e: any) {
      showToast(`Không thể tạo PDF: ${e.message || e}`, 'error');
    } finally {
      setPdfLoading(false);
    }
  };

  return {
    jsonText, exercisesData, jsonError, layout, setLayout, profiles, activeProfile,
    showConfig, setShowConfig, mixOptions, setMixOptions, compiling,
    showExportMenu, setShowExportMenu, showExportModal, setShowExportModal,
    lastCompiledFiles, setLastCompiledFiles, pdfLoading, pdfUrl, pdfZoom, setPdfZoom,
    exportConfig, setExportConfig, isExporting, exportMenuRef,
    handleProfileChange, handleDeleteProfile, handleParsedDataChange,
    handleDirectFileUpload, handleDocxFileUpload, triggerDownload,
    handleCompileAndDownload, handleExportPlatform, handleGeneratePdfPreview,
  };
}
