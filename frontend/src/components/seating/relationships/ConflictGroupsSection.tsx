import React, { useState } from 'react';
import { GroupData } from './types';
import { showToast } from '../../Toast';
import { Button } from '../../button';

interface ConflictGroupsSectionProps {
  conflictGroups: GroupData[];
  loading: boolean;
  onOpenAddMember: (group: GroupData) => void;
  onCreateGroup: (name: string) => Promise<void>;
  onDeleteGroup: (group: GroupData) => Promise<void>;
  onRemoveMember: (groupId: number, studentId: number) => Promise<void>;
}

export const ConflictGroupsSection: React.FC<ConflictGroupsSectionProps> = ({
  conflictGroups,
  loading,
  onOpenAddMember,
  onCreateGroup,
  onDeleteGroup,
  onRemoveMember,
}) => {
  const [creating, setCreating] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) {
      showToast('Tên nhóm xung đột không được để trống!', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      await onCreateGroup(groupName.trim());
      setGroupName('');
      setCreating(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="bg-white border-0 rounded-2xl shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
      {/* Panel Header */}
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
          <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider truncate">
            Nhóm Xung Đột
          </h3>
          <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[11px] font-black shrink-0">
            {conflictGroups.length}
          </span>
        </div>

        <Button
          variant="danger"
          size="xs"
          type="button"
          onClick={() => setCreating((v) => !v)}
        >
          {creating ? 'Đóng' : 'Tạo Nhóm'}
        </Button>
      </div>

      {/* Inline Create Row */}
      {creating && (
        <form
          onSubmit={handleSubmit}
          className="px-5 py-3.5 bg-slate-50 border-b border-slate-100 flex items-center gap-2"
        >
          <input
            type="text"
            autoFocus
            required
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            placeholder="Nhập tên nhóm xung đột..."
            className="flex-1 min-w-0 bg-white border-0 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 font-semibold focus:outline-none focus:ring-2 focus:ring-rose-500/30 shadow-2xs"
          />
          <Button variant="secondary" size="xs" type="button" onClick={() => setCreating(false)}>
            Hủy
          </Button>
          <Button variant="danger" size="xs" type="submit" disabled={submitting}>
            {submitting ? 'Đang lưu...' : 'Lưu'}
          </Button>
        </form>
      )}

      {/* Groups List */}
      {loading ? (
        <div className="py-10 text-center text-xs font-semibold text-slate-400">
          Đang tải danh sách nhóm xung đột...
        </div>
      ) : conflictGroups.length === 0 ? (
        <div className="py-10 px-5 text-center text-xs font-semibold text-slate-400">
          Chưa có nhóm xung đột nào.
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {conflictGroups.map((group) => (
            <div key={group.id} className="px-5 py-4 space-y-3 hover:bg-slate-50/50 transition-colors">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-baseline gap-2 min-w-0">
                  <span className="text-sm font-black text-slate-900 truncate">
                    {group.group_name}
                  </span>
                  <span className="text-[11px] font-bold text-slate-400 shrink-0">
                    {group.members.length} HS
                  </span>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenAddMember(group)}
                    className="text-xs font-bold text-rose-600 hover:text-rose-700 cursor-pointer border-0 bg-transparent p-0"
                  >
                    Thêm HS
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteGroup(group)}
                    className="text-xs font-bold text-slate-400 hover:text-rose-600 transition cursor-pointer border-0 bg-transparent p-0"
                  >
                    Xóa
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {group.members.length === 0 ? (
                  <span className="text-xs text-slate-400">Chưa có thành viên</span>
                ) : (
                  group.members.map((m) => (
                    <span
                      key={m.student_id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-50/80 text-rose-900"
                    >
                      <span>{m.full_name}</span>
                      <button
                        type="button"
                        onClick={() => onRemoveMember(group.id, m.student_id)}
                        className="text-rose-400 hover:text-rose-700 font-black leading-none text-sm cursor-pointer border-0 bg-transparent px-0.5"
                        title="Gỡ khỏi nhóm"
                        aria-label={`Gỡ ${m.full_name}`}
                      >
                        ×
                      </button>
                    </span>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
