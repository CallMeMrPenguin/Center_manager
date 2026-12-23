import { useState, useEffect, useRef } from 'react';
import { ChevronDown, RefreshCw } from 'lucide-react';
import { api, invalidateCache } from '../../api';
import { SystemCheck, GradeTypeItem } from '../../types';
import { showToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { notifyDataChanged } from '../../utils';
import { SystemDiagnosticsCard } from './components/SystemDiagnosticsCard';
import { GradeTypesCard } from './components/GradeTypesCard';
import { SystemUpdateCard } from './components/SystemUpdateCard';
import { DebugSettingsCard } from './components/DebugSettingsCard';
import { SystemSyncSettingsCard } from './components/SystemSyncSettingsCard';
import { PredictionAccuracyCard } from './components/PredictionAccuracyCard';
import { PageHeader } from '../../components/layout';
import { Button } from '../../components/button';

export default function Settings() {
  const confirm = useConfirm();
  const [systemCheck, setSystemCheck] = useState<SystemCheck | null>(null);
  const [loadingDiagnostics, setLoadingDiagnostics] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [syncingAccounts, setSyncingAccounts] = useState(false);

  const DEFAULT_GRADE_TYPES: GradeTypeItem[] = [
    { id: 'check_1', label: 'Từ Vựng', weight: 30, color: '#3b82f6' },
    { id: 'check_2', label: 'Ngữ Pháp', weight: 30, color: '#a855f7' },
    { id: 'homework', label: 'BTVN', weight: 5, color: '#10b981' },
    { id: 'mock_test', label: 'Luyện Đề', weight: 35, color: '#f59e0b' },
  ];
  const [gradeTypes, setGradeTypes] = useState<GradeTypeItem[]>(DEFAULT_GRADE_TYPES);

  const [updateState, setUpdateState] = useState<any>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [applyingUpdate, setApplyingUpdate] = useState(false);
  const [syncingTools, setSyncingTools] = useState(false);
  const updatePollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    loadSettings();
    api.getUpdateStatus().then(setUpdateState).catch(() => {});
    return () => {
      if (updatePollRef.current) clearInterval(updatePollRef.current);
    };
  }, []);

  // Load diagnostics only when user opens the Advanced section
  useEffect(() => {
    if (advancedOpen && !systemCheck && !loadingDiagnostics) {
      runDiagnostics();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [advancedOpen]);

  const loadSettings = async () => {
    try {
      const data = await api.getSettings();
      if (data && data.grade_types && Array.isArray(data.grade_types) && data.grade_types.length > 0) {
        setGradeTypes(data.grade_types);
      } else if (data && data.grade_weights) {
        setGradeTypes([
          { id: 'check_1', label: 'Từ Vựng', weight: data.grade_weights.check_1 ?? 30, color: '#3b82f6' },
          { id: 'check_2', label: 'Ngữ Pháp', weight: data.grade_weights.check_2 ?? 30, color: '#a855f7' },
          { id: 'homework', label: 'BTVN', weight: data.grade_weights.homework ?? 5, color: '#10b981' },
          { id: 'mock_test', label: 'Luyện Đề', weight: data.grade_weights.mock_test ?? 35, color: '#f59e0b' },
        ]);
      }
    } catch (e) {
      showToast('Không thể tải cấu hình hệ thống: ' + e, 'error');
    }
  };

  const handleSaveGradeTypes = async () => {
    const sum = gradeTypes.reduce((acc, curr) => acc + (Number(curr.weight) || 0), 0);
    if (Math.abs(sum - 100) > 0.1) {
      showToast(`Tổng các trọng số phải bằng 100% (Hiện tại: ${sum.toFixed(1)}%)`, 'warning');
      return;
    }
    try {
      const legacyWeights: Record<string, number> = {};
      gradeTypes.forEach((gt) => {
        legacyWeights[gt.id] = gt.weight;
      });
      await api.saveSettings({
        grade_types: gradeTypes,
        grade_weights: legacyWeights as any,
      });
      showToast('Đã lưu danh sách loại điểm & trọng số thành công', 'success');
      loadSettings();
    } catch (e) {
      showToast('Không thể lưu trọng số: ' + e, 'error');
    }
  };

  const runDiagnostics = async () => {
    try {
      setLoadingDiagnostics(true);
      const data = await api.getSystemCheck();
      setSystemCheck(data);
    } catch (e) {
      showToast('Lỗi chẩn đoán môi trường: ' + e, 'error');
    } finally {
      setLoadingDiagnostics(false);
    }
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    try {
      const result = await api.checkUpdate();
      setUpdateState(result);
      if (result.has_update) {
        showToast(`Có bản cập nhật mới: v${result.latest_version}`, 'success');
      } else if (!result.error) {
        showToast('Ứng dụng đang dùng phiên bản mới nhất', 'success');
      } else {
        showToast('Lỗi kiểm tra cập nhật: ' + result.error, 'error');
      }
    } catch (e: any) {
      showToast('Không thể kết nối kiểm tra cập nhật: ' + e.message, 'error');
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleApplyUpdate = async () => {
    const confirmed = await confirm({
      title: 'Cài đặt bản cập nhật',
      message: `Ứng dụng sẽ tải xuống bản v${updateState?.latest_version} và tự động khởi động lại.\n\nBạn có muốn tiếp tục?`,
      confirmText: 'Cập nhật ngay',
      cancelText: 'Hủy',
      type: 'warning',
    });
    if (!confirmed) return;

    setApplyingUpdate(true);
    try {
      await api.applyUpdate();
      showToast('Đang tải xuống và cài đặt bản cập nhật...', 'warning');
      if (updatePollRef.current) clearInterval(updatePollRef.current);
      updatePollRef.current = setInterval(async () => {
        try {
          const status = await api.getUpdateStatus();
          setUpdateState(status);
          if (status.applied) {
            clearInterval(updatePollRef.current!);
            showToast('Cập nhật thành công! Đang khởi động lại...', 'success');
          } else if (status.error && !status.applying) {
            clearInterval(updatePollRef.current!);
            setApplyingUpdate(false);
            showToast('Lỗi cập nhật: ' + status.error, 'error');
          }
        } catch {}
      }, 1500);
    } catch (e: any) {
      setApplyingUpdate(false);
      showToast('Không thể áp dụng bản cập nhật: ' + e.message, 'error');
    }
  };

  const handleSyncTools = async () => {
    setSyncingTools(true);
    try {
      await api.syncTools();
      showToast('Đang tiến hành đồng bộ công cụ PDF/Excel/Word...', 'info');
      setTimeout(async () => {
        try {
          const res = await api.checkUpdate();
          setUpdateState(res);
          showToast('Đã kiểm tra và đồng bộ công cụ hoàn tất', 'success');
        } catch {}
        setSyncingTools(false);
      }, 3500);
    } catch (e: any) {
      showToast('Lỗi khi đồng bộ công cụ: ' + e.message, 'error');
      setSyncingTools(false);
    }
  };

  const handleSyncAllAccounts = async () => {
    setSyncingAccounts(true);
    try {
      const resStaff = await api.syncStaffAccounts();
      const resStudents = await api.syncStudentAccounts();
      const staffCount = resStaff?.total_teachers ?? resStaff?.created ?? 0;
      const studentCount = resStudents?.total_students ?? resStudents?.created ?? 0;
      invalidateCache(['teachers', 'students', 'users']);
      notifyDataChanged();
      showToast(`Đã đồng bộ tài khoản cho ${staffCount} nhân sự và ${studentCount} học sinh!`, 'success');
    } catch (e: any) {
      showToast('Lỗi đồng bộ tài khoản: ' + (e.message || e), 'error');
    } finally {
      setSyncingAccounts(false);
    }
  };

  return (
    <div className="h-full w-full bg-[#f1f5f9] overflow-y-auto p-4 sm:p-6 select-none text-slate-900 font-sans flex flex-col gap-5">
      <PageHeader title="Cấu Hình Hệ Thống" />

      {/* 1. Primary Operational Settings (immediately visible above the fold) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7">
          <GradeTypesCard
            gradeTypes={gradeTypes}
            setGradeTypes={setGradeTypes}
            onSave={handleSaveGradeTypes}
          />
        </div>
        <div className="xl:col-span-5">
          <SystemSyncSettingsCard hideAccountSync />
        </div>
      </div>

      {/* 2. Updates & Integrated Tools */}
      <SystemUpdateCard
        updateState={updateState}
        checkingUpdate={checkingUpdate}
        applyingUpdate={applyingUpdate}
        syncingTools={syncingTools}
        onCheckUpdate={handleCheckUpdate}
        onApplyUpdate={handleApplyUpdate}
        onSyncTools={handleSyncTools}
      />

      {/* 3. Collapsed Advanced, Maintenance & Developer Diagnostics */}
      <div className="space-y-4 pb-4">
        <button
          type="button"
          onClick={() => setAdvancedOpen((v) => !v)}
          className="w-full bg-white hover:bg-slate-50 border-0 rounded-2xl px-5 py-3.5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] flex items-center justify-between gap-3 cursor-pointer transition text-left"
        >
          <span className="text-xs font-black uppercase tracking-wider text-slate-800">
            Nâng Cao & Chẩn Đoán Kỹ Thuật
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500">
            <span>{advancedOpen ? 'Thu gọn' : 'Mở rộng'}</span>
            <ChevronDown
              size={14}
              className={`transition-transform duration-200 ${advancedOpen ? 'rotate-180' : ''}`}
            />
          </span>
        </button>

        {advancedOpen && (
          <div className="space-y-5">
            <div className="bg-white border-0 rounded-2xl p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                  Đồng Bộ Toàn Bộ Tài Khoản
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tạo tài khoản đăng nhập cho nhân sự và học sinh chưa có tài khoản.
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                type="button"
                onClick={handleSyncAllAccounts}
                disabled={syncingAccounts}
                leftIcon={<RefreshCw size={13} className={syncingAccounts ? 'animate-spin' : ''} />}
              >
                {syncingAccounts ? 'Đang đồng bộ...' : 'Đồng bộ tài khoản'}
              </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <SystemDiagnosticsCard
                systemCheck={systemCheck}
                loadingDiagnostics={loadingDiagnostics}
                onRefresh={runDiagnostics}
              />
              <DebugSettingsCard />
            </div>

            <PredictionAccuracyCard />
          </div>
        )}
      </div>
    </div>
  );
}
