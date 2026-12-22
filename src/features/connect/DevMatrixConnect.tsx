import React, { useState } from 'react';
import {
  MessageSquare,
  Search,
  Plus,
  Send,
  Smile,
  Paperclip,
  Code2,
  Users,
  Hash,
  FolderTree,
  MoreVertical,
  Check,
  CheckCheck,
  Phone,
  Video,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Pin,
  AtSign,
  ArrowLeft
} from 'lucide-react';
import { ConnectConversation, ChatMessage, UserProfile, ProjectWorkspace } from '../../shared/types/index';

interface DevMatrixConnectProps {
  currentUser: UserProfile | null;
  activeWorkspace: ProjectWorkspace;
  onSendMessage?: (conversationId: string, text: string, codeSnippet?: { language: string; code: string }) => void;
}

export const DevMatrixConnect: React.FC<DevMatrixConnectProps> = ({
  currentUser,
  activeWorkspace,
  onSendMessage
}) => {
  // Category tabs: Channels, Direct Messages, Project Chat
  const [activeTab, setActiveTab] = useState<'channels' | 'direct' | 'project'>('channels');
  const [searchQuery, setSearchQuery] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [snippetLanguage, setSnippetLanguage] = useState('typescript');
  const [snippetCode, setSnippetCode] = useState('');
  const [showSnippetModal, setShowSnippetModal] = useState(false);
  const [showInfoDrawer, setShowInfoDrawer] = useState(false);
  const [mobileShowChat, setMobileShowChat] = useState(false);

  // Initial Conversations & Channels
  const [conversations, setConversations] = useState<ConnectConversation[]>([
    // Public Channels
    {
      id: 'chan_general',
      type: 'channel',
      title: 'General Developers',
      description: 'Open discussion on developer life, industry trends, and setup stacks.',
      channelCategory: 'general',
      unreadCount: 0,
      createdAt: '2026-01-10',
      participants: [
        { userId: 'usr_1', name: 'Elena Rostova', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80', role: 'Fullstack Dev', status: 'online' },
        { userId: 'usr_2', name: 'Marcus Chen', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80', role: 'AI Architect', status: 'online' },
        { userId: 'usr_3', name: 'Sophia Taylor', avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80', role: 'DevOps Lead', status: 'away' }
      ],
      lastMessage: {
        text: 'Anyone experimented with the new low-latency Gemini 3.8 stream endpoints?',
        senderName: 'Marcus Chen',
        timestamp: '10:42 AM'
      }
    },
    {
      id: 'chan_ai',
      type: 'channel',
      title: 'AI & Automation',
      description: 'n8n workflow pipelines, autonomous agent architectures, and LLM integrations.',
      channelCategory: 'ai_automation',
      unreadCount: 2,
      createdAt: '2026-01-12',
      participants: [
        { userId: 'usr_2', name: 'Marcus Chen', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80', role: 'AI Architect', status: 'online' },
        { userId: 'usr_4', name: 'Liam Patel', avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80', role: 'Automation Specialist', status: 'online' }
      ],
      lastMessage: {
        text: 'Sanitized the webhook template for Stripe subscriptions. Safe to deploy!',
        senderName: 'Liam Patel',
        timestamp: '09:15 AM'
      }
    },
    {
      id: 'chan_web',
      type: 'channel',
      title: 'Web Development',
      description: 'React, TypeScript, Tailwind CSS, Vite, and frontend engineering.',
      channelCategory: 'web_dev',
      unreadCount: 0,
      createdAt: '2026-01-14',
      participants: [
        { userId: 'usr_1', name: 'Elena Rostova', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80', role: 'Fullstack Dev', status: 'online' }
      ]
    },
    {
      id: 'chan_creative',
      type: 'channel',
      title: 'Photography & Creative Technology',
      description: 'Visual UI design, generative media, 3D canvases, and creative coding.',
      channelCategory: 'creative_tech',
      unreadCount: 1,
      createdAt: '2026-01-18',
      participants: []
    },
    {
      id: 'chan_career',
      type: 'channel',
      title: 'Career & Opportunities',
      description: 'Contract gigs, open-source sponsorships, and engineering opportunities.',
      channelCategory: 'career',
      unreadCount: 0,
      createdAt: '2026-01-20',
      participants: []
    },
    {
      id: 'chan_help',
      type: 'channel',
      title: 'Help & Questions',
      description: 'Quick peer troubleshooting, API debugging, and setup assistance.',
      channelCategory: 'help',
      unreadCount: 0,
      createdAt: '2026-01-22',
      participants: []
    },

    // Direct Messages
    {
      id: 'dm_marcus',
      type: 'direct',
      title: 'Marcus Chen',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
      unreadCount: 1,
      createdAt: '2026-02-01',
      participants: [
        { userId: 'usr_2', name: 'Marcus Chen', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80', role: 'AI Architect', status: 'online' }
      ],
      lastMessage: {
        text: 'The PBKDF2 salt derivation in the vault looks airtight. Good job!',
        senderName: 'Marcus Chen',
        timestamp: 'Yesterday'
      }
    },
    {
      id: 'dm_elena',
      type: 'direct',
      title: 'Elena Rostova',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
      unreadCount: 0,
      createdAt: '2026-02-05',
      participants: [
        { userId: 'usr_1', name: 'Elena Rostova', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80', role: 'Fullstack Dev', status: 'online' }
      ],
      lastMessage: {
        text: 'Shared the new webhook payload test format in our team library.',
        senderName: 'Elena Rostova',
        timestamp: 'Feb 1'
      }
    },

    // Project Workspace Conversation
    {
      id: 'proj_current',
      type: 'project',
      title: `${activeWorkspace.name} Team Chat`,
      description: `Collaborative channel for members of workspace "${activeWorkspace.name}".`,
      workspaceId: activeWorkspace.id,
      unreadCount: 0,
      createdAt: '2026-02-10',
      participants: activeWorkspace.members.map((m) => ({
        userId: m.userId,
        name: m.name,
        avatar: m.avatar,
        role: m.role,
        status: 'online' as const
      })),
      lastMessage: {
        text: 'Deploying the staging cluster endpoints tonight at 8 PM UTC.',
        senderName: 'Alex Rivera',
        timestamp: '11:15 AM'
      }
    }
  ]);

  const [activeConversationId, setActiveConversationId] = useState<string>('chan_general');
  const activeConversation = conversations.find((c) => c.id === activeConversationId) || conversations[0];

  // Messages State per conversation
  const [messages, setMessages] = useState<Record<string, ChatMessage[]>>({
    chan_general: [
      {
        id: 'msg_1',
        conversationId: 'chan_general',
        senderId: 'usr_2',
        senderName: 'Marcus Chen',
        senderAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
        text: 'Hey team! Welcome to the new DevMatrix Connect communication space. We now have dedicated discussion channels right next to our code and automation tools.',
        timestamp: '10:30 AM',
        read: true,
        reactions: { '👍': ['usr_1', 'usr_curr'], '🚀': ['usr_1'] }
      },
      {
        id: 'msg_2',
        conversationId: 'chan_general',
        senderId: 'usr_1',
        senderName: 'Elena Rostova',
        senderAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
        text: 'Love how clean and focused the new workspace feels—especially having direct access to our encrypted vault keys and shared n8n workflows.',
        timestamp: '10:38 AM',
        read: true
      },
      {
        id: 'msg_3',
        conversationId: 'chan_general',
        senderId: 'usr_2',
        senderName: 'Marcus Chen',
        senderAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
        text: 'Anyone experimented with the new low-latency Gemini 3.8 stream endpoints? Here is the connection snippet I am using:',
        timestamp: '10:42 AM',
        read: true,
        codeSnippet: {
          language: 'typescript',
          code: `import { GoogleGenAI } from '@google/genai';\n\nconst ai = new GoogleGenAI();\nconst response = await ai.models.generateContent({\n  model: 'gemini-3.8-flash',\n  contents: 'Summarize webhook failure RB-402'\n});`
        }
      }
    ],
    chan_ai: [
      {
        id: 'msg_ai_1',
        conversationId: 'chan_ai',
        senderId: 'usr_4',
        senderName: 'Liam Patel',
        senderAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
        text: 'Sanitized the webhook template for Stripe subscriptions. Safe to deploy! All secret tokens were scrubbed before saving into the marketplace.',
        timestamp: '09:15 AM',
        read: true
      }
    ],
    dm_marcus: [
      {
        id: 'msg_dm_1',
        conversationId: 'dm_marcus',
        senderId: 'usr_2',
        senderName: 'Marcus Chen',
        senderAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
        text: 'The PBKDF2 salt derivation in the vault looks airtight. Good job!',
        timestamp: 'Yesterday',
        read: true
      }
    ],
    proj_current: [
      {
        id: 'msg_proj_1',
        conversationId: 'proj_current',
        senderId: 'usr_curr',
        senderName: currentUser?.name || 'Alex Rivera',
        senderAvatar: currentUser?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
        text: 'Deploying the staging cluster endpoints tonight at 8 PM UTC. Please ensure all private credentials are bound in the vault.',
        timestamp: '11:15 AM',
        read: true
      }
    ]
  });

  const handleSend = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!messageInput.trim() && !snippetCode.trim()) return;

    const newMsg: ChatMessage = {
      id: `msg_${Date.now()}`,
      conversationId: activeConversation.id,
      senderId: currentUser?.id || 'usr_curr',
      senderName: currentUser?.name || 'Alex Rivera',
      senderAvatar: currentUser?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
      text: messageInput.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      read: true,
      codeSnippet: snippetCode.trim()
        ? { language: snippetLanguage, code: snippetCode.trim() }
        : undefined
    };

    setMessages((prev) => ({
      ...prev,
      [activeConversation.id]: [...(prev[activeConversation.id] || []), newMsg]
    }));

    // Update conversation lastMessage
    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? {
              ...c,
              unreadCount: 0,
              lastMessage: {
                text: newMsg.text || 'Shared a code snippet',
                senderName: newMsg.senderName,
                timestamp: newMsg.timestamp
              }
            }
          : c
      )
    );

    if (onSendMessage) {
      onSendMessage(activeConversation.id, messageInput.trim(), newMsg.codeSnippet);
    }

    setMessageInput('');
    setSnippetCode('');
    setShowSnippetModal(false);
  };

  const handleAddReaction = (messageId: string, emoji: string) => {
    const userId = currentUser?.id || 'usr_curr';
    setMessages((prev) => {
      const convMsgs = prev[activeConversation.id] || [];
      const updated = convMsgs.map((m) => {
        if (m.id !== messageId) return m;
        const currentReactions = m.reactions || {};
        const usersForEmoji = currentReactions[emoji] || [];
        const hasReacted = usersForEmoji.includes(userId);
        const updatedUsers = hasReacted
          ? usersForEmoji.filter((u) => u !== userId)
          : [...usersForEmoji, userId];

        return {
          ...m,
          reactions: {
            ...currentReactions,
            [emoji]: updatedUsers
          }
        };
      });
      return { ...prev, [activeConversation.id]: updated };
    });
  };

  const filteredConversations = conversations.filter((c) => {
    const matchesTab =
      activeTab === 'channels'
        ? c.type === 'channel'
        : activeTab === 'direct'
        ? c.type === 'direct'
        : c.type === 'project';
    const matchesSearch =
      c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.description && c.description.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesTab && matchesSearch;
  });

  const activeMessages = messages[activeConversation?.id] || [];

  return (
    <div className="space-y-4 font-sans">
      {/* Top Banner & Hub Header */}
      <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 shadow-xs transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#edf3ec] dark:bg-[#202d1f] border border-[#cdddc9] dark:border-[#384936] text-[#3d523c] dark:text-[#7da575] flex items-center justify-center shadow-xs">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight">
                  Arvify Connect
                </h2>
                <span className="text-[11px] font-semibold text-[#3d523c] dark:text-[#7da575] bg-[#edf3ec] dark:bg-[#202d1f] px-2.5 py-0.5 rounded-full">
                  Real-time Messaging & Channels
                </span>
              </div>
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-0.5 leading-relaxed">
                Direct messages, interest-based engineering channels, and active workspace collaboration.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-[#3d523c] dark:text-[#7da575] bg-[#edf3ec] dark:bg-[#202d1f] border border-[#cdddc9] dark:border-[#384936] px-3 py-1.5 rounded-xl">
              <span className="w-2 h-2 rounded-full bg-[#3d523c] dark:bg-[#7da575] animate-pulse" />
              <span>Online Status: Active</span>
            </span>
          </div>
        </div>
      </div>

      {/* Main Split Layout: Sidebar + Chat Area */}
      <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-3xl overflow-hidden shadow-xs grid grid-cols-1 lg:grid-cols-12 h-[680px]">
        {/* Left Column: Conversations Sidebar (4 cols) */}
        <div
          className={`lg:col-span-4 border-r border-[#e7dfd5] dark:border-[#2b382a] flex flex-col bg-[#faf8f5] dark:bg-[#161c16] h-full ${
            mobileShowChat ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Search Bar */}
          <div className="p-3.5 border-b border-[#e7dfd5] dark:border-[#2b382a]">
            <div className="flex items-center gap-2 bg-white dark:bg-[#1a221a] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 focus-within:border-[#3d523c] transition-colors">
              <Search className="w-4 h-4 text-[#7d8778] dark:text-[#889885]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search messages, channels, or people..."
                className="w-full bg-transparent text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none placeholder:text-[#889384] dark:placeholder:text-[#6a7967]"
              />
            </div>
          </div>

          {/* Categorized Tabs: Channels, Direct Messages, Project Workspace */}
          <div className="flex items-center p-2 bg-[#f4f0e8] dark:bg-[#141b14] border-b border-[#e7dfd5] dark:border-[#2b382a] gap-1">
            <button
              onClick={() => setActiveTab('channels')}
              className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                activeTab === 'channels'
                  ? 'bg-[#3d523c] text-white shadow-xs'
                  : 'text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white'
              }`}
            >
              <Hash className="w-3.5 h-3.5" />
              <span>Channels</span>
            </button>

            <button
              onClick={() => setActiveTab('direct')}
              className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                activeTab === 'direct'
                  ? 'bg-[#3d523c] text-white shadow-xs'
                  : 'text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Direct ({conversations.filter((c) => c.type === 'direct').length})</span>
            </button>

            <button
              onClick={() => setActiveTab('project')}
              className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                activeTab === 'project'
                  ? 'bg-[#3d523c] text-white shadow-xs'
                  : 'text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white'
              }`}
            >
              <FolderTree className="w-3.5 h-3.5" />
              <span>Autoship</span>
            </button>
          </div>

          {/* Conversation List */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {filteredConversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#7d8778] dark:text-[#889885]">
                No conversations found matching current search.
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const isSelected = activeConversation?.id === conv.id;

                return (
                  <button
                    key={conv.id}
                    onClick={() => {
                      setActiveConversationId(conv.id);
                      setMobileShowChat(true);
                    }}
                    className={`w-full text-left p-3 rounded-2xl transition-all flex items-start gap-3 ${
                      isSelected
                        ? 'bg-[#edf3ec] dark:bg-[#202d1f] border border-[#cdddc9] dark:border-[#384936] shadow-xs'
                        : 'hover:bg-white dark:hover:bg-[#1a221a] border border-transparent'
                    }`}
                  >
                    {/* Avatar / Icon */}
                    <div className="relative shrink-0">
                      {conv.type === 'direct' ? (
                        <img
                          src={conv.avatar}
                          alt={conv.title}
                          className="w-10 h-10 rounded-full object-cover ring-2 ring-[#3d523c]/20"
                        />
                      ) : conv.type === 'channel' ? (
                        <div className="w-10 h-10 rounded-2xl bg-[#faf7f2] dark:bg-[#1a221a] border border-[#eadecf] dark:border-[#2b382a] flex items-center justify-center text-[#3d523c] dark:text-[#7da575]">
                          <Hash className="w-5 h-5" />
                        </div>
                      ) : (
                        <div className="w-10 h-10 rounded-2xl bg-[#fbf3f5] dark:bg-[#29171d] border border-[#e2b0bc] dark:border-[#5f2937] flex items-center justify-center text-[#7a1c30] dark:text-[#f092a8]">
                          <FolderTree className="w-5 h-5" />
                        </div>
                      )}
                      {conv.type === 'direct' && (
                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#3d523c] ring-2 ring-white dark:ring-[#161c16]" />
                      )}
                    </div>

                    {/* Content preview */}
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] truncate">
                          {conv.title}
                        </h4>
                        {conv.lastMessage && (
                          <span className="text-[10px] text-[#7d8778] dark:text-[#889885] shrink-0 ml-1">
                            {conv.lastMessage.timestamp}
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897] truncate">
                        {conv.lastMessage
                          ? `${conv.lastMessage.senderName}: ${conv.lastMessage.text}`
                          : conv.description || 'No messages yet'}
                      </p>
                    </div>

                    {conv.unreadCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#7a1c30] text-white text-[10px] font-bold shrink-0">
                        {conv.unreadCount}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Active Conversation (8 cols) */}
        <div
          className={`lg:col-span-8 flex flex-col bg-white dark:bg-[#1a221a] h-full ${
            mobileShowChat ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {activeConversation ? (
            <>
              {/* Chat Header Bar */}
              <div className="p-4 border-b border-[#e7dfd5] dark:border-[#2b382a] flex items-center justify-between bg-[#faf8f5]/60 dark:bg-[#161c16]/50">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setMobileShowChat(false)}
                    className="lg:hidden p-1.5 rounded-lg text-[#5e6659] hover:bg-[#ede7dd]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>

                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                        {activeConversation.type === 'channel' ? `# ${activeConversation.title}` : activeConversation.title}
                      </h3>
                      <span className="text-[10px] font-semibold text-[#3d523c] dark:text-[#7da575] bg-[#edf3ec] dark:bg-[#202d1f] px-2 py-0.5 rounded-full capitalize">
                        {activeConversation.type}
                      </span>
                    </div>
                    {activeConversation.description && (
                      <p className="text-xs text-[#7d8778] dark:text-[#889885] truncate max-w-md mt-0.5">
                        {activeConversation.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setShowInfoDrawer(!showInfoDrawer)}
                    className="p-2 rounded-xl text-[#5e6659] dark:text-[#9aa897] hover:bg-[#ede7dd] dark:hover:bg-[#243024] transition-colors"
                    title="View Channel Info"
                  >
                    <Users className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Message Feed Area */}
              <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#faf8f5]/40 dark:bg-[#151c15]/40">
                {activeMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-8 space-y-2 text-[#7d8778] dark:text-[#889885]">
                    <MessageSquare className="w-10 h-10 opacity-40 text-[#3d523c]" />
                    <p className="text-xs font-semibold">Start the conversation in {activeConversation.title}!</p>
                    <p className="text-[11px] max-w-xs">Send a greeting, ask an architecture question, or share a workflow snippet.</p>
                  </div>
                ) : (
                  activeMessages.map((msg) => {
                    const isMe = msg.senderId === (currentUser?.id || 'usr_curr');

                    return (
                      <div
                        key={msg.id}
                        className={`flex items-start gap-3 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}
                      >
                        <img
                          src={msg.senderAvatar}
                          alt={msg.senderName}
                          className="w-8 h-8 rounded-full object-cover shrink-0 mt-0.5 ring-2 ring-[#3d523c]/20"
                        />

                        <div className={`space-y-1.5 max-w-[80%] ${isMe ? 'items-end' : 'items-start'}`}>
                          <div className={`flex items-center gap-2 text-[11px] ${isMe ? 'justify-end' : 'justify-start'}`}>
                            <span className="font-bold text-[#191c18] dark:text-[#f0f5ef]">
                              {isMe ? 'You' : msg.senderName}
                            </span>
                            <span className="text-[#889885]">{msg.timestamp}</span>
                          </div>

                          <div
                            className={`p-3.5 rounded-2xl text-xs leading-relaxed ${
                              isMe
                                ? 'bg-[#3d523c] text-white rounded-tr-xs shadow-xs'
                                : 'bg-white dark:bg-[#202b20] text-[#191c18] dark:text-[#f0f5ef] border border-[#e7dfd5] dark:border-[#2b382a] rounded-tl-xs shadow-xs'
                            }`}
                          >
                            <p className="whitespace-pre-line">{msg.text}</p>

                            {/* Code Snippet Attachment */}
                            {msg.codeSnippet && (
                              <div className="mt-2.5 pt-2 border-t border-white/20 dark:border-white/10 space-y-1">
                                <span className="text-[10px] font-mono opacity-80 uppercase block">
                                  {msg.codeSnippet.language} snippet
                                </span>
                                <pre className="bg-[#121712] text-[#e5ece3] p-3 rounded-xl font-mono text-[11px] overflow-x-auto">
                                  {msg.codeSnippet.code}
                                </pre>
                              </div>
                            )}
                          </div>

                          {/* Emoji Reactions & Reply Bar */}
                          <div className="flex items-center gap-1.5 pt-0.5">
                            {['👍', '🚀', '❤️', '💡'].map((emoji) => {
                              const reactionUsers = msg.reactions?.[emoji] || [];
                              const hasReacted = reactionUsers.includes(currentUser?.id || 'usr_curr');

                              return (
                                <button
                                  key={emoji}
                                  onClick={() => handleAddReaction(msg.id, emoji)}
                                  className={`px-2 py-0.5 rounded-full text-[11px] flex items-center gap-1 transition-all ${
                                    hasReacted
                                      ? 'bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] border border-[#cdddc9] dark:border-[#384936] font-bold'
                                      : 'bg-[#faf7f2] dark:bg-[#182018] text-[#7d8778] dark:text-[#889885] border border-[#eadecf] dark:border-[#263325] hover:border-[#3d523c]'
                                  }`}
                                >
                                  <span>{emoji}</span>
                                  {reactionUsers.length > 0 && <span>{reactionUsers.length}</span>}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Message Composer */}
              <div className="p-4 border-t border-[#e7dfd5] dark:border-[#2b382a] bg-white dark:bg-[#1a221a]">
                <form onSubmit={handleSend} className="space-y-2">
                  {snippetCode && (
                    <div className="p-2.5 bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#263325] rounded-xl flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <Code2 className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />
                        <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">
                          Attached {snippetLanguage} code snippet
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSnippetCode('')}
                        className="text-xs text-[#7a1c30] dark:text-[#f092a8] font-bold hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  )}

                  <div className="flex items-center gap-2 bg-[#faf8f5] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-2xl p-2 focus-within:border-[#3d523c] focus-within:ring-2 focus-within:ring-[#3d523c]/15 transition-all">
                    <button
                      type="button"
                      onClick={() => setShowSnippetModal(true)}
                      title="Share code snippet"
                      className="p-2 rounded-xl text-[#7d8778] hover:text-[#3d523c] dark:hover:text-[#7da575] hover:bg-[#ede7dd] dark:hover:bg-[#202b20] transition-colors"
                    >
                      <Code2 className="w-4 h-4" />
                    </button>

                    <input
                      type="text"
                      value={messageInput}
                      onChange={(e) => setMessageInput(e.target.value)}
                      placeholder={`Message ${activeConversation.title}...`}
                      className="flex-1 bg-transparent text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none placeholder:text-[#889384] dark:placeholder:text-[#6a7967] px-2"
                    />

                    <button
                      type="submit"
                      disabled={!messageInput.trim() && !snippetCode.trim()}
                      className="p-2.5 bg-[#3d523c] hover:bg-[#466c40] disabled:opacity-40 text-white rounded-xl transition-all shadow-xs shrink-0 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              </div>
            </>
          ) : (
            <div className="h-full flex items-center justify-center p-8 text-xs text-[#7d8778]">
              Select a channel or direct message from the sidebar.
            </div>
          )}
        </div>
      </div>

      {/* Code Snippet Modal */}
      {showSnippetModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#ece6dc] dark:border-[#263325]">
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />
                <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                  Share Code Snippet in {activeConversation?.title}
                </h3>
              </div>
              <button
                onClick={() => setShowSnippetModal(false)}
                className="text-xs text-[#7d8778] hover:text-[#191c18]"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">
                  Language
                </label>
                <select
                  value={snippetLanguage}
                  onChange={(e) => setSnippetLanguage(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef]"
                >
                  <option value="typescript">TypeScript</option>
                  <option value="javascript">JavaScript</option>
                  <option value="python">Python</option>
                  <option value="json">JSON</option>
                  <option value="sql">SQL</option>
                  <option value="bash">Bash / Shell</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">
                  Code
                </label>
                <textarea
                  rows={6}
                  value={snippetCode}
                  onChange={(e) => setSnippetCode(e.target.value)}
                  placeholder="// Paste your code here..."
                  className="w-full bg-[#121712] border border-[#2b382a] rounded-xl p-3 text-xs font-mono text-[#e5ece3] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSnippetModal(false)}
                  className="px-4 py-2 text-xs text-[#5e6659] dark:text-[#9aa897]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => setShowSnippetModal(false)}
                  className="px-4 py-2 bg-[#3d523c] hover:bg-[#466c40] text-white font-semibold rounded-xl shadow-xs"
                >
                  Attach to Message
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
