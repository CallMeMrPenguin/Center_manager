import React, { useState, useEffect, useMemo } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { Clock, X } from 'lucide-react';
import { api } from '../api';
import { showToast } from '../components/Toast';
import { useConfirm } from '../components/ConfirmDialog';
import { DataTable } from '../components/DataTable';
import { CustomSelect } from '../components/CustomSelect';
import { Button, SinglePenButton } from '../components/button';
import { PageHeader } from '../components/layout';

interface Course {
  id: number;
  course_name: string;
  description?: string;
  price: number;
  duration_weeks?: number;
  status: 'Đang mở' | 'Đã đóng';
}

function formatVND(amount: number) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
}

import { dataCache } from '../utils/dataCache';

export default function CoursesPage() {
  const confirm = useConfirm();
  const cachedCourses = dataCache.get<Course[]>('/api/courses?search=&status=')?.data;
  const [courses, setCourses] = useState<Course[]>(() => cachedCourses || []);
  const [loading, setLoading] = useState(() => !cachedCourses || cachedCourses.length === 0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [formData, setFormData] = useState<Partial<Course>>({
    course_name: '',
    description: '',
    price: 0,
    duration_weeks: 12,
    status: 'Đang mở'
  });

  const loadData = async (silent = false) => {
    if (!silent && (!cachedCourses || cachedCourses.length === 0)) {
      setLoading(true);
    }
    try {
      const data = await api.getCourses();
      setCourses(data);
    } catch (err: any) {
      showToast("Không thể tải danh sách khóa học: " + err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenAdd = () => {
    setEditingCourse(null);
    setFormData({
      course_name: '',
      description: '',
      price: 0,
      duration_weeks: 12,
      status: 'Đang mở'
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (c: Course) => {
    setEditingCourse(c);
    setFormData({ ...c });
    setModalOpen(true);
  };

  const handleDelete = async (c: Course) => {
    const ok = await confirm({
      title: "Xóa Khóa Học",
      message: `Bạn có chắc chắn muốn xóa khóa học "${c.course_name}"?`,
      confirmText: "Xóa Ngay",
      type: "danger"
    });
    if (ok) {
      try {
        await api.deleteCourse(c.id);
        showToast("Đã xóa khóa học thành công", "success");
        if (editingCourse?.id === c.id) {
          setModalOpen(false);
        }
        loadData();
      } catch (err: any) {
        showToast("Không thể xóa: " + err.message, "error");
      }
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.course_name?.trim()) {
      showToast("Vui lòng nhập tên khóa học", "error");
      return;
    }

    try {
      if (editingCourse) {
        await api.updateCourse(editingCourse.id, formData);
        showToast("Cập nhật thông tin thành công", "success");
      } else {
        await api.createCourse(formData);
        showToast("Tạo khóa học mới thành công", "success");
      }
      setModalOpen(false);
      loadData();
    } catch (err: any) {
      showToast("Lỗi khi lưu: " + err.message, "error");
    }
  };

  const columns = useMemo<ColumnDef<Course>[]>(() => [
    {
      accessorKey: 'course_name',
      header: 'Tên khóa học',
      cell: (info) => (
        <span className="font-extrabold text-slate-900 dark:text-white text-base">{info.getValue<string>()}</span>
      ),
    },
    {
      accessorKey: 'description',
      header: 'Mô tả',
      cell: (info) => (
        <span className="text-slate-600 dark:text-slate-300 text-sm max-w-[260px] truncate block">
          {info.getValue<string>() || '—'}
        </span>
      ),
    },
    {
      accessorKey: 'price',
      header: 'Học phí',
      cell: (info) => (
        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-base">
          {formatVND(info.getValue<number>() || 0)}
        </span>
      ),
    },
    {
      accessorKey: 'duration_weeks',
      header: 'Thời lượng',
      cell: (info) => {
        const weeks = info.getValue<number>();
        return weeks ? (
          <span className="flex items-center gap-1 text-slate-700 dark:text-slate-300 text-base">
            <Clock size={13} className="text-slate-400" />
            <span>{weeks} tuần</span>
          </span>
        ) : (
          '—'
        );
      },
    },
    {
      accessorKey: 'status',
      header: 'Trạng thái',
      cell: (info) => {
        const status = info.getValue<string>();
        return (
          <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-black border-0 ${
            status === 'Đang mở'
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-rose-50 text-rose-700'
          }`}>
            {status}
          </span>
        );
      },
    },
    {
      id: 'actions',
      header: 'Thao Tác',
      enableSorting: false,
      enableGlobalFilter: false,
      cell: ({ row }) => (
        <div className="flex items-center justify-end">
          <SinglePenButton
            onClick={() => handleOpenEdit(row.original)}
            title="Chỉnh sửa khóa học"
            size={14}
          />
        </div>
      ),
    },
  ], []);

  const openCount = courses.filter((c) => c.status === 'Đang mở').length;

  return (
    <div className="h-full w-full flex flex-col p-4 sm:p-6 gap-5 bg-[#f1f5f9] text-slate-900 select-none font-sans overflow-hidden">
      <PageHeader
        title="Quản Lý Khóa Học"
        meta={
          <>
            <span className="px-2.5 py-0.5 rounded-full bg-white text-slate-700 text-xs font-bold shadow-2xs">
              Tổng {courses.length}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
              Đang mở: {openCount}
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
            Tạo Khóa Học
          </Button>
        }
      />

      <div className="flex-1 min-h-0">
        <DataTable
          tableId="courses-table"
          exportFilename="Danh Sách Khóa Học"
          data={courses}
          columns={columns}
          loading={loading}
          loadingMessage="Đang tải dữ liệu khóa học..."
          emptyMessage="Chưa có khóa học nào."
          searchPlaceholder="Tìm theo tên khóa học, mô tả..."
          pageSize={20}
          onRowDoubleClick={handleOpenEdit}
        />
      </div>

      {/* MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 animate-mac-backdrop">
          <div className="bg-white border-0 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-slate-100 bg-slate-50">
              <h3 className="text-base font-black text-slate-900">
                {editingCourse ? 'Cập Nhật Khóa Học' : 'Tạo Khóa Học Mới'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-slate-200 text-slate-500 hover:text-slate-900 transition cursor-pointer border-0"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-[11px] font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Tên Khóa Học <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.course_name || ''}
                  onChange={(e) => setFormData({ ...formData, course_name: e.target.value })}
                  placeholder="Ví dụ: Tiếng Anh Giao Tiếp Căn Bản"
                  className="w-full bg-slate-50 dark:bg-[#1c1c21] border border-slate-300 dark:border-[#27272a] rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 font-semibold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Mô Tả Chương Trình
                </label>
                <textarea
                  rows={3}
                  value={formData.description || ''}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Mô tả tóm tắt nội dung học..."
                  className="w-full bg-slate-50 dark:bg-[#181d2e] border border-slate-300 dark:border-white/10 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 font-semibold resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Học Phí (VND)
                  </label>
                  <input
                    type="number"
                    value={formData.price || 0}
                    onChange={(e) => setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })}
                    placeholder="0"
                    className="w-full bg-slate-50 dark:bg-[#181d2e] border border-slate-300 dark:border-white/10 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 font-mono font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Thời Lượng (Tuần)
                  </label>
                  <input
                    type="number"
                    value={formData.duration_weeks || ''}
                    onChange={(e) => setFormData({ ...formData, duration_weeks: parseInt(e.target.value) || undefined })}
                    placeholder="12"
                    className="w-full bg-slate-50 dark:bg-[#181d2e] border border-slate-300 dark:border-white/10 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Trạng Thái
                </label>
                <CustomSelect
                  value={formData.status || 'Đang mở'}
                  onChange={(val) => setFormData({ ...formData, status: val as any })}
                  options={[
                    { value: 'Đang mở', label: 'Đang mở' },
                    { value: 'Đã đóng', label: 'Đã đóng' },
                  ]}
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                {editingCourse ? (
                  <Button
                    variant="danger"
                    size="md"
                    type="button"
                    onClick={() => handleDelete(editingCourse)}
                  >
                    Xóa Khóa Học
                  </Button>
                ) : <div />}
                <div className="flex items-center gap-2.5">
                  <Button
                    variant="secondary"
                    size="md"
                    type="button"
                    onClick={() => setModalOpen(false)}
                  >
                    Hủy Bỏ
                  </Button>
                  <Button
                    variant="primary"
                    size="md"
                    type="submit"
                  >
                    Lưu Khóa Học
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
