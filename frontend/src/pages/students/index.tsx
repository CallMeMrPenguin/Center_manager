import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { Trash2 } from 'lucide-react';
import { api } from '../../api';
import { showToast } from '../../components/Toast';
import { useConfirm } from '../../components/ConfirmDialog';
import { Student } from '../../types';
import { DataTable } from '../../components/DataTable';
import { Button } from '../../components/button';
import { PageHeader } from '../../components/layout';
import { getLocalDateStr, notifyDataChanged } from '../../utils';
import { StudentDetailCard } from './components/StudentDetailCard';
import { StudentModal } from './components/StudentModal';
import { DuplicateWarningModal } from './components/DuplicateWarningModal';
import { createStudentColumns } from './components/studentColumns';
import { dataCache } from '../../utils/dataCache';

export function StudentsPage() {
  const confirm = useConfirm();
  const cachedStudents = dataCache.get<Student[]>('/api/students?search=&status=')?.data;
  const [students, setStudents] = useState<Student[]>(() => cachedStudents || []);
  const [loading, setLoading] = useState(() => !cachedStudents || cachedStudents.length === 0);
  const [selectedStudents, setSelectedStudents] = useState<Student[]>([]);

  // Modals state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [duplicateWarningMsg, setDuplicateWarningMsg] = useState<string | null>(null);
  const [highlightMissingFields, setHighlightMissingFields] = useState<boolean>(false);

  const [formData, setFormData] = useState<Partial<Student>>({
    full_name: '',
    nickname: '',
    grade: 'Lớp 6',
    gender: 'Nam',
    school: '',
    date_of_birth: '',
    enroll_date: getLocalDateStr(),
    father_name: '',
    father_phone: '',
    mother_name: '',
    mother_phone: '',
    address: '',
    notes: '',
    status: 'Đang học',
    account_username: '',
    account_password: '',
    account_status: 'Hoạt động',
  });

  const loadData = async (silent = false) => {
    const hasData = students.length > 0 || (cachedStudents && cachedStudents.length > 0);
    const isSilent = silent || hasData;
    if (!isSilent) setLoading(true);
    try {
      const data = await api.getStudents();
      setStudents(data || []);
    } catch (err: any) {
      if (!isSilent) showToast('Không thể tải danh sách học sinh: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const handleDataChanged = () => loadData(true);
    window.addEventListener('data-changed', handleDataChanged);
    window.addEventListener('data-invalidated', handleDataChanged);
    return () => {
      window.removeEventListener('data-changed', handleDataChanged);
      window.removeEventListener('data-invalidated', handleDataChanged);
    };
  }, []);

  const handleOpenAdd = () => {
    setEditingStudent(null);
    setDuplicateWarningMsg(null);
    setHighlightMissingFields(false);
    setFormData({
      full_name: '',
      nickname: '',
      grade: 'Lớp 6',
      gender: 'Nam',
      school: '',
      date_of_birth: '',
      enroll_date: getLocalDateStr(),
      father_name: '',
      father_phone: '',
      mother_name: '',
      mother_phone: '',
      address: '',
      notes: '',
      status: 'Đang học',
      account_username: '',
      account_password: '',
      account_status: 'Hoạt động',
    });
    setModalOpen(true);
  };

  const handleOpenEdit = useCallback((st: Student) => {
    setEditingStudent(st);
    setDuplicateWarningMsg(null);
    setHighlightMissingFields(false);
    setFormData({
      ...st,
      account_username: st.account_username || `hs_${String(st.id || 0).padStart(4, '0')}`,
      account_password: '',
      account_status: st.account_status || (st.status !== 'Đã nghỉ' ? 'Hoạt động' : 'Tạm khóa'),
    });
    setModalOpen(true);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const nameTrim = formData.full_name?.trim();
    if (!nameTrim) {
      showToast('Vui lòng nhập họ và tên học sinh', 'warning');
      return;
    }

    const formGradeTrim = formData.grade?.trim().toLowerCase() || '';
    const isDuplicateName = students.some((s) => {
      if (s.id === editingStudent?.id) return false;
      const sNameTrim = s.full_name.trim().toLowerCase();
      if (sNameTrim !== nameTrim.toLowerCase()) return false;
      const sGradeTrim = s.grade?.trim().toLowerCase() || '';
      return !(formGradeTrim && sGradeTrim && formGradeTrim !== sGradeTrim);
    });

    if (isDuplicateName) {
      const missing: string[] = [];
      if (!formData.date_of_birth?.trim()) missing.push('Ngày sinh');
      if (!formData.grade?.trim()) missing.push('Khối lớp');
      if (!formData.gender?.trim()) missing.push('Giới tính');
      if (!formData.school?.trim()) missing.push('Trường học');

      if (missing.length > 0) {
        setHighlightMissingFields(true);
        setDuplicateWarningMsg(
          `Hệ thống phát hiện học sinh trùng tên "${nameTrim}" đã tồn tại! Vui lòng điền đủ: ${missing.join(', ')} để phân biệt.`
        );
        return;
      }
    }

    try {
      if (editingStudent?.id) {
        await api.updateStudent(editingStudent.id, formData);
        showToast('Đã cập nhật thông tin và tài khoản học sinh!', 'success');
      } else {
        await api.createStudent(formData);
        showToast('Đã thêm học sinh và tạo tài khoản mới thành công!', 'success');
      }
      setModalOpen(false);
      loadData(true);
      notifyDataChanged();
    } catch (err: any) {
      showToast('Không thể lưu dữ liệu: ' + err.message, 'error');
    }
  };

  const handleDelete = async (st: Student) => {
    if (!st.id) return;
    const isConfirmed = await confirm({
      title: 'Xóa Học Sinh',
      message: `Bạn có chắc chắn muốn xóa học sinh ${st.full_name}? Dữ liệu điểm số và tài khoản liên quan sẽ bị xóa!`,
      confirmText: 'Xóa học sinh',
      cancelText: 'Hủy bỏ',
      type: 'danger',
    });
    if (!isConfirmed) return;

    try {
      await api.deleteStudent(st.id);
      showToast('Đã xóa học sinh thành công!', 'success');
      setModalOpen(false);
      loadData(true);
      notifyDataChanged();
    } catch (err: any) {
      showToast('Không thể xóa: ' + err.message, 'error');
    }
  };

  const handleBulkDelete = async () => {
    if (selectedStudents.length === 0) return;
    const ok = await confirm({
      title: 'Xóa Nhiều Học Sinh',
      message: `Bạn có chắc chắn muốn xóa ${selectedStudents.length} học sinh đã chọn?`,
      confirmText: `Xóa ${selectedStudents.length} học sinh`,
      type: 'danger',
    });
    if (!ok) return;

    try {
      for (const st of selectedStudents) {
        if (st.id) await api.deleteStudent(st.id);
      }
      showToast(`Đã xóa thành công ${selectedStudents.length} học sinh!`, 'success');
      setSelectedStudents([]);
      loadData(true);
      notifyDataChanged();
    } catch (err: any) {
      showToast('Lỗi khi xóa hàng loạt: ' + err.message, 'error');
    }
  };

  const totalActive = students.filter((s) => s.status === 'Đang học').length;
  const totalQuit = students.filter((s) => s.status === 'Đã nghỉ').length;

  const columns = useMemo<ColumnDef<Student>[]>(
    () => createStudentColumns(handleOpenEdit),
    [handleOpenEdit]
  );

  return (
    <div className="h-full w-full flex flex-col p-4 sm:p-6 gap-5 bg-[#f1f5f9] text-slate-900 select-none font-sans overflow-hidden">
      <PageHeader
        title="Quản Lý Học Sinh"
        meta={
          <>
            <span className="px-2.5 py-0.5 rounded-full bg-white text-slate-700 text-xs font-bold shadow-2xs">
              Tổng {students.length}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
              Đang học: {totalActive}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 text-xs font-bold">
              Đã nghỉ: {totalQuit}
            </span>
          </>
        }
        actions={
          <Button
            variant="primary"
            size="md"
            type="button"
            onClick={handleOpenAdd}
          >
            Thêm Học Sinh
          </Button>
        }
      />

      <div className="flex-1 min-h-0">
        <DataTable<Student>
          tableId="students-table-v2"
          data={students}
          columns={columns}
          loading={loading}
          enableRowSelection={true}
          enableRowExpansion={true}
          initialColumnVisibility={{ account: false, gender: false, dob: false, parents: false }}
          onRowDoubleClick={handleOpenEdit}
          renderSubComponent={({ row }) => (
            <StudentDetailCard student={row.original} onEdit={() => handleOpenEdit(row.original)} />
          )}
          onSelectionChange={setSelectedStudents}
          searchPlaceholder="Tìm theo tên, biệt danh, SĐT, trường, tài khoản..."
          pageSize={20}
          exportFilename="Danh Sách Học Sinh"
          toolbarRight={
            selectedStudents.length > 0 ? (
              <Button
                variant="danger"
                size="sm"
                type="button"
                onClick={handleBulkDelete}
                leftIcon={<Trash2 size={13} />}
              >
                Xóa {selectedStudents.length} mục
              </Button>
            ) : null
          }
        />
      </div>

      {/* Modals */}
      <StudentModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        editingStudent={editingStudent}
        formData={formData}
        setFormData={setFormData}
        onSave={handleSave}
        onDelete={handleDelete}
        highlightMissingFields={highlightMissingFields}
      />

      <DuplicateWarningModal
        message={duplicateWarningMsg}
        onClose={() => setDuplicateWarningMsg(null)}
      />
    </div>
  );
}

export default StudentsPage;
