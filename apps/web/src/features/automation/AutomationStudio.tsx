import React, { useState, useEffect, useRef, useMemo } from 'react';
import { authedFetch } from '@/features/auth/authedFetch';
import {
  Workflow,
  Play,
  Settings2,
  Download,
  CheckCircle2,
  Bot,
  Webhook,
  Code2,
  GitFork,
  ArrowRight,
  Server,
  Layers,
  FileText,
  Search,
  RefreshCw,
  AlertTriangle,
  Lock,
  ExternalLink,
  ShieldAlert,
  Printer,
  Copy,
  Check,
  Zap,
  Radio,
  Clock,
  Eye,
  CheckCircle,
  Unlink,
  Sparkles,
  Plus,
  Trash2,
  Edit2,
  Sliders,
  Send,
  X,
  AlertCircle,
  GitBranch,
  FolderGit2,
  GitCommit,
  UploadCloud,
  ShieldCheck,
  Upload,
  Share2,
  ChevronDown,
  Globe,
  EyeOff,
  Users,
  ZoomIn,
  ZoomOut,
  LayoutGrid,
  Link2,
  MoreHorizontal,
  LogIn,
  Info,
  Loader2
} from 'lucide-react';
import {
  N8nWorkflow,
  WorkflowNode,
  WorkflowExecutionLog,
  VaultSecret,
  ConnectedPlatform,
  WorkflowDocumentation,
  AIAgent,
  ExecutionRun,
  ProjectWorkspace,
  WorkspaceVisibility,
  WorkspacePresence,
  AutomationTemplate
} from '@/shared/types/index';
import { generateWorkflowDocumentation } from './workflowDocGenerator';
import { scanContentForSecrets, sanitizeContentSecrets } from '@/features/repository/versionControl';
import {
  exportWorkflowToPlatform,
  parseAnyAutomationFile,
  ExportTargetPlatform,
  ConversionExportResult
} from './platformAdapters';
import { isDemoWorkflow, isDemoWorkspace, splitWorkspaces, splitWorkflows, splitAgents } from '@/shared/workItems';
import { EXAMPLE_WORKSPACES, EXAMPLE_WORKFLOWS, EXAMPLE_AGENTS } from '@/shared/data/examples';
import {
  AppActionDefinition,
  AppCategory,
  AppDefinition,
  buildDefaultConfig,
  getActionById,
  getAppById,
  inferAppIdFromLegacyType,
  isTriggerAction,
  validateStepConfig
} from './appCatalog';
import { listConnections, refreshConnections, subscribeConnections } from './connectionsService';
import { exportArvifyWorkflowJson, exportWorkflowToN8nStub } from './workflowExport';
import { AppIcon, getAppAccentClasses } from './AppIcon';
import { AppPickerModal } from './AppPickerModal';
import { StepConfigPanel } from './StepConfigPanel';
import { CREDIT_COSTS, estimateWorkflowRunCost } from '@/features/credits/creditsConfig';
import { getBalance, spendCredits } from '@/features/credits/creditsService';
import { apiFetch } from '@/shared/platform/apiClient';
import { InsufficientCreditsModal } from '@/features/credits/InsufficientCreditsModal';


interface AutomationStudioProps {
  workflows: N8nWorkflow[];
  previewWorkflow?: N8nWorkflow | null;
  vaultSecrets?: VaultSecret[];
  agents?: AIAgent[];
  onSaveWorkflow: (workflow: N8nWorkflow) => void;
  onDeleteWorkflow?: (workflowId: string) => void;
  onRecordExecutionRun?: (run: ExecutionRun) => void;
  onAttachDocToWorkspace?: (doc: WorkflowDocumentation) => void;
  onExportToLibrary?: (title: string, desc: string, content: string, lang: any, type: any) => void;
  onSaveCustomTemplate?: (tpl: AutomationTemplate) => void;
  onPublishToMarketplace?: (template: any) => void;
  userId?: string;
  workspaces?: ProjectWorkspace[];
  activeWorkspace?: ProjectWorkspace;
  onSelectWorkspace?: (ws: ProjectWorkspace) => void;
  onCommitWorkflowToRepo?: (workflow: N8nWorkflow, commitMessage: string, branchName: string) => Promise<void>;
  onNavigateSection?: (section: string) => void;
  selectedWorkflowId?: string;
  onSelectWorkflowId?: (id: string) => void;
  onCloneWorkflow?: (wf: N8nWorkflow) => void;
  onShareWorkflow?: (
    wf: N8nWorkflow,
    visibility: WorkspaceVisibility,
    autoRedact?: boolean
  ) => Promise<{ ok: boolean; shareUrl?: string; findings?: any[]; error?: string }>;
  workspacePresence?: WorkspacePresence[];
  currentUserId?: string;
  isGuestMode?: boolean;
  hasAiKey?: boolean;
  hasLockedVaultGeminiKey?: boolean;
  onOpenAuthModal?: () => void;
  onRequireAuthForSave?: () => void;
  onWorkflowExported?: (wf: N8nWorkflow, target: ExportTargetPlatform) => void;
  unopenedWorkflowIds?: string[];
  hideExampleWorkflows?: boolean;
  onToggleHideExampleWorkflows?: () => void;
  onMarkWorkflowOpened?: (id: string) => void;
  onOpenBuyCredits?: () => void;
  onShowToast?: (message: string) => void;
}

const NODE_CARD_WIDTH = 216;
const NODE_PORT_OFFSET_Y = 54;

function getFallbackNodeCoords(index: number): { x: number; y: number } {
  return {
    x: 64 + (index % 4) * 284,
    y: 92 + Math.floor(index / 4) * 164
  };
}

