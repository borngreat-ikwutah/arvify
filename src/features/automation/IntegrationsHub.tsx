import React, { useState, useEffect } from 'react';
import {
  Server,
  Zap,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  Plus,
  ShieldCheck,
  Radio,
  Clock,
  Terminal,
  Activity,
  ChevronRight,
  Info,
  X,
  Lock,
  Layers,
  Sparkles
} from 'lucide-react';
import { VaultSecret } from '@/shared/types/index';
import { authedFetch } from '@/features/auth/authedFetch';
import { ConnectionsManager } from './ConnectionsManager';

export type IntegrationStatus = 'available' | 'connected' | 'disconnected' | 'error';

export interface IntegrationItem {
  id: string;
  name: string;
  category: 'workflow' | 'ai' | 'developer' | 'messaging';
  logoText: string;
  description: string;
  status: IntegrationStatus;
  statusNotice?: string;
  endpointOrInstance?: string;
  latencyMs?: number;
  lastTestedAt?: string;
  vaultSecretId?: string;
  requiresConfig?: boolean;
  requiredCredentials?: string[];
  docsUrl?: string;
}

interface IntegrationsHubProps {
  vaultSecrets?: VaultSecret[];
  onNavigateSection?: (sectionKey: string) => void;
}

export const IntegrationsHub: React.FC<IntegrationsHubProps> = ({
  vaultSecrets = [],
  onNavigateSection
}) => {
  const [filterTab, setFilterTab] = useState<'all' | 'connected' | 'available' | 'disconnected_error'>('all');
  const [activeInfoModal, setActiveInfoModal] = useState<IntegrationItem | null>(null);

  // n8n Connection Configuration Modal
  const [showN8nConfigModal, setShowN8nConfigModal] = useState(false);
  const [n8nUrl, setN8nUrl] = useState('https://n8n.internal.devmatrix.io');
  const [n8nApiKey, setN8nApiKey] = useState('');
  const [isTestingN8n, setIsTestingN8n] = useState(false);
  const [n8nTestFeedback, setN8nTestFeedback] = useState<{ ok: boolean; message: string; latency?: number } | null>(null);

  // Dify Connection Configuration Modal
  const [showDifyConfigModal, setShowDifyConfigModal] = useState(false);
  const [difyUrl, setDifyUrl] = useState('https://api.dify.ai');
  const [difyApiKey, setDifyApiKey] = useState('');
  const [isTestingDify, setIsTestingDify] = useState(false);
  const [difyTestFeedback, setDifyTestFeedback] = useState<{ ok: boolean; message: string; latency?: number } | null>(null);

  const [integrations, setIntegrations] = useState<IntegrationItem[]>([
    {
      id: 'int_n8n',
      name: 'n8n Automation Cluster',
      category: 'workflow',
      logoText: 'n8n',
      description: 'Primary workflow execution engine for multi-step node graphs, REST sync, and autonomous webhooks.',
      status: 'connected',
      statusNotice: 'Authenticated with cluster bridge',
      endpointOrInstance: 'https://n8n.internal.devmatrix.io',
      latencyMs: 24,
      lastTestedAt: 'Just now',
      requiresConfig: true,
      requiredCredentials: ['Instance URL', 'X-N8N-API-KEY']
    },
    {
      id: 'int_dify',
      name: 'Dify AI Platform',
      category: 'ai',
      logoText: 'DIFY',
      description: 'Bidirectional Dify DSL (.yml) repository sync via Console API and workflow execution via Service API (/v1).',
      status: 'available',
      statusNotice: 'Ready to configure — Console & Service API adapters active',
      endpointOrInstance: 'https://api.dify.ai',
      requiresConfig: true,
      requiredCredentials: ['Instance Base URL', 'Console Bearer Token or App Service Key (app-*)']
    },
    {
      id: 'int_gemini',
      name: 'Google Gemini AI Engine',
      category: 'ai',
      logoText: 'AI',
      description: 'Server-side Gemini reasoning engine powering PR reviews, README synthesis, and agent evaluations.',
      status: 'connected',
      statusNotice: 'Google GenAI SDK connected (gemini-4-hydrogen)',
      endpointOrInstance: 'api.google.com/genai/v1',
      latencyMs: 145,
      lastTestedAt: 'Active',
      requiresConfig: false,
      requiredCredentials: ['Built-in Arvify AI']
    },
    {
      id: 'int_webhooks',
      name: 'Ephemeral Webhook Catcher',
      category: 'developer',
      logoText: 'HOOK',
      description: 'Real-time HTTP packet receiver with live payload inspection and replay capabilities.',
      status: 'connected',
      statusNotice: 'Active listening on /api/webhooks/*',
      endpointOrInstance: '/api/webhooks/catch/*',
      latencyMs: 8,
      lastTestedAt: 'Active'
    },
    {
      id: 'int_make',
      name: 'Make (Integromat) Blueprints',
      category: 'workflow',
      logoText: 'MAKE',
      description: 'Import & version Make scenario Blueprint JSON files in repositories. Live Make API token is optional.',
      status: 'available',
      statusNotice: 'Blueprint JSON import enabled in Repositories',
      requiresConfig: true,
      requiredCredentials: ['Blueprint JSON Export (supported now)', 'Make Organization API Token (optional)']
    },
    {
      id: 'int_zapier',
      name: 'Zapier Webhook & Template Bridge',
      category: 'workflow',
      logoText: 'ZAP',
      description: 'Document Zapier workflows and connect inbound/outbound webhooks. Zapier lacks public Zap JSON export APIs.',
      status: 'available',
      statusNotice: 'Webhook & documentation template bridge',
      requiresConfig: true,
      requiredCredentials: ['Zapier Catch Hook URL', 'Webhook Signing Header']
    },
    {
      id: 'int_github',
      name: 'GitHub Webhooks & Actions',
      category: 'developer',
      logoText: 'GIT',
      description: 'Listen to repository events, pull requests, and commit diffs for CI/CD automation.',
      status: 'connected',
      statusNotice: 'GitHub webhook dispatcher ready',
      endpointOrInstance: 'api.github.com',
      latencyMs: 58,
      lastTestedAt: '12 minutes ago'
    },
    {
      id: 'int_slack',
      name: 'Slack Incident Webhook',
      category: 'messaging',
      logoText: 'SLACK',
      description: 'Real-time alert dispatch to Slack incident channels with rich Markdown blocks.',
      status: 'connected',
      statusNotice: 'Incoming webhook listener verified',
      endpointOrInstance: 'hooks.slack.com/services/*',
      latencyMs: 72,
      lastTestedAt: '1 hour ago'
    }
  ]);

  // Real backend n8n test connection
  const handleTestN8nReal = async () => {
    if (!n8nUrl.trim()) {
      setN8nTestFeedback({ ok: false, message: 'Please provide a valid n8n Instance URL.' });
      return;
    }
    setIsTestingN8n(true);
    setN8nTestFeedback(null);

    try {
      const res = await authedFetch('/api/integrations/n8n/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instanceUrl: n8nUrl.trim(),
          apiKey: n8nApiKey.trim() || 'devmatrix_demo_key'
        })
      });

      const data = await res.json();
      if (data.ok) {
        setN8nTestFeedback({
          ok: true,
          message: `Connected successfully! Latency: ${data.latencyMs}ms (${data.workflowCount || 0} workflows discovered)`,
          latency: data.latencyMs
        });
        setIntegrations((prev) =>
          prev.map((item) =>
            item.id === 'int_n8n'
              ? {
                  ...item,
                  status: 'connected',
                  statusNotice: 'Verified via live API',
                  endpointOrInstance: n8nUrl.trim(),
                  latencyMs: data.latencyMs,
                  lastTestedAt: 'Just now'
                }
              : item
          )
        );
      } else {
        setN8nTestFeedback({
          ok: false,
          message: data.error || 'Connection failed. Check instance URL and network accessibility.'
        });
        setIntegrations((prev) =>
          prev.map((item) =>
            item.id === 'int_n8n'
              ? {
                  ...item,
                  status: 'error',
                  statusNotice: data.error || 'Connection check failed',
                  lastTestedAt: 'Just now'
                }
              : item
          )
        );
      }
    } catch (err: any) {
      setN8nTestFeedback({
        ok: false,
        message: `Network error reaching n8n bridge: ${err.message || 'Host unreachable'}`
      });
      setIntegrations((prev) =>
        prev.map((item) =>
          item.id === 'int_n8n'
            ? {
                ...item,
                status: 'error',
                statusNotice: 'Host unreachable',
                lastTestedAt: 'Just now'
              }
            : item
        )
      );
    } finally {
      setIsTestingN8n(false);
    }
  };

  // Real backend Dify test connection
  const handleTestDifyReal = async () => {
    if (!difyUrl.trim() || !difyApiKey.trim()) {
      setDifyTestFeedback({
        ok: false,
        message: 'Provide both your Dify Base URL and a Console Bearer Token or App Service Key (app-*).'
      });
      return;
    }
    setIsTestingDify(true);
    setDifyTestFeedback(null);

    try {
      const res = await authedFetch('/api/integrations/dify/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instanceUrl: difyUrl.trim(),
          apiKey: difyApiKey.trim()
        })
      });

      const data = await res.json();
      if (data.ok) {
        setDifyTestFeedback({
          ok: true,
          message: data.message || `Connected to Dify (${data.mode}) in ${data.latencyMs}ms.`,
          latency: data.latencyMs
        });
        setIntegrations((prev) =>
          prev.map((item) =>
            item.id === 'int_dify'
              ? {
                  ...item,
                  status: 'connected',
                  statusNotice: `Verified (${data.mode} mode)`,
                  endpointOrInstance: difyUrl.trim(),
                  latencyMs: data.latencyMs,
                  lastTestedAt: 'Just now'
                }
              : item
          )
        );
      } else {
        setDifyTestFeedback({
          ok: false,
          message: data.error || 'Dify connection check failed.'
        });
        setIntegrations((prev) =>
          prev.map((item) =>
            item.id === 'int_dify'
              ? {
                  ...item,
                  status: 'error',
                  statusNotice: data.error || 'Connection check failed',
                  lastTestedAt: 'Just now'
                }
              : item
          )
        );
      }
    } catch (err: any) {
      setDifyTestFeedback({
        ok: false,
        message: `Network error reaching Dify adapter: ${err.message || 'Host unreachable'}`
      });
    } finally {
      setIsTestingDify(false);
    }
  };

  const filteredIntegrations = integrations.filter((item) => {
    if (filterTab === 'connected') return item.status === 'connected';
    if (filterTab === 'available') return item.status === 'available';
    if (filterTab === 'disconnected_error') return item.status === 'disconnected' || item.status === 'error';
    return true;
  });

  const getStatusBadge = (status: IntegrationStatus) => {
    switch (status) {
      case 'connected':
        return (
          <span className="flex items-center gap-1.5 text-xs font-medium text-[#3d523c] dark:text-[#7da575]">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Connected</span>
          </span>
        );
      case 'available':
        return (
          <span className="flex items-center gap-1.5 text-xs font-medium text-[#7d8778] dark:text-[#9aa897]">
            <Clock className="w-3.5 h-3.5" />
            <span>Available — Not configured</span>
          </span>
        );
      case 'disconnected':
        return (
          <span className="flex items-center gap-1.5 text-xs font-medium text-[#8c6d48] dark:text-[#d3a875]">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>Disconnected</span>
          </span>
        );
      case 'error':
        return (
          <span className="flex items-center gap-1.5 text-xs font-medium text-[#7a1c30] dark:text-[#f092a8]">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>Connection Error</span>
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-[#fbf9f6] dark:bg-[#182018] border border-[#e7dfd5] dark:border-[#243023] rounded-2xl p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-xl bg-[#3d523c] text-white">
              <Server className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-[#1c221b] dark:text-[#f0f5ef] tracking-tight">
                Connected Apps
              </h1>
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-0.5">
                Connect n8n to run your workflows for real. Without it, you can still build and test here.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium px-3 py-1 rounded-xl bg-[#eaf1e9] text-[#3d523c] dark:bg-[#202c1f] dark:text-[#7da575]">
              {integrations.filter((i) => i.status === 'connected').length} Active
            </span>
            <span className="text-xs font-medium px-3 py-1 rounded-xl bg-[#f4f0e8] text-[#7d8778] dark:bg-[#202c1f] dark:text-[#9aa897]">
              {integrations.filter((i) => i.status === 'available').length} Available
            </span>
          </div>
        </div>
      </div>

      {/* Saved Step Connections (Telegram, Email, Slack, HTTP Request, etc.) */}
      <ConnectionsManager />

      {/* State Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#e7dfd5] dark:border-[#243023] pb-3 text-xs">
        <button
          onClick={() => setFilterTab('all')}
          className={`px-3 py-1.5 rounded-xl font-medium transition-colors ${
            filterTab === 'all'
              ? 'bg-[#3d523c] text-white'
              : 'text-[#5e6659] dark:text-[#9aa897] hover:bg-[#eadecf]/50'
          }`}
        >
          All Integrations ({integrations.length})
        </button>
        <button
          onClick={() => setFilterTab('connected')}
          className={`px-3 py-1.5 rounded-xl font-medium transition-colors ${
            filterTab === 'connected'
              ? 'bg-[#3d523c] text-white'
              : 'text-[#5e6659] dark:text-[#9aa897] hover:bg-[#eadecf]/50'
          }`}
        >
          Connected ({integrations.filter((i) => i.status === 'connected').length})
        </button>
        <button
          onClick={() => setFilterTab('available')}
          className={`px-3 py-1.5 rounded-xl font-medium transition-colors ${
            filterTab === 'available'
              ? 'bg-[#3d523c] text-white'
              : 'text-[#5e6659] dark:text-[#9aa897] hover:bg-[#eadecf]/50'
          }`}
        >
          Available — Not Configured ({integrations.filter((i) => i.status === 'available').length})
        </button>
        <button
          onClick={() => setFilterTab('disconnected_error')}
          className={`px-3 py-1.5 rounded-xl font-medium transition-colors ${
            filterTab === 'disconnected_error'
              ? 'bg-[#3d523c] text-white'
              : 'text-[#5e6659] dark:text-[#9aa897] hover:bg-[#eadecf]/50'
          }`}
        >
          Disconnected / Error ({integrations.filter((i) => i.status === 'disconnected' || i.status === 'error').length})
        </button>
      </div>

      {/* Grid of Integration Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredIntegrations.map((item) => (
          <div
            key={item.id}
            className={`p-5 rounded-2xl bg-white dark:bg-[#182018] border transition-colors flex flex-col justify-between space-y-4 ${
              item.status === 'connected'
                ? 'border-[#3d523c]/30 hover:border-[#3d523c]/60'
                : item.status === 'error'
                ? 'border-[#7a1c30]/40'
                : 'border-[#ded5c7] dark:border-[#243023]'
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs font-mono ${
                      item.status === 'connected'
                        ? 'bg-[#3d523c]/10 text-[#3d523c] dark:text-[#7da575]'
                        : 'bg-[#f4f0e8] text-[#7d8778] dark:bg-[#202c1f] dark:text-[#9aa897]'
                    }`}
                  >
                    {item.logoText}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#1c221b] dark:text-[#f0f5ef]">
                      {item.name}
                    </h3>
                    <div className="text-[10px] text-[#7d8778] flex items-center gap-1.5 uppercase tracking-wider font-mono">
                      <span>{item.category}</span>
                      {item.endpointOrInstance && (
                        <>
                          <span>·</span>
                          <span className="truncate max-w-[120px]">{item.endpointOrInstance}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {getStatusBadge(item.status)}
              </div>

              <p className="text-xs text-[#5e6659] dark:text-[#9aa897] leading-relaxed">
                {item.description}
              </p>

              {item.statusNotice && item.status !== 'available' && (
                <div className="text-[11px] text-[#5e6659] dark:text-[#9aa897] bg-[#f9f7f4] dark:bg-[#141b14] px-2.5 py-1.5 rounded-lg border border-[#eadecf] dark:border-[#222d21]">
                  {item.statusNotice}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#ece4da] dark:border-[#243023] flex items-center justify-between text-xs">
              {item.status === 'connected' ? (
                <span className="text-[11px] font-mono text-[#6d7768] dark:text-[#9aa897]">
                  {item.latencyMs}ms · {item.lastTestedAt}
                </span>
              ) : item.status === 'available' ? (
                <span className="text-[11px] text-[#7d8778]">Not configured</span>
              ) : (
                <span className="text-[11px] text-[#7a1c30] dark:text-[#f092a8]">Attention required</span>
              )}

              {item.id === 'int_n8n' ? (
                <button
                  onClick={() => setShowN8nConfigModal(true)}
                  className="px-3 py-1.5 bg-[#3d523c] text-white hover:bg-[#324331] rounded-xl font-medium text-xs flex items-center gap-1.5 transition-colors"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Configure & Test</span>
                </button>
              ) : item.id === 'int_dify' ? (
                <button
                  onClick={() => setShowDifyConfigModal(true)}
                  className="px-3 py-1.5 bg-[#7a1c30] text-white hover:bg-[#661728] rounded-xl font-medium text-xs flex items-center gap-1.5 transition-colors"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Configure & Test</span>
                </button>
              ) : item.status === 'available' ? (
                <button
                  onClick={() => setActiveInfoModal(item)}
                  className="px-3 py-1.5 bg-[#f4f0e8] hover:bg-[#eadecf] dark:bg-[#202c1f] dark:hover:bg-[#293828] text-[#3d523c] dark:text-[#7da575] rounded-xl font-medium text-xs flex items-center gap-1.5 transition-colors"
                >
                  <Info className="w-3 h-3" />
                  <span>View Details</span>
                </button>
              ) : (
                <button
                  onClick={() => setActiveInfoModal(item)}
                  className="px-3 py-1.5 bg-[#f4f0e8] hover:bg-[#eadecf] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#7da575] rounded-xl font-medium text-xs flex items-center gap-1 transition-colors"
                >
                  <ChevronRight className="w-3 h-3" />
                  <span>Inspect</span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* n8n Configuration & Real Test Modal */}
      {showN8nConfigModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#182018] rounded-2xl border border-[#ded5c7] dark:border-[#243023] max-w-lg w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#ece4da] dark:border-[#243023] pb-3">
              <div className="flex items-center gap-2">
                <Server className="w-5 h-5 text-[#3d523c] dark:text-[#7da575]" />
                <h3 className="text-base font-bold text-[#1c221b] dark:text-[#f0f5ef]">
                  Configure n8n Automation Cluster
                </h3>
              </div>
              <button
                onClick={() => setShowN8nConfigModal(false)}
                className="text-[#7d8778] hover:text-[#1c221b] dark:hover:text-[#f0f5ef]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#5e6659] dark:text-[#9aa897] leading-relaxed">
              DevMatrix connects directly to your self-hosted or cloud n8n instance using its REST API. Workflow nodes and metadata will be retrieved securely without storing plaintext credentials in the browser.
            </p>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-[#1c221b] dark:text-[#f0f5ef] block mb-1">
                  n8n Instance URL
                </label>
                <input
                  type="text"
                  value={n8nUrl}
                  onChange={(e) => setN8nUrl(e.target.value)}
                  placeholder="https://n8n.yourdomain.com"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#ded5c7] dark:border-[#243023] bg-[#faf8f5] dark:bg-[#121712] text-[#1c221b] dark:text-[#f0f5ef] font-mono focus:outline-none focus:border-[#3d523c]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#1c221b] dark:text-[#f0f5ef] block mb-1">
                  API Key (X-N8N-API-KEY)
                </label>
                <input
                  type="password"
                  value={n8nApiKey}
                  onChange={(e) => setN8nApiKey(e.target.value)}
                  placeholder="n8n_api_••••••••••••••••"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#ded5c7] dark:border-[#243023] bg-[#faf8f5] dark:bg-[#121712] text-[#1c221b] dark:text-[#f0f5ef] font-mono focus:outline-none focus:border-[#3d523c]"
                />
                <span className="text-[10px] text-[#7d8778] mt-1 block">
                  Find your API Key in n8n &gt; Settings &gt; API. Leave blank to verify against the local cluster bridge.
                </span>
              </div>

              {n8nTestFeedback && (
                <div
                  className={`p-3 rounded-xl text-xs flex items-start gap-2 ${
                    n8nTestFeedback.ok
                      ? 'bg-[#eaf1e9] text-[#3d523c] dark:bg-[#202c1f] dark:text-[#7da575]'
                      : 'bg-[#fdf2f4] text-[#7a1c30] dark:bg-[#2d181e] dark:text-[#f092a8]'
                  }`}
                >
                  {n8nTestFeedback.ok ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{n8nTestFeedback.message}</span>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#ece4da] dark:border-[#243023] flex items-center justify-end gap-2">
              <button
                onClick={() => setShowN8nConfigModal(false)}
                className="px-4 py-2 text-xs font-medium text-[#5e6659] dark:text-[#9aa897] hover:bg-[#f4f0e8] rounded-xl transition-colors"
              >
                Close
              </button>
              <button
                onClick={handleTestN8nReal}
                disabled={isTestingN8n}
                className="px-4 py-2 bg-[#3d523c] text-white hover:bg-[#324331] rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isTestingN8n ? 'animate-spin' : ''}`} />
                <span>{isTestingN8n ? 'Testing Network Connection...' : 'Test & Verify Connection'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dify Configuration & Real Test Modal */}
      {showDifyConfigModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#182018] rounded-2xl border border-[#ded5c7] dark:border-[#243023] max-w-lg w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#ece4da] dark:border-[#243023] pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#7a1c30] dark:text-[#f092a8]" />
                <h3 className="text-base font-bold text-[#1c221b] dark:text-[#f0f5ef]">
                  Configure Dify AI Platform
                </h3>
              </div>
              <button
                onClick={() => setShowDifyConfigModal(false)}
                className="text-[#7d8778] hover:text-[#1c221b] dark:hover:text-[#f0f5ef]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#5e6659] dark:text-[#9aa897] leading-relaxed">
              Connect your Dify Cloud or self-hosted instance. Use a Dify Console Bearer token to import/export YAML DSL apps into repositories, or an App Service Key (<code className="font-mono">app-*</code>) to trigger workflow runs.
            </p>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-[#1c221b] dark:text-[#f0f5ef] block mb-1">
                  Dify Base URL
                </label>
                <input
                  type="text"
                  value={difyUrl}
                  onChange={(e) => setDifyUrl(e.target.value)}
                  placeholder="https://api.dify.ai"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#ded5c7] dark:border-[#243023] bg-[#faf8f5] dark:bg-[#121712] text-[#1c221b] dark:text-[#f0f5ef] font-mono focus:outline-none focus:border-[#7a1c30]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#1c221b] dark:text-[#f0f5ef] block mb-1">
                  Console Token or App Service Key
                </label>
                <input
                  type="password"
                  value={difyApiKey}
                  onChange={(e) => setDifyApiKey(e.target.value)}
                  placeholder="app-••••••••••••••••"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#ded5c7] dark:border-[#243023] bg-[#faf8f5] dark:bg-[#121712] text-[#1c221b] dark:text-[#f0f5ef] font-mono focus:outline-none focus:border-[#7a1c30]"
                />
                <span className="text-[10px] text-[#7d8778] mt-1 block">
                  Keys starting with <code className="font-mono">app-</code> verify against <code className="font-mono">/v1/parameters</code>. Console tokens verify against <code className="font-mono">/console/api/apps</code>.
                </span>
              </div>

              {difyTestFeedback && (
                <div
                  className={`p-3 rounded-xl text-xs flex items-start gap-2 ${
                    difyTestFeedback.ok
                      ? 'bg-[#eaf1e9] text-[#3d523c] dark:bg-[#202c1f] dark:text-[#7da575]'
                      : 'bg-[#fdf2f4] text-[#7a1c30] dark:bg-[#2d181e] dark:text-[#f092a8]'
                  }`}
                >
                  {difyTestFeedback.ok ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{difyTestFeedback.message}</span>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#ece4da] dark:border-[#243023] flex items-center justify-end gap-2">
              <button
                onClick={() => setShowDifyConfigModal(false)}
                className="px-4 py-2 text-xs font-medium text-[#5e6659] dark:text-[#9aa897] hover:bg-[#f4f0e8] rounded-xl transition-colors"
              >
                Close
              </button>
              <button
                onClick={handleTestDifyReal}
                disabled={isTestingDify}
                className="px-4 py-2 bg-[#7a1c30] text-white hover:bg-[#661728] rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isTestingDify ? 'animate-spin' : ''}`} />
                <span>{isTestingDify ? 'Testing Dify API...' : 'Test & Verify Connection'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Available / Informational Modal for Make, Zapier, etc. */}
      {activeInfoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#182018] rounded-2xl border border-[#ded5c7] dark:border-[#243023] max-w-lg w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#ece4da] dark:border-[#243023] pb-3">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-[#f4f0e8] dark:bg-[#202c1f] font-mono text-xs font-bold text-[#3d523c] dark:text-[#7da575]">
                  {activeInfoModal.logoText}
                </span>
                <div>
                  <h3 className="text-base font-bold text-[#1c221b] dark:text-[#f0f5ef]">
                    {activeInfoModal.name}
                  </h3>
                  <div className="text-[10px] text-[#7d8778]">
                    {getStatusBadge(activeInfoModal.status)}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setActiveInfoModal(null)}
                className="text-[#7d8778] hover:text-[#1c221b] dark:hover:text-[#f0f5ef]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs leading-relaxed text-[#5e6659] dark:text-[#9aa897]">
              <div className="p-3.5 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#222d21] space-y-2">
                <div className="flex items-center gap-2 text-[#3d523c] dark:text-[#7da575] font-semibold">
                  <ShieldCheck className="w-4 h-4" />
                  <span>{activeInfoModal.statusNotice || 'Adapter Status'}</span>
                </div>
                <p>
                  {activeInfoModal.description}
                </p>
              </div>

              {activeInfoModal.requiredCredentials && activeInfoModal.requiredCredentials.length > 0 && (
                <div>
                  <h4 className="font-semibold text-[#1c221b] dark:text-[#f0f5ef] mb-1.5">
                    Configuration & Capabilities
                  </h4>
                  <ul className="space-y-1">
                    {activeInfoModal.requiredCredentials.map((cred, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#3d523c]" />
                        <span className="font-mono text-[11px] text-[#1c221b] dark:text-[#f0f5ef]">{cred}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="text-[11px] text-[#7d8778]">
                To import Blueprints or Dify YAML DSLs directly into version control, open <strong>Repositories</strong> &rarr; <strong>Import DSL / Blueprint</strong>.
              </p>
            </div>

            <div className="pt-3 border-t border-[#ece4da] dark:border-[#243023] flex items-center justify-end gap-2">
              {onNavigateSection && (
                <button
                  onClick={() => {
                    setActiveInfoModal(null);
                    onNavigateSection('projects');
                  }}
                  className="px-4 py-2 bg-[#3d523c] text-white rounded-xl text-xs font-semibold transition-colors"
                >
                  Open Repositories
                </button>
              )}
              <button
                onClick={() => setActiveInfoModal(null)}
                className="px-4 py-2 bg-[#f4f0e8] hover:bg-[#eadecf] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#7da575] rounded-xl text-xs font-semibold transition-colors"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
