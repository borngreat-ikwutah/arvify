import React, { useState } from 'react';
import {
  LayoutDashboard,
  Activity,
  Workflow,
  Bot,
  Layers,
  Server,
  Play,
  Send,
  BookOpen,
  Code2,
  FileText,
  GraduationCap,
  Gamepad2,
  FolderTree,
  Lock,
  Unlock,
  MessageSquare,
  Users2,
  MessagesSquare,
  Sparkles,
  Briefcase,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Cpu,
  Coins,
  X
} from 'lucide-react';
import { AIAgent, N8nWorkflow, ProjectWorkspace, UserProfile } from '@/shared/types/index';
import { ArvifyMark } from '@/shared/brand/ArvifyLogo';
import { splitAgents, splitWorkflows, splitWorkspaces } from '@/shared/workItems';
import { EXAMPLE_WORKSPACES } from '@/shared/data/examples';

interface SidebarProps {
  activeSection: string;
  onSelectSection: (sectionKey: string) => void;
  workspaces: ProjectWorkspace[];
  workflows?: N8nWorkflow[];
  agents?: AIAgent[];
  activeWorkspace?: ProjectWorkspace;
  onSelectWorkspace: (ws: ProjectWorkspace) => void;
  currentUser: UserProfile | null;
  isVaultUnlocked: boolean;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  creditBalance?: number;
  isGuestMode?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  workspaces,
  workflows = [],
  agents = [],
  activeWorkspace,
  onSelectWorkspace,
  currentUser,
  isVaultUnlocked,
  isCollapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onCloseMobile,
  creditBalance = 0,
  isGuestMode = false
}) => {
  const { userWorkspaces } = splitWorkspaces(workspaces);
  const exampleWorkspaces = EXAMPLE_WORKSPACES;
  const { userWorkflows } = splitWorkflows(workflows);
  const { userAgents } = splitAgents(agents);

  const navigationGroups = [
    {
      group: 'HOME',
      items: [
        { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { key: 'explore', label: 'Marketplace', icon: Compass, badge: 'Hub' },
        { key: 'projects', label: 'Autoships', icon: FolderTree, count: userWorkspaces.length }
      ]
    },
    {
      group: 'BUILD',
      items: [
        { key: 'automation', label: 'Workflow Studio', icon: Workflow },
        { key: 'agents', label: 'Assistant Builder', icon: Bot }
      ]
    },
    {
      group: 'LIBRARY',
      items: [
        {
          key: 'saved',
          label: 'Saved',
          icon: Layers,
          count: userWorkflows.length + userAgents.length,
          matchKeys: ['saved', 'my_automations', 'workflows', 'my_agents']
        },
        { key: 'templates', label: 'Templates', icon: FileText }
      ]
    },
    {
      group: 'RUN',
      items: [
        { key: 'executions', label: 'Run History', icon: Play, isLive: true },
        { key: 'integrations', label: 'Connected Apps', icon: Server, badge: 'n8n' }
      ]
    },
    {
      group: 'ACCOUNT',
      items: [
        {
          key: 'credits',
          label: 'Credits',
          icon: Coins,
          count: isGuestMode ? '50 free' : creditBalance
        }
      ]
    }
  ];

  return (
    <>
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[1px] lg:hidden"
          aria-hidden="true"
        />
      )}
      <aside
        data-tour="sidebar-nav"
        className={`${
          isCollapsed ? 'lg:w-16 w-64' : 'w-64'
        } fixed inset-y-0 left-0 z-50 lg:sticky lg:top-0 lg:z-20 h-[100dvh] lg:h-screen bg-[#fbf9f6] dark:bg-[#131913] border-r border-[#e5dcd0] dark:border-[#243023] shadow-warm-lg lg:shadow-warm-sm flex flex-col shrink-0 select-none transition-all duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col h-full min-h-0 overflow-hidden">
          {/* Brand Zone - Arvify */}
          <div className="p-3 sm:p-3.5 border-b border-[#e7dfd5] dark:border-[#243023] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <ArvifyMark size="sm" variant="auto" framed />
              {(!isCollapsed || mobileOpen) && (
                <div className="truncate">
                  <span className="text-sm font-bold text-[#1c221b] dark:text-[#f0f5ef] tracking-tight block leading-tight">
                    Arvify
                  </span>
                  <span className="text-[10px] text-[#50584b] dark:text-[#a3b2a0] block truncate font-medium">
                    Simple AI Workflows
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1">
              {onCloseMobile && (
                <button
                  type="button"
                  onClick={onCloseMobile}
                  className="lg:hidden p-1.5 rounded-lg text-[#6d7768] hover:text-[#1c221b] dark:text-[#8a9987] dark:hover:text-white hover:bg-[#ece6dc] dark:hover:bg-[#202c1f] transition-colors"
                  aria-label="Close navigation menu"
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              {onToggleCollapse && (
                <button
                  onClick={onToggleCollapse}
                  className="hidden lg:inline-flex p-1 rounded-lg text-[#6d7768] hover:text-[#1c221b] dark:text-[#8a9987] dark:hover:text-white hover:bg-[#ece6dc] dark:hover:bg-[#202c1f] transition-colors"
                  title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                >
                  {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>
          </div>

          {/* Project Selector (Hidden if Collapsed on desktop) */}
          {(!isCollapsed || mobileOpen) && (
            <div className="p-2.5 border-b border-[#e7dfd5] dark:border-[#243023] bg-[#f5f1eb]/60 dark:bg-[#182018]/50 shrink-0">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#50584b] dark:text-[#a3b2a0] px-1 mb-1">
                <span>Active Autoship</span>
                <span className="text-[#3d523c] dark:text-[#86b37e] font-mono text-[9px] font-bold bg-[#e7eee6] dark:bg-[#202c1f] px-1.5 py-0.5 rounded">
                  {activeWorkspace?.environment?.toUpperCase() || 'DEV'}
                </span>
              </div>
              <div className="relative">
                <select
                  value={activeWorkspace?.id || ''}
                  onChange={(e) => {
                    const found = [...workspaces, ...EXAMPLE_WORKSPACES].find((w) => w.id === e.target.value);
                    if (found) onSelectWorkspace(found);
                  }}
                  className="w-full bg-white dark:bg-[#1c241c] border border-[#dcd4c8] dark:border-[#2d3a2c] hover:border-[#3d523c] dark:hover:border-[#5b8753] text-xs text-[#1c221b] dark:text-[#e5ece3] rounded-lg px-2.5 py-1.5 appearance-none focus:outline-none focus:ring-1 focus:ring-[#3d523c] cursor-pointer shadow-warm-sm transition-colors truncate"
                >
                  {!activeWorkspace && (
                    <option value="" disabled>
                      -- Select autoship or example --
                    </option>
                  )}
                  {userWorkspaces.length > 0 && (
                    <optgroup label="Your Work">
                      {userWorkspaces.map((w) => (
                        <option key={w.id} value={w.id} className="bg-white dark:bg-[#1c241c] text-[#1c221b] dark:text-[#e5ece3]">
                          {w.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {exampleWorkspaces.length > 0 && (
                    <optgroup label="Examples">
                      {exampleWorkspaces.map((w) => (
                        <option key={w.id} value={w.id} className="bg-white dark:bg-[#1c241c] text-[#1c221b] dark:text-[#e5ece3]">
                          {w.name} (Example)
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#6d7768] dark:text-[#9aa897] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          )}

          {/* Scrollable Middle Navigation List */}
          <nav className="p-2 space-y-3 overflow-y-auto flex-1 min-h-0 custom-scrollbar">
            {navigationGroups.map((grp) => (
              <div key={grp.group} className="space-y-0.5">
                {(!isCollapsed || mobileOpen) && (
                  <div className="text-[10px] uppercase font-bold text-[#677264] dark:text-[#8fa08d] px-2.5 py-0.5 tracking-wider">
                    {grp.group}
                  </div>
                )}

                {grp.items.map((item: any) => {
                  const Icon = item.icon;
                  const isActive = item.matchKeys
                    ? item.matchKeys.includes(activeSection)
                    : activeSection === item.key;

                  return (
                    <button
                      key={item.key}
                      onClick={() => {
                        onSelectSection(item.key);
                        onCloseMobile?.();
                      }}
                      title={isCollapsed ? `${item.label}` : undefined}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all ${
                        isActive
                          ? 'bg-[#3d523c] text-white shadow-olive-cta font-semibold'
                          : 'text-[#323c30] dark:text-[#cdd7cb] hover:bg-[#ece6dc] dark:hover:bg-[#1d271d] hover:text-[#1c221b] dark:hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <Icon
                          className={`w-4 h-4 shrink-0 transition-colors ${
                            isActive
                              ? 'text-white'
                              : 'text-[#50584b] dark:text-[#96a694]'
                          }`}
                        />
                        {(!isCollapsed || mobileOpen) && <span className="truncate">{item.label}</span>}
                      </div>

                      {(!isCollapsed || mobileOpen) && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {item.isLive && (
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isActive ? 'bg-[#8be0cc]' : 'bg-[#1f7a67] dark:bg-[#38b296]'
                              }`}
                            />
                          )}

                          {item.badge && (
                            <span
                              className={`text-[9px] font-semibold px-1.5 py-0.5 rounded ${
                                isActive
                                  ? 'bg-white/20 text-white'
                                  : 'bg-[#eaf1e9] text-[#3d523c] dark:bg-[#202c1f] dark:text-[#86b37e]'
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}

                          {item.count !== null && item.count !== undefined && (
                            <span
                              className={`text-[9px] font-mono tabular-nums px-1.5 py-0.5 rounded-full ${
                                isActive
                                  ? 'bg-white/20 text-white'
                                  : 'bg-[#e8e2d8] dark:bg-[#253224] text-[#4d574a] dark:text-[#a3b2a0]'
                              }`}
                            >
                              {item.count}
                            </span>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Pinned Footer: Ask Arvify, Secret Keys, Guest Mode */}
          <div className="shrink-0 border-t border-[#e7dfd5] dark:border-[#243023] bg-[#fbf9f6] dark:bg-[#131913]">
            <div className="p-2 space-y-1">
              <button
                onClick={() => {
                  onSelectSection('ai_assistant');
                  onCloseMobile?.();
                }}
                title="Open Ask Arvify"
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all ${
                  activeSection === 'ai_assistant'
                    ? 'bg-[#3d523c] text-white shadow-olive-cta font-semibold'
                    : 'text-[#323c30] dark:text-[#cdd7cb] hover:bg-[#ece6dc] dark:hover:bg-[#1d271d] hover:text-[#1c221b] dark:hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <Sparkles
                    className={`w-3.5 h-3.5 shrink-0 ${
                      activeSection === 'ai_assistant'
                        ? 'text-white'
                        : 'text-[#b4691e] dark:text-[#e29a4b]'
                    }`}
                  />
                  {(!isCollapsed || mobileOpen) && <span className="truncate">Ask Arvify</span>}
                </div>
                {(!isCollapsed || mobileOpen) && (
                  <span
                    className={`text-[8px] uppercase font-bold px-1.5 py-0.5 rounded ${
                      activeSection === 'ai_assistant'
                        ? 'bg-white/20 text-white'
                        : 'bg-[#fdf4eb] text-[#b4691e] dark:bg-[#2d2115] dark:text-[#e29a4b]'
                    }`}
                  >
                    AI
                  </span>
                )}
              </button>

              <button
                onClick={() => {
                  onSelectSection('vault');
                  onCloseMobile?.();
                }}
                title="Secret Keys"
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all ${
                  activeSection === 'vault'
                    ? 'bg-[#852137] text-white shadow-burgundy-cta font-semibold'
                    : 'text-[#50584b] dark:text-[#a5b4a2] hover:bg-[#ece6dc] dark:hover:bg-[#1d271d]'
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  {isVaultUnlocked ? (
                    <Unlock className="w-3.5 h-3.5 text-[#f092a8] shrink-0" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                  )}
                  {(!isCollapsed || mobileOpen) && <span className="truncate">Secret Keys</span>}
                </div>
                {(!isCollapsed || mobileOpen) && (
                  <span
                    className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                      activeSection === 'vault'
                        ? 'bg-white/20 text-white'
                        : 'bg-[#e8e2d8] dark:bg-[#253224] text-[#4d574a] dark:text-[#a3b2a0]'
                    }`}
                  >
                    {isVaultUnlocked ? 'Unlocked' : 'Locked'}
                  </span>
                )}
              </button>
            </div>

            {/* User Profile / Guest Mode Bar */}
            <div className="px-3 py-2.5 border-t border-[#e7dfd5] dark:border-[#243023] bg-[#f5f1eb]/70 dark:bg-[#161e16] flex items-center justify-between">
              {currentUser ? (
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src={currentUser.avatar}
                    alt={currentUser.name}
                    className="w-7 h-7 rounded-full object-cover ring-2 ring-[#3d523c]/20 shrink-0"
                  />
                  {(!isCollapsed || mobileOpen) && (
                    <div className="truncate">
                      <span className="text-xs font-semibold text-[#1c221b] dark:text-[#f0f5ef] block truncate">
                        {currentUser.username || currentUser.name}
                      </span>
                      <span className="text-[10px] text-[#7a1c30] dark:text-[#e28ea0] font-medium block">
                        ★ {currentUser.reputation} Karma
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-xs text-[#6d7768] dark:text-[#9aa897] flex items-center gap-2">
                  <Compass className="w-3.5 h-3.5 shrink-0" />
                  {(!isCollapsed || mobileOpen) && <span>Guest Mode</span>}
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