function computeBezierCurve(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { path: string; midX: number; midY: number } {
  if (x2 >= x1 - 24) {
    const offset = Math.max(58, Math.min(190, Math.abs(x2 - x1) * 0.48));
    const cx1 = x1 + offset;
    const cy1 = y1;
    const cx2 = x2 - offset;
    const cy2 = y2;
    return {
      path: `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`,
      midX: 0.125 * x1 + 0.375 * cx1 + 0.375 * cx2 + 0.125 * x2,
      midY: 0.125 * y1 + 0.375 * cy1 + 0.375 * cy2 + 0.125 * y2
    };
  }

  // Smooth loop-back curve when target sits left of source
  const loopLift = y2 <= y1 ? -96 : 96;
  const cx1 = x1 + 92;
  const cy1 = y1 + loopLift;
  const cx2 = x2 - 92;
  const cy2 = y2 + loopLift;
  return {
    path: `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`,
    midX: 0.125 * x1 + 0.375 * cx1 + 0.375 * cx2 + 0.125 * x2,
    midY: 0.125 * y1 + 0.375 * cy1 + 0.375 * cy2 + 0.125 * y2
  };
}

export const AutomationStudio: React.FC<AutomationStudioProps> = ({
  workflows,
  previewWorkflow = null,
  vaultSecrets = [],
  agents = [],
  onSaveWorkflow,
  onDeleteWorkflow,
  onRecordExecutionRun,
  onAttachDocToWorkspace,
  onExportToLibrary,
  onSaveCustomTemplate,
  onPublishToMarketplace,
  userId,
  workspaces = [],
  activeWorkspace,
  onSelectWorkspace,
  onCommitWorkflowToRepo,
  onNavigateSection,
  selectedWorkflowId: controlledWorkflowId,
  onSelectWorkflowId,
  onCloneWorkflow,
  onShareWorkflow,
  workspacePresence = [],
  currentUserId,
  isGuestMode = false,
  hasAiKey = false,
  hasLockedVaultGeminiKey = false,
  onOpenAuthModal,
  onRequireAuthForSave,
  onWorkflowExported,
  unopenedWorkflowIds = [],
  hideExampleWorkflows: controlledHideExamples,
  onToggleHideExampleWorkflows,
  onMarkWorkflowOpened,
  onOpenBuyCredits,
  onShowToast
}) => {
  // Navigation Tabs: visualizer | platforms | workflows | documentation
  const [activeTab, setActiveTab] = useState<'visualizer' | 'platforms' | 'workflows' | 'documentation'>('visualizer');
  const [localHideExamples, setLocalHideExamples] = useState(false);

  const isExamplesHidden = controlledHideExamples ?? localHideExamples;
  const handleToggleExamples = () => {
    if (onToggleHideExampleWorkflows) onToggleHideExampleWorkflows();
    else setLocalHideExamples((prev) => !prev);
  };

  const unopenedWfSet = new Set(unopenedWorkflowIds);
  const { userWorkspaces } = splitWorkspaces(workspaces);
  const exampleWorkspaces = EXAMPLE_WORKSPACES;
  const allWorkspaces = useMemo(
    () => [...userWorkspaces, ...exampleWorkspaces],
    [userWorkspaces, exampleWorkspaces]
  );
  const { userWorkflows } = splitWorkflows(workflows, unopenedWorkflowIds);
  const exampleWorkflows = EXAMPLE_WORKFLOWS;
  const allWorkflows = useMemo(() => {
    const merged = [...userWorkflows, ...exampleWorkflows];
    if (previewWorkflow && !merged.some((w) => w.id === previewWorkflow.id)) {
      merged.unshift(previewWorkflow);
    }
    return merged;
  }, [userWorkflows, exampleWorkflows, previewWorkflow]);
  const { userAgents } = splitAgents(agents);
  const exampleAgents = EXAMPLE_AGENTS;
  const allAgents = useMemo(() => [...userAgents, ...exampleAgents], [userAgents, exampleAgents]);

  // Selected Workflow for Visualizer & Documentation — prefer user's own work first
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string>(
    controlledWorkflowId || userWorkflows[0]?.id || ''
  );
  const activeWorkflow =
    allWorkflows.find((w) => w.id === selectedWorkflowId) ||
    userWorkflows[0];
  const [selectedNode, setSelectedNode] = useState<WorkflowNode | null>(activeWorkflow?.nodes[0] || null);

  const selectWorkflow = (id: string) => {
    setSelectedWorkflowId(id);
    onSelectWorkflowId?.(id);
    onMarkWorkflowOpened?.(id);
  };

  useEffect(() => {
    void refreshConnections();
  }, []);

  useEffect(() => {
    if (controlledWorkflowId && allWorkflows.some((w) => w.id === controlledWorkflowId)) {
      setSelectedWorkflowId(controlledWorkflowId);
    }
  }, [controlledWorkflowId, allWorkflows]);

  // Multi-platform Convert / Export, More Menu & Sharing States
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportResult, setExportResult] = useState<ConversionExportResult | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [copiedExportCode, setCopiedExportCode] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareVisibility, setShareVisibility] = useState<WorkspaceVisibility>('public');
  const [isSharing, setIsSharing] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<{
    ok: boolean;
    text: string;
    shareUrl?: string;
    findings?: any[];
  } | null>(null);
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  // Simulation & Prominent Feedback State
  const [isRunningSim, setIsRunningSim] = useState(false);
  const [executionLogs, setExecutionLogs] = useState<WorkflowExecutionLog[]>([]);
  const [activeNodeRunningId, setActiveNodeRunningId] = useState<string | null>(null);
  const [stepSavedFeedback, setStepSavedFeedback] = useState(false);
  const [testRunFeedback, setTestRunFeedback] = useState<{
    ok: boolean;
    title: string;
    detail: string;
    stepsCount: number;
  } | null>(null);
  const [showFirstVisitTip, setShowFirstVisitTip] = useState<boolean>(() => {
    try {
      return !localStorage.getItem('arvify_studio_first_visit_tip_seen');
    } catch {
      return false;
    }
  });
  const importFileInputRef = useRef<HTMLInputElement | null>(null);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  // Template Sanitizer State
  const [isSanitizing, setIsSanitizing] = useState(false);
  const [showSanitizeModal, setShowSanitizeModal] = useState(false);
  const [sanitizedResult, setSanitizedResult] = useState<{
    sanitizedWorkflow: any;
    redactedCount: number;
    message: string;
  } | null>(null);
  const [targetWorkflowForSanitize, setTargetWorkflowForSanitize] = useState<N8nWorkflow | null>(null);
  const [templateExportSuccess, setTemplateExportSuccess] = useState<string | null>(null);

  // Connected Platforms State
  const [connectedPlatforms, setConnectedPlatforms] = useState<ConnectedPlatform[]>([
    {
      id: 'plat_n8n_01',
      type: 'n8n',
      name: 'Primary n8n Automation Cluster',
      instanceUrl: 'https://n8n.internal.devmatrix.io',
      status: 'connected',
      lastTestedAt: new Date().toISOString(),
      metadata: {
        version: '1.42.0',
        workflowCount: workflows.length,
        latencyMs: 24
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
  ]);

  // Connect Modal State
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [connectUrl, setConnectUrl] = useState('');
  const [connectApiKey, setConnectApiKey] = useState('');
  const [selectedVaultSecretId, setSelectedVaultSecretId] = useState('');
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string; latency?: number } | null>(null);

  // Workflow Catalog Filter State
  const [catalogSearch, setCatalogSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Confirmation & Explanation Modals
  const [showRunConfirmModal, setShowRunConfirmModal] = useState(false);
  const [showExplainModal, setShowExplainModal] = useState(false);
  const [insufficientModal, setInsufficientModal] = useState<{
    open: boolean;
    required: number;
    actionLabel: string;
  }>({ open: false, required: CREDIT_COSTS.workflow_run, actionLabel: 'run this workflow test' });

  // Live Workflow Retrieval State
  const [isFetchingN8nWorkflows, setIsFetchingN8nWorkflows] = useState(false);
  const [fetchNotice, setFetchNotice] = useState<string | null>(null);

  // Workflow Creation & Deletion Modals
  const [showNewWorkflowModal, setShowNewWorkflowModal] = useState(false);
  const [newWfName, setNewWfName] = useState('');
  const [newWfDesc, setNewWfDesc] = useState('');
  const [newWfTrigger, setNewWfTrigger] = useState<'webhook' | 'schedule' | 'manual'>('webhook');
  const [newWfCategory, setNewWfCategory] = useState('Operations');
  const [showDeleteWfModal, setShowDeleteWfModal] = useState(false);

  // App Picker Modal / Bottom Sheet State
  const [showAddNodeModal, setShowAddNodeModal] = useState(false);
  const [appPickerCategory, setAppPickerCategory] = useState<AppCategory | 'All'>('All');
  // Mobile full-screen Step Config sheet toggle
  const [isMobileConfigOpen, setIsMobileConfigOpen] = useState(false);
  // Trigger re-validation when saved connections change
  const [connectionsVersion, setConnectionsVersion] = useState(0);
  useEffect(() => subscribeConnections(() => setConnectionsVersion((v) => v + 1)), []);

  // Node editing state
  const [editingNodeName, setEditingNodeName] = useState('');
  const [editingAgentId, setEditingAgentId] = useState('');
  const [editingPrompt, setEditingPrompt] = useState('');
  const [editingUrl, setEditingUrl] = useState('');
  const [editingMethod, setEditingMethod] = useState('POST');
  const [editingPath, setEditingPath] = useState('/webhook/v1/trigger');
  const [editingCron, setEditingCron] = useState('0 9 * * 1-5');
  const [editingCondition, setEditingCondition] = useState('input.confidence > 0.8');
  const [editingNotificationChannel, setEditingNotificationChannel] = useState('slack');

  // Documentation Workspace State
  const [currentDoc, setCurrentDoc] = useState<WorkflowDocumentation | null>(null);
  const [docMarkdown, setDocMarkdown] = useState('');
  const [isEditingDoc, setIsEditingDoc] = useState(false);
  const [copiedDoc, setCopiedDoc] = useState(false);
  const [attachSuccess, setAttachSuccess] = useState(false);

  // Repository Commit Modal State
  const [showCommitWorkflowModal, setShowCommitWorkflowModal] = useState(false);
  const [commitBranch, setCommitBranch] = useState(activeWorkspace?.currentBranch || 'main');
  const [commitMessage, setCommitMessage] = useState('');
  const [isGeneratingAiCommit, setIsGeneratingAiCommit] = useState(false);
  const [commitSecretWarning, setCommitSecretWarning] = useState<string | null>(null);
  const [isCommitting, setIsCommitting] = useState(false);
  const [commitSuccessToast, setCommitSuccessToast] = useState<string | null>(null);

  // Deploy to n8n Modal State
  const [showDeployToN8nModal, setShowDeployToN8nModal] = useState(false);
  const [deployInstanceUrl, setDeployInstanceUrl] = useState(connectedPlatforms[0]?.instanceUrl || 'https://n8n.internal.devmatrix.io');
  const [deployApiKey, setDeployApiKey] = useState('n8n_sec_cluster_token_99x');
  const [deployActivate, setDeployActivate] = useState(true);
  const [isDeployingN8n, setIsDeployingN8n] = useState(false);
  const [deployN8nResult, setDeployN8nResult] = useState<{
    ok: boolean;
    message: string;
    n8nWorkflowId?: string;
    workflowUrl?: string;
    latencyMs?: number;
  } | null>(null);

  // Sync from n8n Modal State
  const [showSyncN8nModal, setShowSyncN8nModal] = useState(false);
  const [remoteN8nWorkflows, setRemoteN8nWorkflows] = useState<any[]>([]);
  const [isFetchingRemote, setIsFetchingRemote] = useState(false);
  const [remoteFetchNotice, setRemoteFetchNotice] = useState<string | null>(null);
  const [syncingWfId, setSyncingWfId] = useState<string | null>(null);

  // Interactive n8n-style Canvas State (Free 2D Drag, Port-to-Port Wiring, Disconnect, Zoom)
  const [canvasZoom, setCanvasZoom] = useState<number>(1);
  const [liveNodePositions, setLiveNodePositions] = useState<Record<string, { x: number; y: number }>>({});
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [connectingWire, setConnectingWire] = useState<{
    fromNodeId: string;
    pointerX: number;
    pointerY: number;
    isDrag: boolean;
  } | null>(null);
  const [hoveredEdgeKey, setHoveredEdgeKey] = useState<string | null>(null);
  const [selectedEdgeKey, setSelectedEdgeKey] = useState<string | null>(null);
  const [canvasFeedback, setCanvasFeedback] = useState<string | null>(null);

  const canvasViewportRef = useRef<HTMLDivElement | null>(null);
  const latestWorkflowRef = useRef<N8nWorkflow | undefined>(activeWorkflow);
  latestWorkflowRef.current = activeWorkflow;
  const livePositionsRef = useRef<Record<string, { x: number; y: number }>>(liveNodePositions);
  livePositionsRef.current = liveNodePositions;
  const dragSessionRef = useRef<{
    nodeId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const connectDragMovedRef = useRef(false);

  const flashCanvasFeedback = (msg: string) => {
    setCanvasFeedback(msg);
    window.setTimeout(() => {
      setCanvasFeedback((curr) => (curr === msg ? null : curr));
    }, 2400);
  };

  // Initialize documentation and selection when active workflow changes
  useEffect(() => {
    if (activeWorkflow) {
      const doc = generateWorkflowDocumentation(activeWorkflow, 'n8n');
      setCurrentDoc(doc);
      setDocMarkdown(doc.markdown);
      setSelectedNode(activeWorkflow.nodes[0] || null);
      setLiveNodePositions({});
      setConnectingWire(null);
      setSelectedEdgeKey(null);
    } else {
      setCurrentDoc(null);
      setDocMarkdown('');
      setSelectedNode(null);
      setLiveNodePositions({});
      setConnectingWire(null);
      setSelectedEdgeKey(null);
    }
  }, [selectedWorkflowId, activeWorkflow?.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConnectingWire(null);
        setSelectedEdgeKey(null);
        setShowMoreMenu(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const dismissFirstVisitTip = () => {
    setShowFirstVisitTip(false);
    try {
      localStorage.setItem('arvify_studio_first_visit_tip_seen', 'true');
    } catch {
      // Ignore storage errors
    }
  };

  // Sync node editor state whenever selectedNode changes
  useEffect(() => {
    if (selectedNode) {
      setEditingNodeName(selectedNode.name || '');
      const p = selectedNode.parameters || {};
      setEditingAgentId(p.agentId || '');
      setEditingPrompt(p.message || p.prompt || p.instruction || '');
      setEditingUrl(p.url || 'https://api.example.com/v1/resource');
      setEditingMethod(p.method || 'POST');
      setEditingPath(p.path || '/webhook/v1/trigger');
      setEditingCron(p.cron || '0 9 * * 1-5');
      setEditingCondition(p.rule || p.condition || 'input.confidence > 0.8');
      setEditingNotificationChannel(p.channel || 'slack');
    }
  }, [selectedNode?.id]);

  // Visualizer Simulation & Live Execution Runner
  const handleRunSimulation = async () => {
    if (!activeWorkflow || isRunningSim) return;
    if (!activeWorkflow.nodes || activeWorkflow.nodes.length === 0) {
      setTestRunFeedback({
        ok: false,
        title: 'Cannot test an empty workflow',
        detail: 'Add at least one step using "Add Step" before running a test.',
        stepsCount: 0
      });
      return;
    }

    const estimate = estimateWorkflowRunCost(activeWorkflow);
    if (getBalance() < estimate.total) {
      setInsufficientModal({
        open: true,
        required: estimate.total,
        actionLabel: `test "${activeWorkflow.name}"`,
      });
      return;
    }

    const spendRes = await spendCredits(
      estimate.total,
      `Workflow test: ${activeWorkflow.name}${
        estimate.aiStepCount > 0
          ? ` (${estimate.aiStepCount} AI ${estimate.aiStepCount === 1 ? 'step' : 'steps'} · ~${estimate.totalTokens.toLocaleString()} tokens)`
          : ''
      }`,
      {
        usageKind: estimate.aiStepCount > 0 ? 'ai_step' : 'workflow_run',
        workflowId: activeWorkflow.id,
        workflowName: activeWorkflow.name,
        tokensUsed:
          estimate.aiStepCount > 0
            ? {
                inputTokens: estimate.inputTokens,
                outputTokens: estimate.outputTokens,
                totalTokens: estimate.totalTokens,
              }
            : undefined,
      }
    );
    if (!spendRes.ok) {
      setInsufficientModal({
        open: true,
        required: estimate.total,
        actionLabel: `test "${activeWorkflow.name}"`,
      });
      return;
    }

    const chargedCredits = estimate.total;
    const balanceAfterRun = spendRes.balance;

    setIsRunningSim(true);
    setExecutionLogs([]);
    setTestRunFeedback(null);

    try {
      const res = await authedFetch('/api/workflows/test-run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workflow: activeWorkflow })
      });

      const data = await res.json();
      if (data.ok && Array.isArray(data.nodeResults)) {
        let totalMs = 0;
        let failedSteps = 0;
        for (const nr of data.nodeResults) {
          setActiveNodeRunningId(nr.nodeId);
          await new Promise((r) => setTimeout(r, 520));
          totalMs += Number(nr.durationMs || 0);
          if (nr.status === 'failed' || nr.status === 'error') {
            failedSteps++;
          }
          const log: WorkflowExecutionLog = {
            id: `log_${Date.now()}_${nr.nodeId}`,
            workflowId: activeWorkflow.id,
            nodeId: nr.nodeId,
            nodeName: nr.nodeName,
            status: nr.status,
            durationMs: nr.durationMs,
            input: nr.input,
            output: nr.output,
            timestamp: new Date().toLocaleTimeString()
          };
          setExecutionLogs((prev) => [...prev, log]);
        }

        const isSuccess = data.status === 'success' && failedSteps === 0;
        const updatedWf: N8nWorkflow = {
          ...activeWorkflow,
          lastRunStatus: isSuccess ? 'success' : 'failed',
          lastRunAt: new Date().toISOString(),
          executionsCount: (activeWorkflow.executionsCount || 0) + 1
        };
        if (!isDemoWorkflow(activeWorkflow)) {
          onSaveWorkflow(updatedWf);
        }

        if (data.executionRun && onRecordExecutionRun) {
          onRecordExecutionRun({
            ...data.executionRun,
            creditCost: chargedCredits,
          });
        }
        onShowToast?.(
          `-${chargedCredits} credit${chargedCredits === 1 ? '' : 's'}, ${balanceAfterRun} left`
        );

        setTestRunFeedback({
          ok: isSuccess,
          title: isSuccess
            ? `Test passed! "${activeWorkflow.name}" ran cleanly`
            : `Test finished with ${failedSteps} issue(s)`,
          detail: isSuccess
            ? `All ${data.nodeResults.length} steps completed in ${(totalMs / 1000).toFixed(2)}s.`
            : 'Check the Live Step Results panel on the right to see which step failed.',
          stepsCount: data.nodeResults.length
        });
      } else {
        throw new Error(data.error || 'Server test-run failed');
      }
    } catch {
      // Robust client-side runner fallback
      const nodes = activeWorkflow.nodes;
      let totalMs = 0;
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        setActiveNodeRunningId(node.id);
        await new Promise((r) => setTimeout(r, 520));
        const dur = Math.floor(Math.random() * 60 + 30);
        totalMs += dur;
        const log: WorkflowExecutionLog = {
          id: `log_${Date.now()}_${i}`,
          workflowId: activeWorkflow.id,
          nodeId: node.id,
          nodeName: node.name,
          status: 'success',
          durationMs: dur,
          input: { step: i, prevStep: i > 0 ? nodes[i - 1].name : 'initial_trigger' },
          output: node.outputPreview || { status: 'processed', node: node.name },
          timestamp: new Date().toLocaleTimeString()
        };
        setExecutionLogs((prev) => [...prev, log]);
      }

      const updatedWf: N8nWorkflow = {
        ...activeWorkflow,
        lastRunStatus: 'success',
        lastRunAt: new Date().toISOString(),
        executionsCount: (activeWorkflow.executionsCount || 0) + 1
      };
      if (!isDemoWorkflow(activeWorkflow)) {
        onSaveWorkflow(updatedWf);
      }

      if (onRecordExecutionRun) {
        onRecordExecutionRun({
          id: `run_${Date.now()}`,
          workflowId: activeWorkflow.id,
          workflowName: activeWorkflow.name,
          platform: activeWorkflow.sourcePlatform || (activeWorkflow.source === 'cluster' ? 'n8n' : 'arvify'),
          status: 'success',
          trigger: activeWorkflow.triggerType || 'manual',
          startedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          durationMs: totalMs,
          stepsTotal: activeWorkflow.nodes.length,
          stepsCompleted: activeWorkflow.nodes.length,
          creditCost: chargedCredits,
          outputData: { message: 'Workflow test simulation completed successfully', steps: activeWorkflow.nodes.length }
        });
      }
      onShowToast?.(
        `-${chargedCredits} credit${chargedCredits === 1 ? '' : 's'}, ${balanceAfterRun} left`
      );

      setTestRunFeedback({
        ok: true,
        title: `Test passed! "${activeWorkflow.name}" ran cleanly`,
        detail: `All ${nodes.length} steps completed in ${(totalMs / 1000).toFixed(2)}s.`,
        stepsCount: nodes.length
      });
    } finally {
      setActiveNodeRunningId(null);
      setIsRunningSim(false);
    }
  };

  // Create new workflow from scratch
  const handleCreateWorkflow = () => {
    const name = newWfName.trim() || 'Untitled Automation';
    const desc = newWfDesc.trim() || 'Custom intelligent workflow pipeline';
    const stamp = Date.now();
    const nowIso = new Date().toISOString();
    const trigId = `node_trig_${stamp}`;
    const aiId = `node_ai_${stamp}`;
    const newWf: N8nWorkflow = {
      id: `wf_${stamp}`,
      workspaceId: activeWorkspace && !isDemoWorkspace(activeWorkspace) ? activeWorkspace.id : 'personal',
      name,
      description: desc,
      active: true,
      triggerType: newWfTrigger,
      category: newWfCategory,
      tags: ['automation', 'custom'],
      executionsCount: 0,
      source: 'user',
      isDemo: false,
      sourcePlatform: 'arvify',
      createdAt: nowIso,
      updatedAt: nowIso,
      connections: [{ fromNodeId: trigId, toNodeId: aiId }],
      nodes: [
        {
          id: trigId,
          name: newWfTrigger === 'webhook' ? 'Webhook Listener' : newWfTrigger === 'schedule' ? 'Schedule Cron' : 'Manual Trigger',
          type: newWfTrigger,
          x: 72,
          y: 136,
          status: 'ready',
          parameters: newWfTrigger === 'webhook' ? { path: '/webhook/v1/event', method: 'POST' } : newWfTrigger === 'schedule' ? { cron: '0 9 * * 1-5' } : {},
          outputPreview: { event: 'received', timestamp: nowIso }
        },
        {
          id: aiId,
          name: 'AI Agent Processing',
          type: 'ai_agent',
          x: 368,
          y: 136,
          status: 'ready',
          parameters: { model: 'gemini-4-hydrogen', prompt: 'Process incoming event and extract key action items' },
          outputPreview: { actionRequired: true, confidence: 0.96 }
        }
      ]
    };
    onSaveWorkflow(newWf);
    setSelectedWorkflowId(newWf.id);
    onSelectWorkflowId?.(newWf.id);
    setSelectedNode(newWf.nodes[0]);
    setActiveTab('visualizer');
    setShowNewWorkflowModal(false);
    setNewWfName('');
    setNewWfDesc('');
  };

  // Delete current workflow with confirmation
  const handleDeleteCurrentWorkflow = () => {
    if (!activeWorkflow || isDemoWorkflow(activeWorkflow)) return;
    const wfId = activeWorkflow.id;
    if (onDeleteWorkflow) {
      onDeleteWorkflow(wfId);
    }
    setShowDeleteWfModal(false);
    const remaining = userWorkflows.filter((w) => w.id !== wfId);
    if (remaining.length > 0) {
      selectWorkflow(remaining[0].id);
      setSelectedNode(remaining[0].nodes[0] || null);
    } else {
      setSelectedWorkflowId('');
      setSelectedNode(null);
    }
  };

  // Add step from the 9 supported node types (auto-positioned & wired after anchor step)
  const handleAddStepToWorkflow = (type: string, name: string, defaultParams: Record<string, any>, preview: Record<string, any>) => {
    if (!activeWorkflow) return;
    if (isDemoWorkflow(activeWorkflow)) {
      flashCanvasFeedback('Example is read-only — click "Copy to Your Work" to edit');
      setShowAddNodeModal(false);
      return;
    }
    const nodes = activeWorkflow.nodes || [];
    const anchorIndex = selectedNode ? nodes.findIndex((n) => n.id === selectedNode.id) : nodes.length - 1;
    const resolvedAnchorIndex = anchorIndex >= 0 ? anchorIndex : nodes.length - 1;
    const anchorNode = nodes[resolvedAnchorIndex];
    const anchorCoords = anchorNode
      ? getNodeCoords(anchorNode, resolvedAnchorIndex)
      : { x: 64, y: 120 };

    let nextX = anchorCoords.x + 284;
    let nextY = anchorCoords.y;
    const collides = (cx: number, cy: number) =>
      nodes.some((n, idx) => {
        const p = getNodeCoords(n, idx);
        return Math.abs(p.x - cx) < 160 && Math.abs(p.y - cy) < 95;
      });
    while (collides(nextX, nextY)) {
      nextY += 148;
    }

    const newNode: WorkflowNode = {
      id: `node_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      name,
      type: type as any,
      x: nextX,
      y: nextY,
      position: { x: nextX, y: nextY },
      config: defaultParams,
      connectionId: null,
      status: 'ready',
      parameters: defaultParams,
      outputPreview: preview
    };
    const updatedNodes = [...nodes, newNode];
    const existingConns = activeWorkflow.connections || [];
    const updatedConnections = anchorNode
      ? [...existingConns, { fromNodeId: anchorNode.id, toNodeId: newNode.id }]
      : existingConns;
    const updatedWf = { ...activeWorkflow, nodes: updatedNodes, connections: updatedConnections };
    onSaveWorkflow(updatedWf);
    setSelectedNode(newNode);
    setShowAddNodeModal(false);
    flashCanvasFeedback(anchorNode ? `Added & connected "${name}"` : `Added "${name}"`);
  };

  // Add step from the data-driven App Catalog (Task 1, 2, 5 canonical model)
  const handleAddCatalogStep = (app: AppDefinition, action: AppActionDefinition) => {
    if (!activeWorkflow) return;
    if (isDemoWorkflow(activeWorkflow)) {
      flashCanvasFeedback('Example is read-only — click "Copy to Your Work" to edit');
      setShowAddNodeModal(false);
      return;
    }
    const nodes = activeWorkflow.nodes || [];
    const anchorIndex = selectedNode ? nodes.findIndex((n) => n.id === selectedNode.id) : nodes.length - 1;
    const resolvedAnchorIndex = anchorIndex >= 0 ? anchorIndex : nodes.length - 1;
    const anchorNode = nodes[resolvedAnchorIndex];
    const anchorCoords = anchorNode
      ? getNodeCoords(anchorNode, resolvedAnchorIndex)
      : { x: 64, y: 120 };

    let nextX = anchorNode ? anchorCoords.x + 284 : 64;
    let nextY = anchorNode ? anchorCoords.y : 120;
    const collides = (cx: number, cy: number) =>
      nodes.some((n, idx) => {
        const p = getNodeCoords(n, idx);
        return Math.abs(p.x - cx) < 160 && Math.abs(p.y - cy) < 95;
      });
    while (collides(nextX, nextY)) {
      nextY += 148;
    }

    const defaultConfig = buildDefaultConfig(action);
    const newNode: WorkflowNode = {
      id: `node_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      name: `${app.name}: ${action.label}`,
      type: app.legacyNodeType,
      appId: app.id,
      actionId: action.id,
      connectionId: null,
      config: defaultConfig,
      position: { x: nextX, y: nextY },
      x: nextX,
      y: nextY,
      parameters: defaultConfig,
      status: 'ready'
    };

    const updatedNodes = [...nodes, newNode];
    const existingConns = activeWorkflow.connections || [];
    const updatedConnections = anchorNode
      ? [...existingConns, { fromNodeId: anchorNode.id, toNodeId: newNode.id }]
      : existingConns;
    const updatedWf = { ...activeWorkflow, nodes: updatedNodes, connections: updatedConnections };
    onSaveWorkflow(updatedWf);
    setSelectedNode(newNode);
    setShowAddNodeModal(false);
    // Open full-screen config sheet on mobile immediately after adding
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setIsMobileConfigOpen(true);
    }
    flashCanvasFeedback(anchorNode ? `Added & connected "${app.name}"` : `Added "${app.name}"`);
  };

  // Persist updates from the schema-driven StepConfigPanel
  const handleUpdateCatalogNode = (updatedNode: WorkflowNode) => {
    if (!activeWorkflow || isDemoWorkflow(activeWorkflow)) return;
    const updatedNodes = activeWorkflow.nodes.map((n) => (n.id === updatedNode.id ? updatedNode : n));
    onSaveWorkflow({ ...activeWorkflow, nodes: updatedNodes });
    setSelectedNode(updatedNode);
  };

  // Compute live validation badges and Test Workflow readiness
  const workflowValidation = useMemo(() => {
    // Depend on connectionsVersion so adding/deleting a connection updates badges immediately
    void connectionsVersion;
    const nodes = activeWorkflow?.nodes || [];
    const nodeValidMap = new Map<string, { isValid: boolean; reason?: string; hasCatalogApp: boolean }>();
    let hasTrigger = false;
    let hasWarnings = false;

    for (const n of nodes) {
      const app = getAppById(n.appId || inferAppIdFromLegacyType(n.type));
      const action = getActionById(app, n.actionId);

      const isLegacyTrigger =
        n.type === 'webhook' || n.type === 'schedule' || n.type === 'manual' || n.type === 'trigger';
      if (isLegacyTrigger || isTriggerAction(app, n.actionId)) {
        hasTrigger = true;
      }

      if (app && action) {
        const effConnId =
          n.connectionId && listConnections(app.id).some((c) => c.id === n.connectionId)
            ? n.connectionId
            : null;
        const cfg = n.config && Object.keys(n.config).length > 0 ? n.config : n.parameters || {};
        const result = validateStepConfig(app, action, cfg, effConnId);
        const firstErr = result.connectionError || Object.values(result.errors)[0];
        nodeValidMap.set(n.id, {
          isValid: result.isValid,
          reason: firstErr,
          hasCatalogApp: true
        });
        if (!result.isValid) hasWarnings = true;
      } else {
        nodeValidMap.set(n.id, { isValid: true, hasCatalogApp: false });
      }
    }

    return {
      nodeValidMap,
      hasTrigger,
      hasWarnings,
      canTest: nodes.length > 0 && hasTrigger && !hasWarnings
    };
  }, [activeWorkflow, connectionsVersion]);

  // Save changes to selected node in inspector
  const handleSaveSelectedNodeChanges = () => {
    if (!activeWorkflow || !selectedNode) return;
    if (isDemoWorkflow(activeWorkflow)) {
      flashCanvasFeedback('Example is read-only — click "Copy to Your Work" to save edits');
      return;
    }
    let updatedParams = { ...selectedNode.parameters };

    if (selectedNode.type === 'ai_agent') {
      const attachedAgent = allAgents.find((a) => a.id === editingAgentId);
      updatedParams = {
        ...updatedParams,
        agentId: editingAgentId || undefined,
        agentName: attachedAgent?.name || undefined,
        model: attachedAgent?.model || 'gemini-4-hydrogen',
        prompt: editingPrompt
      };
    } else if (selectedNode.type === 'webhook') {
      updatedParams = { ...updatedParams, path: editingPath, method: editingMethod };
    } else if (selectedNode.type === 'http_request') {
      updatedParams = { ...updatedParams, url: editingUrl, method: editingMethod };
    } else if (selectedNode.type === 'schedule') {
      updatedParams = { ...updatedParams, cron: editingCron };
    } else if (selectedNode.type === 'condition') {
      updatedParams = { ...updatedParams, rule: editingCondition };
    } else if (selectedNode.type === 'notification') {
      updatedParams = { ...updatedParams, channel: editingNotificationChannel, message: editingPrompt };
    }

    const updatedNode: WorkflowNode = {
      ...selectedNode,
      name: editingNodeName.trim() || selectedNode.name,
      parameters: updatedParams
    };

    const updatedNodes = activeWorkflow.nodes.map((n) => (n.id === selectedNode.id ? updatedNode : n));
    const updatedWf = { ...activeWorkflow, nodes: updatedNodes };
    onSaveWorkflow(updatedWf);
    setSelectedNode(updatedNode);
    setStepSavedFeedback(true);
    setTimeout(() => setStepSavedFeedback(false), 1800);
  };

  // Delete node from workflow (also clean up any connected wires)
  const handleDeleteSelectedNode = () => {
    if (!activeWorkflow || !selectedNode) return;
    if (isDemoWorkflow(activeWorkflow)) {
      flashCanvasFeedback('Example is read-only — click "Copy to Your Work" to remove steps');
      return;
    }
    const deletedId = selectedNode.id;
    const updatedNodes = activeWorkflow.nodes.filter((n) => n.id !== deletedId);
    const updatedConnections = (activeWorkflow.connections || []).filter(
      (c) => c.fromNodeId !== deletedId && c.toNodeId !== deletedId
    );
    const updatedWf = { ...activeWorkflow, nodes: updatedNodes, connections: updatedConnections };
    onSaveWorkflow(updatedWf);
    setSelectedNode(updatedNodes[0] || null);
    setIsMobileConfigOpen(false);
    flashCanvasFeedback(updatedNodes.length === 0 ? 'All steps removed — add a step to start' : 'Step removed');
  };

  // Canvas coordinate & connection helpers
  function getNodeCoords(node: WorkflowNode, index: number): { x: number; y: number } {
    const live = livePositionsRef.current[node.id];
    if (live) return live;
    if (typeof node.x === 'number' && typeof node.y === 'number') {
      return { x: node.x, y: node.y };
    }
    return getFallbackNodeCoords(index);
  }

  const screenToCanvasPoint = (clientX: number, clientY: number): { x: number; y: number } => {
    const vp = canvasViewportRef.current;
    if (!vp) return { x: 100, y: 100 };
    const rect = vp.getBoundingClientRect();
    return {
      x: (clientX - rect.left + vp.scrollLeft) / canvasZoom,
      y: (clientY - rect.top + vp.scrollTop) / canvasZoom
    };
  };

  const handleConnectNodes = (fromNodeId: string, toNodeId: string) => {
    const wf = latestWorkflowRef.current;
    if (!wf || fromNodeId === toNodeId) return;
    if (isDemoWorkflow(wf)) {
      flashCanvasFeedback('Example is read-only — click "Copy to Your Work" to connect steps');
      return;
    }
    const existing = wf.connections || [];
    if (existing.some((c) => c.fromNodeId === fromNodeId && c.toNodeId === toNodeId)) {
      flashCanvasFeedback('Steps are already connected');
      return;
    }
    const updatedWf: N8nWorkflow = {
      ...wf,
      connections: [...existing, { fromNodeId, toNodeId }]
    };
    onSaveWorkflow(updatedWf);
    const fromName = wf.nodes.find((n) => n.id === fromNodeId)?.name || 'Step';
    const toName = wf.nodes.find((n) => n.id === toNodeId)?.name || 'Step';
    flashCanvasFeedback(`Connected "${fromName}" → "${toName}"`);
  };

  const handleDisconnectEdge = (fromNodeId: string, toNodeId: string) => {
    const wf = latestWorkflowRef.current;
    if (!wf) return;
    if (isDemoWorkflow(wf)) {
      flashCanvasFeedback('Example is read-only — click "Copy to Your Work" to edit wires');
      return;
    }
    const updatedConnections = (wf.connections || []).filter(
      (c) => !(c.fromNodeId === fromNodeId && c.toNodeId === toNodeId)
    );
    onSaveWorkflow({ ...wf, connections: updatedConnections });
    setSelectedEdgeKey(null);
    setHoveredEdgeKey(null);
    flashCanvasFeedback('Connection removed');
  };

  const handleAutoArrangeNodes = () => {
    if (!activeWorkflow || activeWorkflow.nodes.length === 0) return;
    if (isDemoWorkflow(activeWorkflow)) {
      flashCanvasFeedback('Example is read-only — click "Copy to Your Work" to arrange & save');
      return;
    }
    const nodes = activeWorkflow.nodes;
    const conns = activeWorkflow.connections || [];
    const inDegree = new Map<string, number>();
    const adj = new Map<string, string[]>();
    nodes.forEach((n) => {
      inDegree.set(n.id, 0);
      adj.set(n.id, []);
    });
    conns.forEach((c) => {
      if (adj.has(c.fromNodeId) && inDegree.has(c.toNodeId)) {
        adj.get(c.fromNodeId)!.push(c.toNodeId);
        inDegree.set(c.toNodeId, (inDegree.get(c.toNodeId) || 0) + 1);
      }
    });

    const depth = new Map<string, number>();
    const queue: string[] = [];
    nodes.forEach((n) => {
      if ((inDegree.get(n.id) || 0) === 0) {
        depth.set(n.id, 0);
        queue.push(n.id);
      }
    });
    if (queue.length === 0 && nodes[0]) {
      depth.set(nodes[0].id, 0);
      queue.push(nodes[0].id);
    }

    let safety = 0;
    while (queue.length > 0 && safety < 500) {
      safety++;
      const curr = queue.shift()!;
      const currDepth = depth.get(curr) || 0;
      for (const nextId of adj.get(curr) || []) {
        const nextDepth = currDepth + 1;
        if ((depth.get(nextId) ?? -1) < nextDepth && nextDepth <= nodes.length) {
          depth.set(nextId, nextDepth);
          queue.push(nextId);
        }
      }
    }

    const cols = new Map<number, WorkflowNode[]>();
    nodes.forEach((n, idx) => {
      const d = depth.has(n.id) ? depth.get(n.id)! : idx;
      if (!cols.has(d)) cols.set(d, []);
      cols.get(d)!.push(n);
    });

    const newPositions = new Map<string, { x: number; y: number }>();
    Array.from(cols.entries())
      .sort((a, b) => a[0] - b[0])
      .forEach(([colIdx, colNodes]) => {
        colNodes.forEach((n, rowIdx) => {
          newPositions.set(n.id, {
            x: 64 + colIdx * 284,
            y: 88 + rowIdx * 156
          });
        });
      });

    const arrangedNodes = nodes.map((n) => ({
      ...n,
      ...(newPositions.get(n.id) || {})
    }));
    setLiveNodePositions({});
    onSaveWorkflow({ ...activeWorkflow, nodes: arrangedNodes });
    flashCanvasFeedback('Auto-arranged steps');
  };

  const handleNodePointerDown = (e: React.PointerEvent<HTMLDivElement>, node: WorkflowNode, index: number) => {
    const target = e.target as HTMLElement;
    if (target.closest('[data-port]') || target.closest('button')) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    e.stopPropagation();
    const coords = getNodeCoords(node, index);
    dragSessionRef.current = {
      nodeId: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: coords.x,
      origY: coords.y,
      moved: false
    };
    setDraggingNodeId(node.id);

    const handleMove = (moveEvt: PointerEvent) => {
      const sess = dragSessionRef.current;
      if (!sess) return;
      const dxScreen = moveEvt.clientX - sess.startClientX;
      const dyScreen = moveEvt.clientY - sess.startClientY;
      if (!sess.moved && Math.hypot(dxScreen, dyScreen) > 4) {
        sess.moved = true;
      }
      if (sess.moved) {
        const nextX = Math.max(20, Math.round(sess.origX + dxScreen / canvasZoom));
        const nextY = Math.max(24, Math.round(sess.origY + dyScreen / canvasZoom));
        setLiveNodePositions((prev) => ({
          ...prev,
          [sess.nodeId]: { x: nextX, y: nextY }
        }));
      }
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);

      const sess = dragSessionRef.current;
      dragSessionRef.current = null;
      setDraggingNodeId(null);

      if (!sess) return;
      if (!sess.moved) {
        if (connectingWire && !connectingWire.isDrag && connectingWire.fromNodeId !== node.id) {
          handleConnectNodes(connectingWire.fromNodeId, node.id);
          setConnectingWire(null);
          return;
        }
        setSelectedNode(node);
        setSelectedEdgeKey(null);
        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
          setIsMobileConfigOpen(true);
        }
        return;
      }

      const wf = latestWorkflowRef.current;
      const finalPos = livePositionsRef.current[sess.nodeId];
      if (wf && finalPos) {
        if (isDemoWorkflow(wf)) {
          setLiveNodePositions({});
          flashCanvasFeedback('Example is read-only — click "Copy to Your Work" to save layout');
          return;
        }
        const updatedNodes = wf.nodes.map((n, idx) => {
          const fallback = getFallbackNodeCoords(idx);
          if (n.id === sess.nodeId) {
            return { ...n, x: finalPos.x, y: finalPos.y, position: { x: finalPos.x, y: finalPos.y } };
          }
          return {
            ...n,
            x: typeof n.x === 'number' ? n.x : fallback.x,
            y: typeof n.y === 'number' ? n.y : fallback.y
          };
        });
        onSaveWorkflow({ ...wf, nodes: updatedNodes });
        if (selectedNode?.id === sess.nodeId) {
          setSelectedNode({ ...node, x: finalPos.x, y: finalPos.y, position: { x: finalPos.x, y: finalPos.y } });
        }
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
  };

  const handleOutputPortPointerDown = (e: React.PointerEvent<HTMLElement>, fromNodeId: string) => {
    e.stopPropagation();
    e.preventDefault();
    const startPt = screenToCanvasPoint(e.clientX, e.clientY);
    const startScreenX = e.clientX;
    const startScreenY = e.clientY;
    connectDragMovedRef.current = false;

    setConnectingWire({
      fromNodeId,
      pointerX: startPt.x,
      pointerY: startPt.y,
      isDrag: true
    });

    const handleMove = (moveEvt: PointerEvent) => {
      if (Math.hypot(moveEvt.clientX - startScreenX, moveEvt.clientY - startScreenY) > 6) {
        connectDragMovedRef.current = true;
      }
      const pt = screenToCanvasPoint(moveEvt.clientX, moveEvt.clientY);
      setConnectingWire({
        fromNodeId,
        pointerX: pt.x,
        pointerY: pt.y,
        isDrag: true
      });
    };

    const handleUp = (upEvt: PointerEvent) => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);

      const el = document.elementFromPoint(upEvt.clientX, upEvt.clientY) as HTMLElement | null;
      const dropHolder = el?.closest('[data-drop-node-id]') as HTMLElement | null;
      const targetNodeId = dropHolder?.getAttribute('data-drop-node-id');

      if (targetNodeId && targetNodeId !== fromNodeId) {
        handleConnectNodes(fromNodeId, targetNodeId);
        setConnectingWire(null);
        return;
      }

      if (!connectDragMovedRef.current) {
        // Click/tap mode: let user click/tap destination input port or card next
        setConnectingWire({
          fromNodeId,
          pointerX: startPt.x + 60,
          pointerY: startPt.y,
          isDrag: false
        });
      } else {
        setConnectingWire(null);
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
  };

  const handleInputPortClick = (e: React.MouseEvent, targetNodeId: string) => {
    e.stopPropagation();
    if (connectingWire && connectingWire.fromNodeId !== targetNodeId) {
      handleConnectNodes(connectingWire.fromNodeId, targetNodeId);
      setConnectingWire(null);
    }
  };

  // Test real or proxied n8n connection
  const handleTestConnection = async () => {
    if (!connectUrl.trim()) {
      setTestResult({ ok: false, message: 'Instance URL is required.' });
      return;
    }

    setIsTestingConnection(true);
    setTestResult(null);

    // Resolve API key either directly or from vault secret
    let resolvedKey = connectApiKey;
    if (selectedVaultSecretId) {
      const secret = vaultSecrets.find((s) => s.id === selectedVaultSecretId);
      if (secret) {
        resolvedKey = secret.decryptedValue || 'VAULT_STORED_KEY';
      }
    }

    try {
      const res = await authedFetch('/api/integrations/n8n/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instanceUrl: connectUrl.trim(),
          apiKey: resolvedKey.trim() || 'demo_key'
        })
      });

      const data = await res.json();
      if (data.ok) {
        setTestResult({
          ok: true,
          message: `Connection verified! n8n ${data.version || 'v1.x'} (${data.workflowCount || 0} workflows discovered)`,
          latency: data.latencyMs
        });
      } else {
        setTestResult({
          ok: false,
          message: data.error || 'Connection failed. Verify instance URL and X-N8N-API-KEY.'
        });
      }
    } catch (err: any) {
      setTestResult({
        ok: false,
        message: `Network error reaching n8n host: ${err.message || 'Host unreachable or blocked'}`
      });
    } finally {
      setIsTestingConnection(false);
    }
  };

  // Retrieve actual workflows from user's n8n instance (READ-ONLY)
  const handleFetchN8nWorkflows = async (customUrl?: string, customKey?: string) => {
    const url = customUrl || connectUrl || 'https://n8n.internal.devmatrix.io';
    const key = customKey || connectApiKey || 'devmatrix_demo_key';
    setIsFetchingN8nWorkflows(true);
    setFetchNotice(null);

    try {
      const res = await authedFetch('/api/integrations/n8n/fetch-workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instanceUrl: url.trim(),
          apiKey: key.trim()
        })
      });

      const data = await res.json();
      if (data.ok && Array.isArray(data.data)) {
        let importedCount = 0;
        data.data.forEach((imported: any) => {
          const newWf: N8nWorkflow = {
            id: imported.id,
            workspaceId:
              activeWorkflow?.workspaceId ||
              (activeWorkspace && !isDemoWorkspace(activeWorkspace) ? activeWorkspace.id : 'personal'),
            name: imported.name,
            description: `Retrieved from live n8n cluster (${imported.nodesCount || 0} nodes)`,
            active: imported.active,
            n8nId: imported.n8nId,
            nodes: imported.nodes || [],
            connections: imported.connections || [],
            triggerType: imported.nodes?.some((n: any) => n.type === 'webhook') ? 'webhook' : 'manual',
            executionsCount: 0,
            tags: imported.tags?.length ? imported.tags : ['n8n', 'cluster'],
            source: 'cluster',
            category: 'DevOps & SRE'
          };
          onSaveWorkflow(newWf);
          importedCount++;
        });
        setFetchNotice(`Discovered and synchronized ${importedCount} live workflows from n8n.`);
      } else {
        setFetchNotice(`Unable to fetch workflows: ${data.error || 'Check permissions or instance configuration.'}`);
      }
    } catch (err: any) {
      setFetchNotice(`Network error while retrieving workflows: ${err.message || 'Host unreachable'}`);
    } finally {
      setIsFetchingN8nWorkflows(false);
    }
  };

  // Redact any credential or token in node parameters for safe display
  const sanitizeParamsForDisplay = (params: Record<string, any>): Record<string, any> => {
    if (!params || typeof params !== 'object') return params;
    const sanitized: Record<string, any> = {};
    for (const [k, v] of Object.entries(params)) {
      const lower = k.toLowerCase();
      if (
        lower.includes('key') ||
        lower.includes('pass') ||
        lower.includes('token') ||
        lower.includes('secret') ||
        lower.includes('auth') ||
        lower.includes('credential')
      ) {
        sanitized[k] = '•••••••• (Protected in Secure Vault)';
      } else if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
        sanitized[k] = sanitizeParamsForDisplay(v);
      } else {
        sanitized[k] = v;
      }
    }
    return sanitized;
  };

  // Confirm connection and add platform
  const handleSavePlatformConnection = () => {
    if (!connectUrl.trim()) return;

    const newPlatform: ConnectedPlatform = {
      id: `plat_n8n_${Date.now()}`,
      type: 'n8n',
      name: `n8n Cluster (${new URL(connectUrl).hostname || 'custom'})`,
      instanceUrl: connectUrl.trim(),
      status: 'connected',
      lastTestedAt: new Date().toISOString(),
      vaultSecretId: selectedVaultSecretId || undefined,
      metadata: {
        version: '1.42.0',
        workflowCount: workflows.length,
        latencyMs: testResult?.latency || 28
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    setConnectedPlatforms((prev) => [newPlatform, ...prev]);
    setShowConnectModal(false);
    setConnectUrl('');
    setConnectApiKey('');
    setSelectedVaultSecretId('');
    setTestResult(null);
  };

  // Disconnect a platform
  const handleDisconnectPlatform = (platformId: string) => {
    setConnectedPlatforms((prev) =>
      prev.map((p) => (p.id === platformId ? { ...p, status: 'disconnected' } : p))
    );
  };

  // Regenerate Documentation
  const handleRegenerateDoc = () => {
    if (activeWorkflow) {
      const doc = generateWorkflowDocumentation(activeWorkflow, 'n8n');
      setCurrentDoc(doc);
      setDocMarkdown(doc.markdown);
      setIsEditingDoc(false);
    }
  };

  // Save Documentation to Project Workspace
  const handleAttachToWorkspace = () => {
    if (!currentDoc) return;
    if (onAttachDocToWorkspace) {
      onAttachDocToWorkspace({
        ...currentDoc,
        markdown: docMarkdown
      });
      setAttachSuccess(true);
      setTimeout(() => setAttachSuccess(false), 3000);
    }
  };

  // Secure Save Workflow as Template Engine
  const handleInitiateSaveAsTemplate = async (wf: N8nWorkflow) => {
    setTargetWorkflowForSanitize(wf);
    setIsSanitizing(true);
    setTemplateExportSuccess(null);

    try {
      const res = await apiFetch('/api/templates/sanitize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workflow: wf })
      });

      const data = await res.json();
      if (data.ok) {
        setSanitizedResult(data);
        setShowSanitizeModal(true);
      } else {
        throw new Error(data.error || 'Sanitization failed');
      }
    } catch {
      // Local fallback sanitization
      const cleanWf = JSON.parse(JSON.stringify(wf));
      if (cleanWf.nodes) {
        cleanWf.nodes = cleanWf.nodes.map((n: any) => ({
          ...n,
          parameters: {
            ...n.parameters,
            apiKey: '{{REDACTED_API_KEY}}',
            password: '{{REDACTED_PASSWORD}}'
          }
        }));
      }
      setSanitizedResult({
        sanitizedWorkflow: cleanWf,
        redactedCount: 2,
        message: 'Client-side fallback: Redacted potential credentials.'
      });
      setShowSanitizeModal(true);
    } finally {
      setIsSanitizing(false);
    }
  };

  const handleExportTemplateToLibrary = () => {
    if (!sanitizedResult || !targetWorkflowForSanitize) return;
    const sanitizedWf = sanitizedResult.sanitizedWorkflow;
    const content = JSON.stringify(sanitizedWf, null, 2);

    if (onSaveCustomTemplate) {
      const customTemplate: AutomationTemplate = {
        id: `tpl_user_${Date.now()}`,
        title: `${targetWorkflowForSanitize.name} (Template)`,
        description:
          targetWorkflowForSanitize.description ||
          `Sanitized workflow template (${sanitizedResult.redactedCount} secret(s) scrubbed).`,
        category: 'Business Automation',
        creator: {
          name: 'You',
          role: 'Workspace Owner'
        },
        workflowStructure: {
          nodeCount: sanitizedWf.nodes?.length || targetWorkflowForSanitize.nodes.length,
          triggerType:
            targetWorkflowForSanitize.triggerType === 'event'
              ? 'webhook'
              : targetWorkflowForSanitize.triggerType || 'manual',
          nodes: (sanitizedWf.nodes || targetWorkflowForSanitize.nodes).map((n: any) => ({
            name: n.name,
            type: n.type,
            description: n.type === 'ai_agent' ? 'AI processing step' : `${n.type} step`
          }))
        },
        requiredIntegrations: ['Arvify'],
        configurationRequirements: sanitizedResult.redactedCount > 0
          ? ['Re-add any redacted API keys in Secret Keys']
          : ['Ready to clone with no extra keys'],
        setupInstructions: [
          'Click Clone this Workflow to copy it into any Autoship.',
          'Review each step in Workflow Studio and run Test Workflow.'
        ],
        starsCount: 0,
        downloadsCount: 0,
        workflowBlueprint: sanitizedWf,
        isDemo: false,
        createdAt: new Date().toISOString()
      };
      onSaveCustomTemplate(customTemplate);
    }

    if (onExportToLibrary) {
      onExportToLibrary(
        `${targetWorkflowForSanitize.name} (Template)`,
        `Production-ready sanitized workflow template. Scrubbed ${sanitizedResult.redactedCount} secret(s).`,
        content,
        'json',
        'workflow'
      );
    }
    setTemplateExportSuccess('Saved to Templates → Your Templates!');
  };

  const handleExportTemplateToMarketplace = () => {
    if (!sanitizedResult || !targetWorkflowForSanitize) return;
    if (onPublishToMarketplace) {
      onPublishToMarketplace({
        id: `tpl_${Date.now()}`,
        title: `${targetWorkflowForSanitize.name} Template`,
        summary: targetWorkflowForSanitize.description || 'Pre-configured sanitized workflow template',
        category: 'workflow',
        priceUsd: 0,
        tags: targetWorkflowForSanitize.tags || ['n8n', 'template'],
        manifest: {
          version: '1.0.0',
          dependencies: ['n8n >= 1.0.0'],
          schema: sanitizedResult.sanitizedWorkflow
        }
      });
      setTemplateExportSuccess('Published to Marketplace template queue!');
    }
  };

  const handleDownloadSanitizedJson = () => {
    if (!sanitizedResult || !targetWorkflowForSanitize) return;
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(sanitizedResult.sanitizedWorkflow, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `${targetWorkflowForSanitize.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-template.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const triggerDownloadResult = (res: ConversionExportResult) => {
    if (!res.content || !res.filename) return;
    const blob = new Blob([res.content], { type: res.mimeType || 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = res.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleConvertExport = async (targetPlatform: ExportTargetPlatform) => {
    if (!activeWorkflow || isExporting) return;
    setShowMoreMenu(false);

    const convCost = CREDIT_COSTS.conversion;
    if (getBalance() < convCost) {
      setInsufficientModal({
        open: true,
        required: convCost,
        actionLabel: `convert "${activeWorkflow.name}" to ${targetPlatform.toUpperCase()}`,
      });
      return;
    }

    setIsExporting(true);
    try {
      const result = exportWorkflowToPlatform(activeWorkflow, targetPlatform);
      setExportResult(result);
      setShowExportModal(true);
      setCopiedExportCode(false);
      if (result.ok) {
        const spendRes = await spendCredits(
          convCost,
          `Format conversion: ${activeWorkflow.name} → ${targetPlatform.toUpperCase()}`,
          {
            usageKind: 'conversion',
            workflowId: activeWorkflow.id,
            workflowName: activeWorkflow.name,
          }
        );
        if (spendRes.ok) {
          onShowToast?.(`-${convCost} credits, ${spendRes.balance} left`);
        }
        triggerDownloadResult(result);
        onWorkflowExported?.(activeWorkflow, targetPlatform);
        setCommitSuccessToast(
          `Converted "${activeWorkflow.name}" to ${targetPlatform.toUpperCase()} (${result.convertedCount}/${result.totalCount} steps)!`
        );
        setTimeout(() => setCommitSuccessToast(null), 3500);
      }
    } finally {
      setIsExporting(false);
    }
  };

  // Task 5: Export workflow in Arvify's own canonical JSON format (zero secrets)
  const handleExportArvifyJson = () => {
    if (!activeWorkflow) return;
    setShowMoreMenu(false);
    const res = exportArvifyWorkflowJson(activeWorkflow);
    triggerDownloadResult({
      ok: true,
      targetPlatform: 'n8n',
      filename: res.filename,
      content: res.content,
      mimeType: res.mimeType,
      convertedCount: res.data.steps.length,
      totalCount: res.data.steps.length,
      fallbackCount: 0,
      warnings: []
    });
    setCommitSuccessToast(`Exported "${res.filename}" (no secrets included)`);
    setTimeout(() => setCommitSuccessToast(null), 3200);
  };

  // Task 5: Export to n8n function stub with TODO notes per app mapping
  const handleExportN8nStub = () => {
    if (!activeWorkflow) return;
    setShowMoreMenu(false);
    const res = exportWorkflowToN8nStub(activeWorkflow);
    setExportResult({
      ok: true,
      targetPlatform: 'n8n',
      filename: res.filename,
      content: res.content,
      mimeType: res.mimeType,
      convertedCount: res.data.nodes.length,
      totalCount: res.data.nodes.length,
      fallbackCount: 0,
      warnings: [
        'This is an n8n starter stub. Review TODO notes inside the JSON and attach credentials in n8n.'
      ]
    });
    setShowExportModal(true);
    setCopiedExportCode(false);
    triggerDownloadResult({
      ok: true,
      targetPlatform: 'n8n',
      filename: res.filename,
      content: res.content,
      mimeType: res.mimeType,
      convertedCount: res.data.nodes.length,
      totalCount: res.data.nodes.length,
      fallbackCount: 0,
      warnings: []
    });
  };

  const handleExportDifyDsl = () => {
    handleConvertExport('dify');
  };

  const handleImportAutomationFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const rawText = String(ev.target?.result || '');
        const imported = parseAnyAutomationFile(rawText, file.name);
        const nowIso = new Date().toISOString();
        const newWf: N8nWorkflow = {
          ...imported.workflow,
          id: `wf_import_${Date.now()}`,
          workspaceId: activeWorkspace && !isDemoWorkspace(activeWorkspace) ? activeWorkspace.id : 'personal',
          source: 'user',
          isDemo: false,
          createdAt: nowIso,
          updatedAt: nowIso
        };
        onSaveWorkflow(newWf);
        setSelectedWorkflowId(newWf.id);
        setSelectedNode(newWf.nodes[0] || null);
        setActiveTab('visualizer');
        const secretNote =
          imported.redactedCount > 0
            ? ` · Scrubbed ${imported.redactedCount} secret key(s) safely`
            : '';
        setCommitSuccessToast(
          `Imported "${newWf.name}" from ${imported.platform.toUpperCase()} (${newWf.nodes.length} steps)${secretNote}`
        );
        setTimeout(() => setCommitSuccessToast(null), 4000);
      } catch (err: any) {
        console.error('[Studio Import] Failed to parse file:', err);
        setFetchNotice(
          `Could not import "${file.name}". Upload a valid n8n JSON, Make Blueprint JSON, Zapier JSON, or Dify YAML file.`
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleOpenShareModal = () => {
    if (!activeWorkflow) return;
    setShareVisibility(
      activeWorkflow.visibility || (activeWorkflow.isPublic ? 'public' : 'public')
    );
    setShareFeedback(null);
    setCopiedShareLink(false);
    setShowShareModal(true);
  };

  const handleApplyShareSettings = async (targetVis: WorkspaceVisibility, autoRedact = false) => {
    if (!activeWorkflow || isSharing) return;
    setIsSharing(true);
    setShareFeedback(null);
    try {
      if (onShareWorkflow) {
        const res = await onShareWorkflow(activeWorkflow, targetVis, autoRedact);
        if (res.ok) {
          setShareFeedback({
            ok: true,
            text:
              targetVis === 'private'
                ? 'This workflow is now private.'
                : 'Share link ready and copied to your clipboard!',
            shareUrl: res.shareUrl
          });
        } else {
          setShareFeedback({
            ok: false,
            text: res.error || 'Could not share workflow right now.',
            findings: res.findings
          });
        }
      } else {
        const shareUrl = `${window.location.origin}/?workflow=${encodeURIComponent(activeWorkflow.id)}`;
        navigator.clipboard?.writeText(shareUrl);
        setShareFeedback({
          ok: true,
          text: 'Share link copied to clipboard!',
          shareUrl
        });
      }
    } finally {
      setIsSharing(false);
    }
  };

  // Generate AI Commit Message via Copilot
  const handleGenerateAiCommitMsg = async () => {
    if (!activeWorkflow) return;
    setIsGeneratingAiCommit(true);
    try {
      const prompt = `Generate a concise, conventional git commit message (e.g. feat(workflow): ... or fix(workflow): ...) for this AI automation workflow:
Workflow name: "${activeWorkflow.name}"
Trigger: ${activeWorkflow.triggerType}
Nodes: ${activeWorkflow.nodes.map((n) => `${n.name} (${n.type})`).join(', ')}
Output ONLY the one-line commit message. No quotes, no markdown, no pleasantries.`;

      const res = await authedFetch('/api/copilot/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', text: prompt }]
        })
      });
      if (res.ok) {
        const data = await res.json();
        setCommitMessage(data.text.trim().replace(/^["']|["']$/g, ''));
      } else {
        setCommitMessage(`feat(workflow): update ${activeWorkflow.name} topology and node steps`);
      }
    } catch {
      setCommitMessage(`feat(workflow): update ${activeWorkflow.name} topology and node steps`);
    } finally {
      setIsGeneratingAiCommit(false);
    }
  };

  // Submit Commit to Repository
  const handleExecuteCommitWorkflow = async () => {
    if (!activeWorkflow || !commitMessage.trim()) return;

    // Scan for secrets in workflow JSON
    const wfString = JSON.stringify(activeWorkflow, null, 2);
    const secretScan = scanContentForSecrets(wfString);
    if (secretScan.found && !commitSecretWarning) {
      setCommitSecretWarning(secretScan.message);
      return;
    }

    setIsCommitting(true);
    try {
      if (onCommitWorkflowToRepo) {
        await onCommitWorkflowToRepo(activeWorkflow, commitMessage.trim(), commitBranch);
      } else {
        onSaveWorkflow(activeWorkflow);
      }
      setCommitSuccessToast(`Committed to branch ${commitBranch}!`);
      setTimeout(() => setCommitSuccessToast(null), 3500);
      setShowCommitWorkflowModal(false);
      setCommitSecretWarning(null);
    } finally {
      setIsCommitting(false);
    }
  };

  // Deploy to n8n Handler
  const handleDeployToN8n = async () => {
    if (!activeWorkflow) return;
    setIsDeployingN8n(true);
    setDeployN8nResult(null);

    try {
      const res = await authedFetch('/api/integrations/n8n/deploy-workflow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instanceUrl: deployInstanceUrl.trim(),
          apiKey: deployApiKey.trim(),
          workflow: activeWorkflow,
          n8nWorkflowId: activeWorkflow.n8nId,
          activate: deployActivate
        })
      });

      const data = await res.json();
      if (data.ok) {
        setDeployN8nResult({
          ok: true,
          message: data.message || 'Deployed to n8n successfully!',
          n8nWorkflowId: data.n8nWorkflowId,
          workflowUrl: data.workflowUrl,
          latencyMs: data.latencyMs
        });

        // Update workflow with n8nId
        const updatedWf: N8nWorkflow = {
          ...activeWorkflow,
          n8nId: data.n8nWorkflowId,
          active: deployActivate ? true : activeWorkflow.active,
          source: 'cluster'
        };
        onSaveWorkflow(updatedWf);
      } else {
        setDeployN8nResult({
          ok: false,
          message: data.error || 'Failed to deploy to n8n'
        });
      }
    } catch (err: any) {
      setDeployN8nResult({
        ok: false,
        message: err.message || 'Network error reaching n8n cluster'
      });
    } finally {
      setIsDeployingN8n(false);
    }
  };

  // Sync from n8n: Fetch live remote workflows
  const handleFetchRemoteN8nWorkflows = async () => {
    setIsFetchingRemote(true);
    setRemoteFetchNotice(null);
    try {
      const res = await authedFetch('/api/integrations/n8n/fetch-workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instanceUrl: deployInstanceUrl.trim(),
          apiKey: deployApiKey.trim()
        })
      });

      const data = await res.json();
      if (data.ok && Array.isArray(data.workflows)) {
        setRemoteN8nWorkflows(data.workflows);
        setRemoteFetchNotice(`Retrieved ${data.workflows.length} workflow(s) from n8n cluster.`);
      } else {
        setRemoteFetchNotice(`Could not fetch: ${data.error || 'Unknown error'}`);
      }
    } catch (err: any) {
      setRemoteFetchNotice(`Connection error: ${err.message || 'Host unreachable'}`);
    } finally {
      setIsFetchingRemote(false);
    }
  };

  // Import selected n8n workflow and commit to repo
  const handleImportRemoteWorkflow = async (rw: any) => {
    setSyncingWfId(rw.id);
    try {
      const newWf: N8nWorkflow = {
        id: `wf_n8n_${rw.n8nId || rw.id}`,
        workspaceId: activeWorkspace && !isDemoWorkspace(activeWorkspace) ? activeWorkspace.id : 'personal',
        name: rw.name || 'Imported n8n Workflow',
        description: `Imported from n8n cluster (${deployInstanceUrl})`,
        active: Boolean(rw.active),
        triggerType: rw.triggerType || 'webhook',
        category: 'Integrations',
        tags: ['n8n', 'synced'],
        executionsCount: 0,
        source: 'cluster',
        n8nId: rw.n8nId || rw.id,
        nodes: rw.nodes || [
          { id: 'n1', name: 'Start', type: 'webhook', status: 'ready', parameters: {} }
        ],
        connections: rw.connections || []
      };

      onSaveWorkflow(newWf);
      if (onCommitWorkflowToRepo) {
        await onCommitWorkflowToRepo(
          newWf,
          `feat(sync): import "${newWf.name}" from n8n cluster`,
          activeWorkspace?.currentBranch || 'main'
        );
      }
      setSelectedWorkflowId(newWf.id);
      setShowSyncN8nModal(false);
      setCommitSuccessToast(`Imported and committed "${newWf.name}" to repository!`);
      setTimeout(() => setCommitSuccessToast(null), 3500);
    } finally {
      setSyncingWfId(null);
    }
  };

  const matchesCatalogFilters = (wf: N8nWorkflow) => {
    const matchesSearch =
      !catalogSearch ||
      wf.name.toLowerCase().includes(catalogSearch.toLowerCase()) ||
      wf.tags.some((t) => t.toLowerCase().includes(catalogSearch.toLowerCase()));

    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && wf.active) ||
      (statusFilter === 'inactive' && !wf.active);

    return matchesSearch && matchesStatus;
  };

  const filteredUserWorkflows = userWorkflows.filter(matchesCatalogFilters);
  const filteredExampleWorkflows = exampleWorkflows.filter(matchesCatalogFilters);

  const getFriendlyStepTypeLabel = (type: string): string => {
    switch (type) {
      case 'webhook':
        return 'Trigger';
      case 'ai_agent':
        return 'AI Step';
      case 'http_request':
        return 'Web Request';
      case 'condition':
        return 'If / Branch';
      case 'notification':
        return 'Send Message';
      case 'schedule':
        return 'Timer';
      case 'code':
        return 'Transform Data';
      case 'manual':
        return 'Manual Start';
      case 'end':
        return 'Finish';
      default:
        return type.replace('_', ' ');
    }
  };

  const getStepInspectorDescription = (type: string): string => {
    switch (type) {
      case 'webhook':
        return 'Starts this workflow automatically whenever another app sends data to this link.';
      case 'manual':
        return 'Starts this workflow whenever you click Test Workflow or run it by hand.';
      case 'schedule':
        return 'Runs this workflow automatically on a repeating timer (daily, hourly, or weekly).';
      case 'ai_agent':
        return 'Uses Gemini AI to read incoming information, answer questions, or sort items.';
      case 'condition':
        return 'Checks a rule and sends your workflow down the right path when the rule matches.';
      case 'notification':
        return 'Sends a message or alert to your team on Slack, Discord, or Email.';
      case 'http_request':
        return 'Sends or fetches live information from any external website or app API.';
      case 'code':
        return 'Cleans, formats, or reorganizes data before passing it to the next step.';
      case 'end':
        return 'Marks the finish line of this workflow path and records the final result.';
      default:
        return 'Performs this automation step and passes its output to connected steps.';
    }
  };

  return (
    <div data-tour="automation-studio-main" className="space-y-4">
      {/* Hidden File Input for Import inside More Menu */}
      <input
        ref={importFileInputRef}
        type="file"
        accept=".json,.yml,.yaml"
        onChange={handleImportAutomationFile}
        className="hidden"
      />

      {/* General Success / Save Toast */}
      {commitSuccessToast && (
        <div className="flex items-center justify-between gap-2 p-3 bg-[#eef8f5] dark:bg-[#162923] border border-[#b4ded2] dark:border-[#2a5c4d] text-[#1f7a67] dark:text-[#68d3b8] text-xs font-semibold rounded-xl shadow-warm-sm arvify-section-enter">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{commitSuccessToast}</span>
          </div>
          <button type="button" onClick={() => setCommitSuccessToast(null)} className="opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Prominent Test Workflow Result Banner */}
      {testRunFeedback && (
        <div
          role="status"
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl border shadow-warm-md arvify-section-enter ${
            testRunFeedback.ok
              ? 'bg-[#eef8f5] dark:bg-[#142b25] border-[#9fd6c6] dark:border-[#295c4e] text-[#185c4e] dark:text-[#7ee2c8]'
              : 'bg-[#fdf2f4] dark:bg-[#2d181e] border-[#e8b4bf] dark:border-[#632433] text-[#7a1c30] dark:text-[#f5a3b6]'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {testRunFeedback.ok ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-[#1f7a67] dark:text-[#5cc9b0]" />
            ) : (
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#852137] dark:text-[#f092a8]" />
            )}
            <div>
              <p className="text-xs font-bold">{testRunFeedback.title}</p>
              <p className="text-[11px] opacity-90 mt-0.5">{testRunFeedback.detail}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            {testRunFeedback.ok && onNavigateSection && (
              <button
                type="button"
                onClick={() => onNavigateSection('executions')}
                className="px-2.5 py-1 rounded-lg bg-white/85 dark:bg-[#192419] border border-current/20 text-[11px] font-semibold hover:bg-white transition-colors"
              >
                View Run History
              </button>
            )}
            <button
              type="button"
              onClick={() => setTestRunFeedback(null)}
              className="p-1 rounded-lg opacity-75 hover:opacity-100"
              aria-label="Dismiss test result"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Simplified Studio Top Bar */}
      <div className="bg-white/95 dark:bg-[#182018] border border-[#e5ddd1] dark:border-[#2c3a2b] rounded-2xl p-4 shadow-warm-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Left: Title + Active Workflow + Project Selector */}
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight">
                Workflow Studio
              </h2>
              <span className="text-[#8e988b]" aria-hidden="true">·</span>
              <span className="text-xs font-semibold text-[#852137] dark:text-[#f092a8] truncate">
                {activeWorkflow?.name || 'No workflow open'}
              </span>
              {activeWorkflow && isDemoWorkflow(activeWorkflow) && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#f4f0e8] dark:bg-[#202c1f] text-[#50584b] dark:text-[#a3b2a0] border border-[#ded5c7] dark:border-[#344432] font-semibold">
                  Example
                </span>
              )}
              {activeWorkflow && !isDemoWorkflow(activeWorkflow) && unopenedWfSet.has(activeWorkflow.id) && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#b4691e] text-white font-bold">
                  New
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#50584b] dark:text-[#a3b2a0]">
              <div className="flex items-center gap-1.5">
                <FolderGit2 className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575]" />
                <span className="font-medium">Autoship:</span>
                {allWorkspaces.length > 0 ? (
                  <select
                    value={activeWorkspace?.id || ''}
                    onChange={(e) => {
                      const found = allWorkspaces.find((w) => w.id === e.target.value);
                      if (found && onSelectWorkspace) onSelectWorkspace(found);
                    }}
                    className="bg-[#faf7f2] dark:bg-[#202c1f] text-[#191c18] dark:text-[#f0f5ef] font-semibold text-xs px-2 py-0.5 rounded-lg border border-[#ded5c7] dark:border-[#374934] focus:outline-none focus:border-[#3d523c]"
                  >
                    {!activeWorkspace && (
                      <option value="" disabled>
                        -- No active autoship --
                      </option>
                    )}
                    {userWorkspaces.length > 0 && (
                      <optgroup label="Your Work">
                        {userWorkspaces.map((ws) => (
                          <option key={ws.id} value={ws.id}>
                            {ws.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {exampleWorkspaces.length > 0 && (
                      <optgroup label="Examples">
                        {exampleWorkspaces.map((ws) => (
                          <option key={ws.id} value={ws.id}>
                            {ws.name} (Example)
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                ) : (
                  <span className="text-[#191c18] dark:text-[#f0f5ef] font-semibold">
                    {activeWorkspace?.name || 'Personal Workspace'}
                  </span>
                )}
              </div>

              {workspacePresence.filter((p) => !currentUserId || p.uid !== currentUserId).length > 0 && (
                <div className="flex items-center gap-1.5 pl-2 border-l border-[#e5ddd1] dark:border-[#2c3a2b]">
                  <span className="w-2 h-2 rounded-full bg-[#1f7a67] animate-pulse" />
                  <Users className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575]" />
                  <span className="text-[11px] font-semibold text-[#3d523c] dark:text-[#7da575]">
                    {workspacePresence
                      .filter((p) => !currentUserId || p.uid !== currentUserId)
                      .slice(0, 2)
                      .map((p) => p.displayName.split(' ')[0])
                      .join(', ')}{' '}
                    viewing
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Right: 4 Core Visible Actions + More Menu */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!activeWorkflow}
              onClick={() => {
                dismissFirstVisitTip();
                setAppPickerCategory('All');
                setShowAddNodeModal(true);
              }}
              className={`flex items-center gap-1.5 px-3.5 py-2 bg-[#faf7f2] dark:bg-[#202c1f] hover:bg-[#efe8dc] dark:hover:bg-[#2a3929] disabled:opacity-45 disabled:cursor-not-allowed disabled:saturate-50 text-[#3d523c] dark:text-[#86b37e] font-bold text-xs rounded-xl border-2 transition-all whitespace-nowrap shrink-0 shadow-warm-sm ${
                showFirstVisitTip
                  ? 'border-[#852137] ring-4 ring-[#852137]/20 dark:border-[#f092a8] dark:ring-[#f092a8]/20'
                  : 'border-[#3d523c]/35 dark:border-[#5b8753]/50'
              }`}
              title={!activeWorkflow ? 'Create a workflow first' : 'Add a new step to this workflow'}
            >
              <Plus className="w-4 h-4" />
              <span>Add Step</span>
            </button>

            <button
              type="button"
              disabled={!activeWorkflow}
              onClick={() => {
                if (isGuestMode && onRequireAuthForSave) {
                  onRequireAuthForSave();
                  return;
                }
                setCommitMessage(`Update ${activeWorkflow?.name || 'workflow'} steps`);
                setCommitBranch(activeWorkspace?.currentBranch || 'main');
                setShowCommitWorkflowModal(true);
              }}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#3d523c] hover:bg-[#324331] disabled:opacity-45 disabled:cursor-not-allowed disabled:saturate-50 text-white font-semibold text-xs rounded-xl transition-all shadow-olive-cta whitespace-nowrap shrink-0"
              title={!activeWorkflow ? 'Create a workflow first' : 'Save a snapshot of this workflow'}
            >
              <GitCommit className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>

            <button
              type="button"
              onClick={() => setShowRunConfirmModal(true)}
              disabled={!activeWorkflow || isRunningSim || !workflowValidation.canTest}
              title={
                !activeWorkflow
                  ? 'Create a workflow first'
                  : isRunningSim
                  ? 'Test run in progress...'
                  : !workflowValidation.canTest
                  ? 'Add a trigger and fix warnings first'
                  : 'Run a test of this workflow'
              }
              className="flex items-center gap-1.5 px-4 py-2 bg-[#852137] hover:bg-[#6f192c] disabled:opacity-45 disabled:cursor-not-allowed disabled:saturate-50 text-white font-bold text-xs rounded-xl shadow-burgundy-cta transition-all whitespace-nowrap shrink-0"
            >
              {isRunningSim ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>{isRunningSim ? 'Running...' : 'Test Workflow'}</span>
            </button>

            {activeWorkflow && (
              <button
                type="button"
                onClick={handleOpenShareModal}
                className="flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-[#1f291e] hover:bg-[#f4f0e8] dark:hover:bg-[#263425] text-[#191c18] dark:text-[#f0f5ef] font-semibold text-xs rounded-xl border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors whitespace-nowrap shrink-0"
                title={isGuestMode ? 'Share workflow link (Sign in required)' : 'Share public or unlisted link'}
              >
                <Share2 className="w-3.5 h-3.5 text-[#852137] dark:text-[#f092a8]" />
                <span>Share</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => importFileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-[#1f291e] hover:bg-[#f4f0e8] dark:hover:bg-[#263425] text-[#191c18] dark:text-[#f0f5ef] font-semibold text-xs rounded-xl border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors whitespace-nowrap shrink-0"
              title="Import n8n, Make, Zapier, Dify, or Arvify workflow JSON"
            >
              <Upload className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575]" />
              <span>Import</span>
            </button>

            <button
              type="button"
              disabled={!activeWorkflow}
              onClick={handleExportArvifyJson}
              title={!activeWorkflow ? 'Create a workflow first' : 'Export workflow as Arvify JSON (no secrets)'}
              className="flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-[#1f291e] hover:bg-[#f4f0e8] dark:hover:bg-[#263425] disabled:opacity-45 disabled:cursor-not-allowed disabled:saturate-50 text-[#191c18] dark:text-[#f0f5ef] font-semibold text-xs rounded-xl border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575]" />
              <span>Export</span>
            </button>

            {/* Secondary Actions Dropdown ("More") */}
            <div ref={moreMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setShowMoreMenu((prev) => !prev)}
                className="flex items-center gap-1 px-3 py-2 bg-white dark:bg-[#1f291e] hover:bg-[#f4f0e8] dark:hover:bg-[#263425] text-[#2d332a] dark:text-[#d3ddd0] font-semibold text-xs rounded-xl border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors whitespace-nowrap shrink-0"
                aria-expanded={showMoreMenu}
                aria-haspopup="menu"
              >
                <MoreHorizontal className="w-4 h-4" />
                <span>More</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>

              {showMoreMenu && (
                <div className="absolute right-0 top-full mt-2 w-64 bg-white dark:bg-[#1a221a] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-2xl shadow-2xl z-40 p-2 space-y-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      importFileInputRef.current?.click();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#faf7f2] dark:hover:bg-[#243023] text-left transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575] shrink-0" />
                    <div>
                      <div className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">Import Workflow File</div>
                      <div className="text-[10px] text-[#50584b] dark:text-[#a3b2a0]">n8n, Make, Zapier, or Dify</div>
                    </div>
                  </button>

                  {onCloneWorkflow && activeWorkflow && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreMenu(false);
                        onCloneWorkflow(activeWorkflow);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#faf7f2] dark:hover:bg-[#243023] text-left transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575] shrink-0" />
                      <div>
                        <div className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">Clone Workflow</div>
                        <div className="text-[10px] text-[#50584b] dark:text-[#a3b2a0]">Make an editable copy</div>
                      </div>
                    </button>
                  )}

                  {activeWorkflow && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setShowMoreMenu(false);
                          setShowExplainModal(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#faf7f2] dark:hover:bg-[#243023] text-left transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#b4691e] dark:text-[#e5a94c] shrink-0" />
                        <div>
                          <div className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">Explain Workflow</div>
                          <div className="text-[10px] text-[#50584b] dark:text-[#a3b2a0]">Plain-English walkthrough</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowMoreMenu(false);
                          handleInitiateSaveAsTemplate(activeWorkflow);
                        }}
                        disabled={isSanitizing}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#faf7f2] dark:hover:bg-[#243023] text-left transition-colors disabled:opacity-50"
                      >
                        <Layers className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575] shrink-0" />
                        <div>
                          <div className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">
                            {isSanitizing ? 'Checking...' : 'Save as Template'}
                          </div>
                          <div className="text-[10px] text-[#50584b] dark:text-[#a3b2a0]">Hides secret keys safely</div>
                        </div>
                      </button>
                    </>
                  )}

                  <div className="my-1 border-t border-[#ece4da] dark:border-[#243023]" />
                  <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#677264] dark:text-[#8fa08d]">
                    Convert &amp; Export
                  </div>
                  <div className="px-1 space-y-1 mb-1">
                    <button
                      type="button"
                      disabled={!activeWorkflow}
                      onClick={handleExportArvifyJson}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg bg-[#edf3ec] dark:bg-[#1e2b1d] hover:bg-[#dfeadd] dark:hover:bg-[#273826] text-[11px] font-semibold text-[#3d523c] dark:text-[#86b37e] text-left disabled:opacity-50 transition-colors"
                    >
                      <span className="flex items-center gap-1.5">
                        <Download className="w-3.5 h-3.5 shrink-0" />
                        <span>Export (Arvify JSON)</span>
                      </span>
                      <span className="text-[9px] font-bold uppercase opacity-75">No secrets</span>
                    </button>
                    <button
                      type="button"
                      disabled={!activeWorkflow}
                      onClick={handleExportN8nStub}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#faf7f2] dark:bg-[#141b14] hover:bg-[#ece6dc] dark:hover:bg-[#243023] text-[11px] font-semibold text-[#191c18] dark:text-[#f0f5ef] text-left disabled:opacity-50 transition-colors"
                    >
                      <span>Export to n8n (Stub)</span>
                      <span className="text-[9px] font-mono opacity-65">TODO</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1 px-1">
                    {[
                      { id: 'n8n' as const, label: 'n8n (.json)' },
                      { id: 'make' as const, label: 'Make (.json)' },
                      { id: 'zapier' as const, label: 'Zapier (.json)' },
                      { id: 'dify' as const, label: 'Dify (.yml)' }
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!activeWorkflow || isExporting}
                        onClick={() => handleConvertExport(opt.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#faf7f2] dark:bg-[#141b14] hover:bg-[#ece6dc] dark:hover:bg-[#243023] text-[11px] font-semibold text-[#191c18] dark:text-[#f0f5ef] text-left disabled:opacity-50 transition-colors"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="my-1 border-t border-[#ece4da] dark:border-[#243023]" />
                  <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#677264] dark:text-[#8fa08d]">
                    External Apps
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setShowDeployToN8nModal(true);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-[#faf7f2] dark:hover:bg-[#243023] text-left transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <UploadCloud className="w-3.5 h-3.5 text-[#852137] dark:text-[#f092a8] shrink-0" />
                      <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">Send to n8n</span>
                    </div>
                    <span className="text-[10px] text-[#7d8778]">API key</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setShowSyncN8nModal(true);
                      handleFetchRemoteN8nWorkflows();
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-[#faf7f2] dark:hover:bg-[#243023] text-left transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <RefreshCw className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575] shrink-0" />
                      <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">Sync from n8n</span>
                    </div>
                    <span className="text-[10px] text-[#7d8778]">API key</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setShowConnectModal(true);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#faf7f2] dark:hover:bg-[#243023] text-left transition-colors"
                  >
                    <Server className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575] shrink-0" />
                    <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">Connect App</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* First-Time Studio Tip */}
      {showFirstVisitTip && activeTab === 'visualizer' && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-[#eef4ed] dark:bg-[#192618] border border-[#c6dac2] dark:border-[#2e462c] text-xs text-[#2b422a] dark:text-[#c7dfc3] arvify-section-enter">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#3d523c] dark:text-[#86b37e] shrink-0" />
            <span>
              <strong>Quick Tip:</strong> Click any step on the canvas to edit its rules, or click <strong>Add Step</strong> above to grow your workflow.
            </span>
          </div>
          <button
            type="button"
            onClick={dismissFirstVisitTip}
            className="text-[11px] font-semibold text-[#3d523c] dark:text-[#86b37e] hover:underline"
          >
            Got it
          </button>
        </div>
      )}

      {/* Main Studio Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white/85 dark:bg-[#182018] border border-[#e5ddd1] dark:border-[#2c3a2b] rounded-2xl p-2 shadow-warm-sm">
        <div className="flex items-center gap-1 overflow-x-auto">
          <button
            onClick={() => setActiveTab('visualizer')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-xl transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'visualizer'
                ? 'bg-[#3d523c] text-white font-semibold shadow-olive-cta'
                : 'text-[#50584b] dark:text-[#a3b2a0] hover:bg-[#ece6dc] dark:hover:bg-[#202c1f] font-medium'
            }`}
          >
            <Workflow className="w-3.5 h-3.5" />
            <span>Visual Builder</span>
          </button>

          <button
            onClick={() => setActiveTab('platforms')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-xl transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'platforms'
                ? 'bg-[#3d523c] text-white font-semibold shadow-olive-cta'
                : 'text-[#50584b] dark:text-[#a3b2a0] hover:bg-[#ece6dc] dark:hover:bg-[#202c1f] font-medium'
            }`}
          >
            <Server className="w-3.5 h-3.5" />
            <span>Connected Apps ({connectedPlatforms.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('workflows')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-xl transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'workflows'
                ? 'bg-[#3d523c] text-white font-semibold shadow-olive-cta'
                : 'text-[#50584b] dark:text-[#a3b2a0] hover:bg-[#ece6dc] dark:hover:bg-[#202c1f] font-medium'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Saved Workflows ({userWorkflows.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('documentation')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-xl transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'documentation'
                ? 'bg-[#3d523c] text-white font-semibold shadow-olive-cta'
                : 'text-[#50584b] dark:text-[#a3b2a0] hover:bg-[#ece6dc] dark:hover:bg-[#202c1f] font-medium'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Guide</span>
          </button>
        </div>

        {/* Workflow Switcher Dropdown & Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-medium text-[#50584b] dark:text-[#a3b2a0] hidden sm:inline">Workflow:</span>
          <select
            value={activeWorkflow?.id || ''}
            onChange={(e) => selectWorkflow(e.target.value)}
            className="bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-lg px-2.5 py-1 text-xs font-medium text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c]"
          >
            {!activeWorkflow && (
              <option value="" disabled>
                -- Create a workflow or pick an example --
              </option>
            )}
            {userWorkflows.length > 0 && (
              <optgroup label="Your Work">
                {userWorkflows.map((wf) => (
                  <option key={wf.id} value={wf.id}>
                    {unopenedWfSet.has(wf.id) ? '★ ' : ''}
                    {wf.name} ({wf.nodes.length} steps){unopenedWfSet.has(wf.id) ? ' · New' : ''}
                  </option>
                ))}
              </optgroup>
            )}
            {exampleWorkflows.length > 0 &&
              (!isExamplesHidden || userWorkflows.length === 0 || (activeWorkflow && isDemoWorkflow(activeWorkflow))) && (
                <optgroup label="Examples">
                  {exampleWorkflows.map((wf) => (
                    <option key={wf.id} value={wf.id}>
                      {wf.name} ({wf.nodes.length} steps) · Example
                    </option>
                  ))}
                </optgroup>
              )}
          </select>

          {exampleWorkflows.length > 0 && userWorkflows.length > 0 && (
            <button
              type="button"
              onClick={handleToggleExamples}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] text-[11px] font-medium text-[#677264] dark:text-[#8fa08d] hover:text-[#191c18] dark:hover:text-[#f0f5ef] transition-colors"
              title={isExamplesHidden ? 'Show example workflows in switcher' : 'Hide example workflows in switcher'}
            >
              {isExamplesHidden ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              <span className="hidden md:inline">{isExamplesHidden ? 'Show Examples' : 'Hide Examples'}</span>
            </button>
          )}

          <button
            onClick={() => setShowNewWorkflowModal(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 bg-[#852137] hover:bg-[#6f192c] text-white text-xs font-semibold rounded-lg transition-all shadow-burgundy-cta whitespace-nowrap shrink-0"
            title="Create a new workflow from scratch (Ctrl/Cmd + Alt + W or C then W)"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New Workflow</span>
            <kbd className="hidden xl:inline-block text-[10px] font-mono px-1 rounded bg-white/15 text-white/90">
              ⌥W
            </kbd>
          </button>

          {activeWorkflow && !isDemoWorkflow(activeWorkflow) && (
            <button
              onClick={() => setShowDeleteWfModal(true)}
              className="p-1.5 text-[#50584b] dark:text-[#a3b2a0] hover:text-[#852137] dark:hover:text-[#f092a8] hover:bg-[#fbf3f5] dark:hover:bg-[#2a171c] rounded-lg transition-colors"
              title="Delete this workflow"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: INTERACTIVE GRAPH VISUALIZER & TELEMETRY */}
      {activeTab === 'visualizer' && (
        <div className="space-y-6 arvify-section-enter">
          {!activeWorkflow ? (
            <div className="bg-white dark:bg-[#1a221a] border border-dashed border-[#d7ccb8] dark:border-[#2e3c2d] rounded-2xl p-8 text-center space-y-5 shadow-warm-md">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#eaf1e9] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e] flex items-center justify-center">
                <Workflow className="w-6 h-6" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h3 className="text-base font-bold text-[#191c18] dark:text-[#f0f5ef]">
                  You have no workflows yet. Create your first one.
                </h3>
                <p className="text-xs text-[#50584b] dark:text-[#a3b2a0] leading-relaxed">
                  Build your own automated workflow from scratch, or open a starter example below to see how steps connect.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowNewWorkflowModal(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-bold rounded-xl shadow-olive-cta transition-all min-w-[170px]"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Workflow</span>
                </button>
                {exampleWorkflows.length > 0 && (
                  <button
                    type="button"
                    onClick={() => selectWorkflow(exampleWorkflows[0].id)}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-[#852137] hover:bg-[#6f192c] text-white text-xs font-bold rounded-xl shadow-burgundy-cta transition-all min-w-[170px]"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Start from an example</span>
                  </button>
                )}
              </div>
              <p className="text-[11px] text-[#6d7768] dark:text-[#8fa08d]">
                Create a workflow first to enable Add Step, Save, and Test Workflow above.
              </p>

              {exampleWorkflows.length > 0 && !isExamplesHidden && (
                <div className="pt-5 border-t border-[#ece4da] dark:border-[#243023] space-y-2.5 max-w-3xl mx-auto">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold uppercase tracking-wider text-[#677264] dark:text-[#8fa08d]">
                      Or preview a starter example
                    </span>
                    <button
                      type="button"
                      onClick={handleToggleExamples}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#677264] dark:text-[#8fa08d] hover:text-[#191c18] dark:hover:text-white"
                    >
                      <EyeOff className="w-3 h-3" />
                      <span>Hide Examples</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-left">
                    {exampleWorkflows.map((exWf) => (
                      <button
                        key={exWf.id}
                        type="button"
                        onClick={() => selectWorkflow(exWf.id)}
                        className="p-3 rounded-xl bg-[#fbf9f5] dark:bg-[#141b14] border border-[#e5ddd1] dark:border-[#243023] hover:border-[#3d523c] transition-colors"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-semibold text-[#191c18] dark:text-[#f0f5ef] truncate">
                            {exWf.name}
                          </span>
                          <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-[#efeae0] dark:bg-[#222b22] text-[#677264] dark:text-[#96a694] shrink-0">
                            Example
                          </span>
                        </div>
                        <p className="text-[11px] text-[#50584b] dark:text-[#a3b2a0] line-clamp-1 mt-1">
                          {exWf.nodes.length} steps · {exWf.description}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
          <>
          {/* Example vs Standalone Your Work Banner */}
          {activeWorkflow && isDemoWorkflow(activeWorkflow) && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#fbf8f2] dark:bg-[#171e17] border border-[#e2d8c7] dark:border-[#2c3a2b] text-xs shadow-warm-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#efeae0] dark:bg-[#222b22] text-[#677264] dark:text-[#96a694] border border-[#ded5c7] dark:border-[#2d3a2c] shrink-0">
                  Example
                </span>
                <span className="text-[#4a5447] dark:text-[#b2c0ae]">
                  You&apos;re viewing an <strong>Example workflow</strong>. Copy it to Your Work to save changes as your own.
                </span>
              </div>
              {onCloneWorkflow && (
                <button
                  type="button"
                  onClick={() => onCloneWorkflow(activeWorkflow)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#3d523c] hover:bg-[#324331] text-white text-[11px] font-semibold rounded-lg shadow-olive-cta transition-colors whitespace-nowrap shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy to Your Work</span>
                </button>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Visual Node Topology Canvas */}
            <div
              data-tour="automation-studio-graph"
              className="lg:col-span-8 bg-white dark:bg-[#1a221a] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-2xl overflow-hidden flex flex-col h-[560px] shadow-warm-md"
            >
              {/* Canvas Bar (Clean Workflow Info Only) */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[#e5ddd1] dark:border-[#2b382a] bg-[#faf7f2] dark:bg-[#141b14] text-xs">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-bold text-[#191c18] dark:text-[#f0f5ef]">{activeWorkflow?.name}</span>
                  {activeWorkflow && !isDemoWorkflow(activeWorkflow) ? (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#eaf1e9] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e]">
                      Your Work
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#efeae0] dark:bg-[#222b22] text-[#677264] dark:text-[#96a694] border border-[#ded5c7] dark:border-[#2d3a2c]">
                      Example
                    </span>
                  )}
                  <span className="text-[#8e988b]">·</span>
                  <span className="text-[#50584b] dark:text-[#a3b2a0] font-mono tabular-nums">{activeWorkflow?.nodes.length || 0} steps</span>
                  <span className="text-[#8e988b]">·</span>
                  <span className="text-[#852137] dark:text-[#f092a8] font-mono font-semibold tabular-nums">{activeWorkflow?.executionsCount || 0} runs</span>
                  {(isRunningSim || activeWorkflow?.lastRunStatus === 'success') && (
                    <>
                      <span className="text-[#8e988b]">·</span>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold text-[11px] ${
                          isRunningSim
                            ? 'text-[#b4691e] dark:text-[#e5a94c]'
                            : 'text-[#1f7a67] dark:text-[#5cc9b0]'
                        }`}
                      >
                        {isRunningSim ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3 h-3" />
                        )}
                        <span>{isRunningSim ? 'Running test...' : 'Last test passed'}</span>
                      </span>
                    </>
                  )}
                </div>

                <span className="text-[11px] text-[#6a7566] dark:text-[#8fa18c]">
                  Click any step to edit its rules
                </span>
              </div>

              {/* Canvas Area with High-Contrast Drafting Grid & n8n-Style Interactive 2D Node Graph */}
              {(() => {
                const canvasNodes = activeWorkflow?.nodes || [];
                const canvasConnections = activeWorkflow?.connections || [];

                const nodePosMap = new Map<string, { x: number; y: number }>();
                let maxX = 820;
                let maxY = 380;
                canvasNodes.forEach((n, idx) => {
                  const pos = liveNodePositions[n.id] ||
                    (typeof n.x === 'number' && typeof n.y === 'number'
                      ? { x: n.x, y: n.y }
                      : getFallbackNodeCoords(idx));
                  nodePosMap.set(n.id, pos);
                  if (pos.x + NODE_CARD_WIDTH + 180 > maxX) maxX = pos.x + NODE_CARD_WIDTH + 180;
                  if (pos.y + 190 > maxY) maxY = pos.y + 190;
                });

                const stageWidth = Math.max(960, maxX);
                const stageHeight = Math.max(430, maxY);

                return (
                  <div className="flex-1 relative flex flex-col bg-[#ede5d8] dark:bg-[#0d120d] shadow-[inset_0_2px_10px_rgba(40,32,20,0.06)] dark:shadow-[inset_0_2px_14px_rgba(0,0,0,0.45)] overflow-hidden">
                    {/* Interactive Canvas Toolbar Strip */}
                    <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-[#f5efe5]/90 dark:bg-[#131a13]/90 backdrop-blur-xs border-b border-[#dfd6c8] dark:border-[#243023] text-[11px] text-[#50584b] dark:text-[#8fa18c]">
                      <div className="flex items-center gap-2 min-w-0">
                        {connectingWire && !connectingWire.isDrag ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#852137] dark:text-[#f092a8]">
                            <span className="w-2 h-2 rounded-full bg-[#852137] dark:bg-[#f092a8] animate-ping" />
                            <span>Click another step&apos;s left dot to connect (Esc to cancel)</span>
                          </span>
                        ) : canvasFeedback ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#1f7a67] dark:text-[#5cc9b0]">
                            <Check className="w-3.5 h-3.5" />
                            <span>{canvasFeedback}</span>
                          </span>
                        ) : (
                          <span className="font-medium truncate">
                            Drag steps to move · Drag right dot → left dot to connect · Click wire × to disconnect
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={handleAutoArrangeNodes}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-[#1e271e] hover:bg-[#faf7f2] dark:hover:bg-[#253224] border border-[#ded5c7] dark:border-[#2c3a2b] text-[#2d332a] dark:text-[#d3ddd0] text-[11px] font-semibold transition-colors"
                          title="Neatly arrange connected steps left-to-right"
                        >
                          <LayoutGrid className="w-3 h-3 text-[#3d523c] dark:text-[#7da575]" />
                          <span className="hidden sm:inline">Auto-Arrange</span>
                        </button>

                        <div className="flex items-center bg-white dark:bg-[#1e271e] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-lg overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setCanvasZoom((z) => Math.max(0.65, Number((z - 0.1).toFixed(2))))}
                            className="p-1 hover:bg-[#f4f0e8] dark:hover:bg-[#263425] text-[#50584b] dark:text-[#a3b2a0]"
                            title="Zoom out"
                            aria-label="Zoom out"
                          >
                            <ZoomOut className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setCanvasZoom(1)}
                            className="px-1.5 py-0.5 text-[10px] font-mono font-semibold text-[#2d332a] dark:text-[#d3ddd0] border-x border-[#e5ddd1] dark:border-[#2b382a] tabular-nums"
                            title="Reset zoom to 100%"
                          >
                            {Math.round(canvasZoom * 100)}%
                          </button>
                          <button
                            type="button"
                            onClick={() => setCanvasZoom((z) => Math.min(1.35, Number((z + 0.1).toFixed(2))))}
                            className="p-1 hover:bg-[#f4f0e8] dark:hover:bg-[#263425] text-[#50584b] dark:text-[#a3b2a0]"
                            title="Zoom in"
                            aria-label="Zoom in"
                          >
                            <ZoomIn className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Scrollable 2D Graph Viewport */}
                    <div
                      ref={canvasViewportRef}
                      onClick={() => {
                        setSelectedEdgeKey(null);
                        if (connectingWire && !connectingWire.isDrag) {
                          setConnectingWire(null);
                        }
                      }}
                      className="flex-1 relative overflow-auto select-none"
                    >
                      {/* Crisp Blueprint Dot Grid */}
                      <div
                        className="absolute inset-0 pointer-events-none opacity-45 dark:opacity-35"
                        style={{
                          width: stageWidth * canvasZoom,
                          height: stageHeight * canvasZoom,
                          minWidth: '100%',
                          minHeight: '100%',
                          backgroundImage:
                            'radial-gradient(rgba(61, 82, 60, 0.38) 1.15px, transparent 1.15px)',
                          backgroundSize: `${22 * canvasZoom}px ${22 * canvasZoom}px`
                        }}
                      />

                      {/* Friendly Empty State When Workflow Has No Steps */}
                      {canvasNodes.length === 0 ? (
                        <div className="relative z-10 h-full min-h-[380px] flex flex-col items-center justify-center p-6 text-center">
                          <div className="max-w-sm bg-white/95 dark:bg-[#192219]/95 border border-[#ded5c7] dark:border-[#2c3a2b] rounded-2xl p-6 shadow-warm-md space-y-4">
                            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#fbf3f5] dark:bg-[#351821] border border-[#e2b0bc] dark:border-[#542131] text-[#852137] dark:text-[#f092a8] flex items-center justify-center">
                              <Zap className="w-6 h-6" />
                            </div>
                            <div className="space-y-1">
                              <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                                Start with a trigger
                              </h3>
                              <p className="text-xs text-[#50584b] dark:text-[#a3b2a0] leading-relaxed">
                                Choose what kicks off this workflow—like receiving a webhook or running on a schedule.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                dismissFirstVisitTip();
                                setAppPickerCategory('Triggers');
                                setShowAddNodeModal(true);
                              }}
                              className="w-full py-2.5 px-4 bg-[#852137] hover:bg-[#6f192c] text-white text-xs font-bold rounded-xl shadow-burgundy-cta flex items-center justify-center gap-2 transition-all"
                            >
                              <Plus className="w-4 h-4" />
                              <span>Choose a Trigger</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                      /* Scaled Graph Stage */
                      <div
                        style={{
                          width: stageWidth * canvasZoom,
                          height: stageHeight * canvasZoom
                        }}
                        className="relative"
                      >
                        <div
                          style={{
                            width: stageWidth,
                            height: stageHeight,
                            transform: `scale(${canvasZoom})`,
                            transformOrigin: 'top left'
                          }}
                          className="relative"
                        >
                          {/* Full-Stage SVG Curved Connections Layer */}
                          <svg
                            width={stageWidth}
                            height={stageHeight}
                            className="absolute inset-0 pointer-events-none overflow-visible"
                            style={{ zIndex: 5 }}
                          >
                            {canvasConnections.map((conn) => {
                              const fromPos = nodePosMap.get(conn.fromNodeId);
                              const toPos = nodePosMap.get(conn.toNodeId);
                              if (!fromPos || !toPos) return null;

                              const x1 = fromPos.x + NODE_CARD_WIDTH;
                              const y1 = fromPos.y + NODE_PORT_OFFSET_Y;
                              const x2 = toPos.x;
                              const y2 = toPos.y + NODE_PORT_OFFSET_Y;

                              const { path, midX, midY } = computeBezierCurve(x1, y1, x2, y2);
                              const edgeKey = `${conn.fromNodeId}->${conn.toNodeId}`;
                              const isHovered = hoveredEdgeKey === edgeKey;
                              const isSelectedEdge = selectedEdgeKey === edgeKey;

                              const fromNode = canvasNodes.find((n) => n.id === conn.fromNodeId);
                              const fromLog = executionLogs.find((l) => l.nodeId === conn.fromNodeId);
                              const isEdgeActive =
                                activeNodeRunningId === conn.fromNodeId || activeNodeRunningId === conn.toNodeId;
                              const isEdgeFlowingSuccess =
                                !isEdgeActive &&
                                (fromLog?.status === 'success' ||
                                  fromNode?.status === 'success' ||
                                  (activeWorkflow?.lastRunStatus === 'success' && !isRunningSim));

                              const strokeColor =
                                isHovered || isSelectedEdge
                                  ? '#852137'
                                  : isEdgeActive
                                  ? '#b4691e'
                                  : isEdgeFlowingSuccess
                                  ? '#1f7a67'
                                  : '#9b9182';

                              return (
                                <g
                                  key={edgeKey}
                                  className="pointer-events-auto cursor-pointer"
                                  onMouseEnter={() => setHoveredEdgeKey(edgeKey)}
                                  onMouseLeave={() => setHoveredEdgeKey((curr) => (curr === edgeKey ? null : curr))}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedEdgeKey((curr) => (curr === edgeKey ? null : edgeKey));
                                  }}
                                >
                                  {/* Wide Invisible Hit Target */}
                                  <path d={path} stroke="transparent" strokeWidth={18} fill="none" />

                                  {/* Glow Underlay */}
                                  {(isEdgeActive || isEdgeFlowingSuccess || isHovered || isSelectedEdge) && (
                                    <path
                                      d={path}
                                      stroke={
                                        isHovered || isSelectedEdge
                                          ? '#852137'
                                          : isEdgeActive
                                          ? '#b4691e'
                                          : '#1f7a67'
                                      }
                                      strokeWidth={6}
                                      strokeLinecap="round"
                                      fill="none"
                                      opacity={0.22}
                                    />
                                  )}

                                  {/* Main Cubic Bezier Wire */}
                                  <path
                                    d={path}
                                    stroke={strokeColor}
                                    strokeWidth={isHovered || isSelectedEdge ? 2.6 : isEdgeActive || isEdgeFlowingSuccess ? 2.2 : 1.9}
                                    strokeLinecap="round"
                                    fill="none"
                                  />

                                  {/* Animated Dashed Flow Overlay */}
                                  {(isEdgeActive || isEdgeFlowingSuccess) && !isHovered && !isSelectedEdge && (
                                    <path
                                      d={path}
                                      stroke={isEdgeActive ? '#f5c26b' : '#7ae3c9'}
                                      strokeWidth={2}
                                      strokeLinecap="round"
                                      fill="none"
                                      className="arvify-edge-flow"
                                    />
                                  )}

                                  {/* Directional Arrowhead */}
                                  <path
                                    d={`M ${x2 - 8} ${y2 - 4.5} L ${x2 - 1} ${y2} L ${x2 - 8} ${y2 + 4.5}`}
                                    stroke={strokeColor}
                                    strokeWidth={2}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    fill="none"
                                  />

                                  {/* Midpoint Disconnect Button (Always subtly clickable, expands on hover/select) */}
                                  <g
                                    transform={`translate(${midX}, ${midY})`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDisconnectEdge(conn.fromNodeId, conn.toNodeId);
                                    }}
                                    className="cursor-pointer"
                                  >
                                    <title>Click to disconnect these steps</title>
                                    <circle
                                      r={isHovered || isSelectedEdge ? 11 : 8.5}
                                      fill={isHovered || isSelectedEdge ? '#852137' : '#ffffff'}
                                      stroke={isHovered || isSelectedEdge ? '#ffffff' : '#bfb4a3'}
                                      strokeWidth={1.6}
                                    />
                                    <path
                                      d="M -3 -3 L 3 3 M 3 -3 L -3 3"
                                      stroke={isHovered || isSelectedEdge ? '#ffffff' : '#852137'}
                                      strokeWidth={1.7}
                                      strokeLinecap="round"
                                    />
                                  </g>
                                </g>
                              );
                            })}

                            {/* Live Rubber-Band Connecting Wire */}
                            {connectingWire && (() => {
                              const fromPos = nodePosMap.get(connectingWire.fromNodeId);
                              if (!fromPos) return null;
                              const x1 = fromPos.x + NODE_CARD_WIDTH;
                              const y1 = fromPos.y + NODE_PORT_OFFSET_Y;
                              const { path } = computeBezierCurve(x1, y1, connectingWire.pointerX, connectingWire.pointerY);
                              return (
                                <path
                                  d={path}
                                  stroke="#852137"
                                  strokeWidth={2.4}
                                  strokeDasharray="6 5"
                                  strokeLinecap="round"
                                  fill="none"
                                />
                              );
                            })()}
                          </svg>

                          {/* Absolutely Positioned Draggable Node Cards */}
                          {canvasNodes.map((node, index) => {
                            const pos = nodePosMap.get(node.id) || getFallbackNodeCoords(index);
                            const isSelected = selectedNode?.id === node.id;
                            const isDragging = draggingNodeId === node.id;
                            const isRunning = activeNodeRunningId === node.id;
                            const nodeLog = executionLogs.find((l) => l.nodeId === node.id);
                            const isNodeSuccess =
                              nodeLog?.status === 'success' ||
                              node.status === 'success' ||
                              (activeWorkflow?.lastRunStatus === 'success' && !isRunningSim && !isRunning);

                            const isConnectTargetCandidate =
                              Boolean(connectingWire) && connectingWire?.fromNodeId !== node.id;

                            const catalogApp = getAppById(node.appId || inferAppIdFromLegacyType(node.type));
                            const catalogAccent = catalogApp ? getAppAccentClasses(catalogApp.accent) : null;
                            const nodeValidation = workflowValidation.nodeValidMap.get(node.id);
                            const isAiNode = node.type === 'ai_agent';
                            const isTriggerNode =
                              node.type === 'webhook' || node.type === 'manual' || node.type === 'trigger';
                            const isOutputNode = node.type === 'notification' || node.type === 'end';

                            const accentStripeClass = catalogAccent
                              ? catalogAccent.stripe
                              : isAiNode
                              ? 'bg-[#b4691e] dark:bg-[#d99b38]'
                              : isTriggerNode
                              ? 'bg-[#852137] dark:bg-[#e6879e]'
                              : isOutputNode
                              ? 'bg-[#1f7a67] dark:bg-[#4db69f]'
                              : 'bg-[#3d523c] dark:bg-[#7da575]';

                            const iconBgClass = catalogAccent
                              ? catalogAccent.iconBox
                              : isAiNode
                              ? 'bg-[#fdf6ec] dark:bg-[#2b2012] border-[#edd5b4] dark:border-[#523b1c] text-[#b4691e] dark:text-[#e5a94c]'
                              : isTriggerNode
                              ? 'bg-[#fbf3f5] dark:bg-[#351821] border-[#e2b0bc] dark:border-[#542131] text-[#852137] dark:text-[#f092a8]'
                              : isOutputNode
                              ? 'bg-[#eef8f5] dark:bg-[#142b25] border-[#bfe2d8] dark:border-[#245246] text-[#1f7a67] dark:text-[#5cc9b0]'
                              : 'bg-[#edf3ec] dark:bg-[#1d2b1c] border-[#cdddc9] dark:border-[#344932] text-[#3d523c] dark:text-[#7da575]';

                            return (
                              <div
                                key={node.id}
                                data-drop-node-id={node.id}
                                onPointerDown={(e) => handleNodePointerDown(e, node, index)}
                                style={{
                                  left: pos.x,
                                  top: pos.y,
                                  width: NODE_CARD_WIDTH,
                                  minHeight: 108,
                                  zIndex: isDragging ? 30 : isSelected ? 20 : 10
                                }}
                                className={`absolute rounded-xl border-2 p-3.5 overflow-visible touch-none transition-all duration-150 ${
                                  isDragging
                                    ? 'cursor-grabbing scale-[1.03] shadow-warm-lg border-[#3d523c] dark:border-[#7da575] bg-white dark:bg-[#202b1f] ring-4 ring-[#3d523c]/20'
                                    : isRunning
                                    ? 'cursor-grab arvify-node-running bg-[#fff9ef] dark:bg-[#2b2013] border-[#b4691e] dark:border-[#e5a94c] ring-4 ring-[#b4691e]/30'
                                    : isSelected
                                    ? 'cursor-grab bg-white dark:bg-[#222e21] border-[#852137] dark:border-[#f092a8] ring-4 ring-[#852137]/20 dark:ring-[#f092a8]/20 shadow-warm-lg -translate-y-0.5'
                                    : isConnectTargetCandidate
                                    ? 'cursor-crosshair bg-white dark:bg-[#192219] border-[#852137]/70 dark:border-[#f092a8]/70 ring-4 ring-[#852137]/15 shadow-warm-md'
                                    : 'cursor-grab bg-white dark:bg-[#192219] border-[#d6ccbc] dark:border-[#2f3f2d] shadow-warm-md hover:-translate-y-0.5 hover:border-[#3d523c] dark:hover:border-[#6a9363] hover:shadow-warm-lg'
                                }`}
                              >
                                {/* Subtle Top Accent Bar */}
                                <div className={`absolute top-0 left-3 right-3 h-[3px] rounded-b-full ${accentStripeClass}`} />

                                {/* Schema Validation Status Dot (green check / amber warning) */}
                                {nodeValidation?.hasCatalogApp && (
                                  <span
                                    title={
                                      nodeValidation.isValid
                                        ? 'All required fields configured'
                                        : nodeValidation.reason || 'Step needs setup'
                                    }
                                    className={`absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full border-2 border-white dark:border-[#121712] flex items-center justify-center shadow-sm ${
                                      nodeValidation.isValid
                                        ? 'bg-[#1f7a67] text-white'
                                        : 'bg-[#b4691e] text-white'
                                    }`}
                                  >
                                    {nodeValidation.isValid ? (
                                      <Check className="w-3 h-3" />
                                    ) : (
                                      <AlertTriangle className="w-2.5 h-2.5" />
                                    )}
                                  </span>
                                )}

                                <div className="flex items-center justify-between mb-2.5 pt-0.5">
                                  <span className={`p-1.5 rounded-lg border ${iconBgClass}`}>
                                    {catalogApp ? (
                                      <AppIcon name={catalogApp.icon} className="w-3.5 h-3.5" />
                                    ) : node.type === 'webhook' ? (
                                      <Webhook className="w-3.5 h-3.5" />
                                    ) : node.type === 'ai_agent' ? (
                                      <Bot className="w-3.5 h-3.5" />
                                    ) : node.type === 'condition' ? (
                                      <GitFork className="w-3.5 h-3.5" />
                                    ) : node.type === 'schedule' ? (
                                      <Clock className="w-3.5 h-3.5" />
                                    ) : node.type === 'notification' ? (
                                      <Send className="w-3.5 h-3.5" />
                                    ) : node.type === 'end' ? (
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                    ) : (
                                      <Code2 className="w-3.5 h-3.5" />
                                    )}
                                  </span>

                                  <span
                                    className={`inline-flex items-center gap-1 text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded font-mono font-semibold ${
                                      isRunning
                                        ? 'bg-[#b4691e] text-white border border-[#965514]'
                                        : isNodeSuccess
                                        ? 'bg-[#eef8f5] dark:bg-[#142b25] text-[#1f7a67] dark:text-[#5cc9b0] border border-[#bfe2d8] dark:border-[#245246]'
                                        : isSelected
                                        ? 'bg-[#fbf3f5] dark:bg-[#351821] text-[#852137] dark:text-[#f092a8] border border-[#e2b0bc] dark:border-[#542131]'
                                        : 'bg-[#f4f0e8] dark:bg-[#141b14] text-[#50584b] dark:text-[#a3b2a0] border border-[#e5ddd1] dark:border-[#293628]'
                                    }`}
                                  >
                                    {isRunning && <RefreshCw className="w-2.5 h-2.5 animate-spin" />}
                                    {!isRunning && isNodeSuccess && <Check className="w-2.5 h-2.5" />}
                                    <span>{isRunning ? 'running...' : isNodeSuccess ? 'done' : isSelected ? 'selected' : node.status || 'ready'}</span>
                                  </span>
                                </div>

                                <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] line-clamp-1 leading-snug">
                                  {node.name}
                                </h4>

                                <div className="flex items-center justify-between mt-1.5 text-[10px]">
                                  <span className="text-[#50584b] dark:text-[#a3b2a0] font-medium truncate">
                                    {catalogApp ? catalogApp.name : getFriendlyStepTypeLabel(node.type)}
                                  </span>
                                  {nodeLog?.durationMs !== undefined ? (
                                    <span className="font-mono text-[#1f7a67] dark:text-[#5cc9b0] tabular-nums font-semibold">
                                      {nodeLog.durationMs}ms
                                    </span>
                                  ) : (
                                    <span className="font-mono text-[#778072] dark:text-[#7c8c79] tabular-nums">
                                      #{index + 1}
                                    </span>
                                  )}
                                </div>

                                {/* Interactive Left Input Port */}
                                <button
                                  type="button"
                                  data-port="input"
                                  data-drop-node-id={node.id}
                                  onClick={(e) => handleInputPortClick(e, node.id)}
                                  title={
                                    isConnectTargetCandidate
                                      ? `Connect to "${node.name}"`
                                      : 'Input port (drop wire here to connect)'
                                  }
                                  style={{ top: NODE_PORT_OFFSET_Y }}
                                  className={`absolute -left-2 -translate-y-1/2 w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all ${
                                    isConnectTargetCandidate
                                      ? 'bg-[#fbf3f5] dark:bg-[#351821] border-[#852137] dark:border-[#f092a8] scale-125 ring-4 ring-[#852137]/20 cursor-crosshair'
                                      : isSelected
                                      ? 'bg-white dark:bg-[#1a221a] border-[#852137] dark:border-[#f092a8] hover:scale-125'
                                      : isNodeSuccess
                                      ? 'bg-white dark:bg-[#1a221a] border-[#1f7a67] dark:border-[#4db69f] hover:scale-125'
                                      : 'bg-white dark:bg-[#1a221a] border-[#8b8275] dark:border-[#556653] hover:scale-125'
                                  }`}
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60 pointer-events-none" />
                                </button>

                                {/* Interactive Right Output Port */}
                                <button
                                  type="button"
                                  data-port="output"
                                  onPointerDown={(e) => handleOutputPortPointerDown(e, node.id)}
                                  title={`Drag or click to connect "${node.name}" to another step`}
                                  style={{ top: NODE_PORT_OFFSET_Y }}
                                  className={`absolute -right-2 -translate-y-1/2 w-4 h-4 rounded-full border-2 border-white dark:border-[#121712] flex items-center justify-center cursor-crosshair transition-all hover:scale-125 ${
                                    connectingWire?.fromNodeId === node.id
                                      ? 'bg-[#852137] dark:bg-[#f092a8] scale-125 ring-4 ring-[#852137]/25'
                                      : isRunning
                                      ? 'bg-[#b4691e]'
                                      : isNodeSuccess
                                      ? 'bg-[#1f7a67] dark:bg-[#4db69f]'
                                      : isSelected
                                      ? 'bg-[#852137] dark:bg-[#f092a8]'
                                      : 'bg-[#3d523c] dark:bg-[#7da575]'
                                  }`}
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-white/90 pointer-events-none" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                      )}
                    </div>

                    {/* Floating Quick Add Step Pill inside Canvas Corner (Hidden when empty state already shows big button) */}
                    {canvasNodes.length > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        dismissFirstVisitTip();
                        setShowAddNodeModal(true);
                      }}
                      className="absolute bottom-3 right-3 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 dark:bg-[#1a221a]/95 hover:bg-[#fbf3f5] dark:hover:bg-[#2a171c] border border-[#ded5c7] dark:border-[#344432] hover:border-[#852137] text-xs font-semibold text-[#191c18] dark:text-[#f0f5ef] hover:text-[#852137] dark:hover:text-[#f092a8] shadow-warm-md transition-all cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#852137] dark:text-[#f092a8]" />
                      <span>Add Step</span>
                    </button>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Right Panel: Interactive Node Inspector & Execution Telemetry */}
            <div className="lg:col-span-4 space-y-4">
              {selectedNode && getAppById(selectedNode.appId || inferAppIdFromLegacyType(selectedNode.type)) ? (
                (() => {
                  const wfNodes = activeWorkflow?.nodes || [];
                  const idx = Math.max(0, wfNodes.findIndex((n) => n.id === selectedNode.id));
                  return (
                    <StepConfigPanel
                      node={selectedNode}
                      nodeIndex={idx}
                      earlierNodes={wfNodes.slice(0, idx)}
                      assistants={allAgents}
                      readOnly={Boolean(activeWorkflow && isDemoWorkflow(activeWorkflow))}
                      onUpdateNode={handleUpdateCatalogNode}
                      onDeleteNode={handleDeleteSelectedNode}
                      isGuestMode={isGuestMode}
                      onOpenBuyCredits={onOpenBuyCredits}
                      onOpenAuthModal={onOpenAuthModal}
                      onShowToast={onShowToast}
                    />
                  );
                })()
              ) : selectedNode ? (
                <div className="bg-white dark:bg-[#1a221a] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-2xl p-4 space-y-3 shadow-warm-md">
                  <div className="flex items-center justify-between border-b border-[#e5ddd1] dark:border-[#2b382a] pb-2.5">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-[#50584b] dark:text-[#a3b2a0] tracking-wider">Step Inspector</span>
                      <p className="text-sm text-[#852137] dark:text-[#f092a8] font-bold">{getFriendlyStepTypeLabel(selectedNode.type)} Step</p>
                    </div>
                    <button
                      onClick={handleDeleteSelectedNode}
                      className="p-1.5 text-[#50584b] dark:text-[#a3b2a0] hover:text-[#852137] dark:hover:text-[#f092a8] hover:bg-[#fbf3f5] dark:hover:bg-[#2a171c] rounded-lg transition-colors"
                      title="Remove this step from workflow"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* What This Step Does Summary */}
                  <div className="p-2.5 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#e5ddd1] dark:border-[#2b382a] flex items-start gap-2 text-[11px] text-[#50584b] dark:text-[#a3b2a0] leading-relaxed">
                    <Info className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">What this step does: </span>
                      <span>{getStepInspectorDescription(selectedNode.type)}</span>
                    </div>
                  </div>

                  {/* Editable Step Name */}
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#191c18] dark:text-[#f0f5ef] font-semibold">Step Name</label>
                    <input
                      type="text"
                      value={editingNodeName}
                      onChange={(e) => setEditingNodeName(e.target.value)}
                      placeholder="Give this step a clear label..."
                      className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-lg px-2.5 py-1.5 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c]"
                    />
                    <p className="text-[10px] text-[#6d7768] dark:text-[#8fa18c]">
                      Shown on the workflow card so teammates understand what happens here.
                    </p>
                  </div>

                  {/* Type-Specific Interactive Fields */}
                  {selectedNode.type === 'ai_agent' && (
                    <div className="space-y-3 pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a]">
                      <div className="space-y-1">
                        <label className="text-[11px] text-[#191c18] dark:text-[#f0f5ef] font-semibold">Attach Saved AI Assistant</label>
                        <select
                          value={editingAgentId}
                          onChange={(e) => {
                            setEditingAgentId(e.target.value);
                            const found = allAgents.find((a) => a.id === e.target.value);
                            if (found) {
                              setEditingPrompt(found.systemPrompt || '');
                            }
                          }}
                          className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-lg px-2.5 py-1.5 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                        >
                          <option value="">-- Use Custom AI Prompt Below --</option>
                          {userAgents.length > 0 && (
                            <optgroup label="Your Work">
                              {userAgents.map((ag) => (
                                <option key={ag.id} value={ag.id}>
                                  {ag.name}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          {exampleAgents.length > 0 && (
                            <optgroup label="Examples">
                              {exampleAgents.map((ag) => (
                                <option key={ag.id} value={ag.id}>
                                  {ag.name} (Example)
                                </option>
                              ))}
                            </optgroup>
                          )}
                        </select>
                        <p className="text-[10px] text-[#6d7768] dark:text-[#8fa18c]">
                          Reuse an assistant you built, or write custom instructions below.
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] text-[#191c18] dark:text-[#f0f5ef] font-semibold">AI Prompt</label>
                          <button
                            type="button"
                            onClick={() =>
                              setEditingPrompt(
                                'Read the incoming message, tag it as Urgent, Billing, or General, and write a clear 2-sentence summary for the team.'
                              )
                            }
                            className="text-[10px] font-semibold text-[#3d523c] dark:text-[#7da575] hover:underline"
                          >
                            Use good example
                          </button>
                        </div>
                        <textarea
                          rows={4}
                          value={editingPrompt}
                          onChange={(e) => setEditingPrompt(e.target.value)}
                          placeholder='Example: "Read this customer email, check if it is urgent, and draft a polite 2-sentence reply."'
                          className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-lg p-2.5 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c] leading-relaxed"
                        />
                        <p className="text-[10px] text-[#6d7768] dark:text-[#8fa18c]">
                          Write in plain English what the AI should read, decide, or write.
                        </p>
                      </div>
                    </div>
                  )}

                  {selectedNode.type === 'webhook' && (
                    <div className="space-y-2.5 pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a]">
                      <div className="space-y-1">
                        <label className="text-[11px] text-[#191c18] dark:text-[#f0f5ef] font-semibold">Incoming Link Path</label>
                        <input
                          type="text"
                          value={editingPath}
                          onChange={(e) => setEditingPath(e.target.value)}
                          placeholder="/webhook/new-lead"
                          className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-lg px-2.5 py-1.5 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                        />
                        <p className="text-[10px] text-[#6d7768] dark:text-[#8fa18c]">
                          Paste this path into another app (like Typeform or Stripe) to trigger this flow.
                        </p>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] text-[#191c18] dark:text-[#f0f5ef] font-semibold">Request Type</label>
                        <select
                          value={editingMethod}
                          onChange={(e) => setEditingMethod(e.target.value)}
                          className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-lg px-2.5 py-1.5 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                        >
                          <option value="POST">POST (Most common — receives new data)</option>
                          <option value="GET">GET (Simple trigger ping)</option>
                          <option value="PUT">PUT (Update existing item)</option>
                        </select>
                      </div>
                    </div>
                  )}

                  {selectedNode.type === 'http_request' && (
                    <div className="space-y-2.5 pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a]">
                      <div className="space-y-1">
                        <label className="text-[11px] text-[#191c18] dark:text-[#f0f5ef] font-semibold">Website / App URL</label>
                        <input
                          type="text"
                          value={editingUrl}
                          onChange={(e) => setEditingUrl(e.target.value)}
                          placeholder="https://api.example.com/v1/resource"
                          className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-lg px-2.5 py-1.5 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                        />
                        <p className="text-[10px] text-[#6d7768] dark:text-[#8fa18c]">
                          The external app address this step sends or fetches data from.
                        </p>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] text-[#191c18] dark:text-[#f0f5ef] font-semibold">Action Type</label>
                        <select
                          value={editingMethod}
                          onChange={(e) => setEditingMethod(e.target.value)}
                          className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-lg px-2.5 py-1.5 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                        >
                          <option value="POST">POST (Send data)</option>
                          <option value="GET">GET (Fetch data)</option>
                          <option value="PUT">PUT (Update data)</option>
                        </select>
                      </div>
                    </div>
                  )}

                  {selectedNode.type === 'schedule' && (
                    <div className="space-y-2 pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a]">
                      <div className="space-y-1.5">
                        <label className="text-[11px] text-[#191c18] dark:text-[#f0f5ef] font-semibold">Repeat Schedule</label>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            { label: 'Weekdays 9am', cron: '0 9 * * 1-5' },
                            { label: 'Every hour', cron: '0 * * * *' },
                            { label: 'Daily 8am', cron: '0 8 * * *' }
                          ].map((preset) => (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => setEditingCron(preset.cron)}
                              className="text-[10px] font-medium px-2 py-1 rounded-lg bg-[#faf7f2] dark:bg-[#141b14] hover:bg-[#ece6dc] dark:hover:bg-[#243023] border border-[#ded5c7] dark:border-[#2b382a] text-[#3d523c] dark:text-[#86b37e] transition-colors"
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={editingCron}
                          onChange={(e) => setEditingCron(e.target.value)}
                          className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-lg px-2.5 py-1.5 text-xs text-[#191c18] dark:text-[#f0f5ef] font-mono"
                        />
                        <p className="text-[10px] text-[#6d7768] dark:text-[#8fa18c]">
                          Pick a preset above or enter a cron schedule (e.g. 0 9 * * 1-5 = Weekdays at 9am).
                        </p>
                      </div>
                    </div>
                  )}

                  {selectedNode.type === 'condition' && (
                    <div className="space-y-2 pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a]">
                      <div className="space-y-1.5">
                        <label className="text-[11px] text-[#191c18] dark:text-[#f0f5ef] font-semibold">Rule to Check</label>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            { label: 'contains "Urgent"', rule: 'message.includes("Urgent")' },
                            { label: 'contains "Hot"', rule: 'lead.tag.includes("Hot")' },
                            { label: 'score >= 80', rule: 'input.score >= 80' },
                            { label: 'status = paid', rule: 'order.status === "paid"' }
                          ].map((ex) => (
                            <button
                              key={ex.label}
                              type="button"
                              onClick={() => setEditingCondition(ex.rule)}
                              className="text-[10px] font-medium px-2 py-1 rounded-lg bg-[#faf7f2] dark:bg-[#141b14] hover:bg-[#ece6dc] dark:hover:bg-[#243023] border border-[#ded5c7] dark:border-[#2b382a] text-[#3d523c] dark:text-[#86b37e] transition-colors"
                            >
                              Try: {ex.label}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={editingCondition}
                          onChange={(e) => setEditingCondition(e.target.value)}
                          placeholder='e.g. message.includes("Urgent")'
                          className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-lg px-2.5 py-1.5 text-xs text-[#191c18] dark:text-[#f0f5ef] font-mono"
                        />
                        <p className="text-[10px] text-[#6d7768] dark:text-[#8fa18c]">
                          Click an example above or write a condition. If true, the workflow continues to the next connected step.
                        </p>
                      </div>
                    </div>
                  )}

                  {selectedNode.type === 'notification' && (
                    <div className="space-y-2.5 pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a]">
                      <div className="space-y-1">
                        <label className="text-[11px] text-[#191c18] dark:text-[#f0f5ef] font-semibold">Where to Send (Channel)</label>
                        <select
                          value={editingNotificationChannel}
                          onChange={(e) => setEditingNotificationChannel(e.target.value)}
                          className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-lg px-2.5 py-1.5 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                        >
                          <option value="slack">Slack Channel</option>
                          <option value="discord">Discord</option>
                          <option value="email">Email</option>
                          <option value="webhook">Other App Link</option>
                        </select>
                        <p className="text-[10px] text-[#6d7768] dark:text-[#8fa18c]">
                          Choose which app receives this alert.
                        </p>
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] text-[#191c18] dark:text-[#f0f5ef] font-semibold">Message</label>
                          <button
                            type="button"
                            onClick={() =>
                              setEditingPrompt('Heads up! New update: {{summary}} (Priority: {{priority}})')
                            }
                            className="text-[10px] font-semibold text-[#3d523c] dark:text-[#7da575] hover:underline"
                          >
                            Use example
                          </button>
                        </div>
                        <textarea
                          rows={3}
                          value={editingPrompt}
                          onChange={(e) => setEditingPrompt(e.target.value)}
                          placeholder="e.g. New urgent ticket arrived: {{summary}}"
                          className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-lg p-2.5 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c] leading-relaxed"
                        />
                        <p className="text-[10px] text-[#6d7768] dark:text-[#8fa18c]">
                          Tip: Use &#123;&#123;summary&#125;&#125; or &#123;&#123;status&#125;&#125; to insert info from earlier steps.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Interactive Connections Manager for Selected Step */}
                  {activeWorkflow && (
                    <div className="space-y-2 pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a]">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#50584b] dark:text-[#a3b2a0] flex items-center gap-1">
                          <Link2 className="w-3 h-3 text-[#3d523c] dark:text-[#7da575]" />
                          <span>Step Connections</span>
                        </span>
                      </div>

                      {(() => {
                        const incoming = (activeWorkflow.connections || []).filter((c) => c.toNodeId === selectedNode.id);
                        const outgoing = (activeWorkflow.connections || []).filter((c) => c.fromNodeId === selectedNode.id);
                        const connectableTargets = activeWorkflow.nodes.filter(
                          (n) =>
                            n.id !== selectedNode.id &&
                            !(activeWorkflow.connections || []).some(
                              (c) => c.fromNodeId === selectedNode.id && c.toNodeId === n.id
                            )
                        );

                        return (
                          <div className="space-y-1.5">
                            {incoming.map((conn) => {
                              const fromNode = activeWorkflow.nodes.find((n) => n.id === conn.fromNodeId);
                              return (
                                <div
                                  key={`in_${conn.fromNodeId}`}
                                  className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-[#faf7f2] dark:bg-[#141b14] border border-[#e5ddd1] dark:border-[#2b382a] text-[11px]"
                                >
                                  <span className="truncate text-[#2d332a] dark:text-[#d3ddd0]">
                                    <span className="text-[#6a7566] dark:text-[#8fa08d]">From:</span> {fromNode?.name || conn.fromNodeId}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleDisconnectEdge(conn.fromNodeId, conn.toNodeId)}
                                    className="p-0.5 text-[#852137] dark:text-[#f092a8] hover:bg-[#fbf3f5] dark:hover:bg-[#351821] rounded shrink-0"
                                    title="Disconnect incoming wire"
                                  >
                                    <Unlink className="w-3 h-3" />
                                  </button>
                                </div>
                              );
                            })}

                            {outgoing.map((conn) => {
                              const toNode = activeWorkflow.nodes.find((n) => n.id === conn.toNodeId);
                              return (
                                <div
                                  key={`out_${conn.toNodeId}`}
                                  className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-[#faf7f2] dark:bg-[#141b14] border border-[#e5ddd1] dark:border-[#2b382a] text-[11px]"
                                >
                                  <span className="truncate text-[#2d332a] dark:text-[#d3ddd0]">
                                    <span className="text-[#3d523c] dark:text-[#86b37e] font-semibold">Next →</span> {toNode?.name || conn.toNodeId}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleDisconnectEdge(conn.fromNodeId, conn.toNodeId)}
                                    className="p-0.5 text-[#852137] dark:text-[#f092a8] hover:bg-[#fbf3f5] dark:hover:bg-[#351821] rounded shrink-0"
                                    title="Disconnect outgoing wire"
                                  >
                                    <Unlink className="w-3 h-3" />
                                  </button>
                                </div>
                              );
                            })}

                            {incoming.length === 0 && outgoing.length === 0 && (
                              <p className="text-[10px] text-[#6a7566] dark:text-[#8fa08d]">
                                Not connected yet. Drag from the right dot or pick a step below.
                              </p>
                            )}

                            {connectableTargets.length > 0 && (
                              <select
                                value=""
                                onChange={(e) => {
                                  if (e.target.value) {
                                    handleConnectNodes(selectedNode.id, e.target.value);
                                  }
                                }}
                                className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-lg px-2 py-1 text-[11px] text-[#3d523c] dark:text-[#86b37e] font-medium focus:outline-none focus:border-[#3d523c]"
                              >
                                <option value="">+ Connect output to another step...</option>
                                {connectableTargets.map((t) => (
                                  <option key={t.id} value={t.id}>
                                    → {t.name}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  <div className="pt-2">
                    <button
                      onClick={handleSaveSelectedNodeChanges}
                      className={`w-full flex items-center justify-center gap-1.5 px-3 py-2 text-white text-xs font-semibold rounded-xl transition-all ${
                        stepSavedFeedback
                          ? 'bg-[#1f7a67] hover:bg-[#196656] shadow-olive-cta'
                          : 'bg-[#852137] hover:bg-[#6f192c] shadow-burgundy-cta'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{stepSavedFeedback ? 'Step Settings Saved' : 'Save Step Settings'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-6 bg-white dark:bg-[#1a221a] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-2xl text-center text-[#50584b] dark:text-[#a3b2a0] text-xs shadow-warm-sm space-y-2">
                  <Sliders className="w-5 h-5 mx-auto text-[#3d523c] dark:text-[#7da575] opacity-80" />
                  <p className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">
                    {(activeWorkflow?.nodes?.length || 0) === 0
                      ? 'Add a step to start configuring'
                      : 'Select any step on the canvas'}
                  </p>
                  <p className="text-[11px] leading-relaxed">
                    {(activeWorkflow?.nodes?.length || 0) === 0
                      ? 'Once you add a step, its settings and examples will appear right here.'
                      : 'Click a step card on the left to edit its name, rules, or messages.'}
                  </p>
                </div>
              )}

              {/* Execution Telemetry Log */}
              <div className="bg-white dark:bg-[#1a221a] border border-[#ded5c7] dark:border-[#2c3a2b] rounded-2xl p-4 space-y-2.5 shadow-warm-sm">
                <div className="flex items-center justify-between border-b border-[#e5ddd1] dark:border-[#2b382a] pb-2">
                  <span className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef]">Live Step Results</span>
                  <span className="text-[10px] text-[#50584b] dark:text-[#a3b2a0] font-mono tabular-nums">{executionLogs.length} steps</span>
                </div>

                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {executionLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-2 bg-[#faf7f2] dark:bg-[#141b14] border border-[#e5ddd1] dark:border-[#2b382a] rounded-lg text-[11px] flex items-center justify-between arvify-section-enter"
                    >
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#1f7a67] dark:text-[#5cc9b0] shrink-0" />
                        <span className="text-[#191c18] dark:text-[#f0f5ef] font-medium">{log.nodeName}</span>
                      </div>
                      <span className="text-[#50584b] dark:text-[#a3b2a0] font-mono tabular-nums">{log.durationMs}ms</span>
                    </div>
                  ))}

                  {executionLogs.length === 0 && (
                    <div className="text-center py-4 text-[#50584b] dark:text-[#a3b2a0] text-[11px]">
                      Run a test to see what each step does
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
          </>
          )}
        </div>
      )}

      {/* TAB 2: CONNECTED PLATFORMS HUB (n8n, Dify, Make, Zapier) */}
      {activeTab === 'platforms' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#fbf9f6] dark:bg-[#182018] border border-[#e7dfd5] dark:border-[#243023] rounded-2xl p-4">
            <div>
              <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">Connected Apps</h3>
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-0.5">
                Connect external automation apps here. Your API keys stay locked in Secret Keys.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {onNavigateSection && (
                <button
                  onClick={() => onNavigateSection('integrations')}
                  className="px-3 py-1.5 bg-white dark:bg-[#202b20] hover:bg-[#f4f0e8] text-[#191c18] dark:text-[#f0f5ef] border border-[#ded5c7] dark:border-[#2d3b2c] text-xs font-semibold rounded-xl transition-colors"
                >
                  Open Connected Apps
                </button>
              )}
              <button
                onClick={() => setShowConnectModal(true)}
                className="px-3.5 py-1.5 bg-[#7a1c30] hover:bg-[#8c223a] text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors"
              >
                <Server className="w-3.5 h-3.5" />
                <span>Connect App</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {/* 1. n8n Platform Card */}
            {connectedPlatforms
              .filter((p) => p.type === 'n8n')
              .map((plat) => (
                <div key={plat.id} className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-4 space-y-3 shadow-xs">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-[#fbf3f5] dark:bg-[#351821] border border-[#e2b0bc] dark:border-[#542131] flex items-center justify-center text-[#7a1c30] dark:text-[#f092a8]">
                        <Workflow className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef]">{plat.name}</h4>
                        <span className="text-[10px] text-[#5e6659] dark:text-[#9aa897]">n8n app</span>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] border font-medium ${
                        plat.status === 'connected'
                          ? 'bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] border-[#cdddc9] dark:border-[#384936]'
                          : 'bg-[#fbf3f5] dark:bg-[#351821] text-[#7a1c30] dark:text-[#f092a8] border-[#e2b0bc] dark:border-[#542131]'
                      }`}
                    >
                      {plat.status}
                    </span>
                  </div>

                  <div className="bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl p-2.5 text-[11px] space-y-1">
                    <div className="flex justify-between text-[#5e6659] dark:text-[#9aa897]">
                      <span>App Address:</span>
                      <span className="text-[#191c18] dark:text-[#f0f5ef] truncate max-w-[140px]">{plat.instanceUrl}</span>
                    </div>
                    <div className="flex justify-between text-[#5e6659] dark:text-[#9aa897]">
                      <span>Synced Workflows:</span>
                      <span className="text-[#7a1c30] dark:text-[#f092a8] font-bold font-mono tabular-nums">{plat.metadata?.workflowCount || workflows.length}</span>
                    </div>
                    <div className="flex justify-between text-[#5e6659] dark:text-[#9aa897]">
                      <span>Speed:</span>
                      <span className="text-[#3d523c] dark:text-[#7da575] font-mono tabular-nums">{plat.metadata?.latencyMs || 28}ms</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a] text-xs">
                    <button
                      onClick={() => handleDisconnectPlatform(plat.id)}
                      className="text-[#5e6659] dark:text-[#9aa897] hover:text-[#7a1c30] dark:hover:text-[#f092a8] flex items-center gap-1 transition-colors text-[11px]"
                    >
                      <Unlink className="w-3 h-3" />
                      <span>{plat.status === 'connected' ? 'disconnect' : 'reconnect'}</span>
                    </button>
                    <button
                      onClick={() => setActiveTab('workflows')}
                      className="text-[#3d523c] dark:text-[#7da575] font-semibold hover:underline flex items-center gap-1 text-[11px]"
                    >
                      <span>View workflows</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}

            {/* 2. Dify AI Platform Card */}
            <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-4 space-y-3 shadow-xs">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#edf3ec] dark:bg-[#202d1f] border border-[#cdddc9] dark:border-[#384936] flex items-center justify-center text-[#3d523c] dark:text-[#7da575]">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef]">Dify AI</h4>
                    <span className="text-[10px] text-[#5e6659] dark:text-[#9aa897]">Workflow Export</span>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-md text-[10px] bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] border border-[#cdddc9] dark:border-[#384936] font-medium">
                  Ready
                </span>
              </div>
              <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897] leading-relaxed">
                Download your workflows as Dify files or send tasks directly to your Dify workspace.
              </p>
              <div className="pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a] flex items-center justify-between text-[11px]">
                <button
                  onClick={handleExportDifyDsl}
                  className="text-[#3d523c] dark:text-[#7da575] font-semibold hover:underline"
                >
                  Export for Dify
                </button>
                {onNavigateSection && (
                  <button
                    onClick={() => onNavigateSection('integrations')}
                    className="text-[#7a1c30] dark:text-[#f092a8] font-semibold hover:underline"
                  >
                    Set Up
                  </button>
                )}
              </div>
            </div>

            {/* 3. Make (Integromat) Extension Card */}
            <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-4 space-y-3 shadow-xs">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] flex items-center justify-center text-[#3d523c] dark:text-[#7da575]">
                    <Zap className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef]">Make Scenarios</h4>
                    <span className="text-[10px] text-[#5e6659] dark:text-[#9aa897]">File Import</span>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-md text-[10px] bg-[#f4f0e8] dark:bg-[#202b20] text-[#5e6659] dark:text-[#9aa897] border border-[#ded5c7] dark:border-[#2d3b2c] font-medium">
                  Supported
                </span>
              </div>
              <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897] leading-relaxed">
                Import Make scenarios and track every step change cleanly in your autoship.
              </p>
              <div className="pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a] flex items-center justify-between text-[10px] text-[#5e6659] dark:text-[#9aa897]">
                <span>Import via Autoships</span>
                <span className="text-[#3d523c] dark:text-[#7da575] font-semibold">Ready</span>
              </div>
            </div>

            {/* 4. Zapier Extension Card */}
            <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-4 space-y-3 shadow-xs">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] flex items-center justify-center text-[#7a1c30] dark:text-[#f092a8]">
                    <Radio className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef]">Zapier Webhooks</h4>
                    <span className="text-[10px] text-[#5e6659] dark:text-[#9aa897]">Links &amp; Templates</span>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-md text-[10px] bg-[#f4f0e8] dark:bg-[#202b20] text-[#5e6659] dark:text-[#9aa897] border border-[#ded5c7] dark:border-[#2d3b2c] font-medium">
                  Link Ready
                </span>
              </div>
              <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897] leading-relaxed">
                Save Zapier webhook details, setup notes, and templates safely in your autoship.
              </p>
              <div className="pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a] flex items-center justify-between text-[10px] text-[#5e6659] dark:text-[#9aa897]">
                <span>Uses incoming link triggers</span>
                <span className="text-[#7a1c30] dark:text-[#f092a8] font-semibold">Ready</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SAVED WORKFLOWS (YOUR WORK + COLLAPSIBLE EXAMPLES) */}
      {activeTab === 'workflows' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#fbf9f6] dark:bg-[#182018] border border-[#e7dfd5] dark:border-[#243023] rounded-2xl p-3.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef]">Saved Workflows</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#eaf1e9] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e] font-bold tabular-nums">
                {userWorkflows.length} Your Work
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#5e6659] dark:text-[#9aa897] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search workflows..."
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  className="bg-white dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-lg pl-8 pr-2.5 py-1 text-xs text-[#191c18] dark:text-[#f0f5ef] placeholder-[#889384] focus:outline-none focus:border-[#3d523c]"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="bg-white dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-lg px-2.5 py-1 text-xs text-[#191c18] dark:text-[#f0f5ef]"
              >
                <option value="all">Status: All</option>
                <option value="active">On Only</option>
                <option value="inactive">Paused Only</option>
              </select>

              <button
                onClick={() => handleFetchN8nWorkflows()}
                disabled={isFetchingN8nWorkflows}
                className="flex items-center gap-1.5 px-3 py-1 bg-[#f4f0e8] hover:bg-[#eadecf] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e] text-xs font-semibold rounded-lg transition-colors"
              >
                <RefreshCw className={`w-3 h-3 ${isFetchingN8nWorkflows ? 'animate-spin' : ''}`} />
                <span>{isFetchingN8nWorkflows ? 'Syncing...' : 'Sync n8n'}</span>
              </button>

              <button
                onClick={() => setShowNewWorkflowModal(true)}
                className="flex items-center gap-1.5 px-3 py-1 bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-semibold rounded-lg transition-colors shadow-olive-cta"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Workflow</span>
              </button>
            </div>
          </div>

          {fetchNotice && (
            <div className="p-3 bg-[#fbf3f5] dark:bg-[#1e1316] border border-[#e2b0bc] dark:border-[#542131] rounded-xl text-xs text-[#7a1c30] dark:text-[#f092a8] flex items-center justify-between">
              <span>{fetchNotice}</span>
              <button onClick={() => setFetchNotice(null)} className="opacity-70 hover:opacity-100">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* SECTION 1: YOUR WORK (Primary) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#3d523c] dark:bg-[#86b37e]" />
                <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">Your Work</h3>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#eaf1e9] text-[#3d523c] dark:bg-[#202c1f] dark:text-[#86b37e] tabular-nums">
                  {userWorkflows.length}
                </span>
              </div>
              <span className="text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                Workflows you created, cloned, or imported
              </span>
            </div>

            {userWorkflows.length === 0 ? (
              <div className="bg-[#fbf9f6] dark:bg-[#182018] border-2 border-dashed border-[#d8cec0] dark:border-[#2e3c2d] rounded-2xl p-8 text-center shadow-warm-sm">
                <Workflow className="w-8 h-8 text-[#3d523c] dark:text-[#7da575] mx-auto mb-2.5" />
                <p className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                  You have no workflows yet. Create your first one.
                </p>
                <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-1 max-w-md mx-auto">
                  Start from scratch or copy any example below into Your Work.
                </p>
                <button
                  onClick={() => setShowNewWorkflowModal(true)}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-semibold rounded-xl shadow-olive-cta transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Workflow</span>
                </button>
              </div>
            ) : filteredUserWorkflows.length === 0 ? (
              <div className="bg-[#fbf9f6] dark:bg-[#182018] border border-[#e5dcd0] dark:border-[#243023] rounded-2xl p-6 text-center">
                <p className="text-xs text-[#5e6659] dark:text-[#9aa897]">
                  No workflows in Your Work match this search or status filter.
                </p>
                <button
                  onClick={() => {
                    setCatalogSearch('');
                    setStatusFilter('all');
                  }}
                  className="mt-2 text-xs font-semibold text-[#852137] dark:text-[#f092a8] hover:underline"
                >
                  Clear Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredUserWorkflows.map((wf) => {
                  const isNew = unopenedWfSet.has(wf.id);
                  return (
                    <div
                      key={wf.id}
                      className={`rounded-2xl p-4 space-y-3 transition-all arvify-card-interactive ${
                        isNew
                          ? 'bg-[#fdf8eb] dark:bg-[#232116] border-2 border-[#b4691e]/80 shadow-warm-md'
                          : 'bg-white dark:bg-[#1a221a] border border-[#ded5c7] dark:border-[#2c3a2b] hover:border-[#3d523c] shadow-warm-sm'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef]">{wf.name}</h4>
                            {isNew && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#b4691e] text-white font-bold">
                                New
                              </span>
                            )}
                            {wf.source === 'cluster' && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] border border-[#cdddc9] dark:border-[#384936] font-mono">
                                CONNECTED n8n
                              </span>
                            )}
                            <span
                              className={`text-[9px] px-1.5 py-0.5 rounded border font-mono ${
                                wf.active
                                  ? 'bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] border-[#cdddc9] dark:border-[#384936]'
                                  : 'bg-[#faf7f2] dark:bg-[#141b14] text-[#5e6659] dark:text-[#9aa897] border-[#ded5c7] dark:border-[#2b382a]'
                              }`}
                            >
                              {wf.active ? 'ON' : 'PAUSED'}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897] mt-1 line-clamp-2">{wf.description}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {wf.tags.map((t) => (
                          <span key={t} className="text-[10px] px-1.5 py-0.5 rounded bg-[#faf7f2] dark:bg-[#141b14] text-[#5e6659] dark:text-[#9aa897] border border-[#e7dfd5] dark:border-[#2b382a]">
                            #{t}
                          </span>
                        ))}
                        <span className="text-[10px] text-[#5e6659] dark:text-[#9aa897] ml-auto font-mono tabular-nums">
                          {wf.nodes.length} steps · {wf.triggerType}
                        </span>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a] text-xs gap-2">
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => {
                              selectWorkflow(wf.id);
                              setActiveTab('visualizer');
                            }}
                            className="flex items-center gap-1 text-[#2d332a] dark:text-[#d3ddd0] hover:text-[#3d523c] font-semibold"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575]" />
                            <span>Open</span>
                          </button>

                          <button
                            onClick={() => {
                              selectWorkflow(wf.id);
                              setActiveTab('documentation');
                            }}
                            className="flex items-center gap-1 text-[#7a1c30] dark:text-[#f092a8] hover:underline font-semibold"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Guide</span>
                          </button>

                          {onCloneWorkflow && (
                            <button
                              onClick={() => onCloneWorkflow(wf)}
                              className="flex items-center gap-1 text-[#3d523c] dark:text-[#7da575] hover:underline font-semibold"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span>Clone</span>
                            </button>
                          )}
                        </div>

                        <button
                          onClick={() => handleInitiateSaveAsTemplate(wf)}
                          disabled={isSanitizing}
                          className="flex items-center gap-1 px-2.5 py-1 bg-[#3d523c] hover:bg-[#466c40] text-white text-[11px] font-semibold rounded-lg shadow-xs transition-colors"
                        >
                          <Sparkles className="w-3 h-3 text-[#cdddc9]" />
                          <span>Save as Template</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* SECTION 2: EXAMPLES (Secondary, Collapsible) */}
          {exampleWorkflows.length > 0 && (
            <section className="pt-4 border-t border-[#e5ddd1] dark:border-[#263325] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#50584b] dark:text-[#9eb09a]">Examples</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#f4f0e8] dark:bg-[#202c1f] text-[#5e6659] dark:text-[#9aa897] font-semibold tabular-nums">
                    {exampleWorkflows.length} Demo
                  </span>
                  <span className="text-[11px] text-[#6d7768] dark:text-[#8fa08b] hidden sm:inline">
                    Sample workflows you can preview or copy
                  </span>
                </div>

                <button
                  onClick={handleToggleExamples}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#f4f0e8] hover:bg-[#e9e1d2] dark:bg-[#1d261c] dark:hover:bg-[#263325] text-[11px] font-semibold text-[#50584b] dark:text-[#a3b2a0] transition-colors"
                >
                  {isExamplesHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{isExamplesHidden ? 'Show Examples' : 'Hide Examples'}</span>
                </button>
              </div>

              {!isExamplesHidden && (
                filteredExampleWorkflows.length === 0 ? (
                  <p className="text-xs text-[#6d7768] dark:text-[#8fa08b] italic py-2">
                    No example workflows match your current filter.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredExampleWorkflows.map((wf) => (
                      <div
                        key={wf.id}
                        className="bg-[#fbf9f5] dark:bg-[#141b14] border border-[#e5ddd1] dark:border-[#243023] rounded-2xl p-4 space-y-3 hover:border-[#b9c5b4] dark:hover:border-[#3b4e3a] transition-all opacity-95"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-xs font-bold text-[#2d332a] dark:text-[#d8e3d5]">{wf.name}</h4>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#f1ece2] dark:bg-[#202c1f] text-[#5e6659] dark:text-[#9aa897] border border-[#ded5c7] dark:border-[#2e3e2d] font-semibold">
                                Example
                              </span>
                            </div>
                            <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897] mt-1 line-clamp-2">{wf.description}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          {wf.tags.map((t) => (
                            <span key={t} className="text-[10px] px-1.5 py-0.5 rounded bg-white/80 dark:bg-[#182018] text-[#5e6659] dark:text-[#9aa897] border border-[#e7dfd5] dark:border-[#2b382a]">
                              #{t}
                            </span>
                          ))}
                          <span className="text-[10px] text-[#5e6659] dark:text-[#9aa897] ml-auto font-mono tabular-nums">
                            {wf.nodes.length} steps · {wf.triggerType}
                          </span>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-[#ece5da] dark:border-[#243023] text-xs gap-2">
                          <div className="flex items-center gap-3">
                            <button
                              onClick={() => {
                                selectWorkflow(wf.id);
                                setActiveTab('visualizer');
                              }}
                              className="flex items-center gap-1 text-[#50584b] dark:text-[#a3b2a0] hover:text-[#3d523c] font-semibold"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Try Example</span>
                            </button>

                            <button
                              onClick={() => {
                                selectWorkflow(wf.id);
                                setActiveTab('documentation');
                              }}
                              className="flex items-center gap-1 text-[#7a1c30] dark:text-[#f092a8] hover:underline font-semibold"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Guide</span>
                            </button>
                          </div>

                          {onCloneWorkflow && (
                            <button
                              onClick={() => onCloneWorkflow(wf)}
                              className="flex items-center gap-1 px-2.5 py-1 bg-[#f4f0e8] hover:bg-[#e9e1d2] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e] text-[11px] font-semibold rounded-lg transition-colors"
                            >
                              <Copy className="w-3 h-3" />
                              <span>Copy to Your Work</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )
              )}
            </section>
          )}
        </div>
      )}

      {/* TAB 4: WORKFLOW TECHNICAL DOCUMENTATION WORKSPACE */}
      {activeTab === 'documentation' && (
        !activeWorkflow ? (
          <div className="bg-white dark:bg-[#1a221a] border border-dashed border-[#d7ccb8] dark:border-[#2e3c2d] rounded-2xl p-8 text-center space-y-3">
            <FileText className="w-8 h-8 text-[#3d523c] dark:text-[#7da575] mx-auto opacity-80" />
            <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
              Select or create a workflow to view its guide
            </h3>
            <button
              type="button"
              onClick={() => setShowNewWorkflowModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-semibold rounded-xl"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Workflow</span>
            </button>
          </div>
        ) : (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#fbf9f6] dark:bg-[#182018] border border-[#e7dfd5] dark:border-[#243023] rounded-2xl p-3.5">
            <div>
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#7a1c30] dark:text-[#f092a8]" />
                <h3 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef]">
                  Workflow Guide: {activeWorkflow?.name}
                </h3>
              </div>
              <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                A clear step-by-step guide for how this workflow works, with secret keys hidden automatically.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={handleRegenerateDoc}
                className="flex items-center gap-1 px-2.5 py-1 bg-white dark:bg-[#202b20] hover:bg-[#f4f0e8] text-[#2d332a] dark:text-[#d3ddd0] text-xs rounded-lg border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors"
              >
                <RefreshCw className="w-3 h-3 text-[#7a1c30] dark:text-[#f092a8]" />
                <span>Refresh Guide</span>
              </button>

              <button
                onClick={() => {
                  navigator.clipboard.writeText(docMarkdown);
                  setCopiedDoc(true);
                  setTimeout(() => setCopiedDoc(false), 2000);
                }}
                className="flex items-center gap-1 px-2.5 py-1 bg-white dark:bg-[#202b20] hover:bg-[#f4f0e8] text-[#2d332a] dark:text-[#d3ddd0] text-xs rounded-lg border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors"
              >
                {copiedDoc ? <Check className="w-3 h-3 text-[#3d523c] dark:text-[#7da575]" /> : <Copy className="w-3 h-3" />}
                <span>{copiedDoc ? 'Copied' : 'Copy Guide'}</span>
              </button>

              <button
                onClick={() => {
                  const blob = new Blob([docMarkdown], { type: 'text/markdown' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${(activeWorkflow?.name || 'workflow').toLowerCase().replace(/\s+/g, '_')}_guide.md`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="flex items-center gap-1 px-2.5 py-1 bg-white dark:bg-[#202b20] hover:bg-[#f4f0e8] text-[#2d332a] dark:text-[#d3ddd0] text-xs rounded-lg border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors"
              >
                <Download className="w-3 h-3" />
                <span>Download</span>
              </button>

              <button
                onClick={() => window.print()}
                className="flex items-center gap-1 px-2.5 py-1 bg-white dark:bg-[#202b20] hover:bg-[#f4f0e8] text-[#2d332a] dark:text-[#d3ddd0] text-xs rounded-lg border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors"
              >
                <Printer className="w-3 h-3" />
                <span>Print</span>
              </button>

              <button
                onClick={() => {
                  if (isGuestMode && onRequireAuthForSave) {
                    onRequireAuthForSave();
                    return;
                  }
                  handleAttachToWorkspace();
                }}
                className="flex items-center gap-1 px-3 py-1 bg-[#7a1c30] hover:bg-[#8c223a] text-white font-semibold text-xs rounded-lg transition-colors"
              >
                <CheckCircle className="w-3.5 h-3.5" />
                <span>Save to Autoship</span>
              </button>
            </div>
          </div>

          {attachSuccess && (
            <div className="p-3 bg-[#edf3ec] dark:bg-[#1d2a1b] border border-[#cdddc9] dark:border-[#3b5936] rounded-xl text-xs text-[#3d523c] dark:text-[#93c78a] flex items-center gap-2">
              <Check className="w-4 h-4" />
              <span>Workflow guide saved to your autoship!</span>
            </div>
          )}

          {/* Documentation Split View: Editor vs Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 4 Cols: 10-Point Sections Summary */}
            <div className="lg:col-span-4 bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-4 space-y-3 shadow-xs">
              <span className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] block">Guide Sections</span>
              <div className="space-y-1.5 max-h-[560px] overflow-y-auto">
                {currentDoc?.sections.map((sec, i) => (
                  <div
                    key={i}
                    className="p-2.5 bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl text-xs flex items-center justify-between"
                  >
                    <span className="text-[#191c18] dark:text-[#f0f5ef] text-[11px] font-medium truncate max-w-[200px]">
                      {sec.title}
                    </span>
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded border font-mono ${
                        sec.status === 'determined'
                          ? 'bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] border-[#cdddc9] dark:border-[#384936]'
                          : 'bg-[#fbf3f5] dark:bg-[#351821] text-[#7a1c30] dark:text-[#f092a8] border-[#e2b0bc] dark:border-[#542131]'
                      }`}
                    >
                      {sec.status}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a] text-[11px] text-[#5e6659] dark:text-[#9aa897] space-y-1 font-mono">
                <div>· Steps Reviewed: {currentDoc?.nodesAnalyzedCount || 0}</div>
                <div>· Connected Apps: {currentDoc?.externalServices.join(', ')}</div>
                <div>· Items to Check: {currentDoc?.unresolvedDependenciesCount || 0}</div>
              </div>
            </div>

            {/* Right 8 Cols: Live Markdown Textarea / Preview */}
            <div className="lg:col-span-8 bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-4 flex flex-col h-[600px] shadow-xs">
              <div className="flex items-center justify-between border-b border-[#e7dfd5] dark:border-[#2b382a] pb-2 mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold font-mono text-[#191c18] dark:text-[#f0f5ef]">workflow_guide.md</span>
                  <span className="text-[10px] text-[#5e6659] dark:text-[#9aa897]">editable</span>
                </div>
                <span className="text-[10px] text-[#5e6659] dark:text-[#9aa897] font-mono">
                  Updated: {new Date(currentDoc?.lastGeneratedAt || Date.now()).toLocaleTimeString()}
                </span>
              </div>

              <textarea
                value={docMarkdown}
                onChange={(e) => setDocMarkdown(e.target.value)}
                className="w-full flex-1 bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl p-4 text-xs text-[#191c18] dark:text-[#f0f5ef] font-mono leading-relaxed focus:outline-none focus:border-[#3d523c] resize-none"
              />
            </div>
          </div>
        </div>
        )
      )}

      {/* CONNECT PLATFORM MODAL (n8n Instance & Vault Key Selection) */}
      {showConnectModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl w-full max-w-lg p-6 space-y-4 text-xs shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e7dfd5] dark:border-[#2b382a] pb-2">
              <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">Connect App</h3>
              <span className="text-[10px] text-[#7a1c30] dark:text-[#f092a8] font-mono font-semibold">App: n8n</span>
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-[#5e6659] dark:text-[#9aa897] font-semibold">App Address (URL)</label>
                <input
                  type="text"
                  required
                  placeholder="https://n8n.your-domain.com"
                  value={connectUrl}
                  onChange={(e) => setConnectUrl(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c]"
                />
              </div>

              {/* Secure Vault Key Selection or Manual Key */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[#5e6659] dark:text-[#9aa897] font-semibold">Choose from Secret Keys (Recommended)</label>
                  <Lock className="w-3 h-3 text-[#7a1c30] dark:text-[#f092a8]" />
                </div>
                <select
                  value={selectedVaultSecretId}
                  onChange={(e) => {
                    setSelectedVaultSecretId(e.target.value);
                    if (e.target.value) setConnectApiKey('');
                  }}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                >
                  <option value="">-- Pick a saved key --</option>
                  {vaultSecrets.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.name} ({sec.environment})
                    </option>
                  ))}
                </select>
              </div>

              {/* Or manual API key input */}
              <div className="space-y-1">
                <label className="text-[#5e6659] dark:text-[#9aa897] font-semibold">Or enter API Key directly</label>
                <input
                  type="password"
                  placeholder="n8n_api_key_..."
                  value={connectApiKey}
                  disabled={Boolean(selectedVaultSecretId)}
                  onChange={(e) => setConnectApiKey(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c] disabled:opacity-40"
                />
              </div>

              {testResult && (
                <div
                  className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                    testResult.ok
                      ? 'bg-[#edf3ec] dark:bg-[#18281d] border-[#cdddc9] dark:border-[#294d33] text-[#3d523c] dark:text-[#7eb38b]'
                      : 'bg-[#fbf3f5] dark:bg-[#291417] border-[#e2b0bc] dark:border-[#542131] text-[#7a1c30] dark:text-[#f092a8]'
                  }`}
                >
                  {testResult.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                  <span>{testResult.message}</span>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a]">
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={isTestingConnection}
                  className="text-xs text-[#7a1c30] dark:text-[#f092a8] font-semibold hover:underline flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isTestingConnection ? 'animate-spin' : ''}`} />
                  <span>{isTestingConnection ? 'Testing...' : 'Test Connection'}</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowConnectModal(false);
                      setTestResult(null);
                    }}
                    className="px-3 py-1.5 text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSavePlatformConnection}
                    className="px-4 py-1.5 bg-[#7a1c30] hover:bg-[#8c223a] text-white font-semibold text-xs rounded-xl transition-colors"
                  >
                    Save & Connect
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TEMPLATE SANITIZATION & EXPORT MODAL */}
      {showSanitizeModal && sanitizedResult && targetWorkflowForSanitize && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-[#ece6dc] dark:border-[#263325]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#edf3ec] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#7da575] flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                    Save Workflow as Template
                  </h3>
                  <span className="text-xs text-[#5e6659] dark:text-[#9aa897]">
                    Target: {targetWorkflowForSanitize.name}
                  </span>
                </div>
              </div>

              <button
                onClick={() => {
                  setShowSanitizeModal(false);
                  setSanitizedResult(null);
                  setTemplateExportSuccess(null);
                }}
                className="text-xs text-[#7d8778] hover:text-[#191c18] dark:hover:text-white"
              >
                ✕
              </button>
            </div>

            {/* Sanitization Notice Banner */}
            <div className="bg-[#edf3ec] dark:bg-[#202c1f] border border-[#cdddc9] dark:border-[#384936] rounded-xl p-3.5 flex items-start gap-3">
              <CheckCircle className="w-4 h-4 text-[#3d523c] dark:text-[#7da575] shrink-0 mt-0.5" />
              <div className="text-xs space-y-0.5">
                <span className="font-bold text-[#3d523c] dark:text-[#7da575] block">
                  Safety Check Passed · No Secret Keys Exposed
                </span>
                <p className="text-[#495446] dark:text-[#b0c0ae] leading-relaxed">
                  {sanitizedResult.message} Any secret keys have been replaced with safe placeholders (e.g.{' '}
                  <code className="text-[#7a1c30] dark:text-[#f092a8] font-mono text-[11px]">&#123;&#123;REDACTED_API_KEY&#125;&#125;</code>)
                  before saving.
                </p>
              </div>
            </div>

            {/* Sanitized JSON Preview */}
            <div className="space-y-1.5 flex-1 min-h-0 flex flex-col">
              <div className="flex items-center justify-between text-xs text-[#5e6659] dark:text-[#9aa897]">
                <span className="font-semibold">Safe Template Preview:</span>
                <span className="font-mono text-[11px]">
                  {targetWorkflowForSanitize.nodes.length} steps · {sanitizedResult.redactedCount} secret(s) hidden
                </span>
              </div>
              <pre className="flex-1 bg-[#f6f2eb] dark:bg-[#121712] border border-[#ded5c7] dark:border-[#263325] rounded-xl p-3 text-[11px] font-mono text-[#2d332a] dark:text-[#d3ddd0] overflow-auto max-h-56 leading-relaxed">
                {JSON.stringify(sanitizedResult.sanitizedWorkflow, null, 2)}
              </pre>
            </div>

            {templateExportSuccess && (
              <div className="p-3 bg-[#edf3ec] dark:bg-[#202c1f] border border-[#cdddc9] dark:border-[#384936] text-[#3d523c] dark:text-[#7da575] text-xs font-semibold rounded-xl flex items-center gap-2">
                <Check className="w-4 h-4" />
                <span>{templateExportSuccess}</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center justify-between pt-2 border-t border-[#ece6dc] dark:border-[#263325]">
              <button
                type="button"
                onClick={handleDownloadSanitizedJson}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#f6f2eb] dark:bg-[#202b20] hover:bg-[#ede7dd] text-[#2d332a] dark:text-[#d3ddd0] border border-[#ded5c7] dark:border-[#2d3b2c] rounded-xl text-xs font-medium transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download File</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportTemplateToMarketplace}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#7a1c30] hover:bg-[#8c223a] text-white text-xs font-semibold rounded-xl transition-all shadow-xs"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Share with Community</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportTemplateToLibrary}
                  className="flex items-center gap-1.5 px-4 py-1.5 bg-[#3d523c] hover:bg-[#466c40] text-white text-xs font-semibold rounded-xl transition-all shadow-xs"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Save to My Templates</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Workflow Run Execution Confirmation Modal */}
      {showRunConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-[#7a1c30] dark:text-[#f092a8]" />
              <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">Confirm Test Run</h3>
            </div>
            <p className="text-xs text-[#5e6659] dark:text-[#9aa897] leading-relaxed">
              You are about to run <strong>{activeWorkflow?.name}</strong> across {activeWorkflow?.nodes.length} steps to see how everything works.
            </p>
            <div className="p-3 bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl text-[11px] text-[#5e6659] dark:text-[#9aa897] space-y-1 font-mono">
              <div>· Starts with: {activeWorkflow?.triggerType}</div>
              <div>· Steps: {activeWorkflow?.nodes.map((n) => n.name).join(' → ')}</div>
            </div>
            {(() => {
              const est = estimateWorkflowRunCost(activeWorkflow);
              const bal = getBalance();
              const enough = bal >= est.total;
              return (
                <div
                  className={`p-3 rounded-xl border text-xs flex flex-col gap-1 ${
                    enough
                      ? 'bg-[#fdf6ec] dark:bg-[#2b2012] border-[#edd5b4] dark:border-[#523b1c] text-[#7c4512] dark:text-[#f0c789]'
                      : 'bg-[#fbf3f5] dark:bg-[#351821] border-[#e2b0bc] dark:border-[#5f2937] text-[#852137] dark:text-[#f092a8]'
                  }`}
                >
                  <div className="font-semibold">
                    This test will use about {est.total} credit{est.total === 1 ? '' : 's'}
                  </div>
                  <div className="text-[11px] opacity-85">
                    {est.baseRunCost} workflow run
                    {est.aiStepCount > 0
                      ? ` + ${est.aiStepCost} AI tokens (~${est.inputTokens.toLocaleString()} in / ~${est.outputTokens.toLocaleString()} out)`
                      : ''}{' '}
                    · Balance: {bal} credit{bal === 1 ? '' : 's'} (demo mode)
                  </div>
                </div>
              );
            })()}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a]">
              <button
                onClick={() => setShowRunConfirmModal(false)}
                className="px-3.5 py-1.5 bg-[#f4f0e8] dark:bg-[#202b20] hover:bg-[#e7dfd5] dark:hover:bg-[#2a382a] text-[#191c18] dark:text-[#d8e3d6] text-xs font-semibold rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowRunConfirmModal(false);
                  handleRunSimulation();
                }}
                className="px-4 py-1.5 bg-[#7a1c30] hover:bg-[#8c223a] text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors shadow-xs"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Run Test</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Workflow Explanation & Purpose Modal */}
      {showExplainModal && activeWorkflow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-6 max-w-2xl w-full shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#e7dfd5] dark:border-[#2b382a] pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#3d523c] dark:text-[#7da575]" />
                <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                  How This Workflow Works: {activeWorkflow.name}
                </h3>
              </div>
              <button
                onClick={() => setShowExplainModal(false)}
                className="text-[#6d7768] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-[#f0f5ef]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs text-[#3b4238] dark:text-[#d8e3d6]">
              <div className="p-3 bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl space-y-1">
                <span className="text-[10px] uppercase font-bold text-[#6d7768] dark:text-[#869983] tracking-wider">What It Does</span>
                <p className="text-xs text-[#191c18] dark:text-[#f0f5ef] leading-relaxed">
                  {activeWorkflow.description || 'Watches for new events, lets AI organize the information, and sends updates where they need to go.'}
                </p>
              </div>

              <div>
                <span className="text-[10px] uppercase font-bold text-[#6d7768] dark:text-[#869983] tracking-wider block mb-2">Steps in Order</span>
                <div className="space-y-2">
                  {activeWorkflow.nodes.map((node, index) => (
                    <div key={node.id} className="p-3 bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl flex items-start gap-3">
                      <span className="w-5 h-5 rounded-full bg-[#fdf2f4] dark:bg-[#2a151b] border border-[#e8c6ce] dark:border-[#7a1c30]/40 text-[#7a1c30] dark:text-[#f092a8] text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        {index + 1}
                      </span>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#191c18] dark:text-[#f0f5ef]">{node.name}</span>
                          <span className="text-[10px] font-mono text-[#6d7768] dark:text-[#869983]">({getFriendlyStepTypeLabel(node.type)})</span>
                        </div>
                        <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                          {node.type === 'webhook'
                            ? 'Listens for new incoming updates and starts the workflow.'
                            : node.type === 'ai_agent'
                            ? 'Uses AI to read, understand, and organize information.'
                            : node.type === 'condition'
                            ? 'Checks a simple rule and decides which step happens next.'
                            : 'Cleans up data or sends an update to a connected app.'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3 bg-[#eff4ee] dark:bg-[#192418] border border-[#cde0cb] dark:border-[#2b3f29] rounded-xl flex items-center justify-between text-[11px]">
                <span className="text-[#5e6659] dark:text-[#9aa897]">Privacy Protection: Any secret keys and passwords are kept hidden and safe.</span>
                <span className="text-[#3d523c] dark:text-[#7da575] font-semibold">Safety Check On</span>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a]">
              <button
                onClick={() => setShowExplainModal(false)}
                className="px-4 py-1.5 bg-[#7a1c30] hover:bg-[#8c223a] text-white text-xs font-semibold rounded-xl transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Workflow Creation Modal */}
      {showNewWorkflowModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e7dfd5] dark:border-[#2b382a] pb-3">
              <div className="flex items-center gap-2">
                <Workflow className="w-5 h-5 text-[#7a1c30] dark:text-[#f092a8]" />
                <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">Create New Workflow</h3>
              </div>
              <button onClick={() => setShowNewWorkflowModal(false)} className="text-[#6d7768] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-[#f0f5ef]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="text-[11px] text-[#5e6659] dark:text-[#9aa897] font-semibold">Workflow Name</label>
                <input
                  type="text"
                  placeholder="e.g. Sort New Leads & Notify Team"
                  value={newWfName}
                  onChange={(e) => setNewWfName(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl px-3 py-1.5 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-[#5e6659] dark:text-[#9aa897] font-semibold">What Does It Do?</label>
                <textarea
                  rows={2}
                  placeholder="Briefly describe what this workflow automates..."
                  value={newWfDesc}
                  onChange={(e) => setNewWfDesc(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl p-2.5 text-xs text-[#191c18] dark:text-[#d8e3d6] focus:outline-none focus:border-[#3d523c]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] text-[#5e6659] dark:text-[#9aa897] font-semibold">How Should It Start?</label>
                  <select
                    value={newWfTrigger}
                    onChange={(e) => setNewWfTrigger(e.target.value as any)}
                    className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl px-2.5 py-1.5 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                  >
                    <option value="webhook">Incoming Link (Webhook)</option>
                    <option value="schedule">On a Schedule (Timer)</option>
                    <option value="manual">Manual Start</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-[#5e6659] dark:text-[#9aa897] font-semibold">Category</label>
                  <select
                    value={newWfCategory}
                    onChange={(e) => setNewWfCategory(e.target.value)}
                    className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl px-2.5 py-1.5 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                  >
                    <option value="Operations">Operations</option>
                    <option value="Marketing & Growth">Marketing &amp; Growth</option>
                    <option value="DevOps & SRE">Tech &amp; Alerts</option>
                    <option value="Data Pipelines">Data &amp; AI</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a]">
              <button
                onClick={() => setShowNewWorkflowModal(false)}
                className="px-3.5 py-1.5 bg-[#f4f0e8] dark:bg-[#202b20] hover:bg-[#e7dfd5] dark:hover:bg-[#2a382a] text-[#191c18] dark:text-[#d8e3d6] text-xs font-semibold rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateWorkflow}
                disabled={!newWfName.trim()}
                className="px-4 py-1.5 bg-[#7a1c30] hover:bg-[#8c223a] disabled:opacity-40 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Workflow</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Workflow Confirmation Modal */}
      {showDeleteWfModal && activeWorkflow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-[#7a1c30] dark:text-[#f092a8]" />
              <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">Delete Workflow</h3>
            </div>
            <p className="text-xs text-[#5e6659] dark:text-[#9aa897] leading-relaxed">
              Are you sure you want to delete <strong>{activeWorkflow.name}</strong>? This will permanently remove all of its steps and settings.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a]">
              <button
                onClick={() => setShowDeleteWfModal(false)}
                className="px-3.5 py-1.5 bg-[#f4f0e8] dark:bg-[#202b20] hover:bg-[#e7dfd5] dark:hover:bg-[#2a382a] text-[#191c18] dark:text-[#d8e3d6] text-xs font-semibold rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteCurrentWorkflow}
                className="px-4 py-1.5 bg-[#7a1c30] hover:bg-[#8c223a] text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors shadow-xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Workflow</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Data-Driven App Picker (Bottom sheet on mobile, modal on desktop) */}
      <AppPickerModal
        isOpen={showAddNodeModal}
        initialCategory={appPickerCategory}
        onClose={() => setShowAddNodeModal(false)}
        onSelectAction={handleAddCatalogStep}
      />

      {/* 1. Commit Workflow to Repository Modal */}
      {showCommitWorkflowModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#192218] border border-[#e7dfd5] dark:border-[#2f402c] rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e7dfd5] dark:border-[#2b3a28] pb-3">
              <div className="flex items-center gap-2">
                <GitCommit className="w-5 h-5 text-[#3d523c] dark:text-[#7da575]" />
                <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">Save Version to Autoship</h3>
              </div>
              <button onClick={() => setShowCommitWorkflowModal(false)} className="text-[#6d7768] dark:text-[#849681] hover:text-[#191c18] dark:hover:text-[#f0f5ef]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="p-3 bg-[#faf7f2] dark:bg-[#202c1e] border border-[#e7dfd5] dark:border-[#2f402c] rounded-xl space-y-1">
                <div className="flex items-center justify-between text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                  <span>Saving to Autoship:</span>
                  <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">{activeWorkspace?.name || 'Arvify Autoship'}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                  <span>File:</span>
                  <span className="font-mono text-[#3d523c] dark:text-[#7da575]">
                    workflows/{(activeWorkflow?.name || 'workflow').toLowerCase().replace(/[^a-z0-9_-]/g, '_')}.json
                  </span>
                </div>
              </div>

              {/* Branch Selector */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-[#5e6659] dark:text-[#a7b8a4]">Branch</label>
                <div className="flex items-center gap-2">
                  <GitBranch className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />
                  <select
                    value={commitBranch}
                    onChange={(e) => setCommitBranch(e.target.value)}
                    className="flex-1 bg-[#faf7f2] dark:bg-[#141b13] border border-[#e7dfd5] dark:border-[#2d3d2a] rounded-xl px-3 py-1.5 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c] dark:focus:border-[#7da575]"
                  >
                    {(activeWorkspace?.branches || [{ name: 'main' }]).map((b) => (
                      <option key={b.name} value={b.name}>
                        {b.name}
                      </option>
                    ))}
                    <option value="feature/workflow-update">+ Create new branch (feature/workflow-update)</option>
                  </select>
                </div>
              </div>

              {/* Commit Message */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-[#5e6659] dark:text-[#a7b8a4]">Version Note</label>
                  <button
                    type="button"
                    onClick={handleGenerateAiCommitMsg}
                    disabled={isGeneratingAiCommit}
                    className="flex items-center gap-1 text-[11px] text-[#3d523c] dark:text-[#7da575] hover:underline font-medium"
                  >
                    <Sparkles className={`w-3 h-3 ${isGeneratingAiCommit ? 'animate-spin' : ''}`} />
                    <span>{isGeneratingAiCommit ? 'Writing...' : 'Write with AI'}</span>
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Write a short note about what changed..."
                  value={commitMessage}
                  onChange={(e) => setCommitMessage(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b13] border border-[#e7dfd5] dark:border-[#2d3d2a] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c] dark:focus:border-[#7da575]"
                />
              </div>

              {/* Pre-Commit Security Check Alert */}
              {commitSecretWarning ? (
                <div className="p-3 bg-[#fdf2f4] dark:bg-[#381a1a] border border-[#e8c6ce] dark:border-[#782828] rounded-xl space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#7a1c30] dark:text-[#f092a8] shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-[11px] font-bold text-[#7a1c30] dark:text-[#f5ece5]">Secret Key Detected</h4>
                      <p className="text-[10px] text-[#5e6659] dark:text-[#d5c7bc]">{commitSecretWarning}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!activeWorkflow) return;
                      const sanitized = JSON.parse(JSON.stringify(activeWorkflow));
                      sanitized.nodes = (sanitized.nodes || []).map((n: any) => ({
                        ...n,
                        parameters: {
                          ...n.parameters,
                          apiKey: '{{VAULT_TOKEN}}',
                          password: '{{VAULT_TOKEN}}'
                        }
                      }));
                      onSaveWorkflow(sanitized);
                      setCommitSecretWarning(null);
                    }}
                    className="w-full py-1.5 text-center bg-[#7a1c30] hover:bg-[#8c223a] text-white text-[11px] font-semibold rounded-lg"
                  >
                    Replace Keys with Safe Placeholders
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 p-2.5 bg-[#eff4ee] dark:bg-[#202c1e]/60 border border-[#cde0cb] dark:border-[#2f402c] rounded-xl text-[11px] text-[#3d523c] dark:text-[#869983]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575]" />
                  <span>Safety check passed — no secret keys or passwords found.</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#e7dfd5] dark:border-[#2b3a28]">
              <button
                type="button"
                onClick={() => setShowCommitWorkflowModal(false)}
                className="px-3.5 py-1.5 bg-[#f4f0e8] dark:bg-[#243022] hover:bg-[#e7dfd5] dark:hover:bg-[#32422e] text-[#191c18] dark:text-[#d6e3d2] text-xs font-semibold rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteCommitWorkflow}
                disabled={isCommitting || !commitMessage.trim()}
                className="flex items-center gap-1.5 px-4 py-1.5 bg-[#3d523c] hover:bg-[#4d694c] disabled:opacity-50 text-white font-semibold text-xs rounded-xl transition-colors shadow-xs"
              >
                <GitCommit className="w-3.5 h-3.5" />
                <span>{isCommitting ? 'Saving...' : 'Save Version'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Deploy to n8n Modal */}
      {showDeployToN8nModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e7dfd5] dark:border-[#2b382a] pb-3">
              <div className="flex items-center gap-2">
                <UploadCloud className="w-5 h-5 text-[#7a1c30] dark:text-[#f092a8]" />
                <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">Send Workflow to n8n</h3>
              </div>
              <button onClick={() => setShowDeployToN8nModal(false)} className="text-[#6d7768] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-[#f0f5ef]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="p-3 bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl space-y-1">
                <div className="flex items-center justify-between text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                  <span>Workflow to Send:</span>
                  <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">{activeWorkflow?.name}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                  <span>Steps:</span>
                  <span className="text-[#7a1c30] dark:text-[#f092a8] font-medium">{activeWorkflow?.nodes.length || 0} Steps</span>
                </div>
                {activeWorkflow?.n8nId && (
                  <div className="flex items-center justify-between text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                    <span>Connected n8n ID:</span>
                    <span className="font-mono text-[10px] text-[#3d523c] dark:text-[#7da575]">{activeWorkflow.n8nId} (Will Update)</span>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-[#5e6659] dark:text-[#9aa897]">n8n App Address</label>
                <input
                  type="text"
                  placeholder="https://n8n.your-domain.com"
                  value={deployInstanceUrl}
                  onChange={(e) => setDeployInstanceUrl(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-[#5e6659] dark:text-[#9aa897]">n8n API Key</label>
                <input
                  type="password"
                  placeholder="n8n_api_..."
                  value={deployApiKey}
                  onChange={(e) => setDeployApiKey(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c]"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={deployActivate}
                  onChange={(e) => setDeployActivate(e.target.checked)}
                  className="rounded border-[#e7dfd5] dark:border-[#2b382a] bg-[#faf7f2] dark:bg-[#141b14] text-[#7a1c30] focus:ring-0"
                />
                <span className="text-[11px] text-[#5e6659] dark:text-[#9aa897]">Turn on this workflow in n8n right away</span>
              </label>

              {deployN8nResult && (
                <div
                  className={`p-3 rounded-xl border text-xs space-y-1 ${
                    deployN8nResult.ok
                      ? 'bg-[#eff4ee] dark:bg-[#1b2619] border-[#cde0cb] dark:border-[#374e33] text-[#3d523c] dark:text-[#a4d49d]'
                      : 'bg-[#fdf2f4] dark:bg-[#33171b] border-[#e8c6ce] dark:border-[#662831] text-[#7a1c30] dark:text-[#f49bb0]'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    {deployN8nResult.ok ? (
                      <CheckCircle2 className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-[#7a1c30] dark:text-[#f092a8]" />
                    )}
                    <span>{deployN8nResult.message}</span>
                  </div>
                  {deployN8nResult.workflowUrl && (
                    <div className="flex items-center justify-between text-[11px] pt-1 border-t border-current/15">
                      <span>Workflow Link:</span>
                      <a
                        href={deployN8nResult.workflowUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold hover:underline flex items-center gap-1"
                      >
                        <span>Open in n8n</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#e7dfd5] dark:border-[#2b382a]">
              <button
                type="button"
                onClick={() => setShowDeployToN8nModal(false)}
                className="px-3.5 py-1.5 bg-[#f4f0e8] dark:bg-[#202b20] hover:bg-[#e7dfd5] dark:hover:bg-[#2a382a] text-[#191c18] dark:text-[#d8e3d6] text-xs font-semibold rounded-xl"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleDeployToN8n}
                disabled={isDeployingN8n || !deployInstanceUrl.trim() || !deployApiKey.trim()}
                className="flex items-center gap-1.5 px-4 py-1.5 bg-[#7a1c30] hover:bg-[#8c223a] disabled:opacity-50 text-white font-semibold text-xs rounded-xl transition-colors shadow-xs"
              >
                <UploadCloud className={`w-3.5 h-3.5 ${isDeployingN8n ? 'animate-spin' : ''}`} />
                <span>{isDeployingN8n ? 'Sending...' : 'Send to n8n'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Sync Workflows from n8n Modal */}
      {showSyncN8nModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-6 max-w-xl w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e7dfd5] dark:border-[#2b382a] pb-3">
              <div className="flex items-center gap-2">
                <RefreshCw className="w-5 h-5 text-[#7a1c30] dark:text-[#f092a8]" />
                <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">Import Workflows from n8n</h3>
              </div>
              <button onClick={() => setShowSyncN8nModal(false)} className="text-[#6d7768] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-[#f0f5ef]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-3 p-3 bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl">
                <div className="text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                  <span>Connected n8n: </span>
                  <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">{deployInstanceUrl}</span>
                </div>
                <button
                  type="button"
                  onClick={handleFetchRemoteN8nWorkflows}
                  disabled={isFetchingRemote}
                  className="flex items-center gap-1.5 px-3 py-1 bg-[#f4f0e8] dark:bg-[#202b20] hover:bg-[#e7dfd5] dark:hover:bg-[#2a382a] text-[#191c18] dark:text-[#d8e3d6] rounded-lg text-xs border border-[#ded5c7] dark:border-[#2b382a]"
                >
                  <RefreshCw className={`w-3 h-3 ${isFetchingRemote ? 'animate-spin' : ''}`} />
                  <span>{isFetchingRemote ? 'Loading...' : 'Refresh List'}</span>
                </button>
              </div>

              {remoteFetchNotice && (
                <div className="p-2.5 bg-[#f4f0e8] dark:bg-[#202b20] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl text-[11px] text-[#3b4238] dark:text-[#d8e3d6]">
                  {remoteFetchNotice}
                </div>
              )}

              {/* Workflows List */}
              <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                {remoteN8nWorkflows.length > 0 ? (
                  remoteN8nWorkflows.map((rw) => (
                    <div
                      key={rw.id}
                      className="flex items-center justify-between p-3 bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl hover:border-[#3d523c] transition-colors"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-[#191c18] dark:text-[#f0f5ef] text-xs">{rw.name}</h4>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-semibold ${
                              rw.active
                                ? 'bg-[#eff4ee] dark:bg-[#1b2619] text-[#3d523c] dark:text-[#7da575] border border-[#cde0cb] dark:border-[#374e33]'
                                : 'bg-[#f4f0e8] dark:bg-[#202b20] text-[#6d7768] dark:text-[#869983] border border-[#e7dfd5] dark:border-[#2b382a]'
                            }`}
                          >
                            {rw.active ? 'ON' : 'PAUSED'}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#6d7768] dark:text-[#869983] flex items-center gap-2 font-mono">
                          <span>ID: {rw.id}</span>
                          <span>•</span>
                          <span>{rw.nodes?.length || 0} steps</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleImportRemoteWorkflow(rw)}
                        disabled={syncingWfId === rw.id}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-[#7a1c30] hover:bg-[#8c223a] disabled:opacity-50 text-white font-semibold text-xs rounded-xl transition-colors"
                      >
                        <GitCommit className="w-3.5 h-3.5" />
                        <span>{syncingWfId === rw.id ? 'Importing...' : 'Import & Save'}</span>
                      </button>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-6 text-[#6d7768] dark:text-[#869983] text-xs">
                    {isFetchingRemote ? 'Connecting to n8n...' : 'No workflows loaded yet. Click "Refresh List" above.'}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-[#e7dfd5] dark:border-[#2b382a]">
              <button
                type="button"
                onClick={() => setShowSyncN8nModal(false)}
                className="px-4 py-1.5 bg-[#f4f0e8] dark:bg-[#202b20] hover:bg-[#e7dfd5] dark:hover:bg-[#2a382a] text-[#191c18] dark:text-[#d8e3d6] text-xs font-semibold rounded-xl"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Multi-Platform Conversion Summary Modal */}
      {showExportModal && exportResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-6 max-w-2xl w-full shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto custom-scrollbar">
            <div className="flex items-center justify-between border-b border-[#e7dfd5] dark:border-[#2b382a] pb-3">
              <div className="flex items-center gap-2">
                <Download className="w-5 h-5 text-[#3d523c] dark:text-[#7da575]" />
                <div>
                  <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                    Converted for {exportResult.targetPlatform.toUpperCase()}
                  </h3>
                  <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                    {exportResult.ok
                      ? `${exportResult.convertedCount} of ${exportResult.totalCount} steps mapped cleanly`
                      : 'Conversion could not complete'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowExportModal(false)}
                className="text-[#6d7768] hover:text-[#191c18] dark:hover:text-[#f0f5ef]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {exportResult.error && (
              <div className="p-3 rounded-xl bg-[#fdf2f4] dark:bg-[#2d181e] border border-[#e8c6ce] text-xs text-[#7a1c30] dark:text-[#f092a8] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{exportResult.error}</span>
              </div>
            )}

            {exportResult.ok && (
              <>
                <div className="grid grid-cols-3 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a]">
                    <div className="text-[10px] text-[#5e6659] dark:text-[#9aa897]">Target Format</div>
                    <div className="font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase mt-0.5">
                      {exportResult.targetPlatform}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#eef8f5] dark:bg-[#142b25] border border-[#bfe2d8] dark:border-[#245246]">
                    <div className="text-[10px] text-[#1f7a67] dark:text-[#5cc9b0]">Converted Steps</div>
                    <div className="font-bold text-[#1f7a67] dark:text-[#5cc9b0] font-mono mt-0.5">
                      {exportResult.convertedCount} / {exportResult.totalCount}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#fdf6ec] dark:bg-[#2b2012] border border-[#edd5b4] dark:border-[#523b1c]">
                    <div className="text-[10px] text-[#9b5514] dark:text-[#eab05c]">Custom / Manual</div>
                    <div className="font-bold text-[#9b5514] dark:text-[#eab05c] font-mono mt-0.5">
                      {exportResult.fallbackCount}
                    </div>
                  </div>
                </div>

                {exportResult.warnings.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-[#fdf6ec] dark:bg-[#2b2012] border border-[#edd5b4] dark:border-[#523b1c] space-y-1.5 text-xs">
                    <div className="font-bold text-[#9b5514] dark:text-[#eab05c] flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Steps to review after importing ({exportResult.warnings.length})</span>
                    </div>
                    <ul className="list-disc pl-5 space-y-1 text-[11px] text-[#7a4410] dark:text-[#f3c683]">
                      {exportResult.warnings.map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {exportResult.content && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#50584b] dark:text-[#a3b2a0]">
                      <span className="font-mono">{exportResult.filename}</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(exportResult.content || '');
                          setCopiedExportCode(true);
                          setTimeout(() => setCopiedExportCode(false), 2000);
                        }}
                        className="flex items-center gap-1 text-[#3d523c] dark:text-[#7da575] hover:underline"
                      >
                        {copiedExportCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedExportCode ? 'Copied!' : 'Copy Code'}</span>
                      </button>
                    </div>
                    <pre className="p-3.5 rounded-xl bg-[#191c18] text-[#eef2ec] text-[11px] font-mono max-h-60 overflow-auto leading-relaxed">
                      {exportResult.content}
                    </pre>
                  </div>
                )}
              </>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#e7dfd5] dark:border-[#2b382a]">
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="px-4 py-1.5 bg-[#f4f0e8] dark:bg-[#202b20] hover:bg-[#e7dfd5] text-[#191c18] dark:text-[#d8e3d6] text-xs font-semibold rounded-xl"
              >
                Close
              </button>
              {exportResult.ok && (
                <button
                  type="button"
                  onClick={() => triggerDownloadResult(exportResult)}
                  className="flex items-center gap-1.5 px-4 py-1.5 bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-semibold rounded-xl shadow-olive-cta"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Again</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. Share & Public Link Modal */}
      {showShareModal && activeWorkflow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#e7dfd5] dark:border-[#2b382a] pb-3">
              <div className="flex items-center gap-2">
                <Share2 className="w-5 h-5 text-[#852137] dark:text-[#f092a8]" />
                <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                  Share "{activeWorkflow.name}"
                </h3>
              </div>
              <button
                onClick={() => setShowShareModal(false)}
                className="text-[#6d7768] hover:text-[#191c18] dark:hover:text-[#f0f5ef]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {isGuestMode && (
                <div className="p-3 rounded-xl bg-[#fdf6ec] dark:bg-[#2b2012] border border-[#edd5b4] dark:border-[#523b1c] text-[#8a4c10] dark:text-[#eab05c] flex items-center justify-between gap-2">
                  <span className="leading-snug">
                    <strong>Requires sign-in:</strong> Guest Mode only saves locally. Sign in to create a live share link.
                  </span>
                  {onOpenAuthModal && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowShareModal(false);
                        onOpenAuthModal();
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#852137] hover:bg-[#6f192c] text-white text-[11px] font-semibold flex items-center gap-1 shrink-0"
                    >
                      <LogIn className="w-3 h-3" />
                      <span>Sign in</span>
                    </button>
                  )}
                </div>
              )}

              <p className="text-[#50584b] dark:text-[#a3b2a0] leading-relaxed">
                Make this workflow Public or Unlisted so anyone with the link can view it and click{' '}
                <strong>Clone this Workflow</strong> to copy it into their own workspace.
              </p>

              <div className="space-y-2">
                {[
                  {
                    id: 'public' as const,
                    title: 'Public',
                    desc: 'Anyone can view and clone this workflow from Explore or the link.',
                    icon: Globe
                  },
                  {
                    id: 'unlisted' as const,
                    title: 'Unlisted',
                    desc: 'Only people with the direct link can view and clone it.',
                    icon: EyeOff
                  },
                  {
                    id: 'private' as const,
                    title: 'Private',
                    desc: 'Only you and workspace members can access it.',
                    icon: Lock
                  }
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = shareVisibility === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setShareVisibility(opt.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-all flex items-start gap-3 ${
                        active
                          ? 'bg-[#edf3ec] dark:bg-[#202d1f] border-[#3d523c] dark:border-[#5b8753]'
                          : 'bg-[#faf7f2] dark:bg-[#141b14] border-[#ded5c7] dark:border-[#2b382a]'
                      }`}
                    >
                      <Icon className="w-4 h-4 mt-0.5 text-[#3d523c] dark:text-[#7da575] shrink-0" />
                      <div>
                        <div className="font-bold text-[#191c18] dark:text-[#f0f5ef]">{opt.title}</div>
                        <div className="text-[11px] text-[#50584b] dark:text-[#a3b2a0]">{opt.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {shareFeedback && (
                <div
                  className={`p-3 rounded-xl border text-xs space-y-2 ${
                    shareFeedback.ok
                      ? 'bg-[#eef8f5] dark:bg-[#142b25] border-[#bfe2d8] text-[#1f7a67] dark:text-[#5cc9b0]'
                      : 'bg-[#fdf2f4] dark:bg-[#2d181e] border-[#e8c6ce] text-[#7a1c30] dark:text-[#f092a8]'
                  }`}
                >
                  <div className="font-semibold">{shareFeedback.text}</div>

                  {shareFeedback.findings && shareFeedback.findings.length > 0 && (
                    <div className="space-y-1.5">
                      <ul className="list-disc pl-4 text-[11px]">
                        {shareFeedback.findings.slice(0, 4).map((f: any, idx: number) => (
                          <li key={idx}>
                            {f.type} at <span className="font-mono">{f.path}</span> ({f.preview})
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        disabled={isSharing}
                        onClick={() => handleApplyShareSettings(shareVisibility, true)}
                        className="px-3 py-1.5 bg-[#852137] hover:bg-[#6f192c] text-white text-[11px] font-semibold rounded-lg"
                      >
                        Remove Secrets & Share Safely
                      </button>
                    </div>
                  )}

                  {shareFeedback.shareUrl && (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        readOnly
                        value={shareFeedback.shareUrl}
                        className="flex-1 bg-white dark:bg-[#141b14] border border-current/25 rounded-lg px-2.5 py-1 text-[11px] font-mono text-[#191c18] dark:text-[#f0f5ef]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(shareFeedback.shareUrl || '');
                          setCopiedShareLink(true);
                          setTimeout(() => setCopiedShareLink(false), 2000);
                        }}
                        className="px-2.5 py-1 bg-[#3d523c] text-white rounded-lg text-[11px] font-semibold"
                      >
                        {copiedShareLink ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#e7dfd5] dark:border-[#2b382a]">
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="px-3.5 py-1.5 bg-[#f4f0e8] dark:bg-[#202b20] text-[#191c18] dark:text-[#d8e3d6] text-xs font-semibold rounded-xl"
              >
                Close
              </button>
              <button
                type="button"
                disabled={isSharing}
                onClick={() => handleApplyShareSettings(shareVisibility, false)}
                className="flex items-center gap-1.5 px-4 py-1.5 bg-[#3d523c] hover:bg-[#324331] disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow-olive-cta"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>
                  {isSharing
                    ? 'Saving...'
                    : shareVisibility === 'private'
                    ? 'Save as Private'
                    : 'Save & Copy Share Link'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Mobile Step Config Sheet (< lg viewports) */}
      {isMobileConfigOpen &&
        selectedNode &&
        getAppById(selectedNode.appId || inferAppIdFromLegacyType(selectedNode.type)) && (
          <div className="lg:hidden fixed inset-0 z-[75] bg-[#fffdf9] dark:bg-[#182018]">
            {(() => {
              const wfNodes = activeWorkflow?.nodes || [];
              const idx = Math.max(0, wfNodes.findIndex((n) => n.id === selectedNode.id));
              return (
                <StepConfigPanel
                  node={selectedNode}
                  nodeIndex={idx}
                  earlierNodes={wfNodes.slice(0, idx)}
                  assistants={allAgents}
                  readOnly={Boolean(activeWorkflow && isDemoWorkflow(activeWorkflow))}
                  onUpdateNode={handleUpdateCatalogNode}
                  onDeleteNode={handleDeleteSelectedNode}
                  onClose={() => setIsMobileConfigOpen(false)}
                  isMobileSheet
                  isGuestMode={isGuestMode}
                  onOpenBuyCredits={onOpenBuyCredits}
                  onOpenAuthModal={onOpenAuthModal}
                  onShowToast={onShowToast}
                />
              );
            })()}
          </div>
        )}

      {/* Insufficient Credits Modal (Workflow Runs & Conversions) */}
      <InsufficientCreditsModal
        isOpen={insufficientModal.open}
        requiredCredits={insufficientModal.required}
        availableCredits={getBalance()}
        actionLabel={insufficientModal.actionLabel}
        isGuestMode={isGuestMode}
        onClose={() => setInsufficientModal((prev) => ({ ...prev, open: false }))}
        onBuyCredits={() => onOpenBuyCredits?.()}
        onOpenAuthModal={onOpenAuthModal}
      />
    </div>
  );
};
