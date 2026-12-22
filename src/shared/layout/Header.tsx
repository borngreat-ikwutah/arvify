import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  Bell,
  ChevronRight,
  LogIn,
  LogOut,
  Sun,
  Moon,
  Sparkles,
  MessageSquare,
  HelpCircle,
  SlidersHorizontal,
  Compass,
  BookOpen,
  Menu,
  Keyboard,
  Eye,
  EyeOff,
  Coins
} from 'lucide-react';
import { ProjectWorkspace, ActivityEvent, UserProfile } from '@/shared/types/index';
import { LOW_BALANCE_THRESHOLD } from '@/features/credits/creditsConfig';
import { ArvifyLogo, ArvifyMark } from '@/shared/brand/ArvifyLogo';
import { splitActivityEvents } from '@/shared/workItems';
import { EXAMPLE_ACTIVITY_EVENTS } from '@/shared/data/examples';

interface HeaderProps {
  activeSectionTitle: string;
  activeWorkspace?: ProjectWorkspace;
  isVaultUnlocked: boolean;
  onToggleVaultLock: () => void;
  activityEvents: ActivityEvent[];
  onGlobalSearch: (query: string) => void;
  currentUser: UserProfile | null;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
  darkMode?: boolean;
  onToggleDarkMode?: () => void;
  onOpenCopilot?: () => void;
  onOpenMessages?: () => void;
  onOpenHelp?: () => void;
  onStartTour?: () => void;
  onOpenMobileMenu?: () => void;
  onOpenCommandPalette?: () => void;
  onOpenShortcuts?: () => void;
  showShortcutTips?: boolean;
  onToggleShortcutTips?: () => void;
  isRightPanelOpen?: boolean;
  onToggleRightPanel?: () => void;
  creditBalance?: number;
  isGuestMode?: boolean;
  onOpenCredits?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeSectionTitle,
  activeWorkspace,
  isVaultUnlocked: _isVaultUnlocked,
  onToggleVaultLock: _onToggleVaultLock,
  activityEvents,
  onGlobalSearch,
  currentUser,
  onOpenAuthModal,
  onSignOut,
  darkMode = false,
  onToggleDarkMode,
  onOpenCopilot,
  onOpenMessages,
  onOpenHelp,
  onStartTour,
  onOpenMobileMenu,
  onOpenCommandPalette,
  onOpenShortcuts,
  showShortcutTips = true,
  onToggleShortcutTips,
  isRightPanelOpen = false,
  onToggleRightPanel,
  creditBalance = 0,
  isGuestMode = false,
  onOpenCredits
}) => {
  const [showEventsDrawer, setShowEventsDrawer] = useState(false);
  const [showExampleBellEvents, setShowExampleBellEvents] = useState(false);
  const [showHelpMenu, setShowHelpMenu] = useState(false);
  const [searchVal, setSearchVal] = useState('');
  const helpMenuRef = useRef<HTMLDivElement | null>(null);

  const { userEvents: userActivityEvents } = splitActivityEvents(activityEvents);
  const exampleActivityEvents = EXAMPLE_ACTIVITY_EVENTS;

  useEffect(() => {
    if (!showHelpMenu) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (helpMenuRef.current && !helpMenuRef.current.contains(e.target as Node)) {
        setShowHelpMenu(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowHelpMenu(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [showHelpMenu]);

  return (
    <header className="h-14 bg-white/85 dark:bg-[#131913]/90 backdrop-blur-md border-b border-[#e5dcd0] dark:border-[#243023] shadow-warm-sm px-2.5 sm:px-6 flex items-center justify-between gap-1.5 sm:gap-4 sticky top-0 z-30 select-none transition-colors duration-200 min-w-0">
      {/* Zone 1: Mobile Menu Trigger + Breadcrumb Trail */}
      <div className="flex items-center gap-1.5 sm:gap-2 text-xs text-[#50584b] dark:text-[#a3b2a0] whitespace-nowrap min-w-0">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden p-1.5 -ml-0.5 rounded-xl text-[#3d523c] dark:text-[#86b37e] hover:bg-[#ece6dc] dark:hover:bg-[#202b1f] border border-[#ded5c7] dark:border-[#2a3829] transition-colors shrink-0"
            aria-label="Open navigation menu"
            title="Open navigation menu"
          >
            <Menu className="w-4 h-4" />
          </button>
        )}
        <span className="font-semibold text-[#3d523c] dark:text-[#86b37e] hidden sm:inline">Arvify</span>
        <ChevronRight className="w-3.5 h-3.5 text-[#a8b4a5] dark:text-[#4d5c4b] hidden sm:inline shrink-0" />
        <span className="font-medium text-[#2d332a] dark:text-[#d3ddd0] hidden lg:inline truncate max-w-[160px]">
          {activeWorkspace?.name || 'Workspace'}
        </span>
        <ChevronRight className="w-3.5 h-3.5 text-[#a8b4a5] dark:text-[#4d5c4b] hidden lg:inline shrink-0" />
        <span className="font-bold text-[#852137] dark:text-[#f092a8] bg-[#fbf3f5] dark:bg-[#351821] border border-[#ebd7dc] dark:border-[#4e2230] px-2 py-0.5 rounded-md whitespace-nowrap">
          {activeSectionTitle}
        </span>
      </div>

      {/* Zone 2: Global Search */}
      <div className="flex-1 max-w-md hidden xl:flex items-center gap-2.5 bg-[#f6f2eb] dark:bg-[#1a221a] border border-[#e2d8cb] dark:border-[#2b382a] shadow-warm-sm rounded-xl px-3 py-1.5 focus-within:border-[#3d523c] dark:focus-within:border-[#5b8753] focus-within:ring-2 focus-within:ring-[#3d523c]/10 transition-all">
        <Search className="w-3.5 h-3.5 text-[#6c7767] dark:text-[#7f8f7c]" />
        <input
          type="text"
          value={searchVal}
          onChange={(e) => {
            setSearchVal(e.target.value);
            onGlobalSearch(e.target.value);
          }}
          placeholder="Search workflows, AI assistants, templates..."
          className="w-full bg-transparent text-xs text-[#1c221b] dark:text-[#f0f5ef] focus:outline-none placeholder:text-[#889384] dark:placeholder:text-[#6a7967]"
        />
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="text-[10px] text-[#6c7767] dark:text-[#7f8f7c] bg-[#e8e0d4] dark:bg-[#253224] hover:text-[#1c221b] dark:hover:text-white px-1.5 py-0.5 rounded font-mono transition-colors cursor-pointer"
          title="Open Quick Actions & Shortcuts (Ctrl/Cmd + K)"
        >
          ⌘K
        </button>
      </div>

      {/* Zone 3: Ask Arvify Quick Panel, Quick Palette, Messages, Context Panel & Profile */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {onOpenCommandPalette && (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="xl:hidden p-1.5 sm:p-2 rounded-xl text-[#495446] dark:text-[#c7d5c4] hover:bg-[#ece6dc] dark:hover:bg-[#202b1f] border border-[#ded5c7] dark:border-[#2a3829] transition-colors"
            title="Quick Actions & Shortcuts (Ctrl/Cmd + K)"
          >
            <Search className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Live Credits Pill next to Ask Arvify sparkle button */}
        {onOpenCredits && (
          <button
            type="button"
            onClick={onOpenCredits}
            className={`flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold border shadow-warm-sm transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              !isGuestMode && creditBalance < LOW_BALANCE_THRESHOLD
                ? 'bg-[#fdf6ec] dark:bg-[#2b2012] text-[#9b5514] dark:text-[#eab05c] border-[#edd5b4] dark:border-[#523b1c] hover:bg-[#faeacc] dark:hover:bg-[#362816]'
                : 'bg-[#faf7f2] dark:bg-[#1a221a] text-[#2d332a] dark:text-[#dce6db] border-[#e2d8cb] dark:border-[#2a3829] hover:border-[#3d523c]/60 hover:bg-[#f2ece2] dark:hover:bg-[#222d22]'
            }`}
            title={
              isGuestMode
                ? 'Sign in to get 50 free credits (demo mode)'
                : `${creditBalance} credits available (ledger balance) — view wallet`
            }
          >
            <Coins
              className={`w-3.5 h-3.5 shrink-0 ${
                !isGuestMode && creditBalance < LOW_BALANCE_THRESHOLD
                  ? 'text-[#b4691e] dark:text-[#eab05c]'
                  : 'text-[#852137] dark:text-[#f092a8]'
              }`}
            />
            <span>{isGuestMode ? 'Credits' : creditBalance.toLocaleString()}</span>
            {!isGuestMode && <span className="hidden md:inline text-[10px] font-medium opacity-75">cr</span>}
          </button>
        )}

        {/* Quick Ask Arvify Panel Button */}
        {onOpenCopilot && (
          <button
            onClick={onOpenCopilot}
            className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold bg-[#f4ecef] dark:bg-[#351821] text-[#852137] dark:text-[#f092a8] border border-[#e8c0cc] dark:border-[#542131] hover:bg-[#edd8e0] dark:hover:bg-[#421f2a] shadow-warm-sm transition-colors whitespace-nowrap shrink-0"
            title="Open quick Ask Arvify panel"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#b4691e] dark:text-[#e29a4b] shrink-0" />
            <span>Ask Arvify</span>
            <span className="text-[10px] font-mono px-1 rounded bg-[#852137]/10 dark:bg-[#f092a8]/15 hidden xl:inline">⌘J</span>
          </button>
        )}

        {/* Guided Onboarding Tour Restart Button */}
        {onStartTour && (
          <button
            onClick={onStartTour}
            className="hidden sm:flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#eef3ec] dark:bg-[#1f2c1e] text-[#3d523c] dark:text-[#86b37e] border border-[#d2dfd0] dark:border-[#2e402c] hover:bg-[#e3ece0] dark:hover:bg-[#273826] shadow-warm-sm transition-colors whitespace-nowrap shrink-0"
            title="Take interactive guided tour"
          >
            <Compass className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Take Tour</span>
          </button>
        )}

        {/* Messages Shortcut Button */}
        {onOpenMessages && (
          <button
            onClick={onOpenMessages}
            className="hidden sm:inline-flex p-2 rounded-xl text-[#495446] dark:text-[#c7d5c4] hover:bg-[#ece6dc] dark:hover:bg-[#202b1f] border border-[#ded5c7] dark:border-[#2a3829] transition-colors relative"
            title="Open Messages"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#466c40] absolute top-1.5 right-1.5" />
          </button>
        )}

        {/* Help & Onboarding Menu */}
        {(onOpenHelp || onStartTour) && (
          <div className="relative" ref={helpMenuRef}>
            <button
              type="button"
              onClick={() => {
                setShowHelpMenu((prev) => !prev);
                setShowEventsDrawer(false);
              }}
              className={`p-1.5 sm:p-2 rounded-xl border transition-colors ${
                showHelpMenu
                  ? 'bg-[#3d523c] text-white border-[#3d523c]'
                  : 'text-[#495446] dark:text-[#c7d5c4] hover:bg-[#ece6dc] dark:hover:bg-[#202b1f] border-[#ded5c7] dark:border-[#2a3829]'
              }`}
              title="Help & Guided Tour"
              aria-expanded={showHelpMenu}
              aria-haspopup="menu"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>

            {showHelpMenu && (
              <div
                role="menu"
                className="absolute right-0 top-11 w-72 bg-white dark:bg-[#1a221a] border border-[#ded5c7] dark:border-[#2b382a] rounded-2xl shadow-warm-lg arvify-section-enter p-2 z-50 space-y-1"
              >
                <div className="px-2.5 py-1.5 border-b border-[#ece4da] dark:border-[#263325] mb-1 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#1c221b] dark:text-[#f0f5ef]">
                    Help &amp; Walkthrough
                  </span>
                  <ArvifyMark size="xs" variant="auto" />
                </div>

                {onStartTour && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowHelpMenu(false);
                      onStartTour();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left text-xs font-medium text-[#1c221b] dark:text-[#f0f5ef] hover:bg-[#f4efe7] dark:hover:bg-[#232f22] transition-colors cursor-pointer"
                  >
                    <Compass className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#86b37e] shrink-0" />
                    <div>
                      <span className="block font-semibold">Take Guided Tour</span>
                      <span className="text-[10px] text-[#6a7566] dark:text-[#8fa08d]">
                        7-step interactive overview
                      </span>
                    </div>
                  </button>
                )}

                {onOpenHelp && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowHelpMenu(false);
                      onOpenHelp();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left text-xs font-medium text-[#1c221b] dark:text-[#f0f5ef] hover:bg-[#f4efe7] dark:hover:bg-[#232f22] transition-colors cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#b4691e] dark:text-[#e29a4b] shrink-0" />
                    <div>
                      <span className="block font-semibold">Help &amp; Guides</span>
                      <span className="text-[10px] text-[#6a7566] dark:text-[#8fa08d]">
                        Browse tips and runbooks
                      </span>
                    </div>
                  </button>
                )}

                {onOpenShortcuts && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowHelpMenu(false);
                      onOpenShortcuts();
                    }}
                    className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left text-xs font-medium text-[#1c221b] dark:text-[#f0f5ef] hover:bg-[#f4efe7] dark:hover:bg-[#232f22] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <Keyboard className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#86b37e] shrink-0" />
                      <div>
                        <span className="block font-semibold">Keyboard Shortcuts</span>
                        <span className="text-[10px] text-[#6a7566] dark:text-[#8fa08d]">
                          Quick create &amp; navigation keys
                        </span>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-[#6a7566] dark:text-[#8fa08d]">⌘/</span>
                  </button>
                )}

                {onToggleShortcutTips && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onToggleShortcutTips();
                    }}
                    className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left text-xs font-medium text-[#1c221b] dark:text-[#f0f5ef] hover:bg-[#f4efe7] dark:hover:bg-[#232f22] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#b4691e] dark:text-[#e29a4b] shrink-0" />
                      <div>
                        <span className="block font-semibold">Shortcut Pop-up Tips</span>
                        <span className="text-[10px] text-[#6a7566] dark:text-[#8fa08d]">
                          Contextual hints while building
                        </span>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        showShortcutTips
                          ? 'bg-[#edf3ec] text-[#3d523c] dark:bg-[#202d1f] dark:text-[#86b37e]'
                          : 'bg-[#f4f0e8] text-[#6a7566] dark:bg-[#243023] dark:text-[#8fa08d]'
                      }`}
                    >
                      {showShortcutTips ? 'ON' : 'OFF'}
                    </span>
                  </button>
                )}

                {/* Compact Brand Identity Swatch (Light, Dark, Standalone) */}
                <div className="pt-2 mt-1 border-t border-[#ece4da] dark:border-[#263325] px-1.5 pb-1">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#6a7566] dark:text-[#8fa08d] block mb-1.5">
                    Arvify Brand Marks
                  </span>
                  <div className="grid grid-cols-5 gap-1.5">
                    <div
                      className="col-span-2 rounded-lg bg-[#faf7f2] border border-[#e2d8cb] py-1.5 px-1.5 flex items-center justify-center overflow-hidden"
                      title="Light parchment lockup"
                    >
                      <ArvifyLogo size="sm" variant="light" />
                    </div>
                    <div
                      className="col-span-2 rounded-lg bg-[#161b15] border border-[#2c3a2b] py-1.5 px-1.5 flex items-center justify-center overflow-hidden"
                      title="Dark espresso lockup"
                    >
                      <ArvifyLogo size="sm" variant="dark" />
                    </div>
                    <div
                      className="col-span-1 rounded-lg bg-[#f3efe9] dark:bg-[#1e271e] border border-[#e2d8cb] dark:border-[#2c3a2b] py-1 px-1.5 flex items-center justify-center"
                      title="Standalone app mark"
                    >
                      <ArvifyMark size="xs" variant="auto" framed />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Dark / Light Mode Toggle */}
        {onToggleDarkMode && (
          <button
            onClick={onToggleDarkMode}
            className="p-1.5 sm:p-2 rounded-xl text-[#495446] dark:text-[#c7d5c4] hover:bg-[#ece6dc] dark:hover:bg-[#202b1f] border border-[#ded5c7] dark:border-[#2a3829] transition-colors"
            title={darkMode ? 'Switch to Warm Cream (Light)' : 'Switch to Olive Night (Dark)'}
          >
            {darkMode ? <Sun className="w-3.5 h-3.5 text-[#e5be49]" /> : <Moon className="w-3.5 h-3.5 text-[#3d523c]" />}
          </button>
        )}

        {/* Contextual Panel Toggle Button */}
        {onToggleRightPanel && (
          <button
            onClick={onToggleRightPanel}
            className={`hidden sm:inline-flex p-2 rounded-xl border transition-colors ${
              isRightPanelOpen
                ? 'bg-[#3d523c] text-white border-[#3d523c]'
                : 'text-[#495446] dark:text-[#c7d5c4] hover:bg-[#ece6dc] dark:hover:bg-[#202b1f] border-[#ded5c7] dark:border-[#2a3829]'
            }`}
            title={isRightPanelOpen ? 'Hide context panel' : 'Show context panel'}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Activity Bell */}
        <div className="relative hidden sm:block">
          <button
            onClick={() => setShowEventsDrawer(!showEventsDrawer)}
            className="p-2 rounded-xl bg-[#f6f2eb] dark:bg-[#1a221a] hover:bg-[#ede7dd] dark:hover:bg-[#222e22] text-[#4d574a] dark:text-[#c7d5c4] border border-[#ded5c7] dark:border-[#2a3829] transition-colors relative"
            title="Activity Notifications"
          >
            <Bell className="w-3.5 h-3.5" />
            {userActivityEvents.length > 0 && (
              <span className="w-2 h-2 rounded-full bg-[#7a1c30] absolute top-1.5 right-1.5" />
            )}
          </button>

          {showEventsDrawer && (
            <div className="absolute right-0 top-11 w-72 sm:w-80 bg-white dark:bg-[#1a221a] border border-[#ded5c7] dark:border-[#2b382a] rounded-2xl shadow-warm-lg arvify-section-enter p-3.5 z-50 space-y-2.5">
              <div className="flex items-center justify-between pb-2 border-b border-[#ece4da] dark:border-[#263325]">
                <span className="text-xs font-bold text-[#1c221b] dark:text-[#f0f5ef]">Your Activity</span>
                <span className="text-[10px] text-[#3d523c] dark:text-[#86b37e] font-bold uppercase tracking-wider bg-[#edf3ec] dark:bg-[#202c1f] px-1.5 py-0.5 rounded">
                  {userActivityEvents.length} Recent
                </span>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto">
                {userActivityEvents.length === 0 ? (
                  <div className="p-3 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-dashed border-[#ded5c7] dark:border-[#2b382a] text-[11px] text-[#6a7566] dark:text-[#8fa08d] text-center">
                    No recent activity yet. Changes you make will show up here.
                  </div>
                ) : (
                  userActivityEvents.slice(0, 5).map((evt) => (
                    <div
                      key={evt.id}
                      className="p-2.5 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#222d21] text-[11px] space-y-1"
                    >
                      <p className="text-[#2b3329] dark:text-[#e1ebe0] font-medium leading-snug">{evt.title}</p>
                      <span className="text-[10px] text-[#717d6d] dark:text-[#889885] block">
                        {evt.actor} · {evt.timestamp}
                      </span>
                    </div>
                  ))
                )}

                {exampleActivityEvents.length > 0 && (
                  <div className="pt-2 border-t border-[#ece4da] dark:border-[#263325] space-y-1.5">
                    <button
                      type="button"
                      onClick={() => setShowExampleBellEvents((prev) => !prev)}
                      className="w-full flex items-center justify-between text-[10px] font-semibold text-[#6a7566] dark:text-[#8fa08d] hover:text-[#1c221b] dark:hover:text-white px-1 py-0.5 rounded transition-colors"
                    >
                      <span>Example Activity ({exampleActivityEvents.length})</span>
                      <span className="inline-flex items-center gap-1">
                        {showExampleBellEvents ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        <span>{showExampleBellEvents ? 'Hide' : 'Show'}</span>
                      </span>
                    </button>

                    {showExampleBellEvents &&
                      exampleActivityEvents.slice(0, 4).map((evt) => (
                        <div
                          key={evt.id}
                          className="p-2 rounded-xl bg-[#faf7f2]/70 dark:bg-[#141b14]/60 border border-[#ece4da] dark:border-[#222d21] text-[11px] space-y-0.5"
                        >
                          <div className="flex items-start justify-between gap-1.5">
                            <p className="text-[#50584b] dark:text-[#a3b2a0] leading-snug">{evt.title}</p>
                            <span className="text-[9px] font-semibold px-1 py-0.5 rounded bg-[#f4efe7] dark:bg-[#222d21] text-[#6d7768] dark:text-[#8fa08d] shrink-0">
                              Example
                            </span>
                          </div>
                          <span className="text-[10px] text-[#717d6d] dark:text-[#889885] block">
                            {evt.actor} · {evt.timestamp}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Authentication State */}
        {currentUser ? (
          <div className="flex items-center gap-1.5 sm:gap-2 pl-1.5 sm:pl-2 border-l border-[#ded5c7] dark:border-[#2a3829]">
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-7 h-7 rounded-full object-cover ring-2 ring-[#3d523c]/20"
            />
            <button
              onClick={onSignOut}
              title="Sign Out"
              className="p-1.5 text-[#5e6659] dark:text-[#8a9987] hover:text-[#7a1c30] rounded-lg transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            onClick={onOpenAuthModal}
            className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3.5 py-1.5 bg-[#852137] hover:bg-[#701a2d] text-white text-[11px] sm:text-xs font-semibold rounded-xl transition-all shadow-burgundy-cta whitespace-nowrap shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign In</span>
          </button>
        )}
      </div>
    </header>
  );
};
