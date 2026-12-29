import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Braces,
  Check,
  CheckCircle2,
  FlaskConical,
  KeyRound,
  Plus,
  Trash2,
  X,
  Info,
  Copy,
  Coins
} from 'lucide-react';
import { AIAgent, WorkflowNode } from '@/shared/types/index';
import { estimateAiStepTokenCost, TOKEN_PRICING } from '@/features/credits/creditsConfig';
import { getBalance, spendCredits } from '@/features/credits/creditsService';
import { InsufficientCreditsModal } from '@/features/credits/InsufficientCreditsModal';
import {
  AppActionDefinition,
  AppDefinition,
  AppFieldDefinition,
  buildDefaultConfig,
  generateMockStepOutput,
  getActionById,
  getAllAppActions,
  getAppById,
  inferAppIdFromLegacyType,
  validateStepConfig
} from './appCatalog';
import {
  ConnectionRecord,
  listConnections,
  refreshConnections,
  subscribeConnections
} from './connectionsService';
import { AppIcon, getAppAccentClasses } from './AppIcon';
import { NewConnectionModal } from './ConnectionsManager';
import {
  appendSheetRow,
  connectGoogleWorkspace,
  getSpreadsheetMetadata,
  getWorkspaceUserEmail,
  isWorkspaceConnected,
  listRecentGmailMessages,
  readSheetRange,
  sendGmailMessage,
  subscribeWorkspaceAuth
} from './googleWorkspaceService';

interface StepConfigPanelProps {
  node: WorkflowNode;
  nodeIndex: number;
  earlierNodes: WorkflowNode[];
  assistants: AIAgent[];
  readOnly?: boolean;
  onUpdateNode: (updated: WorkflowNode) => void;
  onDeleteNode: () => void;
  onClose?: () => void;
  /** Renders in compact sheet padding when used inside the mobile full-screen overlay */
  isMobileSheet?: boolean;
  isGuestMode?: boolean;
  onOpenBuyCredits?: () => void;
  onOpenAuthModal?: () => void;
  onShowToast?: (message: string) => void;
}

interface VariableOption {
  token: string;
  stepLabel: string;
  fieldLabel: string;
  example: string;
}

const DEFAULT_OUTPUT_KEYS = [
  { key: 'output', label: 'Output', example: 'Sample result' },
  { key: 'body', label: 'Body', example: '{ "ok": true }' }
];

