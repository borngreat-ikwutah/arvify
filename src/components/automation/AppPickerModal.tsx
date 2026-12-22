import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  X,
  ArrowLeft,
  ChevronRight,
  Zap,
  Play,
  Sparkles
} from 'lucide-react';
import {
  APP_CATALOG,
  APP_CATEGORIES,
  AppActionDefinition,
  AppCategory,
  AppDefinition,
  getAllAppActions
} from '../../data/appCatalog';
import { AppIcon, getAppAccentClasses } from './AppIcon';

interface AppPickerModalProps {
  isOpen: boolean;
  initialCategory?: AppCategory | 'All';
  onClose: () => void;
  onSelectAction: (app: AppDefinition, action: AppActionDefinition) => void;
}

export const AppPickerModal: React.FC<AppPickerModalProps> = ({
  isOpen,
  initialCategory = 'All',
  onClose,
  onSelectAction
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<AppCategory | 'All'>(initialCategory);
  const [selectedApp, setSelectedApp] = useState<AppDefinition | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSearchQuery('');
    setSelectedCategory(initialCategory);
    setSelectedApp(null);
    const t = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(t);
  }, [isOpen, initialCategory]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (selectedApp) {
          setSelectedApp(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, selectedApp, onClose]);

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return APP_CATALOG.filter((app) => {
      if (selectedCategory !== 'All' && app.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const matchesApp =
        app.name.toLowerCase().includes(q) ||
        app.description.toLowerCase().includes(q) ||
        app.category.toLowerCase().includes(q);
      const matchesAction = getAllAppActions(app).some(
        (act) =>
          act.label.toLowerCase().includes(q) || act.description.toLowerCase().includes(q)
      );
      return matchesApp || matchesAction;
    });
  }, [searchQuery, selectedCategory]);

  if (!isOpen) return null;

  const activeActions = selectedApp ? getAllAppActions(selectedApp) : [];
  const selectedAppAccent = getAppAccentClasses(selectedApp?.accent);

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Add a step"
    >
      {/* Mobile bottom sheet -> Desktop centered modal */}
      <div className="w-full sm:max-w-2xl bg-[#fffdf9] dark:bg-[#182018] border border-[#dfd6c8] dark:border-[#2c3a2b] rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[88vh] sm:max-h-[84vh] overflow-hidden arvify-tour-card-enter">
        {/* Mobile grab handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-[#d7ccb8] dark:bg-[#324330]" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#ece4da] dark:border-[#243023]">
          <div className="flex items-center gap-2.5 min-w-0">
            {selectedApp ? (
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="p-1.5 -ml-1.5 rounded-xl text-[#50584b] dark:text-[#a3b2a0] hover:bg-[#f2ece3] dark:hover:bg-[#232f22] transition-colors shrink-0"
                aria-label="Back to apps"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <span className="p-2 rounded-xl bg-[#fbf3f5] dark:bg-[#351821] border border-[#e2b0bc] dark:border-[#542131] text-[#852137] dark:text-[#f092a8] shrink-0">
                <Sparkles className="w-4 h-4" />
              </span>
            )}

            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef] truncate">
                {selectedApp ? selectedApp.name : 'Add a Step'}
              </h3>
              <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897] truncate">
                {selectedApp
                  ? 'Choose a trigger or action to add to your workflow.'
                  : 'Pick an app to connect as the next step.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6d7768] hover:text-[#191c18] dark:hover:text-white hover:bg-[#f2ece3] dark:hover:bg-[#232f22] shrink-0"
            aria-label="Close app picker"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* SCREEN 1: Search + Category Chips + App Cards */}
        {!selectedApp && (
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* Search Box */}
            <div className="relative">
              <Search className="w-4 h-4 text-[#6d7768] dark:text-[#8fa08d] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search apps (e.g. Telegram, Email, Webhook, Slack)..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#faf7f2] dark:bg-[#121712] border border-[#ded5c7] dark:border-[#2c3a2b] text-xs text-[#191c18] dark:text-[#f0f5ef] placeholder:text-[#848f80] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20 focus:border-[#3d523c]"
              />
            </div>

            {/* Category Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
              {(['All', ...APP_CATEGORIES] as const).map((cat) => {
                const isActive = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                      isActive
                        ? 'bg-[#3d523c] text-white border-[#3d523c] shadow-xs'
                        : 'bg-[#faf7f2] dark:bg-[#141b14] text-[#50584b] dark:text-[#a3b2a0] border-[#ded5c7] dark:border-[#2c3a2b] hover:bg-[#f1ece2] dark:hover:bg-[#1e281e]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {/* App Cards Grid */}
            {filteredApps.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <p className="text-xs font-semibold text-[#191c18] dark:text-[#f0f5ef]">
                  No matching apps found
                </p>
                <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                  Try another search term or switch category.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredApps.map((app) => {
                  const accent = getAppAccentClasses(app.accent);
                  const isDisabled = Boolean(app.comingSoon);
                  const triggerCount = app.triggers.length;
                  const actionCount = app.actions.length;

                  return (
                    <button
                      key={app.id}
                      type="button"
                      disabled={isDisabled}
                      onClick={() => {
                        if (!isDisabled) setSelectedApp(app);
                      }}
                      className={`text-left p-4 rounded-2xl border transition-all flex items-start gap-3 ${
                        isDisabled
                          ? 'bg-[#f4f1eb]/70 dark:bg-[#131813]/70 border-[#e4ddd1] dark:border-[#232d22] opacity-60 cursor-not-allowed'
                          : 'bg-white dark:bg-[#141b14] border-[#e2d9cb] dark:border-[#293628] hover:border-[#852137] dark:hover:border-[#f092a8] hover:shadow-warm-md cursor-pointer group'
                      }`}
                    >
                      <span
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                          isDisabled
                            ? 'bg-[#eae5dc] dark:bg-[#1d241d] border-[#dad2c4] dark:border-[#2b352a] text-[#838d80]'
                            : accent.iconBox
                        }`}
                      >
                        <AppIcon name={app.icon} className="w-4.5 h-4.5" />
                      </span>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] truncate">
                            {app.name}
                          </span>
                          {isDisabled ? (
                            <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#e5dfd3] dark:bg-[#232c22] text-[#677264] dark:text-[#93a390] shrink-0">
                              Coming soon
                            </span>
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 text-[#8a9486] group-hover:text-[#852137] dark:group-hover:text-[#f092a8] shrink-0 transition-transform group-hover:translate-x-0.5" />
                          )}
                        </div>

                        <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897] line-clamp-2 leading-relaxed">
                          {app.description}
                        </p>

                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[10px] font-medium text-[#6d7768] dark:text-[#8fa08d]">
                          <span>{app.category}</span>
                          {!isDisabled && (
                            <>
                              <span>·</span>
                              <span>
                                {triggerCount > 0 && `${triggerCount} trigger${triggerCount > 1 ? 's' : ''}`}
                                {triggerCount > 0 && actionCount > 0 && ', '}
                                {actionCount > 0 && `${actionCount} action${actionCount > 1 ? 's' : ''}`}
                              </span>
                            </>
                          )}
                          {app.oauthComingSoon && (
                            <>
                              <span>·</span>
                              <span className="text-[#852137] dark:text-[#f092a8]">OAuth soon</span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SCREEN 2: App Triggers & Actions */}
        {selectedApp && (
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* Selected App Summary Card */}
            <div className="p-4 rounded-2xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#e5ddd1] dark:border-[#293628] flex items-start gap-3">
              <span className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${selectedAppAccent.iconBox}`}>
                <AppIcon name={selectedApp.icon} className="w-5 h-5" />
              </span>
              <div className="min-w-0 space-y-0.5">
                <h4 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                  {selectedApp.name}
                </h4>
                <p className="text-xs text-[#5e6659] dark:text-[#9aa897] leading-relaxed">
                  {selectedApp.description}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {activeActions.map((action) => {
                const isTrigger = action.kind === 'trigger';
                return (
                  <button
                    key={action.id}
                    type="button"
                    onClick={() => {
                      onSelectAction(selectedApp, action);
                      onClose();
                    }}
                    className="w-full text-left p-4 rounded-2xl bg-white dark:bg-[#141b14] border border-[#e2d9cb] dark:border-[#293628] hover:border-[#852137] dark:hover:border-[#f092a8] hover:shadow-warm-md transition-all flex items-start justify-between gap-3 group cursor-pointer"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className={`p-2 rounded-xl shrink-0 ${
                          isTrigger
                            ? 'bg-[#fbf3f5] dark:bg-[#351821] text-[#852137] dark:text-[#f092a8]'
                            : 'bg-[#edf3ec] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e]'
                        }`}
                      >
                        {isTrigger ? <Zap className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef]">
                            {action.label}
                          </span>
                          <span
                            className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                              isTrigger
                                ? 'bg-[#fbf3f5] dark:bg-[#351821] text-[#852137] dark:text-[#f092a8]'
                                : 'bg-[#edf3ec] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e]'
                            }`}
                          >
                            {isTrigger ? 'Trigger' : 'Action'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897] leading-relaxed">
                          {action.description}
                        </p>
                      </div>
                    </div>

                    <ChevronRight className="w-4 h-4 text-[#8a9486] group-hover:text-[#852137] dark:group-hover:text-[#f092a8] shrink-0 mt-1" />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#ece4da] dark:border-[#243023] bg-[#faf7f2] dark:bg-[#141b14] flex items-center justify-between gap-2 text-xs">
          {selectedApp ? (
            <button
              type="button"
              onClick={() => setSelectedApp(null)}
              className="font-semibold text-[#3d523c] dark:text-[#86b37e] hover:underline flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Apps</span>
            </button>
          ) : (
            <span className="text-[11px] text-[#6d7768] dark:text-[#8fa08d]">
              {filteredApps.filter((a) => !a.comingSoon).length} apps ready
              {filteredApps.some((a) => a.comingSoon)
                ? ` · ${filteredApps.filter((a) => a.comingSoon).length} coming soon`
                : ''}
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-[#1e271e] border border-[#ded5c7] dark:border-[#2c3a2b] text-[#191c18] dark:text-[#f0f5ef] font-semibold hover:bg-[#f1ece2] dark:hover:bg-[#253224] transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
