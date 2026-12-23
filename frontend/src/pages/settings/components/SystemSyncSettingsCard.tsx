import React, { useState, useEffect } from 'react';
import { Cloud, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react';
import { api, invalidateCache } from '../../../api';
import { showToast } from '../../../components/Toast';
import { notifyDataChanged } from '../../../utils';
import { Button } from '../../../components/button';

interface SystemSyncSettingsCardProps {
  hideAccountSync?: boolean;
}

export const SystemSyncSettingsCard: React.FC<SystemSyncSettingsCardProps> = ({
  hideAccountSync = false,
}) => {
  const [syncStatus, setSyncStatus] = useState<{
    status: 'synced' | 'syncing' | 'offline';
    last_synced_at: string | null;
    syncing: boolean;
    last_error?: string | null;
  } | null>(null);

  const [triggering, setTriggering] = useState(false);
  const [syncingFull, setSyncingFull] = useState(false);
  const [syncingAccounts, setSyncingAccounts] = useState(false);

  const fetchStatus = async () => {
    try {
      const data = await api.getSyncStatus();
      setSyncStatus(data);
    } catch {
      setSyncStatus({ status: 'offline', last_synced_at: null, syncing: false });
    }
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleTriggerSync = async () => {
    setTriggering(true);
    try {
      await api.triggerSync();
      invalidateCache(['teachers', 'students', 'classes', 'users', 'reports', 'settings']);
      notifyDataChanged();
      showToast('Đã đồng bộ dữ liệu với máy chủ VPS!', 'success');
      await fetchStatus();
    } catch (e: any) {
      showToast('Lỗi khi đồng bộ dữ liệu: ' + (e.message || e), 'error');
    } finally {
      setTriggering(false);
    }
  };

  const handleFullSync = async () => {
    setSyncingFull(true);
    try {
      await api.runFullSync();
      invalidateCache(['teachers', 'students', 'classes', 'users', 'reports', 'settings']);
      notifyDataChanged();
      showToast('Đồng bộ 2 chiều hoàn tất thành công!', 'success');
      await fetchStatus();
    } catch (e: any) {
      showToast('Lỗi đồng bộ 2 chiều: ' + (e.message || e), 'error');
    } finally {
      setSyncingFull(false);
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

  const isSyncing = syncStatus?.syncing || triggering || syncingFull;

  return (
    <div className="bg-white border-0 rounded-2xl p-5 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">
          Đồng Bộ Dữ Liệu VPS
        </h3>
        {syncStatus?.status === 'synced' ? (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
            <CheckCircle2 size={12} />
            Đã đồng bộ
          </span>
        ) : syncStatus?.status === 'syncing' ? (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-700">
            <RefreshCw size={12} className="animate-spin" />
            Đang đồng bộ
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700">
            <AlertCircle size={12} />
            Chế độ cục bộ
          </span>
        )}
      </div>

      <div className="bg-slate-50 rounded-xl p-4 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-slate-500 font-semibold">Cơ sở dữ liệu cục bộ</span>
          <span className="font-bold text-emerald-700">SQLite (Đang kết nối)</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-500 font-semibold">Đồng bộ lần cuối</span>
          <span className="font-mono font-bold text-slate-800">
            {syncStatus?.last_synced_at
              ? syncStatus.last_synced_at.slice(0, 19).replace('T', ' ')
              : 'Chưa đồng bộ'}
          </span>
        </div>
        {syncStatus?.last_error && (
          <p className="text-[11px] text-rose-600 font-mono pt-1">{syncStatus.last_error}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Button
          variant="primary"
          size="md"
          type="button"
          onClick={handleTriggerSync}
          disabled={isSyncing}
          leftIcon={<RefreshCw size={13} className={isSyncing ? 'animate-spin' : ''} />}
          className="flex-1"
        >
          {isSyncing ? 'Đang đồng bộ...' : 'Đồng Bộ Ngay'}
        </Button>

        <Button
          variant="secondary"
          size="md"
          type="button"
          onClick={handleFullSync}
          disabled={isSyncing}
          leftIcon={<Cloud size={13} />}
        >
          2 Chiều
        </Button>
      </div>

      {!hideAccountSync && (
        <div className="bg-slate-50 rounded-xl p-3.5 flex items-center justify-between gap-3">
          <span className="text-xs font-bold text-slate-800">Đồng bộ tài khoản</span>
          <Button
            variant="secondary"
            size="xs"
            type="button"
            onClick={handleSyncAllAccounts}
            disabled={syncingAccounts}
          >
            {syncingAccounts ? 'Đang chạy...' : 'Chạy ngay'}
          </Button>
        </div>
      )}
    </div>
  );
};