export const StepConfigPanel: React.FC<StepConfigPanelProps> = ({
  node,
  nodeIndex,
  earlierNodes,
  assistants,
  readOnly = false,
  onUpdateNode,
  onDeleteNode,
  onClose,
  isMobileSheet = false,
  isGuestMode = false,
  onOpenBuyCredits,
  onOpenAuthModal,
  onShowToast
}) => {
  const app: AppDefinition | undefined = useMemo(
    () => getAppById(node.appId || inferAppIdFromLegacyType(node.type)),
    [node.appId, node.type]
  );
  const actions = useMemo(() => (app ? getAllAppActions(app) : []), [app]);
  const activeAction: AppActionDefinition | undefined = useMemo(
    () => getActionById(app, node.actionId),
    [app, node.actionId]
  );

  const [stepName, setStepName] = useState(node.name);
  const [config, setConfig] = useState<Record<string, any>>(() => ({
    ...(activeAction ? buildDefaultConfig(activeAction) : {}),
    ...(node.parameters || {}),
    ...(node.config || {})
  }));
  const [connectionId, setConnectionId] = useState<string>(node.connectionId || '');
  const [connections, setConnections] = useState<ConnectionRecord[]>(() =>
    app ? listConnections(app.id) : []
  );
  const [isNewConnOpen, setIsNewConnOpen] = useState(false);
  const [openVarFieldKey, setOpenVarFieldKey] = useState<string | null>(null);
  const [testOutput, setTestOutput] = useState<Record<string, any> | null>(null);
  const [testOutputLabel, setTestOutputLabel] = useState<string>('Sample Output (Mocked)');
  const [copiedTestJson, setCopiedTestJson] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [googleConnected, setGoogleConnected] = useState<boolean>(() => isWorkspaceConnected());
  const [googleEmail, setGoogleEmail] = useState<string | null>(() => getWorkspaceUserEmail());
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [isRunningLive, setIsRunningLive] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [sheetTabs, setSheetTabs] = useState<string[]>([]);
  const [confirmMutation, setConfirmMutation] = useState<{
    title: string;
    description: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [insufficientModalOpen, setInsufficientModalOpen] = useState(false);

  const fieldRefs = useRef<Record<string, HTMLInputElement | HTMLTextAreaElement | null>>({});
  const varPopoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setGoogleConnected(isWorkspaceConnected());
    setGoogleEmail(getWorkspaceUserEmail());
    return subscribeWorkspaceAuth(() => {
      setGoogleConnected(isWorkspaceConnected());
      setGoogleEmail(getWorkspaceUserEmail());
    });
  }, []);

  // Sync local state when switching to a different node
  useEffect(() => {
    setStepName(node.name);
    setConfig({
      ...(activeAction ? buildDefaultConfig(activeAction) : {}),
      ...(node.parameters || {}),
      ...(node.config || {})
    });
    setConnectionId(node.connectionId || '');
    setTestOutput(null);
    setOpenVarFieldKey(null);
  }, [node.id]);

  // Keep connection list live if user creates/deletes connections elsewhere
  useEffect(() => {
    if (!app) return;
    void refreshConnections();
    setConnections(listConnections(app.id));
    return subscribeConnections(() => {
      const next = listConnections(app.id);
      setConnections(next);
    });
  }, [app?.id]);

  // Close variable popover on outside click
  useEffect(() => {
    if (!openVarFieldKey) return;
    const handleOutside = (e: MouseEvent) => {
      if (varPopoverRef.current && !varPopoverRef.current.contains(e.target as Node)) {
        setOpenVarFieldKey(null);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [openVarFieldKey]);

  if (!app || !activeAction) return null;

  const accent = getAppAccentClasses(app.accent);
  const requiresConnection =
    app.credentialType !== 'none' && app.credentialType !== 'oauth';

  // Ensure a deleted connection ID doesn't stay silently valid
  const activeConnectionStillExists =
    !connectionId || connections.some((c) => c.id === connectionId);
  const effectiveConnectionId = activeConnectionStillExists ? connectionId : '';

  const validation = validateStepConfig(
    app,
    activeAction,
    config,
    effectiveConnectionId || null
  );

  // Collect variable suggestions from all earlier steps on the canvas
  const variableOptions: VariableOption[] = earlierNodes.flatMap((prevNode, idx) => {
    const prevApp = getAppById(prevNode.appId || inferAppIdFromLegacyType(prevNode.type));
    const prevAction = getActionById(prevApp, prevNode.actionId);
    const keys =
      prevAction?.sampleOutputKeys && prevAction.sampleOutputKeys.length > 0
        ? prevAction.sampleOutputKeys
        : DEFAULT_OUTPUT_KEYS;
    const stepPrefix = `step${idx + 1}`;
    return keys.map((k) => ({
      token: `{{${stepPrefix}.${k.key}}}`,
      stepLabel: `Step ${idx + 1}: ${prevNode.name}`,
      fieldLabel: k.label,
      example: k.example
    }));
  });

  const commitUpdate = (
    nextName: string,
    nextActionId: string,
    nextConnectionId: string,
    nextConfig: Record<string, any>
  ) => {
    if (readOnly) return;
    const updated: WorkflowNode = {
      ...node,
      name: nextName.trim() || node.name,
      appId: app.id,
      actionId: nextActionId,
      connectionId: nextConnectionId || null,
      config: nextConfig,
      parameters: nextConfig,
      position: node.position || { x: node.x ?? 64, y: node.y ?? 120 }
    };
    onUpdateNode(updated);
  };

  const handleNameChange = (value: string) => {
    setStepName(value);
    commitUpdate(value, activeAction.id, effectiveConnectionId, config);
  };

  const handleActionChange = (nextActionId: string) => {
    const nextAction = getActionById(app, nextActionId);
    if (!nextAction) return;
    const nextConfig = buildDefaultConfig(nextAction);
    setConfig(nextConfig);
    setTestOutput(null);
    commitUpdate(stepName, nextAction.id, effectiveConnectionId, nextConfig);
  };

  const handleConnectionSelect = (value: string) => {
    if (value === '__new__') {
      setIsNewConnOpen(true);
      return;
    }
    setConnectionId(value);
    commitUpdate(stepName, activeAction.id, value, config);
  };

  const handleFieldChange = (key: string, value: any) => {
    const nextConfig = { ...config, [key]: value };
    setConfig(nextConfig);
    commitUpdate(stepName, activeAction.id, effectiveConnectionId, nextConfig);
  };

  const handleInsertVariable = (fieldKey: string, token: string) => {
    const el = fieldRefs.current[fieldKey];
    const current = String(config[fieldKey] ?? '');
    if (el && typeof el.selectionStart === 'number' && typeof el.selectionEnd === 'number') {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = current.slice(0, start) + token + current.slice(end);
      handleFieldChange(fieldKey, next);
      window.setTimeout(() => {
        el.focus();
        el.setSelectionRange(start + token.length, start + token.length);
      }, 0);
    } else {
      handleFieldChange(fieldKey, current ? `${current} ${token}` : token);
    }
    setOpenVarFieldKey(null);
  };

  const isAiStep = app.id === 'ai_step';
  const aiTokenEstimate = isAiStep
    ? estimateAiStepTokenCost(
        String(
          config.inputMessage ||
            config.input ||
            config.prompt ||
            config.message ||
            config.text ||
            stepName ||
            ''
        )
      )
    : null;

  const handleTestStep = async () => {
    const mock = generateMockStepOutput(app, activeAction, config);
    if (isAiStep && aiTokenEstimate) {
      const cost = aiTokenEstimate.credits;
      const spendRes = await spendCredits(
        cost,
        `AI step test: ${stepName || app.name} (${aiTokenEstimate.inputTokens} in / ${aiTokenEstimate.outputTokens} out tokens)`,
        {
          usageKind: 'ai_step',
          relatedId: node.id,
          workflowName: 'Single AI step tests',
          tokensUsed: {
            inputTokens: aiTokenEstimate.inputTokens,
            outputTokens: aiTokenEstimate.outputTokens,
            totalTokens: aiTokenEstimate.totalTokens,
          },
        }
      );
      if (!spendRes.ok) {
        setInsufficientModalOpen(true);
        return;
      }
      onShowToast?.(
        `-${cost} credit${cost === 1 ? '' : 's'} (${aiTokenEstimate.totalTokens.toLocaleString()} tokens), ${spendRes.balance} left`
      );
      setLiveError(null);
      setTestOutputLabel(`AI Step Output (Mocked · ${cost} cr)`);
      setTestOutput({
        ...mock,
        tokenUsage: {
          inputTokens: aiTokenEstimate.inputTokens,
          outputTokens: aiTokenEstimate.outputTokens,
          totalTokens: aiTokenEstimate.totalTokens,
          pricingRate: `${TOKEN_PRICING.inputCreditsPer1kTokens} cr/1k in · ${TOKEN_PRICING.outputCreditsPer1kTokens} cr/1k out`,
          creditsCharged: cost,
        },
      });
      setCopiedTestJson(false);
      return;
    }

    setLiveError(null);
    setTestOutputLabel('Sample Output (Mocked)');
    setTestOutput(mock);
    setCopiedTestJson(false);
  };

  const handleConnectGoogle = async () => {
    setIsConnectingGoogle(true);
    setLiveError(null);
    try {
      await connectGoogleWorkspace();
    } catch (err: any) {
      setLiveError(err?.message || 'Could not connect Google account. Please allow pop-ups and try again.');
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleFetchSheetTabs = async () => {
    const id = String(config.spreadsheetId || '').trim();
    if (!id) {
      setLiveError('Enter a Spreadsheet ID first.');
      return;
    }
    setLiveError(null);
    setIsRunningLive(true);
    try {
      const meta = await getSpreadsheetMetadata(id);
      setSheetTabs(meta.sheetNames);
      setTestOutputLabel(`Spreadsheet Tabs: ${meta.title}`);
      setTestOutput(meta);
      if (meta.sheetNames[0] && activeAction.id === 'append_row' && !config.sheetName) {
        handleFieldChange('sheetName', meta.sheetNames[0]);
      }
    } catch (err: any) {
      setLiveError(err?.message || 'Could not load spreadsheet tabs.');
    } finally {
      setIsRunningLive(false);
    }
  };

  const executeLiveGoogleStep = async () => {
    setLiveError(null);
    if (app.id === 'gmail' && activeAction.id === 'new_email') {
      setIsRunningLive(true);
      try {
        const res = await listRecentGmailMessages(
          String(config.query || ''),
          Number(config.maxResults || 5)
        );
        setTestOutputLabel('Live Gmail Output');
        setTestOutput(res);
      } catch (err: any) {
        setLiveError(err?.message || 'Failed to read Gmail messages.');
      } finally {
        setIsRunningLive(false);
      }
      return;
    }

    if (app.id === 'gmail' && activeAction.id === 'send_gmail') {
      const to = String(config.to || '').trim();
      const subject = String(config.subject || '').trim();
      const body = String(config.body || '');
      if (!to || !subject) {
        setLiveError('Enter both To and Subject before sending.');
        return;
      }
      // MANDATORY user confirmation before sending email
      setConfirmMutation({
        title: 'Send email from your Gmail?',
        description: `Send an email to "${to}" with subject "${subject}" from ${googleEmail || 'your connected Gmail account'}?`,
        onConfirm: async () => {
          setIsRunningLive(true);
          try {
            const res = await sendGmailMessage({ to, subject, body });
            setTestOutputLabel('Live Gmail Send Result');
            setTestOutput(res);
          } catch (err: any) {
            setLiveError(err?.message || 'Failed to send Gmail message.');
          } finally {
            setIsRunningLive(false);
          }
        }
      });
      return;
    }

    if (app.id === 'google_sheets' && activeAction.id === 'row_added') {
      setIsRunningLive(true);
      try {
        const res = await readSheetRange(
          String(config.spreadsheetId || ''),
          String(config.range || '')
        );
        setTestOutputLabel('Live Google Sheets Output');
        setTestOutput(res);
      } catch (err: any) {
        setLiveError(err?.message || 'Failed to read Google Sheet range.');
      } finally {
        setIsRunningLive(false);
      }
      return;
    }

    if (app.id === 'google_sheets' && activeAction.id === 'append_row') {
      const spreadsheetId = String(config.spreadsheetId || '').trim();
      const sheetName = String(config.sheetName || '').trim();
      const values = String(config.rowValues || '')
        .split(',')
        .map((s) => s.trim());
      if (!spreadsheetId || !sheetName) {
        setLiveError('Enter Spreadsheet ID and Sheet Tab Name first.');
        return;
      }
      // MANDATORY user confirmation before mutating spreadsheet data
      setConfirmMutation({
        title: 'Append row to Google Sheet?',
        description: `Add a new row (${values.join(' | ')}) to tab "${sheetName}" in spreadsheet ${spreadsheetId}?`,
        onConfirm: async () => {
          setIsRunningLive(true);
          try {
            const res = await appendSheetRow({ spreadsheetId, sheetName, values });
            setTestOutputLabel('Live Google Sheets Append Result');
            setTestOutput(res);
          } catch (err: any) {
            setLiveError(err?.message || 'Failed to append row.');
          } finally {
            setIsRunningLive(false);
          }
        }
      });
    }
  };

  const handleCopyTestJson = () => {
    if (!testOutput) return;
    navigator.clipboard?.writeText(JSON.stringify(testOutput, null, 2));
    setCopiedTestJson(true);
    window.setTimeout(() => setCopiedTestJson(false), 1800);
  };

  const renderFieldInput = (field: AppFieldDefinition) => {
    const value = config[field.key];
    const fieldError = validation.errors[field.key];
    const baseInputClass = `w-full bg-[#faf7f2] dark:bg-[#141b14] border rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none transition-colors ${
      fieldError
        ? 'border-[#b4691e] dark:border-[#e5a94c] focus:border-[#b4691e]'
        : 'border-[#ded5c7] dark:border-[#2c3a2b] focus:border-[#3d523c]'
    } ${readOnly ? 'opacity-70 cursor-not-allowed' : ''}`;

    const dynamicOptions =
      field.optionsSource === 'assistants'
        ? assistants.map((ag) => ({ label: ag.name, value: ag.id }))
        : field.options || [];

    return (
      <div key={field.key} className="space-y-1.5 relative">
        <div className="flex items-center justify-between gap-2">
          <label className="text-[11px] font-semibold text-[#191c18] dark:text-[#f0f5ef]">
            {field.label}
            {field.required && (
              <span className="text-[#852137] dark:text-[#f092a8] ml-0.5">*</span>
            )}
          </label>

          {field.supportsVariables && !readOnly && (
            <button
              type="button"
              onClick={() =>
                setOpenVarFieldKey((prev) => (prev === field.key ? null : field.key))
              }
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#edf3ec] dark:bg-[#1e2b1d] hover:bg-[#dfeadd] dark:hover:bg-[#273826] text-[#3d523c] dark:text-[#86b37e] text-[10px] font-semibold border border-[#cdddc9] dark:border-[#334832] transition-colors shrink-0"
              title="Insert output from an earlier step"
            >
              <Braces className="w-3 h-3" />
              <span>Insert variable</span>
            </button>
          )}
        </div>

        {/* Variable picker popover */}
        {openVarFieldKey === field.key && (
          <div
            ref={varPopoverRef}
            className="absolute right-0 top-6 z-40 w-72 max-w-[calc(100vw-3rem)] bg-white dark:bg-[#1a221a] border border-[#ded5c7] dark:border-[#2e3d2d] rounded-xl shadow-2xl p-2 space-y-1 max-h-56 overflow-y-auto"
          >
            <div className="flex items-center justify-between px-2 py-1 border-b border-[#ece4da] dark:border-[#253224]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#50584b] dark:text-[#a3b2a0]">
                Earlier Step Outputs
              </span>
              <button
                type="button"
                onClick={() => setOpenVarFieldKey(null)}
                className="text-[#6d7768] hover:text-[#191c18] dark:hover:text-white"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            {variableOptions.length === 0 ? (
              <p className="px-2 py-3 text-[11px] text-[#6d7768] dark:text-[#8fa08d] text-center">
                Add a trigger or earlier step first to insert its outputs here.
              </p>
            ) : (
              variableOptions.map((opt) => (
                <button
                  key={`${opt.stepLabel}-${opt.token}`}
                  type="button"
                  onClick={() => handleInsertVariable(field.key, opt.token)}
                  className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-[#faf7f2] dark:hover:bg-[#232f22] transition-colors space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#191c18] dark:text-[#f0f5ef] truncate">
                      {opt.fieldLabel}
                    </span>
                    <code className="text-[10px] font-mono text-[#852137] dark:text-[#f092a8] shrink-0">
                      {opt.token}
                    </code>
                  </div>
                  <div className="text-[10px] text-[#6d7768] dark:text-[#8fa08d] truncate">
                    {opt.stepLabel} · e.g. {opt.example}
                  </div>
                </button>
              ))
            )}
          </div>
        )}

        {field.type === 'text' && (
          <input
            ref={(el) => {
              fieldRefs.current[field.key] = el;
            }}
            type="text"
            disabled={readOnly}
            value={value ?? ''}
            onChange={(e) => handleFieldChange(field.key, e.target.value)}
            placeholder={field.placeholder}
            className={baseInputClass}
          />
        )}

        {field.type === 'number' && (
          <input
            ref={(el) => {
              fieldRefs.current[field.key] = el;
            }}
            type="number"
            disabled={readOnly}
            value={value ?? ''}
            onChange={(e) =>
              handleFieldChange(
                field.key,
                e.target.value === '' ? '' : Number(e.target.value)
              )
            }
            placeholder={field.placeholder}
            className={baseInputClass}
          />
        )}

        {field.type === 'longText' && (
          <textarea
            ref={(el) => {
              fieldRefs.current[field.key] = el;
            }}
            rows={4}
            disabled={readOnly}
            value={value ?? ''}
            onChange={(e) => handleFieldChange(field.key, e.target.value)}
            placeholder={field.placeholder}
            className={`${baseInputClass} resize-y leading-relaxed`}
          />
        )}

        {field.type === 'json' && (
          <textarea
            ref={(el) => {
              fieldRefs.current[field.key] = el;
            }}
            rows={4}
            disabled={readOnly}
            value={value ?? ''}
            onChange={(e) => handleFieldChange(field.key, e.target.value)}
            placeholder={field.placeholder}
            className={`${baseInputClass} font-mono text-[11px] resize-y`}
          />
        )}

        {field.type === 'dropdown' && (
          <select
            disabled={readOnly}
            value={value ?? ''}
            onChange={(e) => handleFieldChange(field.key, e.target.value)}
            className={baseInputClass}
          >
            {field.optionsSource === 'assistants' && (
              <option value="">— Choose a saved AI Assistant —</option>
            )}
            {dynamicOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )}

        {field.type === 'toggle' && (
          <button
            type="button"
            disabled={readOnly}
            onClick={() => handleFieldChange(field.key, !Boolean(value))}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-xs transition-colors ${
              value
                ? 'bg-[#edf3ec] dark:bg-[#1d2b1c] border-[#3d523c]/40 dark:border-[#6a9363]/60 text-[#3d523c] dark:text-[#86b37e]'
                : 'bg-[#faf7f2] dark:bg-[#141b14] border-[#ded5c7] dark:border-[#2c3a2b] text-[#50584b] dark:text-[#a3b2a0]'
            }`}
          >
            <span className="font-medium">{value ? 'Enabled' : 'Disabled'}</span>
            <span
              className={`w-8 h-4.5 rounded-full relative transition-colors ${
                value ? 'bg-[#3d523c] dark:bg-[#6a9363]' : 'bg-[#cbc1b0] dark:bg-[#384637]'
              }`}
            >
              <span
                className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white shadow-xs transition-transform ${
                  value ? 'left-4' : 'left-0.5'
                }`}
              />
            </span>
          </button>
        )}

        {fieldError ? (
          <p className="text-[11px] font-medium text-[#b4691e] dark:text-[#e5a94c] flex items-center gap-1">
            <AlertTriangle className="w-3 h-3 shrink-0" />
            <span>{fieldError}</span>
          </p>
        ) : field.helpText ? (
          <p className="text-[10px] text-[#6d7768] dark:text-[#8fa08d] leading-snug">
            {field.helpText}
          </p>
        ) : null}
      </div>
    );
  };

  return (
    <div
      className={
        isMobileSheet
          ? 'flex flex-col h-full bg-[#fffdf9] dark:bg-[#182018]'
          : 'bg-white dark:bg-[#1a221a] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-2xl p-4 space-y-3.5 shadow-warm-md'
      }
    >
      {/* Header */}
      <div
        className={`flex items-center justify-between gap-2 border-b border-[#e5ddd1] dark:border-[#2b382a] ${
          isMobileSheet ? 'px-4 py-3.5 shrink-0' : 'pb-3'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${accent.iconBox}`}
          >
            <AppIcon name={app.icon} className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] uppercase font-bold text-[#50584b] dark:text-[#a3b2a0] tracking-wider">
                Step {nodeIndex + 1} · {app.name}
              </span>
              {validation.isValid ? (
                <span
                  className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#1f7a67] dark:text-[#5cc9b0]"
                  title="All required fields are ready"
                >
                  <CheckCircle2 className="w-3 h-3" />
                  Ready
                </span>
              ) : (
                <span
                  className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#b4691e] dark:text-[#e5a94c]"
                  title="Some required fields still need attention"
                >
                  <AlertTriangle className="w-3 h-3" />
                  Needs setup
                </span>
              )}
            </div>
            <p className="text-sm text-[#852137] dark:text-[#f092a8] font-bold truncate">
              {activeAction.label}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!readOnly && (
            <button
              type="button"
              onClick={onDeleteNode}
              className="p-1.5 text-[#50584b] dark:text-[#a3b2a0] hover:text-[#852137] dark:hover:text-[#f092a8] hover:bg-[#fbf3f5] dark:hover:bg-[#2a171c] rounded-lg transition-colors"
              title="Remove this step from workflow"
              aria-label="Remove step"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#50584b] dark:text-[#a3b2a0] hover:text-[#191c18] dark:hover:text-white hover:bg-[#f2ece3] dark:hover:bg-[#232f22] rounded-lg transition-colors"
              aria-label="Close step settings"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div
        className={`space-y-3.5 ${
          isMobileSheet ? 'flex-1 overflow-y-auto px-4 py-4' : ''
        }`}
      >
        {/* What this action does */}
        <div className="p-2.5 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#e5ddd1] dark:border-[#2b382a] flex items-start gap-2 text-[11px] text-[#50584b] dark:text-[#a3b2a0] leading-relaxed">
          <Info className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575] shrink-0 mt-0.5" />
          <span>{activeAction.description}</span>
        </div>

        {/* Step Name */}
        <div className="space-y-1">
          <label className="text-[11px] text-[#191c18] dark:text-[#f0f5ef] font-semibold">
            Step Name
          </label>
          <input
            type="text"
            disabled={readOnly}
            value={stepName}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder="Give this step a clear label..."
            className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c]"
          />
        </div>

        {/* Connection Dropdown */}
        {requiresConnection && (
          <div className="space-y-1.5 pt-2 border-t border-[#ece4da] dark:border-[#243023]">
            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#191c18] dark:text-[#f0f5ef]">
              <KeyRound className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#86b37e]" />
              <span>
                Connection <span className="text-[#852137] dark:text-[#f092a8]">*</span>
              </span>
            </label>
            <div className="flex items-center gap-2">
              <select
                disabled={readOnly}
                value={effectiveConnectionId}
                onChange={(e) => handleConnectionSelect(e.target.value)}
                className={`flex-1 bg-[#faf7f2] dark:bg-[#141b14] border rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none ${
                  validation.connectionError
                    ? 'border-[#b4691e] dark:border-[#e5a94c]'
                    : 'border-[#ded5c7] dark:border-[#2c3a2b] focus:border-[#3d523c]'
                }`}
              >
                <option value="">— Select a {app.name} connection —</option>
                {connections.map((conn) => (
                  <option key={conn.id} value={conn.id}>
                    {conn.name} ({conn.status})
                  </option>
                ))}
                {!readOnly && <option value="__new__">+ New connection</option>}
              </select>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => setIsNewConnOpen(true)}
                  className="p-2 rounded-xl bg-[#edf3ec] dark:bg-[#1d2b1c] hover:bg-[#dce8da] dark:hover:bg-[#273826] border border-[#cdddc9] dark:border-[#334832] text-[#3d523c] dark:text-[#86b37e] shrink-0"
                  title={`New ${app.name} connection`}
                  aria-label={`New ${app.name} connection`}
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </div>
            {validation.connectionError && (
              <p className="text-[11px] font-medium text-[#b4691e] dark:text-[#e5a94c] flex items-center gap-1">
                <AlertTriangle className="w-3 h-3 shrink-0" />
                <span>{validation.connectionError}</span>
              </p>
            )}
          </div>
        )}

        {/* Google Workspace OAuth Banner for Gmail & Google Sheets */}
        {app.credentialType === 'oauth' && (
          <div className="p-3 rounded-xl bg-[#faf7f2] dark:bg-[#131b13] border border-[#dfd5c5] dark:border-[#2b3a29] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#191c18] dark:text-[#f0f5ef]">
                Google Account
              </span>
              {googleConnected ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#1f7a67] dark:text-[#5cc9b0]">
                  <CheckCircle2 className="w-3 h-3" />
                  {googleEmail || 'Connected'}
                </span>
              ) : (
                <span className="text-[10px] font-semibold text-[#677264] dark:text-[#8fa08d]">
                  Not connected
                </span>
              )}
            </div>
            {!googleConnected ? (
              <button
                type="button"
                onClick={handleConnectGoogle}
                disabled={isConnectingGoogle}
                className="w-full px-4 py-2 rounded-xl bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                {isConnectingGoogle ? 'Connecting...' : 'Connect Google Workspace'}
              </button>
            ) : (
              app.id === 'google_sheets' && (
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    disabled={isRunningLive}
                    onClick={handleFetchSheetTabs}
                    className="px-2.5 py-1 rounded-lg bg-[#edf3ec] dark:bg-[#1d2b1c] hover:bg-[#dce8da] text-[#3d523c] dark:text-[#86b37e] text-[10px] font-semibold border border-[#cdddc9] dark:border-[#334832] transition-colors"
                  >
                    Fetch spreadsheet tabs
                  </button>
                  {sheetTabs.length > 0 && (
                    <span className="text-[10px] text-[#50584b] dark:text-[#a3b2a0]">
                      Tabs: {sheetTabs.join(', ')}
                    </span>
                  )}
                </div>
              )
            )}
          </div>
        )}

        {/* Action / Trigger Dropdown */}
        {actions.length > 0 && (
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-[#191c18] dark:text-[#f0f5ef]">
              {activeAction.kind === 'trigger' ? 'Trigger Event' : 'Action'}
            </label>
            <select
              disabled={readOnly || actions.length <= 1}
              value={activeAction.id}
              onChange={(e) => handleActionChange(e.target.value)}
              className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c] disabled:opacity-80"
            >
              {actions.map((act) => (
                <option key={act.id} value={act.id}>
                  {act.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Schema-driven fields */}
        {activeAction.fields.length > 0 && (
          <div className="space-y-3 pt-2 border-t border-[#ece4da] dark:border-[#243023]">
            {activeAction.fields.map((field) => renderFieldInput(field))}
          </div>
        )}

        {/* Test This Step */}
        <div className="pt-2 border-t border-[#ece4da] dark:border-[#243023] space-y-2.5">
          {liveError && (
            <div className="p-2.5 rounded-xl bg-[#fbf3f5] dark:bg-[#351821] border border-[#e2b0bc] dark:border-[#5f2937] text-[#852137] dark:text-[#f092a8] text-[11px] font-medium">
              {liveError}
            </div>
          )}

          {isAiStep && aiTokenEstimate && (
            <div className="flex items-start gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#fdf6ec] dark:bg-[#2b2012] border border-[#edd5b4] dark:border-[#523b1c] text-[11px] text-[#7c4512] dark:text-[#f0c789]">
              <Coins className="w-3.5 h-3.5 text-[#b4691e] dark:text-[#eab05c] shrink-0 mt-0.5" />
              <span>
                Est. <strong>{aiTokenEstimate.credits} credit{aiTokenEstimate.credits === 1 ? '' : 's'}</strong>{' '}
                (~{aiTokenEstimate.inputTokens} in / ~{aiTokenEstimate.outputTokens} out tokens · output billed 3× input, demo mode).
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTestStep}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-semibold shadow-olive-cta transition-colors whitespace-nowrap"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>
                {isAiStep && aiTokenEstimate
                  ? `Test (~${aiTokenEstimate.credits} cr)`
                  : 'Test this step'}
              </span>
            </button>
            {app.credentialType === 'oauth' && googleConnected && !readOnly && (
              <button
                type="button"
                disabled={isRunningLive}
                onClick={executeLiveGoogleStep}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#1f7a67] hover:bg-[#196656] disabled:opacity-55 text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <span>{isRunningLive ? 'Running...' : 'Run live'}</span>
              </button>
            )}
            {!readOnly && (
              <button
                type="button"
                onClick={() => {
                  commitUpdate(stepName, activeAction.id, effectiveConnectionId, config);
                  setSavedToast(true);
                  window.setTimeout(() => setSavedToast(false), 1600);
                }}
                className={`px-3.5 py-2 rounded-xl text-white text-xs font-semibold flex items-center gap-1 transition-colors ${
                  savedToast
                    ? 'bg-[#1f7a67]'
                    : 'bg-[#852137] hover:bg-[#6f192c] shadow-burgundy-cta'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                <span>{savedToast ? 'Saved' : 'Done'}</span>
              </button>
            )}
          </div>

          {testOutput && (
            <div className="rounded-xl bg-[#141b14] border border-[#2c3a2b] overflow-hidden">
              <div className="flex items-center justify-between px-3 py-1.5 bg-[#1c261c] border-b border-[#2c3a2b]">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#86b37e] truncate">
                  {testOutputLabel}
                </span>
                <button
                  type="button"
                  onClick={handleCopyTestJson}
                  className="inline-flex items-center gap-1 text-[10px] text-[#c7d6c5] hover:text-white shrink-0"
                >
                  {copiedTestJson ? (
                    <>
                      <Check className="w-3 h-3 text-[#5cc9b0]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3 text-[11px] font-mono text-[#d8e7d5] overflow-x-auto max-h-48 leading-relaxed">
                {JSON.stringify(testOutput, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>

      {/* Explicit Confirmation Dialog for Mutating Gmail / Google Sheets Actions */}
      {confirmMutation && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-[#fffdf9] dark:bg-[#182018] border border-[#dfd6c8] dark:border-[#2c3a2b] rounded-2xl p-5 shadow-2xl space-y-4">
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                {confirmMutation.title}
              </h3>
              <p className="text-xs text-[#50584b] dark:text-[#a3b2a0] leading-relaxed">
                {confirmMutation.description}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#ece4da] dark:border-[#243023]">
              <button
                type="button"
                onClick={() => setConfirmMutation(null)}
                className="px-3.5 py-1.5 rounded-xl bg-[#f4f0e8] dark:bg-[#222d22] text-[#50584b] dark:text-[#c7d6c5] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const action = confirmMutation.onConfirm;
                  setConfirmMutation(null);
                  await action();
                }}
                className="px-4 py-1.5 rounded-xl bg-[#852137] hover:bg-[#6f192c] text-white text-xs font-bold shadow-burgundy-cta"
              >
                Confirm &amp; Execute
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inline New Connection modal locked to this step's app */}
      <NewConnectionModal
        isOpen={isNewConnOpen}
        initialAppId={app.id}
        lockApp
        onClose={() => setIsNewConnOpen(false)}
        onCreated={(conn) => {
          setConnections(listConnections(app.id));
          setConnectionId(conn.id);
          commitUpdate(stepName, activeAction.id, conn.id, config);
        }}
      />

      {/* Insufficient Credits Modal for AI Step Tests */}
      <InsufficientCreditsModal
        isOpen={insufficientModalOpen}
        requiredCredits={aiTokenEstimate?.credits ?? 1}
        availableCredits={getBalance()}
        actionLabel="test this AI step"
        isGuestMode={isGuestMode}
        onClose={() => setInsufficientModalOpen(false)}
        onBuyCredits={() => onOpenBuyCredits?.()}
        onOpenAuthModal={onOpenAuthModal}
      />
    </div>
  );
};
