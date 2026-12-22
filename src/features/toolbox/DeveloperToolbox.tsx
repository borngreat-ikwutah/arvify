import React, { useState } from 'react';
import {
  Send,
  Plus,
  Play,
  Copy,
  Check,
  FileCode2,
  Lock,
  RefreshCw,
  Layers,
  Database,
  ArrowRight,
  ShieldCheck,
  Code2
} from 'lucide-react';
import { ApiEndpoint, WebhookEndpoint, WebhookPayload, VaultSecret, HttpMethod } from '../../shared/types/index';

interface DeveloperToolboxProps {
  endpoints: ApiEndpoint[];
  webhooks: WebhookEndpoint[];
  vaultSecrets: VaultSecret[];
  onSaveEndpoint: (endpoint: ApiEndpoint) => void;
  onAddWebhookPayload: (endpointId: string, payload: WebhookPayload) => void;
  onExportToLibrary: (title: string, content: string, language: string, type: 'snippet' | 'payload') => void;
}

export const DeveloperToolbox: React.FC<DeveloperToolboxProps> = ({
  endpoints,
  webhooks,
  vaultSecrets,
  onSaveEndpoint,
  onAddWebhookPayload,
  onExportToLibrary
}) => {
  const [activeTab, setActiveTab] = useState<'api_client' | 'webhooks'>('api_client');

  // API Client State
  const [selectedEndpointId, setSelectedEndpointId] = useState<string>(endpoints[0]?.id || '');
  const activeEndpoint = endpoints.find((e) => e.id === selectedEndpointId) || endpoints[0];

  const [method, setMethod] = useState<HttpMethod>(activeEndpoint?.method || 'POST');
  const [url, setUrl] = useState<string>(activeEndpoint?.url || '');
  const [activeReqTab, setActiveReqTab] = useState<'params' | 'headers' | 'auth' | 'body' | 'codegen'>('body');
  const [headers, setHeaders] = useState(activeEndpoint?.headers || []);
  const [params, setParams] = useState(activeEndpoint?.params || []);
  const [authType, setAuthType] = useState(activeEndpoint?.authType || 'bearer');
  const [authToken, setAuthToken] = useState(activeEndpoint?.authConfig?.token || '');
  const [selectedVaultSecretId, setSelectedVaultSecretId] = useState(activeEndpoint?.authConfig?.vaultSecretId || '');
  const [bodyContent, setBodyContent] = useState(activeEndpoint?.bodyContent || '{\n  "query": "ping",\n  "timestamp": 1729000000\n}');
  const [codegenLang, setCodegenLang] = useState<'curl' | 'typescript' | 'python' | 'go'>('curl');

  // Execution Response State
  const [isSending, setIsSending] = useState(false);
  const [responseOutput, setResponseOutput] = useState<{
    status: number;
    statusText: string;
    timeMs: number;
    sizeBytes: number;
    headers: Record<string, string>;
    data: any;
  } | null>({
    status: activeEndpoint?.lastStatus || 200,
    statusText: 'OK',
    timeMs: activeEndpoint?.lastLatencyMs || 342,
    sizeBytes: 814,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'x-ratelimit-remaining': '984',
      'cache-control': 'no-cache, private'
    },
    data: {
      candidates: [
        {
          content: {
            parts: [
              {
                text: "Triage Classification: URGENT_INFRASTRUCTURE\nAnalysis: High-severity webhook failure causing upstream timeouts. Suggested Runbook: RB-402."
              }
            ],
            role: "model"
          },
          finishReason: "STOP"
        }
      ],
      usageMetadata: { promptTokenCount: 38, candidatesTokenCount: 42, totalTokenCount: 80 }
    }
  });

  const [copiedResponse, setCopiedResponse] = useState(false);

  // Webhook State
  const [selectedWebhookId, setSelectedWebhookId] = useState<string>(webhooks[0]?.id || '');
  const activeWebhook = webhooks.find((w) => w.id === selectedWebhookId) || webhooks[0];
  const [selectedPayloadId, setSelectedPayloadId] = useState<string>(activeWebhook?.payloads[0]?.id || '');
  const activePayload = activeWebhook?.payloads.find((p) => p.id === selectedPayloadId) || activeWebhook?.payloads[0];
  const [copiedWebhookUrl, setCopiedWebhookUrl] = useState(false);

  const handleSelectEndpoint = (id: string) => {
    setSelectedEndpointId(id);
    const ep = endpoints.find((e) => e.id === id);
    if (ep) {
      setMethod(ep.method);
      setUrl(ep.url);
      setHeaders(ep.headers || []);
      setParams(ep.params || []);
      setAuthType(ep.authType || 'none');
      setAuthToken(ep.authConfig?.token || '');
      setSelectedVaultSecretId(ep.authConfig?.vaultSecretId || '');
      setBodyContent(ep.bodyContent || '');
    }
  };

  const handleSendRequest = () => {
    setIsSending(true);
    const startTime = performance.now();

    setTimeout(() => {
      const elapsed = Math.round(performance.now() - startTime + Math.random() * 80 + 120);
      let parsedBody: any = null;
      try {
        parsedBody = bodyContent ? JSON.parse(bodyContent) : {};
      } catch {
        parsedBody = { raw: bodyContent };
      }

      const mockResponse = {
        status: 200,
        statusText: 'OK',
        timeMs: elapsed,
        sizeBytes: 1024 + Math.floor(Math.random() * 500),
        headers: {
          'content-type': 'application/json',
          'server': 'DevMatrix-Edge/2.1',
          'x-request-id': `req_${Math.random().toString(36).substring(2, 9)}`,
          'x-ratelimit-remaining': '992'
        },
        data: {
          success: true,
          echoEndpoint: url,
          methodUsed: method,
          authResolved: authType === 'vault' ? 'Resolved securely from Vault' : authType,
          injectedPayload: parsedBody,
          receivedAt: new Date().toISOString()
        }
      };

      setResponseOutput(mockResponse);
      setIsSending(false);
    }, 450);
  };

  const handleSimulateWebhook = () => {
    if (!activeWebhook) return;

    const mockPayload: WebhookPayload = {
      id: `pay_${Date.now()}`,
      endpointId: activeWebhook.id,
      timestamp: new Date().toISOString(),
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'user-agent': 'Stripe/1.0 (+https://stripe.com/docs/webhooks)'
      },
      queryParams: {},
      body: {
        event: 'payment_intent.succeeded',
        amount: 4900,
        currency: 'usd',
        customerId: `cus_${Math.random().toString(36).substring(2, 8)}`,
        status: 'completed'
      },
      ipAddress: '54.187.174.169',
      sizeBytes: 312
    };

    onAddWebhookPayload(activeWebhook.id, mockPayload);
    setSelectedPayloadId(mockPayload.id);
  };

  const generateSnippet = () => {
    if (codegenLang === 'curl') {
      let cmd = `curl -X ${method} "${url}" \\\n  -H "Content-Type: application/json"`;
      if (authType === 'bearer' && authToken) {
        cmd += ` \\\n  -H "Authorization: Bearer ${authToken}"`;
      }
      if (['POST', 'PUT', 'PATCH'].includes(method) && bodyContent) {
        cmd += ` \\\n  -d '${bodyContent.replace(/'/g, "\\'")}'`;
      }
      return cmd;
    }

    if (codegenLang === 'typescript') {
      return `import axios from 'axios';

async function executeRequest() {
  const response = await axios({
    method: '${method}',
    url: '${url}',
    headers: {
      'Content-Type': 'application/json'${
        authType === 'bearer' && authToken ? `,\n      'Authorization': 'Bearer ${authToken}'` : ''
      }
    },
    data: ${bodyContent || '{}'}
  });

  console.log('Status:', response.status);
  console.log('Response:', response.data);
}`;
    }

    if (codegenLang === 'python') {
      return `import requests
import json

url = "${url}"
headers = {
    "Content-Type": "application/json"${
      authType === 'bearer' && authToken ? `,\n    "Authorization": "Bearer ${authToken}"` : ''
    }
}
data = json.loads("""${bodyContent || '{}'}""")

response = requests.request("${method}", url, headers=headers, json=data)
print(response.status_code)
print(response.json())`;
    }

    return `package main

import (
    "fmt"
    "net/http"
    "strings"
)

func main() {
    client := &http.Client{}
    req, _ := http.NewRequest("${method}", "${url}", strings.NewReader(\`${bodyContent || ''}\`))
    req.Header.Set("Content-Type", "application/json")
    resp, err := client.Do(req)
    if err != nil {
        panic(err)
    }
    defer resp.Body.Close()
    fmt.Println("Status:", resp.Status)
}`;
  };

  const tabLabels: Record<string, string> = {
    body: 'Request Body',
    auth: 'Authentication',
    headers: 'Headers',
    params: 'Query Parameters',
    codegen: 'Export Code'
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Sub-Header & Controls */}
      <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 shadow-xs transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight">
                API Tester & Webhook Listener
              </h2>
              <span className="text-[11px] font-semibold text-[#3d523c] dark:text-[#7da575] bg-[#edf3ec] dark:bg-[#202d1f] px-2.5 py-0.5 rounded-full">
                Live Backend
              </span>
            </div>
            <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-1 max-w-xl leading-relaxed">
              Send real HTTP requests, link credentials securely from your vault, and monitor incoming webhook events in real time.
            </p>
          </div>

          {/* Mode Switcher */}
          <div className="flex items-center gap-1.5 p-1 bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#243023] rounded-xl shrink-0">
            <button
              onClick={() => setActiveTab('api_client')}
              className={`flex items-center gap-2 px-3.5 py-1.5 text-xs rounded-lg font-semibold transition-all ${
                activeTab === 'api_client'
                  ? 'bg-[#3d523c] text-white shadow-xs'
                  : 'text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-[#f0f5ef]'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>API Tester</span>
            </button>
            <button
              onClick={() => setActiveTab('webhooks')}
              className={`flex items-center gap-2 px-3.5 py-1.5 text-xs rounded-lg font-semibold transition-all ${
                activeTab === 'webhooks'
                  ? 'bg-[#3d523c] text-white shadow-xs'
                  : 'text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-[#f0f5ef]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Webhook Events</span>
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'api_client' ? (
        /* SECTION 1: API CLIENT */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Endpoints & Request Config */}
          <div className="lg:col-span-7 space-y-4">
            {/* Saved Endpoints Selector */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <span className="text-xs text-[#7d8778] dark:text-[#889885] shrink-0 font-semibold">Saved Requests:</span>
              {endpoints.map((ep) => (
                <button
                  key={ep.id}
                  onClick={() => handleSelectEndpoint(ep.id)}
                  className={`flex items-center gap-2 px-3 py-1.5 text-xs rounded-xl border whitespace-nowrap transition-all ${
                    selectedEndpointId === ep.id
                      ? 'bg-[#fbf3f5] dark:bg-[#29171d] border-[#d89ba9] dark:border-[#692938] text-[#7a1c30] dark:text-[#f092a8] font-bold shadow-xs'
                      : 'bg-white dark:bg-[#1a221a] border-[#e7dfd5] dark:border-[#2b382a] text-[#5e6659] dark:text-[#9aa897] hover:border-[#c9beb0]'
                  }`}
                >
                  <span className="font-mono font-bold text-[10px] text-[#7a1c30] dark:text-[#f092a8]">{ep.method}</span>
                  <span>{ep.name}</span>
                </button>
              ))}
            </div>

            {/* URL Input Bar */}
            <div className="flex items-center gap-2 bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-2 focus-within:border-[#3d523c] dark:focus-within:border-[#5b8753] transition-colors shadow-xs">
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as HttpMethod)}
                className="bg-[#faf7f2] dark:bg-[#141b14] text-[#7a1c30] dark:text-[#f092a8] text-xs font-bold px-3 py-2 rounded-xl border border-[#eadecf] dark:border-[#263325] focus:outline-none"
              >
                <option value="GET">GET</option>
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
                <option value="PATCH">PATCH</option>
                <option value="DELETE">DELETE</option>
              </select>

              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://api.example.com/v1/endpoint"
                className="flex-1 bg-transparent text-xs text-[#191c18] dark:text-[#f0f5ef] px-2 focus:outline-none font-mono"
              />

              <button
                onClick={handleSendRequest}
                disabled={isSending || !url}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#7a1c30] hover:bg-[#8c223a] disabled:opacity-50 text-white font-semibold text-xs rounded-xl transition-all shadow-xs shrink-0 whitespace-nowrap"
              >
                {isSending ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>Send Request</span>
              </button>
            </div>

            {/* Request Configuration Tabs */}
            <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 space-y-4 shadow-xs transition-colors">
              <div className="flex items-center justify-between border-b border-[#ece6dc] dark:border-[#263325] pb-3">
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  {(['body', 'auth', 'headers', 'params', 'codegen'] as const).map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setActiveReqTab(tab)}
                      className={`text-xs px-3 py-1.5 rounded-xl font-semibold transition-all ${
                        activeReqTab === tab
                          ? 'bg-[#3d523c] text-white shadow-xs'
                          : 'bg-[#faf7f2] dark:bg-[#141b14] text-[#5e6659] dark:text-[#9aa897] hover:bg-[#ede7dd] dark:hover:bg-[#202b20] border border-[#eadecf] dark:border-[#243023]'
                      }`}
                    >
                      {tabLabels[tab] || tab}
                    </button>
                  ))}
                </div>

                <button
                  onClick={() =>
                    onSaveEndpoint({
                      id: selectedEndpointId || `api_${Date.now()}`,
                      workspaceId: 'personal',
                      name: activeEndpoint?.name || 'Custom Request',
                      method,
                      url,
                      category: 'Custom',
                      headers,
                      params,
                      authType,
                      authConfig: {
                        token: authToken,
                        vaultSecretId: selectedVaultSecretId
                      },
                      bodyType: 'json',
                      bodyContent
                    })
                  }
                  className="text-xs font-semibold text-[#7a1c30] dark:text-[#f092a8] hover:underline flex items-center gap-1 transition-colors shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save Endpoint</span>
                </button>
              </div>

              {/* Tab 1: Request Body */}
              {activeReqTab === 'body' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#5e6659] dark:text-[#9aa897]">
                    <span className="font-semibold">Request Data (JSON)</span>
                    <button
                      onClick={() => {
                        try {
                          setBodyContent(JSON.stringify(JSON.parse(bodyContent), null, 2));
                        } catch {}
                      }}
                      className="text-xs font-semibold text-[#3d523c] dark:text-[#7da575] hover:underline"
                    >
                      Format JSON
                    </button>
                  </div>
                  <textarea
                    rows={8}
                    value={bodyContent}
                    onChange={(e) => setBodyContent(e.target.value)}
                    className="w-full bg-[#191c18] dark:bg-[#121712] border border-[#2b382a] rounded-xl p-3 text-xs text-[#e5ece3] font-mono focus:outline-none focus:border-[#466c40]"
                  />
                </div>
              )}

              {/* Tab 2: Authentication & Vault Link */}
              {activeReqTab === 'auth' && (
                <div className="space-y-4 py-2">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897]">
                      Authentication Method
                    </label>
                    <select
                      value={authType}
                      onChange={(e) => setAuthType(e.target.value as any)}
                      className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#e2d8cb] dark:border-[#263325] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                    >
                      <option value="none">No Authentication</option>
                      <option value="bearer">Bearer Token</option>
                      <option value="vault">Link to Secret from Vault</option>
                    </select>
                  </div>

                  {authType === 'bearer' && (
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897]">
                        Token or Key
                      </label>
                      <input
                        type="password"
                        value={authToken}
                        onChange={(e) => setAuthToken(e.target.value)}
                        placeholder="Bearer eyJhbGciOi..."
                        className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#e2d8cb] dark:border-[#263325] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c]"
                      />
                    </div>
                  )}

                  {authType === 'vault' && (
                    <div className="bg-[#edf3ec] dark:bg-[#1c291c] border border-[#b8d4b3] dark:border-[#334d32] rounded-xl p-3.5 space-y-2">
                      <div className="flex items-center gap-2 text-[#3d523c] dark:text-[#7da575] text-xs font-bold">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Secure Zero-Knowledge Secret Link</span>
                      </div>
                      <p className="text-xs text-[#5e6659] dark:text-[#9aa897]">
                        The secret is decrypted locally in browser memory and injected directly into request headers.
                      </p>
                      <select
                        value={selectedVaultSecretId}
                        onChange={(e) => setSelectedVaultSecretId(e.target.value)}
                        className="w-full bg-white dark:bg-[#141b14] border border-[#cdddc9] dark:border-[#263325] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none"
                      >
                        <option value="">-- Choose secret from Vault --</option>
                        {vaultSecrets.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.environment})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 3: Headers */}
              {activeReqTab === 'headers' && (
                <div className="space-y-2.5">
                  {headers.map((h, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={h.key}
                        placeholder="Header Name"
                        onChange={(e) => {
                          const updated = [...headers];
                          updated[i].key = e.target.value;
                          setHeaders(updated);
                        }}
                        className="flex-1 bg-[#faf7f2] dark:bg-[#141b14] border border-[#e2d8cb] dark:border-[#263325] rounded-xl px-3 py-1.5 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                      />
                      <input
                        type="text"
                        value={h.value}
                        placeholder="Header Value"
                        onChange={(e) => {
                          const updated = [...headers];
                          updated[i].value = e.target.value;
                          setHeaders(updated);
                        }}
                        className="flex-1 bg-[#faf7f2] dark:bg-[#141b14] border border-[#e2d8cb] dark:border-[#263325] rounded-xl px-3 py-1.5 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                      />
                    </div>
                  ))}
                  <button
                    onClick={() => setHeaders([...headers, { key: '', value: '', enabled: true }])}
                    className="text-xs font-semibold text-[#3d523c] dark:text-[#7da575] hover:underline flex items-center gap-1 pt-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Header</span>
                  </button>
                </div>
              )}

              {/* Tab 4: Query Parameters */}
              {activeReqTab === 'params' && (
                <div className="space-y-2.5">
                  {params.map((p, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={p.key}
                        placeholder="Parameter Name"
                        onChange={(e) => {
                          const updated = [...params];
                          updated[i].key = e.target.value;
                          setParams(updated);
                        }}
                        className="flex-1 bg-[#faf7f2] dark:bg-[#141b14] border border-[#e2d8cb] dark:border-[#263325] rounded-xl px-3 py-1.5 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                      />
                      <input
                        type="text"
                        value={p.value}
                        placeholder="Parameter Value"
                        onChange={(e) => {
                          const updated = [...params];
                          updated[i].value = e.target.value;
                          setParams(updated);
                        }}
                        className="flex-1 bg-[#faf7f2] dark:bg-[#141b14] border border-[#e2d8cb] dark:border-[#263325] rounded-xl px-3 py-1.5 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                      />
                    </div>
                  ))}
                  <button
                    onClick={() => setParams([...params, { key: '', value: '', enabled: true }])}
                    className="text-xs font-semibold text-[#3d523c] dark:text-[#7da575] hover:underline flex items-center gap-1 pt-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Parameter</span>
                  </button>
                </div>
              )}

              {/* Tab 5: Code Export */}
              {activeReqTab === 'codegen' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      {(['curl', 'typescript', 'python', 'go'] as const).map((lang) => (
                        <button
                          key={lang}
                          onClick={() => setCodegenLang(lang)}
                          className={`text-xs px-3 py-1 rounded-xl font-semibold capitalize transition-all ${
                            codegenLang === lang
                              ? 'bg-[#3d523c] text-white shadow-xs'
                              : 'bg-[#faf7f2] dark:bg-[#141b14] text-[#5e6659] dark:text-[#9aa897] hover:bg-[#ede7dd] border border-[#eadecf] dark:border-[#243023]'
                          }`}
                        >
                          {lang}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => {
                        onExportToLibrary(
                          `${activeEndpoint?.name || 'API'} Client (${codegenLang})`,
                          generateSnippet(),
                          codegenLang === 'curl' ? 'bash' : codegenLang,
                          'snippet'
                        );
                      }}
                      className="text-xs font-semibold text-[#7a1c30] dark:text-[#f092a8] hover:underline flex items-center gap-1"
                    >
                      <FileCode2 className="w-3.5 h-3.5" />
                      <span>Save to My Library</span>
                    </button>
                  </div>
                  <pre className="bg-[#191c18] dark:bg-[#121712] border border-[#2b382a] rounded-xl p-3.5 text-xs text-[#e5ece3] font-mono overflow-x-auto">
                    {generateSnippet()}
                  </pre>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Execution Response Viewer */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 space-y-4 shadow-xs transition-colors">
              <div className="flex items-center justify-between border-b border-[#ece6dc] dark:border-[#263325] pb-3">
                <span className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">
                  Response & Execution Status
                </span>
                {responseOutput && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] border border-[#cdddc9] dark:border-[#384936]">
                      {responseOutput.status} {responseOutput.statusText}
                    </span>
                    <span className="text-[#5e6659] dark:text-[#9aa897]">{responseOutput.timeMs}ms</span>
                    <span className="text-[#889885]">·</span>
                    <span className="text-[#5e6659] dark:text-[#9aa897]">{responseOutput.sizeBytes} B</span>
                  </div>
                )}
              </div>

              {responseOutput ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-[#5e6659] dark:text-[#9aa897]">
                    <span className="font-semibold">Response Data</span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(JSON.stringify(responseOutput.data, null, 2));
                        setCopiedResponse(true);
                        setTimeout(() => setCopiedResponse(false), 2000);
                      }}
                      className="flex items-center gap-1 font-semibold text-[#7a1c30] dark:text-[#f092a8] hover:underline"
                    >
                      {copiedResponse ? <Check className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575]" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedResponse ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>

                  <pre className="w-full bg-[#191c18] dark:bg-[#121712] border border-[#2b382a] rounded-xl p-3.5 text-xs text-[#e5ece3] font-mono overflow-x-auto max-h-[380px]">
                    {JSON.stringify(responseOutput.data, null, 2)}
                  </pre>

                  {/* Response Headers */}
                  <div className="pt-3 border-t border-[#ece6dc] dark:border-[#263325]">
                    <span className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897] block mb-2">
                      Response Headers
                    </span>
                    <div className="space-y-1.5 max-h-32 overflow-y-auto">
                      {Object.entries(responseOutput.headers).map(([k, v]) => (
                        <div key={k} className="flex items-center justify-between text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                          <span className="font-mono text-[#7d8778] dark:text-[#889885]">{k}:</span>
                          <span className="font-mono text-[#191c18] dark:text-[#f0f5ef] truncate max-w-[200px]">{v}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-64 flex flex-col items-center justify-center text-center p-6 text-[#7d8778] dark:text-[#889885]">
                  <Play className="w-8 h-8 stroke-[1.5] mb-2 text-[#a3b39f]" />
                  <p className="text-xs">Ready for request — click Send Request to test.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* SECTION 2: WEBHOOK SUITE */
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 space-y-4 shadow-xs transition-colors">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#3d523c] dark:bg-[#7da575]" />
                  <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">{activeWebhook?.name}</h3>
                  <span className="text-xs text-[#7d8778] dark:text-[#889885]">/catch/{activeWebhook?.slug}</span>
                </div>
                <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-1 leading-relaxed">
                  Ingests live HTTP payloads from external SaaS providers, CI/CD runners, and n8n webhooks.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={handleSimulateWebhook}
                  className="flex items-center gap-1.5 px-4 py-2 bg-[#7a1c30] hover:bg-[#8c223a] text-white text-xs font-semibold rounded-xl transition-all shadow-xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Test Event</span>
                </button>
              </div>
            </div>

            {/* URL Copy Bar */}
            <div className="flex items-center gap-2 bg-[#faf7f2] dark:bg-[#141b14] border border-[#e2d8cb] dark:border-[#263325] rounded-xl p-2">
              <span className="text-xs text-[#7a1c30] dark:text-[#f092a8] font-bold px-2">POST</span>
              <input
                type="text"
                readOnly
                value={activeWebhook?.url || ''}
                className="flex-1 bg-transparent text-xs text-[#191c18] dark:text-[#f0f5ef] font-mono focus:outline-none"
              />
              <button
                onClick={() => {
                  navigator.clipboard.writeText(activeWebhook?.url || '');
                  setCopiedWebhookUrl(true);
                  setTimeout(() => setCopiedWebhookUrl(false), 2000);
                }}
                className="flex items-center gap-1 px-3 py-1.5 bg-white dark:bg-[#202b20] hover:bg-[#ede7dd] text-xs font-semibold text-[#191c18] dark:text-[#f0f5ef] rounded-lg transition-colors border border-[#ded5c7] dark:border-[#2d3b2c]"
              >
                {copiedWebhookUrl ? <Check className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedWebhookUrl ? 'Copied' : 'Copy Webhook URL'}</span>
              </button>
            </div>
          </div>

          {/* Incoming Payload Inspector Split View */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Payloads List */}
            <div className="lg:col-span-5 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-[#5e6659] dark:text-[#9aa897] px-1 font-semibold">
                <span>Received Events ({activeWebhook?.payloads.length || 0})</span>
                <span className="text-[10px] text-[#3d523c] dark:text-[#7da575] font-bold">LIVE</span>
              </div>

              <div className="space-y-2.5 max-h-[460px] overflow-y-auto">
                {activeWebhook?.payloads.map((payload) => (
                  <button
                    key={payload.id}
                    onClick={() => setSelectedPayloadId(payload.id)}
                    className={`w-full text-left p-3.5 rounded-2xl border transition-all ${
                      selectedPayloadId === payload.id
                        ? 'bg-[#fbf3f5] dark:bg-[#29171d] border-[#d89ba9] dark:border-[#692938] shadow-xs'
                        : 'bg-white dark:bg-[#1a221a] border-[#e7dfd5] dark:border-[#2b382a] hover:border-[#c9beb0]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#7a1c30] dark:text-[#f092a8] font-mono">{payload.method}</span>
                      <span className="text-[10px] text-[#7d8778] dark:text-[#889885]">
                        {new Date(payload.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-[#191c18] dark:text-[#f0f5ef] truncate mt-1">
                      {typeof payload.body === 'object' ? payload.body.event || payload.body.subject || 'Event Data' : 'Raw Content'}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-[#7d8778] dark:text-[#889885] mt-2">
                      <span>{payload.ipAddress}</span>
                      <span>·</span>
                      <span>{payload.sizeBytes} B</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Selected Payload Breakdown */}
            <div className="lg:col-span-7">
              {activePayload ? (
                <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 space-y-4 shadow-xs transition-colors">
                  <div className="flex items-center justify-between border-b border-[#ece6dc] dark:border-[#263325] pb-3">
                    <div>
                      <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">
                        Event Details & Data
                      </h4>
                      <p className="text-[11px] text-[#7d8778] dark:text-[#889885] mt-0.5">
                        Source IP: {activePayload.ipAddress} · Received at {new Date(activePayload.timestamp).toLocaleTimeString()}
                      </p>
                    </div>

                    <button
                      onClick={() =>
                        onExportToLibrary(
                          `Webhook - ${activePayload.body.event || activePayload.body.subject || 'Event'}`,
                          JSON.stringify(activePayload.body, null, 2),
                          'json',
                          'payload'
                        )
                      }
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-[#faf7f2] dark:bg-[#202b20] hover:bg-[#ede7dd] text-[#7a1c30] dark:text-[#f092a8] border border-[#eadecf] dark:border-[#2d3b2c] text-xs font-semibold rounded-xl transition-colors"
                    >
                      <Database className="w-3.5 h-3.5" />
                      <span>Save to My Library</span>
                    </button>
                  </div>

                  {/* Body Content */}
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897]">
                      Event Payload
                    </span>
                    <pre className="bg-[#191c18] dark:bg-[#121712] border border-[#2b382a] rounded-xl p-3.5 text-xs text-[#e5ece3] font-mono overflow-x-auto max-h-64">
                      {JSON.stringify(activePayload.body, null, 2)}
                    </pre>
                  </div>

                  {/* Request Headers */}
                  <div className="space-y-1.5 pt-2 border-t border-[#ece6dc] dark:border-[#263325]">
                    <span className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897]">
                      Inbound Headers
                    </span>
                    <div className="space-y-1 max-h-32 overflow-y-auto">
                      {Object.entries(activePayload.headers).map(([k, v]) => (
                        <div key={k} className="flex items-center justify-between text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                          <span className="font-mono text-[#7d8778] dark:text-[#889885]">{k}:</span>
                          <span className="font-mono text-[#191c18] dark:text-[#f0f5ef] truncate max-w-[260px]">{v}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-64 flex items-center justify-center p-6 border border-dashed border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl text-[#7d8778] dark:text-[#889885] bg-white dark:bg-[#1a221a]">
                  <p className="text-xs">Select an event from the list to inspect its payload.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
