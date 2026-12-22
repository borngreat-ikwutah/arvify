import React, { useState } from 'react';
import {
  Activity,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Send,
  Workflow,
  ShieldCheck,
  Bot,
  Users2,
  ExternalLink,
  Eye,
  EyeOff,
  ArrowRight
} from 'lucide-react';
import { ActivityEvent } from '../../shared/types/index';
import { splitActivityEvents } from '../../shared/workItems';
import { EXAMPLE_ACTIVITY_EVENTS } from '../../shared/data/examples';

interface ActivityCentreProps {
  activityEvents: ActivityEvent[];
  onNavigateSection?: (sectionKey: string) => void;
  hideExampleActivity?: boolean;
  onToggleHideExampleActivity?: () => void;
}

export const ActivityCentre: React.FC<ActivityCentreProps> = ({
  activityEvents,
  onNavigateSection,
  hideExampleActivity = false,
  onToggleHideExampleActivity
}) => {
  const [filterSection, setFilterSection] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [localHideExamples, setLocalHideExamples] = useState(false);

  const examplesHidden = onToggleHideExampleActivity ? hideExampleActivity : localHideExamples;
  const toggleExamplesHidden =
    onToggleHideExampleActivity || (() => setLocalHideExamples((prev) => !prev));

  const { userEvents } = splitActivityEvents(activityEvents);
  const exampleEvents = EXAMPLE_ACTIVITY_EVENTS;

  const matchesFilters = (evt: ActivityEvent) => {
    const matchesSection = filterSection === 'all' || evt.section === filterSection;
    const matchesSearch =
      evt.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      evt.actor.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSection && matchesSearch;
  };

  const filteredUserEvents = userEvents.filter(matchesFilters);
  const filteredExampleEvents = exampleEvents.filter(matchesFilters);

  const getSectionIcon = (section: string) => {
    switch (section) {
      case 'automation':
        return <Workflow className="w-3.5 h-3.5 text-[#3d523c]" />;
      case 'vault':
        return <ShieldCheck className="w-3.5 h-3.5 text-[#7a1c30]" />;
      case 'toolbox':
        return <Send className="w-3.5 h-3.5 text-[#3d523c]" />;
      case 'agents':
        return <Bot className="w-3.5 h-3.5 text-[#7a1c30]" />;
      default:
        return <Activity className="w-3.5 h-3.5 text-[#5e6659]" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-[#fbf9f6] dark:bg-[#182018] border border-[#e7dfd5] dark:border-[#243023] rounded-2xl p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-xl bg-[#3d523c] text-white">
              <Activity className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-[#1c221b] dark:text-[#f0f5ef] tracking-tight">
                Activity Centre &amp; Audit Trail
              </h1>
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897]">
                Unified historical feed of workflow executions, webhook deliveries, secret encryptions, and collaborator events.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#eaf1e9] text-[#3d523c] dark:bg-[#202c1f] dark:text-[#7da575]">
              {userEvents.length} Your Events
            </span>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-5 pt-4 border-t border-[#ece4da] dark:border-[#243023]">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {[
              { id: 'all', label: 'All Activities' },
              { id: 'automation', label: 'Automations' },
              { id: 'vault', label: 'Secure Vault' },
              { id: 'toolbox', label: 'API Tester' },
              { id: 'community', label: 'Collaboration' }
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFilterSection(f.id)}
                className={`px-3 py-1 rounded-xl text-xs font-medium transition-colors ${
                  filterSection === f.id
                    ? 'bg-[#3d523c] text-white'
                    : 'bg-white dark:bg-[#1c241c] text-[#5e6659] dark:text-[#9aa897] border border-[#ded5c7] dark:border-[#2a3829] hover:bg-[#ece6dc]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#7d8778] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search event logs..."
              className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-[#1f291e] border border-[#dcd4c8] dark:border-[#2d3a2c] text-xs text-[#1c221b] dark:text-[#f0f5ef] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
            />
          </div>
        </div>
      </div>

      {/* Section 1: Your Activity */}
      <div className="bg-white dark:bg-[#182018] border border-[#ded5c7] dark:border-[#243023] rounded-2xl p-6 shadow-xs space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-[#ece4da] dark:border-[#243023]">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-[#1c221b] dark:text-[#f0f5ef]">Your Activity</h2>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] border border-[#cdddc9] dark:border-[#344832]">
              {filteredUserEvents.length}
            </span>
          </div>
          <span className="text-[11px] font-semibold text-[#5e6659] dark:text-[#9aa897]">
            Your Work
          </span>
        </div>

        {filteredUserEvents.length === 0 ? (
          <div className="p-6 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-dashed border-[#d8cebe] dark:border-[#2b382a] text-center space-y-2.5">
            <p className="text-xs font-medium text-[#5e6659] dark:text-[#9aa897]">
              No activity yet. Changes you make will show up here.
            </p>
            {onNavigateSection && (
              <button
                type="button"
                onClick={() => onNavigateSection('automation')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-semibold transition-colors"
              >
                <span>Open Automation Studio</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredUserEvents.map((evt) => (
              <div
                key={evt.id}
                className="p-3.5 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#222d21] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-white dark:bg-[#1c241c] border border-[#eadecf] dark:border-[#2b382a] shadow-2xs">
                    {getSectionIcon(evt.section)}
                  </div>
                  <div>
                    <p className="font-semibold text-[#1c221b] dark:text-[#f0f5ef] leading-snug">
                      {evt.title}
                    </p>
                    <span className="text-[11px] text-[#6d7768] dark:text-[#8a9987]">
                      Triggered by <strong className="font-medium text-[#2d332a] dark:text-[#d3ddd0]">{evt.actor}</strong>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-[11px] text-[#7d8778] dark:text-[#839380] shrink-0 font-mono">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{evt.timestamp}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 2: Example Activity (Collapsible) */}
      {exampleEvents.length > 0 && (
        <div className="bg-[#faf7f2]/80 dark:bg-[#141b14]/80 border border-[#e5dcd0] dark:border-[#243023] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#5e6659] dark:text-[#8fa08d]">
                Example Activity
              </h2>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white dark:bg-[#1c241c] text-[#6d7768] dark:text-[#8fa08d] border border-[#ded5c7] dark:border-[#2b382a]">
                {filteredExampleEvents.length}
              </span>
            </div>
            <button
              type="button"
              onClick={toggleExamplesHidden}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#50584b] dark:text-[#a3b2a0] hover:text-[#1c221b] dark:hover:text-white px-2.5 py-1 rounded-lg hover:bg-[#ece6dc] dark:hover:bg-[#202b1f] transition-colors"
            >
              {examplesHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{examplesHidden ? 'Show Examples' : 'Hide Examples'}</span>
            </button>
          </div>

          {!examplesHidden && (
            <div className="space-y-2">
              {filteredExampleEvents.length === 0 ? (
                <p className="text-xs text-[#6d7768] dark:text-[#8a9987] py-2">
                  No example events match your filter.
                </p>
              ) : (
                filteredExampleEvents.map((evt) => (
                  <div
                    key={evt.id}
                    className="p-3 rounded-xl bg-white/80 dark:bg-[#182018]/80 border border-[#e7dfd5] dark:border-[#243023] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#2b382a]">
                        {getSectionIcon(evt.section)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-medium text-[#2d332a] dark:text-[#dce6db] leading-snug">
                            {evt.title}
                          </p>
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#f4efe7] dark:bg-[#222d21] text-[#6d7768] dark:text-[#8fa08d] border border-[#ded5c7] dark:border-[#2e3d2d]">
                            Example
                          </span>
                        </div>
                        <span className="text-[11px] text-[#6d7768] dark:text-[#8a9987]">
                          Triggered by <strong className="font-medium text-[#2d332a] dark:text-[#d3ddd0]">{evt.actor}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-[11px] text-[#7d8778] dark:text-[#839380] shrink-0 font-mono">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{evt.timestamp}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
