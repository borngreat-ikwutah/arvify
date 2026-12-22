import React, { useState } from 'react';
import {
  Sparkles,
  Briefcase,
  ThumbsUp,
  Eye,
  ExternalLink,
  MapPin,
  Clock,
  DollarSign,
  ArrowRight,
  Search,
  Filter,
  CheckCircle2,
  Tag
} from 'lucide-react';
import { ShowcaseItem, OpportunityItem } from '../../shared/types/index';

interface ShowcaseOpportunitiesProps {
  initialTab?: 'showcase' | 'opportunities';
  showcaseItems: ShowcaseItem[];
  opportunities: OpportunityItem[];
  onNavigateSection?: (sectionKey: string) => void;
}

export const ShowcaseOpportunities: React.FC<ShowcaseOpportunitiesProps> = ({
  initialTab = 'showcase',
  showcaseItems,
  opportunities,
  onNavigateSection
}) => {
  const [activeTab, setActiveTab] = useState<'showcase' | 'opportunities'>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [upvotedIds, setUpvotedIds] = useState<string[]>([]);
  const [appliedIds, setAppliedIds] = useState<string[]>([]);

  const handleToggleUpvote = (id: string) => {
    setUpvotedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleApply = (id: string) => {
    setAppliedIds((prev) => [...prev, id]);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[#fbf9f6] dark:bg-[#182018] border border-[#e7dfd5] dark:border-[#243023] rounded-2xl p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-xl bg-[#7a1c30] text-white">
              {activeTab === 'showcase' ? <Sparkles className="w-5 h-5" /> : <Briefcase className="w-5 h-5" />}
            </span>
            <div>
              <h1 className="text-xl font-bold text-[#1c221b] dark:text-[#f0f5ef] tracking-tight">
                {activeTab === 'showcase' ? 'Ecosystem Showcase' : 'Automation Engineering Opportunities'}
              </h1>
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897]">
                {activeTab === 'showcase'
                  ? 'Discover autonomous AI agents and intelligent workflows created by DevMatrix architects.'
                  : 'High-impact freelance contracts, bounties, and full-time automation engineering roles.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('showcase')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                activeTab === 'showcase'
                  ? 'bg-[#3d523c] text-white shadow-xs'
                  : 'bg-white dark:bg-[#1c241c] text-[#5e6659] dark:text-[#9aa897] border border-[#ded5c7] dark:border-[#2a3829] hover:bg-[#ece6dc]'
              }`}
            >
              Showcase
            </button>
            <button
              onClick={() => setActiveTab('opportunities')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                activeTab === 'opportunities'
                  ? 'bg-[#3d523c] text-white shadow-xs'
                  : 'bg-white dark:bg-[#1c241c] text-[#5e6659] dark:text-[#9aa897] border border-[#ded5c7] dark:border-[#2a3829] hover:bg-[#ece6dc]'
              }`}
            >
              Opportunities
            </button>
          </div>
        </div>
      </div>

      {/* Mode 1: Showcase Cards */}
      {activeTab === 'showcase' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {showcaseItems.map((item) => {
            const isUpvoted = upvotedIds.includes(item.id);
            return (
              <div
                key={item.id}
                className="rounded-2xl bg-white dark:bg-[#182018] border border-[#ded5c7] dark:border-[#243023] overflow-hidden shadow-xs hover:border-[#3d523c]/40 transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="h-44 overflow-hidden relative">
                    <img
                      src={item.coverImage}
                      alt={item.title}
                      className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                    />
                    <span className="absolute top-3 right-3 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-white/90 dark:bg-[#191c18]/90 text-[#3d523c] dark:text-[#7da575] backdrop-blur-xs">
                      {item.category.toUpperCase()}
                    </span>
                  </div>

                  <div className="p-5 space-y-3">
                    <div className="flex items-center gap-2">
                      <img
                        src={item.author.avatar}
                        alt={item.author.name}
                        className="w-6 h-6 rounded-full object-cover"
                      />
                      <span className="text-xs text-[#5e6659] dark:text-[#9aa897]">
                        {item.author.name} · {item.author.role}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-[#1c221b] dark:text-[#f0f5ef] leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#5e6659] dark:text-[#9aa897] leading-relaxed line-clamp-2">
                      {item.description}
                    </p>

                    <div className="flex items-center gap-1.5 flex-wrap pt-1">
                      {item.tags.map((t, i) => (
                        <span
                          key={i}
                          className="text-[10px] px-2 py-0.5 rounded-md bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#222d21] text-[#4d574a] dark:text-[#a5b4a2]"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="p-5 pt-3 border-t border-[#ece4da] dark:border-[#243023] flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3 text-[#6d7768] dark:text-[#9aa897]">
                    <span className="flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" /> {item.views}
                    </span>
                    <button
                      onClick={() => handleToggleUpvote(item.id)}
                      className={`flex items-center gap-1 font-semibold transition-colors ${
                        isUpvoted ? 'text-[#7a1c30] dark:text-[#f092a8]' : 'hover:text-[#1c221b]'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>{item.upvotes + (isUpvoted ? 1 : 0)}</span>
                    </button>
                  </div>

                  <button
                    onClick={() => onNavigateSection && onNavigateSection('marketplace')}
                    className="text-xs font-semibold text-[#3d523c] dark:text-[#7da575] hover:underline flex items-center gap-1"
                  >
                    <span>View Blueprint</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Mode 2: Opportunities Board */}
      {activeTab === 'opportunities' && (
        <div className="space-y-3.5">
          {opportunities.map((opp) => {
            const hasApplied = appliedIds.includes(opp.id);
            return (
              <div
                key={opp.id}
                className="p-5 rounded-2xl bg-white dark:bg-[#182018] border border-[#ded5c7] dark:border-[#243023] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-[#3d523c]/40 transition-colors"
              >
                <div className="space-y-2 max-w-2xl">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-[#eaf1e9] text-[#3d523c] dark:bg-[#202c1f] dark:text-[#7da575]">
                      {opp.type}
                    </span>
                    <span className="text-xs text-[#7d8778]">{opp.company}</span>
                    <span className="text-xs text-[#7d8778]">• {opp.location}</span>
                  </div>

                  <h3 className="text-sm font-bold text-[#1c221b] dark:text-[#f0f5ef]">
                    {opp.title}
                  </h3>
                  <p className="text-xs text-[#5e6659] dark:text-[#9aa897]">
                    {opp.description}
                  </p>

                  <div className="flex items-center gap-1.5 flex-wrap pt-1">
                    {opp.skills.map((s, idx) => (
                      <span
                        key={idx}
                        className="text-[10px] px-2 py-0.5 rounded-md bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#222d21] text-[#4d574a] dark:text-[#a5b4a2]"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex md:flex-col items-center md:items-end justify-between md:justify-center gap-3 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-[#ece4da] dark:border-[#243023]">
                  <span className="text-sm font-bold text-[#7a1c30] dark:text-[#f092a8]">
                    {opp.rate}
                  </span>
                  <span className="text-[10px] text-[#7d8778]">{opp.applicantsCount} applicants</span>

                  <button
                    onClick={() => handleApply(opp.id)}
                    disabled={hasApplied}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                      hasApplied
                        ? 'bg-[#eaf1e9] text-[#3d523c] dark:bg-[#202c1f] dark:text-[#7da575]'
                        : 'bg-[#3d523c] hover:bg-[#486047] text-white shadow-xs'
                    }`}
                  >
                    {hasApplied ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Briefcase className="w-3.5 h-3.5" />}
                    <span>{hasApplied ? 'Applied' : 'Apply Now'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
