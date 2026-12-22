import React, { useState } from 'react';
import {
  Search,
  Plus,
  Copy,
  Check,
  History,
  GitFork,
  Code,
  FileText,
  Workflow,
  Sparkles,
  Edit3,
  Save,
  Tag,
  BookOpen
} from 'lucide-react';
import { CodeResource, ResourceType, ProgrammingLanguage } from '../../shared/types/index';

interface CodeLibraryProps {
  resources: CodeResource[];
  onSaveResource: (resource: CodeResource) => void;
  onDeleteResource: (id: string) => void;
}

export const CodeLibrary: React.FC<CodeLibraryProps> = ({
  resources,
  onSaveResource,
  onDeleteResource
}) => {
  const [selectedResourceId, setSelectedResourceId] = useState<string>(resources[0]?.id || '');
  const activeResource = resources.find((r) => r.id === selectedResourceId) || resources[0];

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<ResourceType | 'all'>('all');
  const [selectedLang, setSelectedLang] = useState<ProgrammingLanguage | 'all'>('all');

  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(activeResource?.title || '');
  const [editContent, setEditContent] = useState(activeResource?.content || '');
  const [editChangelog, setEditChangelog] = useState('');
  const [copied, setCopied] = useState(false);
  const [showVersionHistory, setShowVersionHistory] = useState(false);

  const [showNewModal, setShowNewModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<ResourceType>('snippet');
  const [newLang, setNewLang] = useState<ProgrammingLanguage>('typescript');
  const [newContent, setNewContent] = useState('');
  const [newTags, setNewTags] = useState('automation, typescript');

  const filteredResources = resources.filter((res) => {
    const matchesSearch =
      res.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      res.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      res.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesType = selectedType === 'all' || res.type === selectedType;
    const matchesLang = selectedLang === 'all' || res.language === selectedLang;
    return matchesSearch && matchesType && matchesLang;
  });

  const handleSelect = (res: CodeResource) => {
    setSelectedResourceId(res.id);
    setIsEditing(false);
    setEditTitle(res.title);
    setEditContent(res.content);
    setEditChangelog('');
    setShowVersionHistory(false);
  };

  const handleSaveEdit = () => {
    if (!activeResource) return;
    const nextVersionNumber = (activeResource.versions[0]?.versionNumber || 1) + 1;
    const newVersion = {
      versionNumber: nextVersionNumber,
      content: editContent,
      changelog: editChangelog.trim() || `Revision v${nextVersionNumber} updates`,
      timestamp: new Date().toISOString(),
      author: 'Current User'
    };

    const updated: CodeResource = {
      ...activeResource,
      title: editTitle,
      content: editContent,
      versions: [newVersion, ...activeResource.versions],
      updatedAt: new Date().toISOString()
    };

    onSaveResource(updated);
    setIsEditing(false);
    setEditChangelog('');
  };

  const handleFork = () => {
    if (!activeResource) return;
    const forked: CodeResource = {
      ...activeResource,
      id: `snip_fork_${Date.now()}`,
      title: `${activeResource.title} (fork)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      forkCount: 0,
      starsCount: 1,
      versions: [
        {
          versionNumber: 1,
          content: activeResource.content,
          changelog: `Forked from ${activeResource.title}`,
          timestamp: new Date().toISOString(),
          author: 'Current User'
        }
      ]
    };
    onSaveResource(forked);
    handleSelect(forked);
  };

  const handleCreateResource = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const resource: CodeResource = {
      id: `snip_${Date.now()}`,
      workspaceId: 'personal',
      title: newTitle,
      description: 'Custom resource saved to library.',
      type: newType,
      language: newLang,
      content: newContent || `// ${newTitle}\n\nexport default function execute() {\n  // Implementation here\n}`,
      tags: newTags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean),
      isPublic: false,
      author: {
        id: 'usr_curr',
        name: 'Alex Rivera',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80'
      },
      versions: [
        {
          versionNumber: 1,
          content: newContent,
          changelog: 'Initial version created in Library.',
          timestamp: new Date().toISOString(),
          author: 'Alex Rivera'
        }
      ],
      forkCount: 0,
      starsCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    onSaveResource(resource);
    handleSelect(resource);
    setShowNewModal(false);
    setNewTitle('');
    setNewContent('');
  };

  const typeLabels: Record<string, string> = {
    all: 'All Resources',
    snippet: 'Code Snippets',
    script: 'Scripts',
    payload: 'Sample Data',
    documentation: 'Guides & Docs'
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Top Header & Actions */}
      <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 shadow-xs transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight">My Library</h2>
              <span className="text-[11px] font-semibold text-[#3d523c] dark:text-[#7da575] bg-[#edf3ec] dark:bg-[#202d1f] px-2.5 py-0.5 rounded-full">
                Saved Resources
              </span>
            </div>
            <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-1 max-w-xl leading-relaxed">
              Organize, edit, and reuse your scripts, workflow templates, sample request payloads, and architectural documentation.
            </p>
          </div>

          <button
            onClick={() => setShowNewModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#7a1c30] hover:bg-[#8c223a] text-white font-semibold text-xs rounded-xl transition-all shadow-xs shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add New Item</span>
          </button>
        </div>
      </div>

      {/* Search & Category Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-3 shadow-xs transition-colors">
        {/* Search Input */}
        <div className="flex items-center gap-2.5 flex-1 bg-[#faf7f2] dark:bg-[#141b14] border border-[#e2d8cb] dark:border-[#263325] rounded-xl px-3 py-2 focus-within:border-[#3d523c] transition-colors">
          <Search className="w-4 h-4 text-[#7d8778] dark:text-[#889885]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search snippets, scripts, sample data, and docs..."
            className="w-full bg-transparent text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none placeholder:text-[#889384] dark:placeholder:text-[#6a7967]"
          />
        </div>

        {/* Type Filter Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {(['all', 'snippet', 'script', 'payload', 'documentation'] as const).map((type) => (
            <button
              key={type}
              onClick={() => setSelectedType(type)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap transition-all ${
                selectedType === type
                  ? 'bg-[#3d523c] text-white shadow-xs'
                  : 'bg-[#faf7f2] dark:bg-[#141b14] text-[#4d574a] dark:text-[#c7d5c4] hover:bg-[#ede7dd] dark:hover:bg-[#202b20] border border-[#eadecf] dark:border-[#243023]'
              }`}
            >
              {typeLabels[type] || type}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Resource Cards List */}
        <div className="lg:col-span-5 space-y-2.5 max-h-[640px] overflow-y-auto pr-1">
          {filteredResources.length === 0 ? (
            <div className="p-8 text-center bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl">
              <p className="text-xs text-[#7d8778] dark:text-[#889885]">No items match your search.</p>
            </div>
          ) : (
            filteredResources.map((res) => (
              <div
                key={res.id}
                onClick={() => handleSelect(res)}
                className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                  selectedResourceId === res.id
                    ? 'bg-[#fbf3f5] dark:bg-[#29171d] border-[#d89ba9] dark:border-[#692938] shadow-xs'
                    : 'bg-white dark:bg-[#1a221a] border-[#e7dfd5] dark:border-[#2b382a] hover:border-[#c9beb0] dark:hover:border-[#384936]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 rounded-lg bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575]">
                      {res.type === 'snippet' ? (
                        <Code className="w-3.5 h-3.5" />
                      ) : res.type === 'script' ? (
                        <Sparkles className="w-3.5 h-3.5" />
                      ) : res.type === 'payload' ? (
                        <FileText className="w-3.5 h-3.5" />
                      ) : (
                        <Workflow className="w-3.5 h-3.5" />
                      )}
                    </span>
                    <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] line-clamp-1">
                      {res.title}
                    </h4>
                  </div>
                  <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full bg-[#f6f2eb] dark:bg-[#202b20] text-[#5e6659] dark:text-[#9aa897] border border-[#ded5c7] dark:border-[#2d3b2c] shrink-0">
                    {res.language}
                  </span>
                </div>

                <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897] line-clamp-2 mt-2 leading-relaxed">
                  {res.description}
                </p>

                <div className="flex items-center gap-2.5 text-[11px] text-[#7d8778] dark:text-[#889885] mt-3 pt-2.5 border-t border-[#ece6dc] dark:border-[#263325]">
                  <span>{res.tags[0] || 'code'}</span>
                  <span>•</span>
                  <span>Version {res.versions[0]?.versionNumber || 1}.0</span>
                  <span>•</span>
                  <span>{res.forkCount} copies</span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Right Column: Code Viewer / Editor & Version History */}
        <div className="lg:col-span-7">
          {activeResource ? (
            <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl overflow-hidden flex flex-col h-[640px] shadow-xs transition-colors">
              {/* Header with Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-b border-[#ece6dc] dark:border-[#263325] bg-[#faf7f2] dark:bg-[#151c15]">
                <div className="space-y-1">
                  {isEditing ? (
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="bg-white dark:bg-[#1a221a] border border-[#e2d8cb] dark:border-[#263325] rounded-xl px-3 py-1 text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] w-full"
                    />
                  ) : (
                    <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">{activeResource.title}</h3>
                  )}
                  <div className="flex items-center gap-2 text-[11px] text-[#7d8778] dark:text-[#889885]">
                    <span className="capitalize">Type: {activeResource.type}</span>
                    <span>•</span>
                    <span className="font-semibold text-[#3d523c] dark:text-[#7da575]">
                      {activeResource.language.toUpperCase()}
                    </span>
                    <span>•</span>
                    <span>Saved by {activeResource.author.name}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isEditing ? (
                    <button
                      onClick={handleSaveEdit}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#3d523c] hover:bg-[#466c40] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Changes</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => setIsEditing(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-[#202b20] hover:bg-[#f3eee5] dark:hover:bg-[#283628] text-[#384335] dark:text-[#d3ddd0] text-xs font-semibold rounded-xl border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-[#5e6659] dark:text-[#9aa897]" />
                      <span>Edit Item</span>
                    </button>
                  )}

                  <button
                    onClick={() => setShowVersionHistory(!showVersionHistory)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl transition-all border ${
                      showVersionHistory
                        ? 'bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] border-[#cdddc9] dark:border-[#384936]'
                        : 'bg-white dark:bg-[#202b20] hover:bg-[#f3eee5] dark:hover:bg-[#283628] text-[#384335] dark:text-[#d3ddd0] border-[#ded5c7] dark:border-[#2d3b2c]'
                    }`}
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>Revisions ({activeResource.versions.length})</span>
                  </button>

                  <button
                    onClick={handleFork}
                    title="Make a copy"
                    className="p-2 bg-white dark:bg-[#202b20] hover:bg-[#f3eee5] dark:hover:bg-[#283628] text-[#384335] dark:text-[#d3ddd0] rounded-xl border border-[#ded5c7] dark:border-[#2d3b2c]"
                  >
                    <GitFork className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(isEditing ? editContent : activeResource.content);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    title="Copy code to clipboard"
                    className="p-2 bg-white dark:bg-[#202b20] hover:bg-[#f3eee5] dark:hover:bg-[#283628] text-[#384335] dark:text-[#d3ddd0] rounded-xl border border-[#ded5c7] dark:border-[#2d3b2c]"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575]" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Version History Drawer */}
              {showVersionHistory && (
                <div className="p-4 bg-[#faf7f2] dark:bg-[#141b14] border-b border-[#ece6dc] dark:border-[#263325] space-y-2.5 max-h-48 overflow-y-auto">
                  <span className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897] block">
                    Saved Revision History
                  </span>
                  <div className="space-y-2">
                    {activeResource.versions.map((ver) => (
                      <div
                        key={ver.versionNumber}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[#3d523c] dark:text-[#7da575] font-bold">
                              Version {ver.versionNumber}
                            </span>
                            <span className="text-[#191c18] dark:text-[#f0f5ef]">{ver.changelog}</span>
                          </div>
                          <span className="text-[11px] text-[#7d8778] dark:text-[#889885]">
                            {new Date(ver.timestamp).toLocaleString()} by {ver.author}
                          </span>
                        </div>
                        <button
                          onClick={() => {
                            setEditContent(ver.content);
                            setIsEditing(true);
                          }}
                          className="text-xs font-semibold text-[#7a1c30] dark:text-[#f092a8] hover:underline"
                        >
                          Restore into Editor
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Code Viewer / Editor Area */}
              <div className="flex-1 bg-[#191c18] dark:bg-[#121712] p-4 text-xs overflow-auto">
                {isEditing ? (
                  <div className="space-y-3 h-full flex flex-col">
                    <textarea
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full flex-1 bg-[#121712] border border-[#2b382a] rounded-xl p-3 text-[#e5ece3] text-xs font-mono focus:outline-none focus:border-[#466c40] resize-none"
                    />
                    <input
                      type="text"
                      placeholder="Summary of changes (e.g. Added retry with exponential backoff)"
                      value={editChangelog}
                      onChange={(e) => setEditChangelog(e.target.value)}
                      className="w-full bg-[#121712] border border-[#2b382a] rounded-xl px-3 py-2 text-xs text-[#e5ece3] focus:outline-none"
                    />
                  </div>
                ) : (
                  <pre className="text-[#e5ece3] leading-relaxed whitespace-pre font-mono">
                    {activeResource.content}
                  </pre>
                )}
              </div>

              {/* Footer Tags */}
              <div className="flex items-center gap-2 px-4 py-2.5 bg-[#faf7f2] dark:bg-[#151c15] border-t border-[#ece6dc] dark:border-[#263325]">
                <Tag className="w-3.5 h-3.5 text-[#7d8778] dark:text-[#889885]" />
                <div className="flex items-center gap-1.5 flex-wrap">
                  {activeResource.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white dark:bg-[#202b20] border border-[#ded5c7] dark:border-[#2d3b2c] text-[#5e6659] dark:text-[#9aa897]"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center p-8 border border-dashed border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl text-[#7d8778] dark:text-[#889885] bg-white dark:bg-[#1a221a]">
              <p className="text-xs">Select an item from the library to view or edit its contents.</p>
            </div>
          )}
        </div>
      </div>

      {/* New Resource Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl w-full max-w-xl p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-[#191c18] dark:text-[#f0f5ef]">
              Add New Resource to Library
            </h3>

            <form onSubmit={handleCreateResource} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897]">
                  Resource Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Redis Token Bucket Rate Limiter"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#e2d8cb] dark:border-[#263325] rounded-xl px-3.5 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897]">
                    Type
                  </label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as ResourceType)}
                    className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#e2d8cb] dark:border-[#263325] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                  >
                    <option value="snippet">Code Snippet</option>
                    <option value="script">Automation Script</option>
                    <option value="payload">Sample Request / Payload</option>
                    <option value="documentation">Documentation Guide</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897]">
                    Language
                  </label>
                  <select
                    value={newLang}
                    onChange={(e) => setNewLang(e.target.value as ProgrammingLanguage)}
                    className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#e2d8cb] dark:border-[#263325] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                  >
                    <option value="typescript">TypeScript</option>
                    <option value="javascript">JavaScript</option>
                    <option value="python">Python</option>
                    <option value="bash">Bash / Shell</option>
                    <option value="sql">SQL</option>
                    <option value="json">JSON</option>
                    <option value="go">Go</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897]">
                  Code or Content
                </label>
                <textarea
                  rows={6}
                  placeholder="// Paste your code or documentation content here..."
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#e2d8cb] dark:border-[#263325] rounded-xl p-3 text-xs text-[#191c18] dark:text-[#f0f5ef] font-mono focus:outline-none focus:border-[#3d523c]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897]">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={newTags}
                  onChange={(e) => setNewTags(e.target.value)}
                  placeholder="e.g. rate-limit, auth, redis"
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#e2d8cb] dark:border-[#263325] rounded-xl px-3.5 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#ece6dc] dark:border-[#263325]">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-[#f0f5ef]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#7a1c30] hover:bg-[#8c223a] text-white font-semibold text-xs rounded-xl transition-colors shadow-xs"
                >
                  Save to Library
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
