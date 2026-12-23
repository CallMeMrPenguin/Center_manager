import React, { useState, useEffect } from 'react';
import { Activity, ShieldCheck } from 'lucide-react';
import { showToast } from '../../../components/Toast';

export const DebugSettingsCard: React.FC = () => {
  const [debugFps, setDebugFps] = useState<boolean>(() => {
    try {
      return localStorage.getItem('debug_fps_mode') === 'true';
    } catch {
      return false;
    }
  });

  const handleToggle = () => {
    const nextVal = !debugFps;
    setDebugFps(nextVal);
    try {
      if (nextVal) {
        localStorage.setItem('debug_fps_mode', 'true');
        showToast('Đã kích hoạt chế độ gỡ lỗi (Hiển thị FPS thực tế)', 'success');
      } else {
        localStorage.removeItem('debug_fps_mode');
        showToast('Đã tắt chế độ gỡ lỗi FPS', 'info');
      }
      window.dispatchEvent(new Event('debug-mode-changed'));
    } catch (e: any) {
      showToast('Lỗi lưu cài đặt: ' + e.message, 'error');
    }
  };

  return (
    <div className="bg-white rounded-2xl p-5 flex flex-col gap-4 border-0 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)]">
      <div className="flex justify-between items-center border-b border-slate-100 pb-3">
        <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">
          Giám Sát FPS (Debug)
        </h3>
        <span className={`text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full ${
          debugFps ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
        }`}>
          {debugFps ? 'ĐANG BẬT' : 'ĐANG TẮT'}
        </span>
      </div>

      <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border-0">
        <div className="flex items-center gap-2.5">
          <ShieldCheck size={16} className={debugFps ? 'text-emerald-500' : 'text-slate-400'} />
          <span className="text-xs font-bold text-slate-900 dark:text-white">
            Hiển thị FPS thực tế trên toàn bộ ứng dụng
          </span>
        </div>

        <button
          type="button"
          onClick={handleToggle}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
            debugFps ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
          }`}
        >
          <span
            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
              debugFps ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>
    </div>
  );
};
