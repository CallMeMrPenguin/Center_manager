import React from 'react';
import { FileText, Download, FolderOpen, X } from 'lucide-react';
import { api } from '../../../api';
import { showToast } from '../../../components/Toast';
import { Button } from '../../../components/button';

interface CompiledFilesBannerProps {
  lastCompiledFiles: any[];
  setLastCompiledFiles: (files: any[]) => void;
  triggerDownload: (url: string, filename: string) => void;
}

export const CompiledFilesBanner: React.FC<CompiledFilesBannerProps> = ({
  lastCompiledFiles,
  setLastCompiledFiles,
  triggerDownload,
}) => {
  if (!lastCompiledFiles || lastCompiledFiles.length === 0) return null;

  return (
    <div className="bg-slate-50 border-t border-slate-100 px-4 py-3 flex flex-wrap items-center justify-between shrink-0 gap-2.5">
      <div className="flex items-center gap-2 min-w-0">
        <FileText size={15} className="text-blue-600 shrink-0" />
        <h4 className="text-xs font-bold text-slate-900 truncate">
          Đã xuất bản đề thi thành công ({lastCompiledFiles.length} mã đề)
        </h4>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        {lastCompiledFiles.map((fileItem: any, i: number) => {
          const fname = typeof fileItem === 'string' ? fileItem : fileItem.filename || '';
          if (!fname) return null;
          return (
            <Button
              key={i}
              variant="white"
              size="xs"
              type="button"
              onClick={() => triggerDownload(api.downloadFileUrl(fname), fname)}
              leftIcon={<Download size={11} className="text-blue-600" />}
            >
              {fname}
            </Button>
          );
        })}
        <Button
          variant="primary"
          size="xs"
          type="button"
          onClick={async () => {
            try {
              await api.openWorkspaceFolder();
              showToast('Đang mở thư mục chứa đề thi...', 'success');
            } catch (e: any) {
              showToast('Lỗi mở thư mục: ' + e, 'error');
            }
          }}
          leftIcon={<FolderOpen size={12} />}
        >
          Mở thư mục
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          type="button"
          onClick={() => setLastCompiledFiles([])}
          title="Đóng"
        >
          <X size={13} />
        </Button>
      </div>
    </div>
  );
};
