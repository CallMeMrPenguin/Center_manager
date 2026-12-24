import React from 'react';
import { TrustedSwapStudent } from './types';
import { Button } from '../../button';

interface TrustedSwapsSectionProps {
  trustedSwaps: TrustedSwapStudent[];
  loading: boolean;
  onOpenAddTrusted: () => void;
  onDeleteTrusted: (studentId: number) => Promise<void>;
}

export const TrustedSwapsSection: React.FC<TrustedSwapsSectionProps> = ({
  trustedSwaps,
  loading,
  onOpenAddTrusted,
  onDeleteTrusted,
}) => {
  return (
    <section className="bg-white border-0 rounded-2xl shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
          <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider truncate">
            Học Sinh Tin Cậy Chuyển Bài
          </h3>
          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-black shrink-0">
            {trustedSwaps.length}
          </span>
        </div>

        <Button
          variant="secondary"
          size="xs"
          type="button"
          onClick={onOpenAddTrusted}
        >
          Thêm Học Sinh
        </Button>
      </div>

      <div className="p-5">
        {loading ? (
          <div className="py-4 text-center text-xs font-semibold text-slate-400">
            Đang tải danh sách...
          </div>
        ) : trustedSwaps.length === 0 ? (
          <div className="py-4 text-center text-xs font-semibold text-slate-400">
            Chưa có học sinh nào trong danh sách tin cậy.
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {trustedSwaps.map((ts) => (
              <span
                key={ts.id}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 text-xs font-bold"
              >
                <span>{ts.student_name}</span>
                <span className="text-[10px] font-semibold text-slate-500 bg-white px-1.5 py-0.5 rounded-md">
                  {ts.gender || 'Nam'}
                </span>
                <button
                  type="button"
                  onClick={() => onDeleteTrusted(ts.student_id)}
                  className="text-slate-400 hover:text-rose-600 font-black leading-none text-sm cursor-pointer border-0 bg-transparent px-0.5"
                  title="Gỡ khỏi danh sách tin cậy"
                  aria-label={`Gỡ ${ts.student_name}`}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
