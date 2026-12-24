import React from 'react';
import { Button } from '../../../../components/button';
import { CustomSelect } from '../../../../components/select';

interface ZaloContactFormProps {
  editingId: number | null;
  formName: string;
  setFormName: (v: string) => void;
  formPhone: string;
  setFormPhone: (v: string) => void;
  formType: 'phone' | 'group';
  setFormType: (v: 'phone' | 'group') => void;
  formNotes: string;
  setFormNotes: (v: string) => void;
  saving: boolean;
  onSave: () => void;
  onCancel: () => void;
  onDelete: () => void;
}

export const ZaloContactForm: React.FC<ZaloContactFormProps> = ({
  editingId,
  formName,
  setFormName,
  formPhone,
  setFormPhone,
  formType,
  setFormType,
  formNotes,
  setFormNotes,
  saving,
  onSave,
  onCancel,
  onDelete,
}) => (
  <div className="bg-slate-50 rounded-xl p-3 space-y-2.5">
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <input
        type="text"
        value={formName}
        onChange={(e) => setFormName(e.target.value)}
        placeholder="Tên người nhận hoặc nhóm..."
        className="bg-white rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-blue-500/25 border-0"
      />
      <CustomSelect
        value={formType}
        onChange={(v) => setFormType(v === 'group' ? 'group' : 'phone')}
        options={[
          { value: 'phone', label: 'Số điện thoại' },
          { value: 'group', label: 'Nhóm Zalo' },
        ]}
      />
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <input
        type="text"
        value={formPhone}
        onChange={(e) => setFormPhone(e.target.value)}
        placeholder={formType === 'phone' ? 'Số điện thoại Zalo...' : 'Tên chính xác trên Zalo...'}
        className="bg-white rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-blue-500/25 border-0"
      />
      <input
        type="text"
        value={formNotes}
        onChange={(e) => setFormNotes(e.target.value)}
        placeholder="Ghi chú (tùy chọn)"
        className="bg-white rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-blue-500/25 border-0"
      />
    </div>
    <div className="flex items-center justify-between gap-2 pt-1">
      <div>
        {editingId && (
          <Button variant="danger" size="xs" type="button" onClick={onDelete}>
            Xóa
          </Button>
        )}
      </div>
      <div className="flex items-center gap-1.5">
        <Button variant="secondary" size="xs" type="button" onClick={onCancel}>
          Hủy
        </Button>
        <Button variant="primary" size="xs" type="button" onClick={onSave} disabled={saving}>
          {saving ? 'Đang lưu...' : 'Lưu'}
        </Button>
      </div>
    </div>
  </div>
);
