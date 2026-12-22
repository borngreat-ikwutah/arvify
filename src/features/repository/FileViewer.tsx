import React, { useState } from 'react';
import {
  FileText,
  Copy,
  Check,
  Workflow,
  Bot,
  Code2,
  Eye,
  Edit3
} from 'lucide-react';
import { RepositoryFile } from '../../shared/types/index';

interface FileViewerProps {
  file: RepositoryFile;
  onOpenInStudio?: (path: string) => void;
  onOpenInAgentBuilder?: (path: string) => void;
  onClose?: () => void;
}

export const FileViewer: React.FC<FileViewerProps> = ({
  file,
  onOpenInStudio,
  onOpenInAgentBuilder,
  onClose
}) => {
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<'raw' | 'preview'>(
    file.name.endsWith('.md') ? 'preview' : 'raw'
  );

  const lines = file.content.split('\n');

  const handleCopy = () => {
    navigator.clipboard.writeText(file.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl overflow-hidden shadow-xs space-y-0">
      {/* Viewer Header */}
      <div className="bg-[#faf7f2] dark:bg-[#141b14] px-4 py-3 border-b border-[#e7dfd5] dark:border-[#2b382a] flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <Code2 className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />
          <span className="font-mono font-bold text-[#191c18] dark:text-[#f0f5ef]">
            {file.path}
          </span>
          <span className="text-[#5e6659] dark:text-[#9aa897]">·</span>
          <span className="text-[11px] font-mono text-[#5e6659] dark:text-[#9aa897]">
            {lines.length} lines · {file.sizeBytes} bytes
          </span>
        </div>

        <div className="flex items-center gap-2">
          {file.name.endsWith('.md') && (
            <div className="flex items-center bg-[#f4f0e8] dark:bg-[#202b20] rounded-lg p-0.5 border border-[#ded5c7] dark:border-[#2d3b2c]">
              <button
                onClick={() => setViewMode('preview')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                  viewMode === 'preview'
                    ? 'bg-white dark:bg-[#1c241c] text-[#191c18] dark:text-white shadow-2xs'
                    : 'text-[#5e6659] dark:text-[#9aa897]'
                }`}
              >
                Preview
              </button>
              <button
                onClick={() => setViewMode('raw')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                  viewMode === 'raw'
                    ? 'bg-white dark:bg-[#1c241c] text-[#191c18] dark:text-white shadow-2xs'
                    : 'text-[#5e6659] dark:text-[#9aa897]'
                }`}
              >
                Raw
              </button>
            </div>
          )}

          {(file.type === 'workflow' || file.type === 'dsl') && onOpenInStudio && (
            <button
              onClick={() => onOpenInStudio(file.path)}
              className="flex items-center gap-1.5 px-3 py-1 bg-[#3d523c] hover:bg-[#466c40] text-white text-xs font-semibold rounded-lg shadow-xs transition-colors"
            >
              <Workflow className="w-3.5 h-3.5" />
              <span>Open in Studio</span>
            </button>
          )}

          {file.type === 'agent' && onOpenInAgentBuilder && (
            <button
              onClick={() => onOpenInAgentBuilder(file.path)}
              className="flex items-center gap-1.5 px-3 py-1 bg-[#7a1c30] hover:bg-[#8c223a] text-white text-xs font-semibold rounded-lg shadow-xs transition-colors"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>Open in Agent Builder</span>
            </button>
          )}

          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-3 py-1 bg-white dark:bg-[#202b20] hover:bg-[#f4f0e8] text-[#2d332a] dark:text-[#d3ddd0] text-xs font-semibold rounded-lg border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* Viewer Body */}
      {viewMode === 'preview' && file.name.endsWith('.md') ? (
        <div className="p-6 prose dark:prose-invert max-w-none text-xs sm:text-sm text-[#2d332a] dark:text-[#d3ddd0] leading-relaxed space-y-3 font-sans">
          {file.content.split('\n\n').map((block, idx) => {
            if (block.startsWith('# ')) {
              return (
                <h1 key={idx} className="text-xl font-bold border-b border-[#e7dfd5] dark:border-[#2b382a] pb-2 text-[#191c18] dark:text-[#f0f5ef]">
                  {block.replace('# ', '')}
                </h1>
              );
            }
            if (block.startsWith('## ')) {
              return (
                <h2 key={idx} className="text-base font-bold mt-4 text-[#191c18] dark:text-[#f0f5ef]">
                  {block.replace('## ', '')}
                </h2>
              );
            }
            if (block.startsWith('> ')) {
              return (
                <blockquote key={idx} className="p-3 bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl italic text-[#5e6659] dark:text-[#9aa897]">
                  {block.replace('> ', '')}
                </blockquote>
              );
            }
            if (block.startsWith('- ')) {
              return (
                <ul key={idx} className="list-disc pl-5 space-y-1">
                  {block.split('\n').map((item, itemIdx) => (
                    <li key={itemIdx}>{item.replace('- ', '')}</li>
                  ))}
                </ul>
              );
            }
            return <p key={idx}>{block}</p>;
          })}
        </div>
      ) : (
        <div className="p-4 bg-[#faf7f2] dark:bg-[#141b14] overflow-x-auto max-h-[500px] custom-scrollbar font-mono text-xs">
          <table className="w-full border-collapse">
            <tbody>
              {lines.map((line, idx) => (
                <tr key={idx} className="hover:bg-black/5 dark:hover:bg-white/5">
                  <td className="w-10 pr-4 text-right select-none text-[#5e6659] dark:text-[#9aa897] opacity-60 text-[11px] font-mono">
                    {idx + 1}
                  </td>
                  <td className="whitespace-pre text-[#191c18] dark:text-[#f0f5ef] pl-2">
                    {line || ' '}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
