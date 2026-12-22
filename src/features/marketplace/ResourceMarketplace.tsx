import React, { useState } from 'react';
import {
  Star,
  Download,
  Check,
  Plus,
  Search,
  Sparkles,
  Layers,
  ArrowRight,
  ExternalLink,
  ShieldCheck,
  Tag,
  DollarSign,
  TrendingUp,
  Award,
  Users
} from 'lucide-react';
import { MarketplaceItem, MarketplaceCategory, UserProfile } from '../../shared/types/index';

interface ResourceMarketplaceProps {
  items: MarketplaceItem[];
  currentUser: UserProfile;
  onInstallItem: (item: MarketplaceItem) => void;
  onPublishItem: (item: MarketplaceItem) => void;
}

export const ResourceMarketplace: React.FC<ResourceMarketplaceProps> = ({
  items,
  currentUser,
  onInstallItem,
  onPublishItem
}) => {
  const [selectedCategory, setSelectedCategory] = useState<MarketplaceCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState<MarketplaceItem | null>(null);

  const [showPublishModal, setShowPublishModal] = useState(false);
  const [pubTitle, setPubTitle] = useState('');
  const [pubCategory, setPubCategory] = useState<MarketplaceCategory>('workflow');
  const [pubSummary, setPubSummary] = useState('');
  const [pubPrice, setPubPrice] = useState(0);
  const [pubLicense, setPubLicense] = useState<'MIT' | 'Commercial' | 'Extended Team'>('MIT');
  const [pubTags, setPubTags] = useState('n8n, automation');

  const filteredItems = items.filter((item) => {
    const matchesCat = selectedCategory === 'all' || item.category === selectedCategory;
    const matchesSearch =
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCat && matchesSearch;
  });

  const handlePublishSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pubTitle.trim() || !pubSummary.trim()) return;

    const newItem: MarketplaceItem = {
      id: `mkt_${Date.now()}`,
      title: pubTitle.trim(),
      creator: currentUser,
      category: pubCategory,
      summary: pubSummary.trim(),
      description: pubSummary.trim(),
      priceUsd: Number(pubPrice),
      rating: 5.0,
      reviewsCount: 1,
      downloadsCount: 0,
      license: pubLicense,
      tags: pubTags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean),
      thumbnail: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80',
      manifest: {
        version: '1.0.0',
        dependencies: ['DevMatrix Workspace >= 2.0'],
        compatibleWith: ['n8n', 'Node.js']
      },
      installed: false
    };

    onPublishItem(newItem);
    setShowPublishModal(false);
    setPubTitle('');
    setPubSummary('');
    setPubPrice(0);
  };

  return (
    <div className="space-y-6">
      {/* 1. Header & Creator Ledger Banner */}
      <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 shadow-xs transition-colors">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight">
                Template & Resource Marketplace
              </h2>
              <span className="text-[11px] font-semibold text-[#3d523c] dark:text-[#7da575] bg-[#edf3ec] dark:bg-[#202d1f] px-2.5 py-0.5 rounded-full">
                Community Hub
              </span>
            </div>
            <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-1 max-w-xl leading-relaxed">
              Discover tested automation workflows, starter boilerplates, and AI agent templates ready to fork directly into your workspace.
            </p>
          </div>

          <button
            onClick={() => setShowPublishModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#7a1c30] hover:bg-[#8c223a] text-white font-semibold text-xs rounded-xl transition-all shadow-xs shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Publish a Template</span>
          </button>
        </div>

        {/* Creator Ecosystem Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5 mt-4 border-t border-[#e7dfd5] dark:border-[#2b382a]">
          <div className="p-3 bg-[#faf7f2] dark:bg-[#141b14] rounded-xl border border-[#eadecf] dark:border-[#222d21]">
            <span className="text-[11px] text-[#7d8778] dark:text-[#889885] block">Total Installations</span>
            <span className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef] mt-0.5 block">18,240</span>
          </div>

          <div className="p-3 bg-[#faf7f2] dark:bg-[#141b14] rounded-xl border border-[#eadecf] dark:border-[#222d21]">
            <span className="text-[11px] text-[#7d8778] dark:text-[#889885] block">Community Rating</span>
            <span className="text-sm font-bold text-[#3d523c] dark:text-[#7da575] mt-0.5 block">4.9 ★ (1.2k reviews)</span>
          </div>

          <div className="p-3 bg-[#faf7f2] dark:bg-[#141b14] rounded-xl border border-[#eadecf] dark:border-[#222d21]">
            <span className="text-[11px] text-[#7d8778] dark:text-[#889885] block">Verified Templates</span>
            <span className="text-sm font-bold text-[#7a1c30] dark:text-[#f092a8] mt-0.5 block">148 Active</span>
          </div>

          <div className="p-3 bg-[#faf7f2] dark:bg-[#141b14] rounded-xl border border-[#eadecf] dark:border-[#222d21]">
            <span className="text-[11px] text-[#7d8778] dark:text-[#889885] block">Creator Payouts</span>
            <span className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef] mt-0.5 block">$4,820 USD</span>
          </div>
        </div>
      </div>

      {/* 2. Pinterest-Style Category Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-3 shadow-xs transition-colors">
        <div className="flex items-center gap-2.5 flex-1 bg-[#f6f2eb] dark:bg-[#141b14] border border-[#e2d8cb] dark:border-[#263325] rounded-xl px-3 py-2">
          <Search className="w-4 h-4 text-[#7d8778] dark:text-[#889885]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search templates (e.g. n8n Stripe sync, Gemini agent, webhook handler)..."
            className="w-full bg-transparent text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none placeholder:text-[#889384] dark:placeholder:text-[#6a7967]"
          />
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {[
            { key: 'all', label: 'All Items' },
            { key: 'workflow', label: 'Automations (n8n)' },
            { key: 'template', label: 'Starters & Boilerplates' },
            { key: 'ai_agent', label: 'AI Agents' },
            { key: 'integration', label: 'Integrations' }
          ].map((cat) => (
            <button
              key={cat.key}
              onClick={() => setSelectedCategory(cat.key as any)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap transition-all ${
                selectedCategory === cat.key
                  ? 'bg-[#3d523c] text-white shadow-xs'
                  : 'bg-[#faf7f2] dark:bg-[#141b14] text-[#4d574a] dark:text-[#c7d5c4] hover:bg-[#ede7dd] dark:hover:bg-[#202b20] border border-[#eadecf] dark:border-[#243023]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Pinterest-Inspired Visual Discovery Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredItems.map((item) => (
          <div
            key={item.id}
            className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl overflow-hidden flex flex-col justify-between hover:shadow-md hover:border-[#3d523c] dark:hover:border-[#5b8753] transition-all group"
          >
            <div>
              {/* Card Thumbnail */}
              <div className="relative aspect-[16/9] overflow-hidden bg-[#f4efe8] dark:bg-[#121712]">
                <img
                  src={item.thumbnail}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                {/* Price Badge */}
                <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/90 dark:bg-black/90 backdrop-blur-md text-[#7a1c30] dark:text-[#f092a8] shadow-xs">
                  {item.priceUsd === 0 ? 'Free' : `$${item.priceUsd}`}
                </div>

                <div className="absolute bottom-3 left-3 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-black/60 backdrop-blur-md text-white">
                  {item.category === 'workflow' ? 'n8n Workflow' : item.category.toUpperCase()}
                </div>
              </div>

              {/* Body Content */}
              <div className="p-4 space-y-2.5">
                <div className="flex items-center justify-between text-[11px] text-[#7d8778] dark:text-[#889885]">
                  <div className="flex items-center gap-1.5">
                    <img
                      src={item.creator.avatar}
                      alt={item.creator.name}
                      className="w-4 h-4 rounded-full object-cover"
                    />
                    <span>{item.creator.name}</span>
                  </div>
                  <span className="flex items-center gap-1 text-[#3d523c] dark:text-[#7da575] font-semibold">
                    <Star className="w-3 h-3 fill-current" />
                    <span>{item.rating}</span>
                  </span>
                </div>

                <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef] group-hover:text-[#3d523c] dark:group-hover:text-[#7da575] transition-colors">
                  {item.title}
                </h3>

                <p className="text-xs text-[#5e6659] dark:text-[#9aa897] line-clamp-2 leading-relaxed">
                  {item.summary}
                </p>

                {/* Tags */}
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  {item.tags.slice(0, 3).map((t) => (
                    <span
                      key={t}
                      className="text-[10px] px-2 py-0.5 rounded-md bg-[#faf7f2] dark:bg-[#141b14] text-[#6d7768] dark:text-[#9aa897] border border-[#eadecf] dark:border-[#243023]"
                    >
                      #{t}
                    </span>
                  ))}
                  <span className="text-[10px] text-[#889885] ml-auto">
                    {item.downloadsCount} installs
                  </span>
                </div>
              </div>
            </div>

            {/* Card Footer Actions */}
            <div className="p-4 pt-2 border-t border-[#ece6dc] dark:border-[#263325] flex items-center justify-between gap-2">
              <button
                onClick={() => setSelectedItem(item)}
                className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white transition-colors"
              >
                Inspect Details
              </button>

              <button
                onClick={() => onInstallItem(item)}
                disabled={item.installed}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all shadow-xs ${
                  item.installed
                    ? 'bg-[#edf3ec] dark:bg-[#202b20] text-[#3d523c] dark:text-[#7da575]'
                    : 'bg-[#3d523c] hover:bg-[#466c40] text-white'
                }`}
              >
                {item.installed ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Installed</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    <span>Install to Autoship</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* 4. Item Detail & Manifest Inspector Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#ece6dc] dark:border-[#263325]">
              <div className="flex items-center gap-3">
                <img
                  src={selectedItem.thumbnail}
                  alt={selectedItem.title}
                  className="w-10 h-10 rounded-xl object-cover"
                />
                <div>
                  <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">{selectedItem.title}</h3>
                  <span className="text-xs text-[#5e6659] dark:text-[#9aa897]">By {selectedItem.creator.name}</span>
                </div>
              </div>

              <button
                onClick={() => setSelectedItem(null)}
                className="text-xs text-[#7d8778] hover:text-[#191c18] dark:hover:text-white"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-[#4d574a] dark:text-[#c7d5c4] leading-relaxed">
              {selectedItem.description}
            </p>

            <div className="bg-[#faf7f2] dark:bg-[#141b14] p-3.5 rounded-xl border border-[#eadecf] dark:border-[#222d21] space-y-2 text-xs">
              <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef] block">Manifest Specifications:</span>
              <div className="grid grid-cols-2 gap-2 text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                <div>Version: <span className="font-mono text-[#191c18] dark:text-[#f0f5ef]">{selectedItem.manifest.version}</span></div>
                <div>License: <span className="font-mono text-[#191c18] dark:text-[#f0f5ef]">{selectedItem.license}</span></div>
                <div className="col-span-2">
                  Dependencies: <span className="font-mono text-[#3d523c] dark:text-[#7da575]">{selectedItem.manifest.dependencies.join(', ')}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setSelectedItem(null)}
                className="px-4 py-2 text-xs text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white"
              >
                Close
              </button>

              <button
                onClick={() => {
                  onInstallItem(selectedItem);
                  setSelectedItem(null);
                }}
                className="px-4 py-2 bg-[#3d523c] hover:bg-[#466c40] text-white font-semibold text-xs rounded-xl shadow-xs transition-colors"
              >
                Install to Current Workspace
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Publish Template Modal */}
      {showPublishModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#ece6dc] dark:border-[#263325]">
              <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">Publish Template to Marketplace</h3>
              <button
                onClick={() => setShowPublishModal(false)}
                className="text-xs text-[#7d8778] hover:text-[#191c18] dark:hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handlePublishSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">Template Title</label>
                <input
                  type="text"
                  required
                  value={pubTitle}
                  onChange={(e) => setPubTitle(e.target.value)}
                  placeholder="e.g. Stripe Webhook to Slack & PostgreSQL"
                  className="w-full bg-[#f6f2eb] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">Category</label>
                  <select
                    value={pubCategory}
                    onChange={(e) => setPubCategory(e.target.value as any)}
                    className="w-full bg-[#f6f2eb] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
                  >
                    <option value="workflow">Automation (n8n)</option>
                    <option value="template">Starter Kit</option>
                    <option value="ai_agent">AI Agent</option>
                    <option value="integration">Integration</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">Price (USD)</label>
                  <input
                    type="number"
                    min="0"
                    value={pubPrice}
                    onChange={(e) => setPubPrice(Number(e.target.value))}
                    className="w-full bg-[#f6f2eb] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">Summary Description</label>
                <textarea
                  rows={3}
                  required
                  value={pubSummary}
                  onChange={(e) => setPubSummary(e.target.value)}
                  placeholder="Explain what this template accomplishes and requirements..."
                  className="w-full bg-[#f6f2eb] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">Tags (comma-separated)</label>
                <input
                  type="text"
                  value={pubTags}
                  onChange={(e) => setPubTags(e.target.value)}
                  placeholder="n8n, stripe, automation"
                  className="w-full bg-[#f6f2eb] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPublishModal(false)}
                  className="px-4 py-2 text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#7a1c30] hover:bg-[#8c223a] text-white font-semibold rounded-xl shadow-xs transition-colors"
                >
                  Publish Template
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
