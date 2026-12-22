import React, { useState } from 'react';
import {
  FileText,
  Workflow,
  Bot,
  Settings,
  Folder,
  ChevronRight,
  Code2,
  Plus,
  Search
} from 'lucide-react';
import { RepositoryFile } from '../../shared/types/index';

interface FileExplorerProps {
  files: Record<string, RepositoryFile>;
  selectedPath: string | null;
  onSelectFile: (path: string) => void;
  onAddFile?: () => void;
}

export const FileExplorer: React.FC<FileExplorerProps> = ({
  files,
  selectedPath,
  onSelectFile,
  onAddFile
}) => {
  const [filterQuery, setFilterQuery] = useState('');
  const fileEntries = Object.values(files);

  const filtered = fileEntries.filter((f) =>
    f.path.toLowerCase().includes(filterQuery.toLowerCase())
  );

  const getFileIcon = (type: RepositoryFile['type'], path: string) => {
    if (path.endsWith('.md')) return <FileText className="w-4 h-4 text-[#5e6659] dark:text-[#9aa897]" />;
    if (type === 'workflow') return <Workflow className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />;
    if (type === 'agent') return <Bot className="w-4 h-4 text-[#7a1c30] dark:text-[#f092a8]" />;
    if (type === 'config') return <Settings className="w-4 h-4 text-[#5e6659] dark:text-[#9aa897]" />;
    return <Code2 className="w-4 h-4 text-[#5e6659] dark:text-[#9aa897]" />;
  };

  return (
    <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl overflow-hidden shadow-xs">
      {/* Table Header with Search & Add File Action */}
      <div className="bg-[#faf7f2] dark:bg-[#141b14] px-4 py-2.5 border-b border-[#e7dfd5] dark:border-[#2b382a] flex items-center justify-between gap-3 text-xs font-semibold text-[#5e6659] dark:text-[#9aa897]">
        <div className="flex items-center gap-3 flex-1 max-w-xs">
          <span>Files</span>
          <div className="relative flex-1">
            <Search className="w-3 h-3 text-[#5e6659] absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Find file..."
              className="w-full bg-white dark:bg-[#1c241c] border border-[#ded5c7] dark:border-[#2b382a] rounded-lg pl-6 pr-2 py-0.5 text-[11px] font-mono focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-4">
          <span className="hidden sm:inline">Size</span>
          <span>Commit Hash</span>
          {onAddFile && (
            <button
              onClick={onAddFile}
              className="flex items-center gap-1 text-[11px] font-semibold text-[#3d523c] dark:text-[#7da575] hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add File</span>
            </button>
          )}
        </div>
      </div>

      {/* File Rows */}
      <div className="divide-y divide-[#f0eae1] dark:divide-[#222e21]">
        {filtered.map((file) => {
          const isSelected = selectedPath === file.path;

          return (
            <div
              key={file.path}
              onClick={() => onSelectFile(file.path)}
              className={`px-4 py-2.5 flex items-center justify-between text-xs cursor-pointer transition-colors ${
                isSelected
                  ? 'bg-[#edf3ec] dark:bg-[#202d1f] text-[#1c221b] dark:text-white font-medium'
                  : 'hover:bg-[#faf7f2] dark:hover:bg-[#151c15] text-[#2d332a] dark:text-[#d3ddd0]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {getFileIcon(file.type, file.path)}
                <span className="font-mono text-xs truncate">{file.path}</span>
              </div>

              <div className="flex items-center gap-6 text-[11px] text-[#5e6659] dark:text-[#9aa897] font-mono shrink-0">
                <span className="hidden sm:inline">
                  {file.sizeBytes > 1024
                    ? `${(file.sizeBytes / 1024).toFixed(1)} KB`
                    : `${file.sizeBytes} B`}
                </span>
                <span className="text-[#3d523c] dark:text-[#7da575] bg-[#faf7f2] dark:bg-[#141b14] px-1.5 py-0.5 rounded border border-[#ded5c7] dark:border-[#2b382a]">
                  {file.sha.substring(0, 7)}
                </span>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="p-4 text-center text-xs text-[#5e6659]">
            No matching files found.
          </div>
        )}
      </div>
    </div>
  );
};
