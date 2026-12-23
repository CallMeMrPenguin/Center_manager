import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { GradeTypeItem } from '../../../types';
import { showToast } from '../../../components/Toast';
import { Button } from '../../../components/button';

interface GradeTypesCardProps {
  gradeTypes: GradeTypeItem[];
  setGradeTypes: React.Dispatch<React.SetStateAction<GradeTypeItem[]>>;
  onSave: () => void;
}

export const GradeTypesCard: React.FC<GradeTypesCardProps> = ({
  gradeTypes,
  setGradeTypes,
  onSave,
}) => {
  const [newGradeLabel, setNewGradeLabel] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  const handleAutoRebalance = () => {
    if (gradeTypes.length === 0) return;
    const equalWeight = Number((100 / gradeTypes.length).toFixed(1));
    let currentSum = 0;
    const rebalanced = gradeTypes.map((gt, idx) => {
      if (idx === gradeTypes.length - 1) {
        const lastW = Number((100 - currentSum).toFixed(1));
        return { ...gt, weight: Math.max(0, lastW) };
      }
      currentSum += equalWeight;
      return { ...gt, weight: equalWeight };
    });
    setGradeTypes(rebalanced);
    showToast('Đã tự động cân bằng các trọng số', 'success');
  };

  const handleAddGradeType = () => {
    if (!newGradeLabel.trim()) {
      showToast('Vui lòng nhập tên loại điểm mới', 'warning');
      return;
    }
    const cleanLabel = newGradeLabel.trim();
    const cleanId = cleanLabel.toLowerCase().replace(/[^a-z0-9]/g, '_') || `grade_${Date.now()}`;
    if (gradeTypes.some((gt) => gt.id === cleanId)) {
      showToast('Loại điểm này đã tồn tại', 'warning');
      return;
    }
    const colors = ['#3b82f6', '#a855f7', '#f59e0b', '#10b981', '#ec4899', '#06b6d4', '#f97316'];
    const assignedColor = colors[gradeTypes.length % colors.length];
    setGradeTypes([...gradeTypes, { id: cleanId, label: cleanLabel, weight: 0, color: assignedColor }]);
    setNewGradeLabel('');
    setShowAddModal(false);
    showToast(`Đã thêm '${cleanLabel}'`, 'success');
  };

  const handleRemoveGradeType = (id: string) => {
    if (gradeTypes.length <= 1) {
      showToast('Phải duy trì ít nhất 1 loại điểm', 'warning');
      return;
    }
    setGradeTypes((prev) => prev.filter((gt) => gt.id !== id));
    showToast('Đã xóa loại điểm', 'warning');
  };

  const currentTotal = gradeTypes.reduce((acc, c) => acc + (Number(c.weight) || 0), 0);

  return (
    <div className="bg-white rounded-2xl p-5 flex flex-col gap-4 border-0 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)]">
      <div className="flex justify-between items-center border-b border-slate-100 pb-3 flex-wrap gap-2">
        <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">
          Phân Loại Điểm & Trọng Số
        </h3>
        <div className="flex items-center gap-2">
          <span
            className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
              Math.abs(currentTotal - 100) < 0.1
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-amber-50 text-amber-700'
            }`}
          >
            Tổng: {currentTotal.toFixed(1)}%
          </span>
          <Button variant="secondary" size="xs" type="button" onClick={handleAutoRebalance}>
            Cân bằng
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        {gradeTypes.map((gt, idx) => (
          <div
            key={gt.id || idx}
            className="flex items-center gap-3 bg-slate-50 p-3 rounded-xl border-0"
          >
            <div className="w-2.5 h-8 rounded-full shrink-0" style={{ backgroundColor: gt.color || '#3b82f6' }} />
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Tên loại điểm</span>
                <input
                  type="text"
                  value={gt.label}
                  onChange={(e) => {
                    const val = e.target.value;
                    setGradeTypes((prev) => prev.map((item, i) => (i === idx ? { ...item, label: val } : item)));
                  }}
                  className="bg-white border border-slate-200 px-3 py-1.5 rounded-xl text-xs text-slate-900 font-bold focus:outline-none focus:border-blue-500 w-full"
                />
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Trọng số (%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={gt.weight}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value) || 0;
                    setGradeTypes((prev) => prev.map((item, i) => (i === idx ? { ...item, weight: val } : item)));
                  }}
                  className="bg-white border border-slate-200 px-3 py-1.5 rounded-xl text-xs text-slate-900 font-bold font-mono focus:outline-none focus:border-blue-500 w-full"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleRemoveGradeType(gt.id)}
              className="p-2 bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-xl transition border-0 shrink-0 cursor-pointer shadow-2xs"
              title="Xóa loại điểm"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>

      {showAddModal ? (
        <div className="flex items-center gap-2 bg-slate-50 p-3 rounded-xl">
          <input
            type="text"
            placeholder="Nhập tên loại điểm mới..."
            value={newGradeLabel}
            onChange={(e) => setNewGradeLabel(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddGradeType()}
            className="bg-white border border-slate-200 px-3 py-1.5 rounded-xl text-xs text-slate-900 font-bold focus:outline-none focus:border-blue-500 flex-1"
            autoFocus
          />
          <Button variant="primary" size="sm" type="button" onClick={handleAddGradeType}>
            Thêm
          </Button>
          <Button variant="secondary" size="sm" type="button" onClick={() => setShowAddModal(false)}>
            Hủy
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="w-full py-2 bg-slate-50 hover:bg-slate-100 text-slate-600 font-bold text-xs rounded-xl transition cursor-pointer border-0"
        >
          + Thêm loại điểm
        </button>
      )}

      <div className="flex justify-end pt-2 border-t border-slate-100">
        <Button variant="primary" size="md" type="button" onClick={onSave}>
          Lưu trọng số
        </Button>
      </div>
    </div>
  );
};
