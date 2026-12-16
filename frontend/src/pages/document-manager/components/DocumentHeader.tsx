import React from 'react';
import {
  Upload,
  FolderPlus,
  Search,
  Tag,
  Trash2,
  Move,
  X,
  ChevronRight,
} from 'lucide-react';
import { FolderItem } from '../types';
import { Button } from '../../../components/button';
import { PageHeader } from '../../../components/layout';

interface DocumentHeaderProps {
  breadcrumbs: FolderItem[];
  activeFolderName: string;
  isTrash: boolean;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedTag: string;
  onSelectTag: (tag: string) => void;
  allUniqueTags: string[];
  selectedCount: number;
  onClearSelection: () => void;
  onOpenUpload: () => void;
  onOpenCreateFolder: () => void;
  onOpenBatchMove: () => void;
  onOpenBatchTags: () => void;
  onDeleteBatch: () => void;
  onEmptyTrash?: () => void;
}

export const DocumentHeader: React.FC<DocumentHeaderProps> = ({
  breadcrumbs,
  activeFolderName,
  isTrash,
  searchQuery,
  onSearchChange,
  selectedTag,
  onSelectTag,
  allUniqueTags,
  selectedCount,
  onClearSelection,
  onOpenUpload,
  onOpenCreateFolder,
  onOpenBatchMove,
  onOpenBatchTags,
  onDeleteBatch,
  onEmptyTrash,
}) => {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={isTrash ? 'Thùng Rác' : activeFolderName || 'Tài Liệu'}
        breadcrumbs={
          breadcrumbs.length > 0 ? (
            <>
              <span>Tài liệu</span>
              {breadcrumbs.map((b) => (
                <React.Fragment key={b.id}>
                  <ChevronRight size={12} className="text-slate-400" />
                  <span className="text-slate-700">{b.name}</span>
                </React.Fragment>
              ))}
            </>
          ) : undefined
        }
        actions={
          !isTrash ? (
            <>
              <Button
                variant="white"
                size="md"
                type="button"
                onClick={onOpenCreateFolder}
                leftIcon={<FolderPlus size={14} className="text-blue-600" />}
              >
                Tạo Thư Mục
              </Button>

              <Button
                variant="primary"
                size="md"
                type="button"
                onClick={onOpenUpload}
                leftIcon={<Upload size={14} />}
              >
                Tải Lên
              </Button>
            </>
          ) : (
            onEmptyTrash && (
              <Button
                variant="danger"
                size="md"
                type="button"
                onClick={onEmptyTrash}
                leftIcon={<Trash2 size={14} />}
              >
                Dọn Sạch Thùng Rác
              </Button>
            )
          )
        }
      />

      {/* Search & Tag Filter Bar (Borderless Flat Card) */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white border-0 p-2.5 sm:p-3 rounded-2xl shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)]">
        <div className="relative flex-1 max-w-md">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Tìm tài liệu theo tên, tệp tin..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-9 pr-8 py-2 !bg-slate-100/80 !border-0 focus:!bg-white focus:ring-2 focus:ring-blue-500/20 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 font-semibold outline-none transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 rounded-full hover:bg-slate-200 cursor-pointer border-0"
            >
              <X size={12} />
            </button>
          )}
        </div>

        {allUniqueTags.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-lg py-0.5">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1">
              Nhãn:
            </span>
            {selectedTag && (
              <button
                type="button"
                onClick={() => onSelectTag('')}
                className="text-[10px] px-2 py-1 rounded-lg bg-rose-50 border-0 text-rose-600 font-bold hover:bg-rose-100 transition cursor-pointer shrink-0 flex items-center gap-1"
              >
                <span>Xóa lọc</span>
                <X size={10} />
              </button>
            )}
            {allUniqueTags.map((tag) => (
              <button
                type="button"
                key={tag}
                onClick={() => onSelectTag(selectedTag === tag ? '' : tag)}
                className={`text-[10px] px-2.5 py-1 rounded-lg border-0 font-bold transition cursor-pointer shrink-0 flex items-center gap-1 ${
                  selectedTag === tag
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <Tag size={9} />
                <span>{tag}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Batch Selection Action Bar */}
      {selectedCount > 0 && !isTrash && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-blue-50 border-0 px-4 py-2.5 rounded-2xl shadow-xs">
          <span className="text-xs font-bold text-blue-800">
            Đã chọn <strong>{selectedCount}</strong> tài liệu
          </span>

          <div className="flex items-center gap-2">
            <Button variant="white" size="xs" type="button" onClick={onOpenBatchMove} leftIcon={<Move size={12} />}>
              Di chuyển
            </Button>
            <Button variant="white" size="xs" type="button" onClick={onOpenBatchTags} leftIcon={<Tag size={12} />}>
              Gắn nhãn
            </Button>
            <Button variant="danger" size="xs" type="button" onClick={onDeleteBatch} leftIcon={<Trash2 size={12} />}>
              Xóa
            </Button>
            <Button variant="ghost" size="icon-xs" type="button" onClick={onClearSelection} title="Bỏ chọn">
              <X size={14} />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
