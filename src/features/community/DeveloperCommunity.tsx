import React, { useState } from 'react';
import {
  MessageSquare,
  ThumbsUp,
  CheckCircle,
  Plus,
  Search,
  Code2,
  Sparkles,
  Users
} from 'lucide-react';
import { CommunityDiscussion, CommunityGroup, CommunityComment, UserProfile } from '../../shared/types/index';

interface DeveloperCommunityProps {
  discussions: CommunityDiscussion[];
  groups: CommunityGroup[];
  currentUser: UserProfile;
  onSaveDiscussion: (discussion: CommunityDiscussion) => void;
}

export const DeveloperCommunity: React.FC<DeveloperCommunityProps> = ({
  discussions,
  groups,
  currentUser,
  onSaveDiscussion
}) => {
  const [selectedDiscussionId, setSelectedDiscussionId] = useState<string>(discussions[0]?.id || '');
  const activeDiscussion = discussions.find((d) => d.id === selectedDiscussionId) || discussions[0];

  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [newCommentText, setNewCommentText] = useState('');

  const [showNewModal, setShowNewModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<'q_and_a' | 'architecture' | 'ai_prompts' | 'showcase'>('q_and_a');
  const [newContent, setNewContent] = useState('');
  const [newSnippetCode, setNewSnippetCode] = useState('');
  const [newTags, setNewTags] = useState('n8n, webhooks');

  const handleUpvoteDiscussion = (discussionId: string) => {
    const disc = discussions.find((d) => d.id === discussionId);
    if (!disc) return;
    onSaveDiscussion({
      ...disc,
      upvotes: disc.upvotes + 1
    });
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim() || !activeDiscussion) return;

    const comment: CommunityComment = {
      id: `comm_${Date.now()}`,
      author: currentUser,
      content: newCommentText.trim(),
      createdAt: new Date().toISOString(),
      upvotes: 0,
      isSolution: false
    };

    onSaveDiscussion({
      ...activeDiscussion,
      answersCount: activeDiscussion.answersCount + 1,
      comments: [...activeDiscussion.comments, comment]
    });
    setNewCommentText('');
  };

  const handleMarkAccepted = (commentId: string) => {
    if (!activeDiscussion) return;
    const updatedComments = activeDiscussion.comments.map((c) => ({
      ...c,
      isSolution: c.id === commentId ? !c.isSolution : false
    }));

    onSaveDiscussion({
      ...activeDiscussion,
      hasAcceptedSolution: updatedComments.some((c) => c.isSolution),
      comments: updatedComments
    });
  };

  const handleCreateDiscussion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;

    const disc: CommunityDiscussion = {
      id: `disc_${Date.now()}`,
      title: newTitle.trim(),
      category: newCategory,
      author: currentUser,
      content: newContent.trim(),
      codeSnippet: newSnippetCode.trim()
        ? { language: 'json', code: newSnippetCode.trim() }
        : undefined,
      tags: newTags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean),
      upvotes: 1,
      answersCount: 0,
      hasAcceptedSolution: false,
      createdAt: new Date().toISOString(),
      comments: []
    };

    onSaveDiscussion(disc);
    setSelectedDiscussionId(disc.id);
    setShowNewModal(false);
    setNewTitle('');
    setNewContent('');
    setNewSnippetCode('');
  };

  const filteredDiscussions = discussions.filter((d) => {
    const matchesCat = activeCategory === 'all' || d.category === activeCategory;
    const matchesSearch =
      d.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.content.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const categoryLabels: Record<string, string> = {
    all: 'All Discussions',
    q_and_a: 'Questions & Answers',
    architecture: 'Architecture & Design',
    showcase: 'Showcase & Demos'
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Community Header & Action Bar */}
      <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 shadow-xs transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight">
                Developer Community & Discussions
              </h2>
              <span className="text-[11px] font-semibold text-[#3d523c] dark:text-[#7da575] bg-[#edf3ec] dark:bg-[#202d1f] px-2.5 py-0.5 rounded-full">
                Peer Support
              </span>
            </div>
            <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-1 max-w-xl leading-relaxed">
              Ask questions, troubleshoot automation workflows, share architectures, and find verified solutions from the community.
            </p>
          </div>

          <button
            onClick={() => setShowNewModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#7a1c30] hover:bg-[#8c223a] text-white font-semibold text-xs rounded-xl transition-all shadow-xs shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Start a Discussion</span>
          </button>
        </div>
      </div>

      {/* Main Split: Discussions & Thread Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 5 Cols: Search & Discussion List */}
        <div className="lg:col-span-5 space-y-3">
          {/* Search Box */}
          <div className="flex items-center gap-2.5 bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl px-3 py-2 focus-within:border-[#3d523c] dark:focus-within:border-[#5b8753] transition-colors shadow-xs">
            <Search className="w-4 h-4 text-[#7d8778] dark:text-[#889885]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search discussions by topic or keyword..."
              className="w-full bg-transparent text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none placeholder:text-[#889384] dark:placeholder:text-[#6a7967]"
            />
          </div>

          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(['all', 'q_and_a', 'architecture', 'showcase'] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  activeCategory === cat
                    ? 'bg-[#3d523c] text-white shadow-xs'
                    : 'bg-[#faf7f2] dark:bg-[#141b14] text-[#4d574a] dark:text-[#c7d5c4] hover:bg-[#ede7dd] dark:hover:bg-[#202b20] border border-[#eadecf] dark:border-[#243023]'
                }`}
              >
                {categoryLabels[cat] || cat}
              </button>
            ))}
          </div>

          {/* Discussion Cards */}
          <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
            {filteredDiscussions.length === 0 ? (
              <div className="p-8 text-center bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl">
                <p className="text-xs text-[#7d8778] dark:text-[#889885]">No discussions found matching your search.</p>
              </div>
            ) : (
              filteredDiscussions.map((disc) => (
                <div
                  key={disc.id}
                  onClick={() => setSelectedDiscussionId(disc.id)}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                    selectedDiscussionId === disc.id
                      ? 'bg-[#fbf3f5] dark:bg-[#29171d] border-[#d89ba9] dark:border-[#692938] shadow-xs'
                      : 'bg-white dark:bg-[#1a221a] border-[#e7dfd5] dark:border-[#2b382a] hover:border-[#c9beb0] dark:hover:border-[#384936]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] line-clamp-2 leading-snug">
                      {disc.title}
                    </h4>
                    {disc.hasAcceptedSolution && (
                      <span
                        title="Verified Solution"
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#3d523c] dark:text-[#7da575] bg-[#edf3ec] dark:bg-[#202d1f] px-2 py-0.5 rounded-full shrink-0"
                      >
                        <CheckCircle className="w-3 h-3" />
                        <span>Resolved</span>
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897] line-clamp-2 mt-1.5 leading-relaxed">
                    {disc.content}
                  </p>

                  <div className="flex items-center gap-2.5 text-[11px] text-[#7d8778] dark:text-[#889885] mt-3 pt-2.5 border-t border-[#ece6dc] dark:border-[#263325]">
                    <span className="flex items-center gap-1 text-[#7a1c30] dark:text-[#f092a8] font-semibold">
                      <ThumbsUp className="w-3 h-3" />
                      <span>{disc.upvotes}</span>
                    </span>
                    <span>•</span>
                    <span>{disc.answersCount} {disc.answersCount === 1 ? 'reply' : 'replies'}</span>
                    <span>•</span>
                    <span className="truncate">{disc.author.name}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Center 7 Cols: Selected Discussion & Answers */}
        <div className="lg:col-span-7 space-y-4">
          {activeDiscussion ? (
            <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-6 space-y-5 shadow-xs transition-colors">
              {/* Question Header */}
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-base font-bold text-[#191c18] dark:text-[#f0f5ef] leading-snug">
                    {activeDiscussion.title}
                  </h3>
                  <button
                    onClick={() => handleUpvoteDiscussion(activeDiscussion.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#faf7f2] dark:bg-[#202b20] hover:bg-[#f3eee5] dark:hover:bg-[#283628] text-[#7a1c30] dark:text-[#f092a8] border border-[#eadecf] dark:border-[#2d3b2c] text-xs font-semibold rounded-xl shrink-0 transition-colors"
                  >
                    <ThumbsUp className="w-3.5 h-3.5 text-[#7a1c30] dark:text-[#f092a8]" />
                    <span>Upvote ({activeDiscussion.upvotes})</span>
                  </button>
                </div>

                <div className="flex items-center gap-2.5 text-xs text-[#7d8778] dark:text-[#889885]">
                  <div className="flex items-center gap-1.5">
                    <img
                      src={activeDiscussion.author.avatar}
                      alt={activeDiscussion.author.name}
                      className="w-5 h-5 rounded-full object-cover"
                    />
                    <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">
                      {activeDiscussion.author.name}
                    </span>
                  </div>
                  <span>•</span>
                  <span>{new Date(activeDiscussion.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                  <span>•</span>
                  <span className="capitalize">{activeDiscussion.category.replace('_', ' ')}</span>
                </div>
              </div>

              {/* Main Body Description */}
              <div className="text-xs text-[#384335] dark:text-[#d3ddd0] leading-relaxed whitespace-pre-line border-t border-[#ece6dc] dark:border-[#263325] pt-4">
                {activeDiscussion.content}
              </div>

              {/* Accompanying Code / Snippet */}
              {activeDiscussion.codeSnippet && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-[#7d8778] dark:text-[#889885] flex items-center gap-1.5">
                    <Code2 className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575]" />
                    <span>Code Snippet & Configuration</span>
                  </span>
                  <pre className="bg-[#191c18] dark:bg-[#121712] text-[#e5ece3] border border-[#2b382a] rounded-xl p-3.5 text-xs overflow-x-auto font-mono">
                    {activeDiscussion.codeSnippet.code}
                  </pre>
                </div>
              )}

              {/* Replies & Answers Section */}
              <div className="space-y-4 pt-4 border-t border-[#ece6dc] dark:border-[#263325]">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">
                    Replies & Solutions ({activeDiscussion.comments.length})
                  </h4>
                  {activeDiscussion.hasAcceptedSolution && (
                    <span className="text-[11px] font-semibold text-[#3d523c] dark:text-[#7da575] flex items-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5" /> Has Verified Solution
                    </span>
                  )}
                </div>

                <div className="space-y-3">
                  {activeDiscussion.comments.length === 0 ? (
                    <div className="p-4 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#222d21] text-xs text-[#7d8778] dark:text-[#889885] text-center">
                      No replies yet. Be the first to share an answer or insight!
                    </div>
                  ) : (
                    activeDiscussion.comments.map((comment) => (
                      <div
                        key={comment.id}
                        className={`p-4 rounded-xl border text-xs space-y-2 transition-colors ${
                          comment.isSolution
                            ? 'bg-[#edf3ec] dark:bg-[#1c291c] border-[#b8d4b3] dark:border-[#334d32]'
                            : 'bg-[#faf7f2] dark:bg-[#141b14] border-[#eadecf] dark:border-[#222d21]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <img
                              src={comment.author.avatar}
                              alt={comment.author.name}
                              className="w-5 h-5 rounded-full object-cover"
                            />
                            <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">
                              {comment.author.name}
                            </span>
                            <span className="text-[11px] text-[#7d8778] dark:text-[#889885]">
                              {comment.author.role}
                            </span>
                          </div>

                          {comment.isSolution && (
                            <span className="flex items-center gap-1 text-[11px] font-semibold text-[#3d523c] dark:text-[#7da575] bg-[#edf3ec] dark:bg-[#202d1f] px-2 py-0.5 rounded-full border border-[#cdddc9] dark:border-[#384936]">
                              <CheckCircle className="w-3.5 h-3.5" />
                              <span>Verified Solution</span>
                            </span>
                          )}
                        </div>

                        <p className="text-[#384335] dark:text-[#d3ddd0] leading-relaxed">
                          {comment.content}
                        </p>

                        <div className="flex items-center justify-between pt-1.5 text-[11px] text-[#7d8778] dark:text-[#889885]">
                          <span>
                            {new Date(comment.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          <button
                            onClick={() => handleMarkAccepted(comment.id)}
                            className="font-semibold text-[#7a1c30] dark:text-[#f092a8] hover:underline"
                          >
                            {comment.isSolution ? 'Remove Solution Tag' : 'Mark as Verified Solution'}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Reply Form */}
                <form onSubmit={handleAddComment} className="space-y-2.5 pt-3">
                  <label className="text-xs font-semibold text-[#191c18] dark:text-[#f0f5ef] block">
                    Post an Answer or Insight
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={newCommentText}
                    onChange={(e) => setNewCommentText(e.target.value)}
                    placeholder="Write a clear answer or troubleshooting tip to help resolve this..."
                    className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#e2d8cb] dark:border-[#263325] rounded-xl p-3 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c] dark:focus:border-[#5b8753]"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="px-4 py-2 bg-[#3d523c] hover:bg-[#466c40] text-white font-semibold text-xs rounded-xl transition-colors shadow-xs"
                    >
                      Post Answer
                    </button>
                  </div>
                </form>
              </div>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center p-6 border border-dashed border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl text-[#7d8778] dark:text-[#889885] bg-white dark:bg-[#1a221a]">
              <p className="text-xs">Select a discussion on the left to read responses or post an answer.</p>
            </div>
          )}
        </div>
      </div>

      {/* New Discussion Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-[#191c18] dark:text-[#f0f5ef]">
              Start a New Discussion
            </h3>

            <form onSubmit={handleCreateDiscussion} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897]">
                  Discussion Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. How to prevent n8n webhook memory leak under sustained load?"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#e2d8cb] dark:border-[#263325] rounded-xl px-3.5 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897]">
                  Category
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as any)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#e2d8cb] dark:border-[#263325] rounded-xl px-3.5 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                >
                  <option value="q_and_a">Questions & Answers</option>
                  <option value="architecture">Architecture & Design</option>
                  <option value="ai_prompts">AI Prompts & Agents</option>
                  <option value="showcase">Showcase & Demos</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897]">
                  Description & Context
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="Describe what you are building, the error you encountered, or the question you have..."
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#e2d8cb] dark:border-[#263325] rounded-xl p-3 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897]">
                  Code or Configuration Snippet (optional)
                </label>
                <textarea
                  rows={3}
                  placeholder="// Paste relevant JSON, SQL, or JavaScript snippet here..."
                  value={newSnippetCode}
                  onChange={(e) => setNewSnippetCode(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#e2d8cb] dark:border-[#263325] rounded-xl p-3 text-xs text-[#191c18] dark:text-[#f0f5ef] font-mono focus:outline-none focus:border-[#3d523c]"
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
                  Post Discussion
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
