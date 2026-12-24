import React, { useState, useEffect, useMemo } from 'react';
import { X, Search, Plus, Loader2 } from 'lucide-react';
import { api } from '../../../../api';
import { Button, EditActionButton } from '../../../../components/button';
import { ZaloIcon } from '../../../../components/icons/ZaloIcon';
import { ZaloContactForm } from './ZaloContactForm';
import { showToast } from '../../../../components/Toast';
import { ClassItem, AttendanceRecord } from '../../types';
import { buildClassReportJpgDataUrl } from '../../utils/exportClassReportPng';

export interface ZaloContact {
  id: number;
  name: string;
  phone: string;
  contact_type: 'phone' | 'group';
  class_id?: number | null;
  notes?: string;
}

interface ZaloSendModalProps {
  open: boolean;
  onClose: () => void;
  classItem: ClassItem;
  attendanceDate: string;
  records: AttendanceRecord[];
  visibleColumns?: string[];
  thresholds: {
    check_1?: number;
    check_2?: number;
    homework?: number;
    divergence?: number;
  };
  onSaveAttendance?: () => void;
}

export const ZaloSendModal: React.FC<ZaloSendModalProps> = ({
  open,
  onClose,
  classItem,
  attendanceDate,
  records,
  visibleColumns,
  thresholds,
  onSaveAttendance,
}) => {
  const [contacts, setContacts] = useState<ZaloContact[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [search, setSearch] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [filenameHint, setFilenameHint] = useState<string>('Bao_Cao_Buoi_Hoc');
  const [renderingImg, setRenderingImg] = useState(false);
  const [caption, setCaption] = useState('');
  const [autoSend, setAutoSend] = useState(true);
  const [sending, setSending] = useState(false);
  const [importing, setImporting] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formType, setFormType] = useState<'phone' | 'group'>('phone');
  const [formNotes, setFormNotes] = useState('');
  const [savingContact, setSavingContact] = useState(false);

  const loadContacts = async () => {
    setLoadingContacts(true);
    try {
      const list = await api.getZaloContacts(classItem.id);
      setContacts(Array.isArray(list) ? list : []);
    } catch (e: any) {
      showToast('Không thể tải danh bạ Zalo: ' + (e?.message || e), 'error');
    } finally {
      setLoadingContacts(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setSelectedIds([]);
    setFormOpen(false);
    setEditingId(null);
    setCaption(`Báo cáo buổi học ${classItem.class_name} (${attendanceDate})`);
    loadContacts();

    let cancelled = false;
    setRenderingImg(true);
    buildClassReportJpgDataUrl({
      classItem,
      attendanceDate,
      records,
      visibleColumns,
      thresholds,
    })
      .then((res) => {
        if (!cancelled && res) {
          setPreviewUrl(res.dataUrl);
          setFilenameHint(res.baseName);
        }
      })
      .finally(() => {
        if (!cancelled) setRenderingImg(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, classItem.id, attendanceDate]);

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.notes || '').toLowerCase().includes(q)
    );
  }, [contacts, search]);

  if (!open) return null;

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const openAddForm = () => {
    setEditingId(null);
    setFormName('');
    setFormPhone('');
    setFormType('phone');
    setFormNotes('');
    setFormOpen(true);
  };

  const openEditForm = (c: ZaloContact, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(c.id);
    setFormName(c.name);
    setFormPhone(c.phone || '');
    setFormType(c.contact_type === 'group' ? 'group' : 'phone');
    setFormNotes(c.notes || '');
    setFormOpen(true);
  };

  const handleSaveContact = async () => {
    if (!formName.trim()) {
      showToast('Vui lòng nhập tên liên hệ', 'warning');
      return;
    }
    setSavingContact(true);
    try {
      const payload = {
        name: formName.trim(),
        phone: formPhone.trim(),
        contact_type: formType,
        class_id: classItem.id,
        notes: formNotes.trim(),
      };
      if (editingId) {
        await api.updateZaloContact(editingId, payload);
        showToast('Đã cập nhật liên hệ Zalo', 'success');
      } else {
        const created = await api.createZaloContact(payload);
        if (created?.id) setSelectedIds((prev) => [...prev, created.id]);
        showToast('Đã thêm liên hệ Zalo', 'success');
      }
      setFormOpen(false);
      await loadContacts();
    } catch (e: any) {
      showToast('Lưu liên hệ thất bại: ' + (e?.message || e), 'error');
    } finally {
      setSavingContact(false);
    }
  };

  const handleDeleteContact = async () => {
    if (!editingId) return;
    try {
      await api.deleteZaloContact(editingId);
      setSelectedIds((prev) => prev.filter((x) => x !== editingId));
      setFormOpen(false);
      showToast('Đã xóa liên hệ', 'success');
      await loadContacts();
    } catch (e: any) {
      showToast('Xóa liên hệ thất bại: ' + (e?.message || e), 'error');
    }
  };

  const handleImportParents = async () => {
    setImporting(true);
    try {
      const res = await api.importClassParentsZalo(classItem.id);
      if (Array.isArray(res?.contacts)) setContacts(res.contacts);
      else await loadContacts();
      showToast(
        res?.added > 0
          ? `Đã thêm ${res.added} SĐT phụ huynh từ lớp ${classItem.class_name}`
          : 'Không có SĐT phụ huynh mới cần nhập',
        res?.added > 0 ? 'success' : 'info'
      );
    } catch (e: any) {
      showToast('Nhập danh bạ thất bại: ' + (e?.message || e), 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleSend = async () => {
    if (!previewUrl) {
      showToast('Ảnh báo cáo buổi học chưa sẵn sàng', 'warning');
      return;
    }
    setSending(true);
    try {
      if (onSaveAttendance) await onSaveAttendance();
      const res = await api.sendZaloSessionJpg({
        contact_ids: selectedIds,
        image_base64: previewUrl,
        filename_hint: filenameHint,
        caption: caption.trim(),
        auto_send: autoSend,
      });
      const sentCount = (res?.results || []).filter((r: any) => r.status === 'auto_sent').length;
      if (selectedIds.length === 0) {
        showToast('Đã mở Zalo và sao chép ảnh JPG vào bộ nhớ tạm', 'success');
      } else if (autoSend && sentCount > 0) {
        showToast(`Đã gửi ảnh JPG qua Zalo tới ${sentCount}/${selectedIds.length} liên hệ`, 'success');
      } else {
        showToast('Đã mở Zalo với ảnh JPG sẵn trong bộ nhớ tạm (Ctrl+V)', 'success');
      }
      onClose();
    } catch (e: any) {
      showToast('Gửi Zalo thất bại: ' + (e?.message || e), 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-900/50 flex items-center justify-center p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden shadow-[0_20px_50px_rgba(15,23,42,0.2)]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <ZaloIcon size={22} />
            <div>
              <h3 className="text-sm font-black text-slate-900">Zalo</h3>
              <p className="text-[11px] font-medium text-slate-500">
                Gửi ảnh JPG buổi học {classItem.class_name} ({attendanceDate})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900 flex items-center justify-center border-0 cursor-pointer transition"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Left: Contacts + Selection */}
          <div className="md:col-span-7 flex flex-col gap-3 min-h-0">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-black text-slate-800 uppercase tracking-wider">
                Người nhận ({selectedIds.length}/{contacts.length})
              </span>
              <div className="flex items-center gap-1.5">
                <Button variant="secondary" size="xs" type="button" onClick={handleImportParents} disabled={importing}>
                  {importing ? 'Đang nhập...' : 'Nhập phụ huynh'}
                </Button>
                <Button variant="primary" size="xs" type="button" onClick={openAddForm} leftIcon={<Plus size={12} />}>
                  Thêm
                </Button>
              </div>
            </div>

            {formOpen && (
              <ZaloContactForm
                editingId={editingId}
                formName={formName}
                setFormName={setFormName}
                formPhone={formPhone}
                setFormPhone={setFormPhone}
                formType={formType}
                setFormType={setFormType}
                formNotes={formNotes}
                setFormNotes={setFormNotes}
                saving={savingContact}
                onSave={handleSaveContact}
                onCancel={() => setFormOpen(false)}
                onDelete={handleDeleteContact}
              />
            )}

            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên, số điện thoại..."
                className="w-full bg-slate-100 rounded-xl pl-8 pr-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:bg-slate-50 focus:ring-2 focus:ring-blue-500/20 border-0"
              />
            </div>

            <div className="flex-1 max-h-64 overflow-y-auto space-y-1 pr-0.5 scrollbar-thin">
              {loadingContacts ? (
                <div className="py-10 text-center text-xs text-slate-400">Đang tải danh bạ...</div>
              ) : filteredContacts.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400 bg-slate-50 rounded-xl">
                  Chưa có liên hệ Zalo. Nhấn Thêm hoặc Nhập phụ huynh.
                </div>
              ) : (
                filteredContacts.map((c) => {
                  const selected = selectedIds.includes(c.id);
                  return (
                    <div
                      key={c.id}
                      onClick={() => toggleSelect(c.id)}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl cursor-pointer transition select-none ${
                        selected
                          ? 'bg-blue-50 text-blue-900'
                          : 'bg-slate-50/70 hover:bg-slate-100 text-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{c.name}</div>
                        <div className="text-[11px] font-mono text-slate-500 truncate">
                          {c.contact_type === 'group' ? `Nhóm: ${c.phone || c.name}` : (c.phone || 'Chưa có SĐT')}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {selected && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-600 text-white">
                            Chọn
                          </span>
                        )}
                        <EditActionButton onClick={(e) => openEditForm(c, e)} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Session JPG Preview + Caption + Auto-send */}
          <div className="md:col-span-5 flex flex-col gap-3">
            <span className="text-xs font-black text-slate-800 uppercase tracking-wider">
              Ảnh buổi học (.jpg)
            </span>
            <div className="bg-slate-50 rounded-xl p-2 min-h-[140px] flex items-center justify-center overflow-hidden">
              {renderingImg ? (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 size={14} className="animate-spin" />
                  <span>Đang tạo ảnh...</span>
                </div>
              ) : previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Ảnh buổi học"
                  className="w-full max-h-44 object-contain rounded-lg"
                />
              ) : (
                <span className="text-xs text-slate-400">Chưa có ảnh xem trước</span>
              )}
            </div>

            <div className="space-y-1">
              <span className="text-[11px] font-bold text-slate-500">Tin nhắn kèm theo</span>
              <input
                type="text"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Báo cáo buổi học..."
                className="w-full bg-slate-100 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:bg-slate-50 focus:ring-2 focus:ring-blue-500/20 border-0"
              />
            </div>

            <button
              type="button"
              onClick={() => setAutoSend((v) => !v)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer border-0 ${
                autoSend ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600'
              }`}
            >
              <span>Tự động gửi ảnh khi mở Zalo</span>
              <span className="font-mono text-[11px]">{autoSend ? 'Bật' : 'Tắt'}</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
          <Button variant="secondary" size="sm" type="button" onClick={onClose}>
            Đóng
          </Button>
          <Button
            variant="primary"
            size="sm"
            type="button"
            onClick={handleSend}
            disabled={sending || renderingImg || !previewUrl}
            leftIcon={sending ? <Loader2 size={14} className="animate-spin" /> : <ZaloIcon size={15} />}
          >
            {sending
              ? 'Đang gửi...'
              : selectedIds.length > 0
              ? `Gửi Zalo (${selectedIds.length})`
              : 'Mở Zalo'}
          </Button>
        </div>
      </div>
    </div>
  );
};
