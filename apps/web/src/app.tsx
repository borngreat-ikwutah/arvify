import React, { useState, useEffect } from 'react';
import { collection, doc, query, where, limit, onSnapshot } from 'firebase/firestore';
import { db, testFirestoreConnection } from './shared/platform/firebase';
import { AuthProvider, useAuth } from './features/auth/AuthContext';
import { AuthModal } from './features/auth/AuthModal';
import {
  bootstrapInitialUserData,
  persistWorkspace,
  fetchRepositorySubcollections,
  persistWorkflow,
  removeWorkflow,
  persistExecutionRun,
  persistVaultSecret,
  removeVaultSecret,
  persistVaultMetadata,
  persistVaultAuditLog,
  persistWorkflowDoc,
  persistAiAgent,
  removeAiAgent,
  persistAiConversation,
  removeAiConversation,
  persistKnowledgeDoc,
  removeKnowledgeDoc,
  fetchWorkspaceKnowledgeDocs,
  fetchMemberWorkspaces,
  listPendingInvitesForEmail,
  acceptInvite,
  shareWorkflowWithScan,
  fetchPublicWorkflow,
  fetchPublicWorkspace,
  fetchPublicExploreItems,
  upsertWorkspacePresence,
  removeWorkspacePresence,
  subscribeWorkspacePresence,
  logWorkspaceActivity,
  subscribeWorkspaceActivity,
  subscribeWorkspaceWorkflows,
  subscribeWorkspaceAgents,
  subscribeSharedWorkspaceDoc
} from './shared/platform/firestoreData';
import { STARTER_KNOWLEDGE_DOCS } from './features/knowledge/knowledgeChunker';
import { generateHash, commitChanges, generateInitialsAvatar } from './features/repository/versionControl';

import { Sidebar } from './shared/layout/Sidebar';
import { Header } from './shared/layout/Header';
import { RightContextPanel } from './shared/layout/RightContextPanel';
import { CommandPaletteModal } from './shared/layout/CommandPaletteModal';
import {
  ShortcutGuidePopup,
  getShortcutGuideForSection,
  ContextualShortcutGuide
} from './shared/layout/ShortcutGuidePopup';
import { DevMatrixAICopilot } from './features/ai/DevMatrixAICopilot';
import { GuidedTour } from './features/onboarding/GuidedTour';
import {
  ARVIFY_ONBOARDING_TOUR_STEPS,
  HAS_SEEN_TOUR_STORAGE_KEY
} from './features/onboarding/guidedTourSteps';

// Section Views
import { AutomationDashboard } from './features/dashboard/AutomationDashboard';
import { ActivityCentre } from './features/activity/ActivityCentre';
import { AutomationStudio } from './features/automation/AutomationStudio';
import { AIAgentBuilder } from './features/agents/AIAgentBuilder';
import { SavedLibraryView } from './features/library/SavedLibraryView';
import { IntegrationsHub } from './features/automation/IntegrationsHub';
import { ExecutionMonitor } from './features/automation/ExecutionMonitor';
import { DevMatrixAIAssistant } from './features/ai/DevMatrixAIAssistant';
import { KnowledgeBase } from './features/knowledge/KnowledgeBase';
import { RepositoryView } from './features/repository/RepositoryView';
import { AutomationTemplateLibrary } from './features/templates/AutomationTemplateLibrary';
import { AutomationExploreView } from './features/explore/AutomationExploreView';
import { DeveloperVault } from './features/vault/DeveloperVault';
import { CreditsWalletPage } from './features/credits/CreditsWalletPage';
import { BuyCreditsModal } from './features/credits/BuyCreditsModal';
import {
  ensureDailyRefill,
  ensureWelcomeBonus,
  getBalance,
  setActiveCreditsUser,
  subscribeCredits
} from './features/credits/creditsService';

import {
  EXAMPLE_WORKSPACES,
  EXAMPLE_WORKFLOWS,
  EXAMPLE_AGENTS
} from './shared/data/examples';

import {
  ProjectWorkspace,
  WebhookEndpoint,
  VaultSecret,
  VaultAuditLog,
  VaultMetadata,
  N8nWorkflow,
  WorkflowDocumentation,
  ActivityEvent,
  AIAgent,
  ExecutionRun,
  AiConversation,
  AutomationTemplate,
  KnowledgeDocument,
  WorkspaceInvite,
  WorkspacePresence,
  WorkspaceActivityItem,
  WorkspaceVisibility
} from './shared/types/index';
import { RefreshCw, LogIn, Copy, Globe, EyeOff, X, Workflow as WorkflowIcon, Loader2 } from 'lucide-react';
import { findVaultGeminiKey } from './features/vault/aiKeyHelper';
import {
  UNOPENED_PROJECTS_KEY,
  UNOPENED_WORKFLOWS_KEY,
  UNOPENED_AGENTS_KEY,
  HIDE_EXAMPLE_PROJECTS_KEY,
  HIDE_EXAMPLE_WORKFLOWS_KEY,
  HIDE_EXAMPLE_AGENTS_KEY,
  HIDE_EXAMPLE_RUNS_KEY,
  HIDE_EXAMPLE_ACTIVITY_KEY,
  HIDE_EXAMPLE_TEMPLATES_KEY,
  isDemoWorkspace,
  isDemoWorkflow,
  isDemoAgent,
  isDemoExecutionRun,
  isDemoVaultSecret,
  readStoredIdList,
  writeStoredIdList,
  readStoredBoolean,
  writeStoredBoolean,
  readStoredTemplates,
  writeStoredTemplates
} from './shared/workItems';

function DevMatrixApp() {
  const { firebaseUser, userProfile, loading: authLoading, logout } = useAuth();

  // Navigation State (Default to Automation-First Dashboard)
  const [activeSection, setActiveSection] = useState<string>('dashboard');
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isGuestBannerDismissed, setIsGuestBannerDismissed] = useState(false);
  const [isGuestSaveModalOpen, setIsGuestSaveModalOpen] = useState(false);

  // Layout states: Three-zone application layout (LangSmith / LangGraph inspired)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(false);
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);
  const [paletteState, setPaletteState] = useState<{
    open: boolean;
    view: 'palette' | 'shortcuts' | 'create_project' | 'create_workflow' | 'create_agent';
  }>({ open: false, view: 'palette' });
  const [chordPrefix, setChordPrefix] = useState<'c' | 'g' | null>(null);
  const [showShortcutTips, setShowShortcutTips] = useState<boolean>(() => {
    try {
      return localStorage.getItem('arvify_hide_shortcut_guides') !== 'true';
    } catch {
      return true;
    }
  });
  const [activeShortcutGuide, setActiveShortcutGuide] = useState<ContextualShortcutGuide | null>(null);
  const seenShortcutContextsRef = React.useRef<Set<string>>(new Set());
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [tourStepIndex, setTourStepIndex] = useState(0);

  // Firestore-Backed Real-Time States (strictly user-created "Your Work"; starts empty)
  const [workspaces, setWorkspaces] = useState<ProjectWorkspace[]>([]);
  const [activeWorkspace, setActiveWorkspace] = useState<ProjectWorkspace | undefined>(undefined);
  const [workflows, setWorkflows] = useState<N8nWorkflow[]>([]);
  const [vaultSecrets, setVaultSecrets] = useState<VaultSecret[]>([]);
  const [vaultMetadata, setVaultMetadata] = useState<VaultMetadata | null>(null);

  // AI & Ecosystem States
  const [agents, setAgents] = useState<AIAgent[]>([]);
  const [executionRuns, setExecutionRuns] = useState<ExecutionRun[]>([]);
  const [conversations, setConversations] = useState<AiConversation[]>([]);
  const [userKnowledgeDocs, setUserKnowledgeDocs] = useState<KnowledgeDocument[]>([]);
  const [sharedRepoKnowledgeDocs, setSharedRepoKnowledgeDocs] = useState<KnowledgeDocument[]>([]);
  const [pendingInvites, setPendingInvites] = useState<WorkspaceInvite[]>([]);
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string>('');
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const [customTemplates, setCustomTemplates] = useState<AutomationTemplate[]>(() => readStoredTemplates());
  const [workspacePresence, setWorkspacePresence] = useState<WorkspacePresence[]>([]);
  const [workspaceActivity, setWorkspaceActivity] = useState<WorkspaceActivityItem[]>([]);
  const [sharedWorkflowPreview, setSharedWorkflowPreview] = useState<N8nWorkflow | null>(null);
  const [publicExploreWorkflows, setPublicExploreWorkflows] = useState<N8nWorkflow[]>([]);
  const [publicExploreWorkspaces, setPublicExploreWorkspaces] = useState<ProjectWorkspace[]>([]);

  const knowledgeDocs: KnowledgeDocument[] = React.useMemo(() => {
    const merged = new Map<string, KnowledgeDocument>();
    for (const d of STARTER_KNOWLEDGE_DOCS) merged.set(d.id, d);
    for (const d of sharedRepoKnowledgeDocs) merged.set(d.id, d);
    for (const d of userKnowledgeDocs) merged.set(d.id, d);
    return Array.from(merged.values());
  }, [userKnowledgeDocs, sharedRepoKnowledgeDocs]);

  // Local/Session States (strictly user-created events & logs)
  const [webhooks] = useState<WebhookEndpoint[]>([]);
  const [auditLogs, setAuditLogs] = useState<VaultAuditLog[]>([]);
  const [activityEvents, setActivityEvents] = useState<ActivityEvent[]>([]);

  // Vault Master Lock State (lifted so unlocked AI keys work across tabs without re-entering)
  const vaultMasterKeyRef = React.useRef<CryptoKey | null>(null);
  const [isVaultUnlocked, setIsVaultUnlocked] = useState(false);
  const [vaultDecryptedCache, setVaultDecryptedCache] = useState<Record<string, string>>({});
  const [serverHasGeminiKey, setServerHasGeminiKey] = useState<boolean | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [dataSyncStatus, setDataSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'offline'>('idle');
  const [creditBalance, setCreditBalance] = useState<number>(0);
  const [isBuyCreditsModalOpen, setIsBuyCreditsModalOpen] = useState<boolean>(false);

  // Independent "Your Work" vs "Examples" state (New highlights + collapse toggles)
  const [unopenedProjectIds, setUnopenedProjectIds] = useState<string[]>(() =>
    readStoredIdList(UNOPENED_PROJECTS_KEY)
  );
  const [unopenedWorkflowIds, setUnopenedWorkflowIds] = useState<string[]>(() =>
    readStoredIdList(UNOPENED_WORKFLOWS_KEY)
  );
  const [unopenedAgentIds, setUnopenedAgentIds] = useState<string[]>(() =>
    readStoredIdList(UNOPENED_AGENTS_KEY)
  );
  const [hideExampleProjects, setHideExampleProjects] = useState<boolean>(() =>
    readStoredBoolean(HIDE_EXAMPLE_PROJECTS_KEY, false)
  );
  const [hideExampleWorkflows, setHideExampleWorkflows] = useState<boolean>(() =>
    readStoredBoolean(HIDE_EXAMPLE_WORKFLOWS_KEY, false)
  );
  const [hideExampleAgents, setHideExampleAgents] = useState<boolean>(() =>
    readStoredBoolean(HIDE_EXAMPLE_AGENTS_KEY, false)
  );
  const [hideExampleRuns, setHideExampleRuns] = useState<boolean>(() =>
    readStoredBoolean(HIDE_EXAMPLE_RUNS_KEY, false)
  );
  const [hideExampleActivity, setHideExampleActivity] = useState<boolean>(() =>
    readStoredBoolean(HIDE_EXAMPLE_ACTIVITY_KEY, false)
  );
  const [hideExampleTemplates, setHideExampleTemplates] = useState<boolean>(() =>
    readStoredBoolean(HIDE_EXAMPLE_TEMPLATES_KEY, false)
  );

  const markProjectUnopened = (id: string) => {
    setUnopenedProjectIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [id, ...prev];
      writeStoredIdList(UNOPENED_PROJECTS_KEY, next);
      return next;
    });
  };

  const markProjectOpened = (id: string) => {
    setUnopenedProjectIds((prev) => {
      if (!prev.includes(id)) return prev;
      const next = prev.filter((item) => item !== id);
      writeStoredIdList(UNOPENED_PROJECTS_KEY, next);
      return next;
    });
  };

  const markWorkflowUnopened = (id: string) => {
    setUnopenedWorkflowIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [id, ...prev];
      writeStoredIdList(UNOPENED_WORKFLOWS_KEY, next);
      return next;
    });
  };

  const markWorkflowOpened = (id: string) => {
    setUnopenedWorkflowIds((prev) => {
      if (!prev.includes(id)) return prev;
      const next = prev.filter((item) => item !== id);
      writeStoredIdList(UNOPENED_WORKFLOWS_KEY, next);
      return next;
    });
  };

  const markAgentUnopened = (id: string) => {
    setUnopenedAgentIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [id, ...prev];
      writeStoredIdList(UNOPENED_AGENTS_KEY, next);
      return next;
    });
  };

  const markAgentOpened = (id: string) => {
    setUnopenedAgentIds((prev) => {
      if (!prev.includes(id)) return prev;
      const next = prev.filter((item) => item !== id);
      writeStoredIdList(UNOPENED_AGENTS_KEY, next);
      return next;
    });
  };

  const toggleHideExampleProjects = () => {
    setHideExampleProjects((prev) => {
      const next = !prev;
      writeStoredBoolean(HIDE_EXAMPLE_PROJECTS_KEY, next);
      return next;
    });
  };

  const toggleHideExampleWorkflows = () => {
    setHideExampleWorkflows((prev) => {
      const next = !prev;
      writeStoredBoolean(HIDE_EXAMPLE_WORKFLOWS_KEY, next);
      return next;
    });
  };

  const toggleHideExampleAgents = () => {
    setHideExampleAgents((prev) => {
      const next = !prev;
      writeStoredBoolean(HIDE_EXAMPLE_AGENTS_KEY, next);
      return next;
    });
  };

  const toggleHideExampleRuns = () => {
    setHideExampleRuns((prev) => {
      const next = !prev;
      writeStoredBoolean(HIDE_EXAMPLE_RUNS_KEY, next);
      return next;
    });
  };

  const toggleHideExampleActivity = () => {
    setHideExampleActivity((prev) => {
      const next = !prev;
      writeStoredBoolean(HIDE_EXAMPLE_ACTIVITY_KEY, next);
      return next;
    });
  };

  const toggleHideExampleTemplates = () => {
    setHideExampleTemplates((prev) => {
      const next = !prev;
      writeStoredBoolean(HIDE_EXAMPLE_TEMPLATES_KEY, next);
      return next;
    });
  };

  const isGuestMode = !firebaseUser;
  const { vaultGeminiKey, hasLockedVaultGeminiKey } = React.useMemo(
    () => findVaultGeminiKey(vaultSecrets, vaultDecryptedCache),
    [vaultSecrets, vaultDecryptedCache]
  );

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const addActivity = (section: any, action: string, title: string) => {
    const newEvt: ActivityEvent = {
      id: `act_${Date.now()}`,
      section,
      action,
      title,
      actor: userProfile?.username || 'You',
      timestamp: 'just now',
      isDemo: false
    };
    setActivityEvents((prev) => [newEvt, ...prev]);
  };

  // Global keyboard shortcuts & browser-safe quick-create hotkeys
  useEffect(() => {
    let chordTimeoutId: number | undefined;

    const resetChord = () => {
      setChordPrefix(null);
      if (chordTimeoutId) {
        window.clearTimeout(chordTimeoutId);
        chordTimeoutId = undefined;
      }
    };

    const isEditableElement = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName.toLowerCase();
      return (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target.isContentEditable
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isAuthModalOpen || isTourOpen) return;

      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      // Modifier shortcuts work anywhere
      if (mod && key === 'k') {
        e.preventDefault();
        resetChord();
        setPaletteState((prev) =>
          prev.open && prev.view === 'palette'
            ? { open: false, view: 'palette' }
            : { open: true, view: 'palette' }
        );
        return;
      }

      if (mod && key === 'j') {
        e.preventDefault();
        resetChord();
        setIsCopilotOpen((prev) => !prev);
        return;
      }

      if (mod && key === '/') {
        e.preventDefault();
        resetChord();
        setPaletteState((prev) =>
          prev.open && prev.view === 'shortcuts'
            ? { open: false, view: 'shortcuts' }
            : { open: true, view: 'shortcuts' }
        );
        return;
      }

      if (mod && key === 'b' && !e.altKey && !e.shiftKey) {
        e.preventDefault();
        resetChord();
        if (window.innerWidth < 1024) {
          setIsMobileSidebarOpen((prev) => !prev);
        } else {
          setIsSidebarCollapsed((prev) => !prev);
        }
        return;
      }

      // Safe Ctrl/Cmd + Alt shortcuts for New Project, New Workflow, New AI Assistant, etc.
      if (mod && e.altKey) {
        if (key === 'p' || key === 'r') {
          e.preventDefault();
          resetChord();
          setPaletteState({ open: true, view: 'create_project' });
          return;
        }
        if (key === 'w') {
          e.preventDefault();
          resetChord();
          setPaletteState({ open: true, view: 'create_workflow' });
          return;
        }
        if (key === 'a') {
          e.preventDefault();
          resetChord();
          setPaletteState({ open: true, view: 'create_agent' });
          return;
        }
        if (key === 's') {
          e.preventDefault();
          resetChord();
          setActiveSection('vault');
          showToast('Opened Secret Keys');
          return;
        }
        if (key === 't') {
          e.preventDefault();
          resetChord();
          setActiveSection('templates');
          return;
        }
        if (key === 'd') {
          e.preventDefault();
          resetChord();
          setDarkMode((prev) => {
            const next = !prev;
            localStorage.setItem('devmatrix_theme', next ? 'dark' : 'light');
            return next;
          });
          return;
        }
      }

      // Single-key & two-key chords only when not typing in an input/editor and palette is closed
      if (mod || e.altKey || isEditableElement(e.target) || paletteState.open) return;

      if (e.key === '?') {
        e.preventDefault();
        resetChord();
        setPaletteState({ open: true, view: 'shortcuts' });
        return;
      }

      if (chordPrefix === 'c') {
        e.preventDefault();
        resetChord();
        if (key === 'p' || key === 'r') setPaletteState({ open: true, view: 'create_project' });
        else if (key === 'w') setPaletteState({ open: true, view: 'create_workflow' });
        else if (key === 'a') setPaletteState({ open: true, view: 'create_agent' });
        else if (key === 's') setActiveSection('vault');
        return;
      }

      if (chordPrefix === 'g') {
        e.preventDefault();
        resetChord();
        if (key === 'd') setActiveSection('dashboard');
        else if (key === 'p' || key === 'r') setActiveSection(key === 'p' ? 'projects' : 'executions');
        else if (key === 'w') setActiveSection('automation');
        else if (key === 'a') setActiveSection('agents');
        else if (key === 't') setActiveSection('templates');
        else if (key === 'v') setActiveSection('vault');
        return;
      }

      if (!e.shiftKey && (key === 'c' || key === 'g')) {
        setChordPrefix(key);
        chordTimeoutId = window.setTimeout(() => setChordPrefix(null), 1600);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (chordTimeoutId) window.clearTimeout(chordTimeoutId);
    };
  }, [isAuthModalOpen, isTourOpen, paletteState.open, chordPrefix]);

  // 1. Initial Connection Test & Public Share URL / Community Explore Hydration (accessible without sign-in)
  useEffect(() => {
    testFirestoreConnection();

    const params = new URLSearchParams(window.location.search);
    const sharedWfId = params.get('workflow');
    const sharedWsId = params.get('workspace');

    if (sharedWfId) {
      const localMatch = EXAMPLE_WORKFLOWS.find((w) => w.id === sharedWfId);
      if (localMatch) {
        setSharedWorkflowPreview(localMatch);
        setSelectedWorkflowId(localMatch.id);
      } else {
        fetchPublicWorkflow(sharedWfId).then((wf) => {
          if (wf) {
            setSharedWorkflowPreview(wf);
            setSelectedWorkflowId(wf.id);
          } else {
            showToast('Shared workflow link is private or unavailable.');
          }
        });
      }
    }

    if (sharedWsId) {
      const localWs = EXAMPLE_WORKSPACES.find((w) => w.id === sharedWsId);
      if (localWs) {
        setActiveWorkspace(localWs);
        setActiveSection('projects');
      } else {
        fetchPublicWorkspace(sharedWsId).then((res) => {
          if (res?.workspace) {
            setActiveWorkspace(res.workspace);
            setActiveSection('projects');
          } else {
            showToast('Shared autoship link is private or unavailable.');
          }
        });
      }
    }

    fetchPublicExploreItems().then(({ workflows: pubWfs, workspaces: pubWss }) => {
      if (pubWfs.length > 0) setPublicExploreWorkflows(pubWfs);
      if (pubWss.length > 0) setPublicExploreWorkspaces(pubWss);
    });

    fetch('/api/integrations/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.platforms?.gemini) {
          setServerHasGeminiKey(data.platforms.gemini.status === 'connected');
        }
      })
      .catch(() => {});
  }, []);

  // Auto-start interactive Guided Tour on first visit
  useEffect(() => {
    if (authLoading) return;
    try {
      const hasSeen = localStorage.getItem(HAS_SEEN_TOUR_STORAGE_KEY);
      if (!hasSeen) {
        const timer = window.setTimeout(() => {
          setTourStepIndex(0);
          setIsTourOpen(true);
        }, 420);
        return () => window.clearTimeout(timer);
      }
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [authLoading]);

  const handleStartTour = () => {
    setTourStepIndex(0);
    setIsTourOpen(true);
  };

  // Contextual shortcut pop-up guides for relatable moments/screens
  useEffect(() => {
    if (!showShortcutTips || authLoading || isTourOpen || isAuthModalOpen || paletteState.open) {
      if (isTourOpen || isAuthModalOpen || paletteState.open) {
        setActiveShortcutGuide(null);
      }
      return;
    }

    const guide = getShortcutGuideForSection(activeSection);
    if (seenShortcutContextsRef.current.has(guide.contextKey)) {
      return;
    }

    const timer = window.setTimeout(() => {
      seenShortcutContextsRef.current.add(guide.contextKey);
      setActiveShortcutGuide(guide);
    }, 550);

    return () => window.clearTimeout(timer);
  }, [activeSection, showShortcutTips, authLoading, isTourOpen, isAuthModalOpen, paletteState.open]);

  const handleToggleShortcutTips = () => {
    setShowShortcutTips((prev) => {
      const next = !prev;
      try {
        if (next) {
          localStorage.removeItem('arvify_hide_shortcut_guides');
          seenShortcutContextsRef.current.clear();
          const guide = getShortcutGuideForSection(activeSection);
          seenShortcutContextsRef.current.add(guide.contextKey);
          setActiveShortcutGuide(guide);
          showToast('Shortcut pop-up tips enabled');
        } else {
          localStorage.setItem('arvify_hide_shortcut_guides', 'true');
          setActiveShortcutGuide(null);
          showToast('Shortcut pop-up tips hidden');
        }
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  // Ensure mobile sidebar drawer stays closed during tour steps
  useEffect(() => {
    if (!isTourOpen) return;
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setIsMobileSidebarOpen(false);
    }
  }, [isTourOpen, tourStepIndex]);

  const handleCloseTour = (completed: boolean) => {
    setIsTourOpen(false);
    setIsMobileSidebarOpen(false);
    try {
      localStorage.setItem(HAS_SEEN_TOUR_STORAGE_KEY, 'true');
    } catch {
      // Ignore storage errors in restricted environments
    }
    if (completed) {
      showToast('Guided tour completed — enjoy building in Arvify!');
    }
  };

  // Keep credits ledger synced with the signed-in user (grants 50 bonus credits once per user)
  useEffect(() => {
    const uid = firebaseUser?.uid ?? null;
    setActiveCreditsUser(uid);
    if (uid) {
      const granted = ensureWelcomeBonus(uid);
      const refilled = ensureDailyRefill(uid);
      if (granted) {
        showToast('Welcome! +50 free credits added to your ledger (demo mode)');
      } else if (refilled) {
        showToast(`Daily refill: +${refilled.amount} free credits restored (demo mode)`);
      }
    }
    setCreditBalance(getBalance(uid));

    return subscribeCredits(() => {
      setCreditBalance(getBalance(firebaseUser?.uid ?? null));
    });
  }, [firebaseUser?.uid]);

  // 2. Real-time Firestore Listeners on Authenticated User
  useEffect(() => {
    if (!firebaseUser) {
      setDataSyncStatus('idle');
      vaultMasterKeyRef.current = null;
      setVaultDecryptedCache({});
      setIsVaultUnlocked(false);
      return;
    }

    setDataSyncStatus('syncing');

    if (userProfile) {
      bootstrapInitialUserData(userProfile);
    }

    // A. Listen to User Workspaces & hydrate Git subcollections (blobs, commits, branches, PRs)
    const qWorkspaces = query(collection(db, 'workspaces'), where('ownerId', '==', firebaseUser.uid));
    const unsubWorkspaces = onSnapshot(
      qWorkspaces,
      (snap) => {
        const loadedWs = snap.docs
          .map((docSnap) => ({ ...(docSnap.data() as ProjectWorkspace), isDemo: false }))
          .filter((w) => !isDemoWorkspace(w));
        setWorkspaces((prev) => {
          const byId = new Map<string, ProjectWorkspace>();
          loadedWs.forEach((w) => byId.set(w.id, w));
          prev
            .filter((w) => !isDemoWorkspace(w) && w.ownerId && w.ownerId !== firebaseUser.uid)
            .forEach((w) => {
              if (!byId.has(w.id)) byId.set(w.id, w);
            });
          return Array.from(byId.values());
        });
        setActiveWorkspace((prev) => {
          const found = loadedWs.find((w) => w.id === prev?.id);
          if (found) return found;
          if (prev && isDemoWorkspace(prev)) return prev;
          return loadedWs[0];
        });

        if (loadedWs.length > 0) {
          Promise.all(loadedWs.map((ws) => fetchRepositorySubcollections(ws)))
            .then((hydratedList) => {
              setWorkspaces((prev) => {
                const byId = new Map<string, ProjectWorkspace>();
                hydratedList.forEach((w) => byId.set(w.id, w));
                prev
                  .filter((w) => !isDemoWorkspace(w) && w.ownerId && w.ownerId !== firebaseUser.uid)
                  .forEach((w) => {
                    if (!byId.has(w.id)) byId.set(w.id, w);
                  });
                return Array.from(byId.values());
              });
              setActiveWorkspace((curr) => {
                const match = hydratedList.find((w) => w.id === curr?.id);
                if (match) return match;
                if (curr && isDemoWorkspace(curr)) return curr;
                return hydratedList[0];
              });
            })
            .catch((hydrationErr) => {
              console.warn('Subcollection hydration warning:', hydrationErr);
            });
        }
        setDataSyncStatus('synced');
      },
      (err) => {
        console.error('Workspaces snapshot error:', err);
        setDataSyncStatus('offline');
      }
    );

    // A2. Hydrate shared workspaces where user is a collaborator + pending email invites
    fetchMemberWorkspaces(firebaseUser.uid)
      .then((sharedList) => {
        if (sharedList.length > 0) {
          setWorkspaces((prev) => {
            const byId = new Map<string, ProjectWorkspace>();
            prev.forEach((w) => byId.set(w.id, w));
            sharedList.forEach((w) => byId.set(w.id, w));
            return Array.from(byId.values());
          });
        }
      })
      .catch(() => {});

    if (firebaseUser.email) {
      listPendingInvitesForEmail(firebaseUser.email)
        .then((invites) => setPendingInvites(invites))
        .catch(() => {});
    } else {
      setPendingInvites([]);
    }

    // C. Listen to Automation Workflows
    const qWorkflows = query(collection(db, 'workflows'), where('ownerId', '==', firebaseUser.uid));
    const unsubWorkflows = onSnapshot(
      qWorkflows,
      (snap) => {
        const loadedWf = snap.docs
          .map((docSnap) => ({ ...(docSnap.data() as N8nWorkflow), isDemo: false }))
          .filter((w) => !isDemoWorkflow(w));
        setWorkflows(loadedWf);
      },
      (err) => console.error('Workflows snapshot error:', err)
    );

    // D. Listen to User-Isolated Zero-Knowledge Vault Secrets
    const vaultRef = collection(db, 'users', firebaseUser.uid, 'vault_secrets');
    const unsubVault = onSnapshot(
      vaultRef,
      (snap) => {
        const loadedSec = snap.docs
          .map((docSnap) => ({
            ...(docSnap.data() as VaultSecret),
            isDemo: false
          }))
          .filter((s) => !isDemoVaultSecret(s));
        setVaultSecrets(loadedSec);
      },
      (err) => console.error('Vault snapshot error:', err)
    );

    // E. Listen to User Vault Canary / Metadata
    const unsubMeta = onSnapshot(
      doc(db, 'users', firebaseUser.uid, 'vault_metadata', 'canary'),
      (docSnap) => {
        if (docSnap.exists()) {
          setVaultMetadata(docSnap.data() as VaultMetadata);
        } else {
          setVaultMetadata(null);
        }
      },
      (err) => console.error('Vault metadata listener error:', err)
    );

    // F. Listen to Vault Security Audit Logs
    const auditRef = query(collection(db, 'users', firebaseUser.uid, 'vault_audit_logs'), limit(50));
    const unsubAudit = onSnapshot(
      auditRef,
      (snap) => {
        const loadedLogs = snap.docs.map((docSnap) => docSnap.data() as VaultAuditLog);
        loadedLogs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        setAuditLogs(loadedLogs);
      },
      (err) => console.error('Vault audit logs listener error:', err)
    );

    // G. Listen to User-Isolated Autonomous AI Agents
    const agentsRef = collection(db, 'users', firebaseUser.uid, 'ai_agents');
    const unsubAgents = onSnapshot(
      agentsRef,
      (snap) => {
        const loadedAgents = snap.docs
          .map((docSnap) => ({
            ...(docSnap.data() as AIAgent),
            isDemo: false
          }))
          .filter((a) => !isDemoAgent(a));
        setAgents(loadedAgents);
      },
      (err) => console.error('AI Agents snapshot error:', err)
    );

    // H. Listen to Execution Runs Telemetry
    const runsRef = collection(db, 'users', firebaseUser.uid, 'execution_runs');
    const unsubRuns = onSnapshot(
      runsRef,
      (snap) => {
        const loadedRuns = snap.docs
          .map((docSnap) => ({
            ...(docSnap.data() as ExecutionRun),
            isDemo: false
          }))
          .filter((r) => !isDemoExecutionRun(r));
        loadedRuns.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
        setExecutionRuns(loadedRuns);
      },
      (err) => console.error('Execution runs snapshot error:', err)
    );

    // I. Listen to AI Assistant Conversations
    const convRef = collection(db, 'users', firebaseUser.uid, 'ai_conversations');
    const unsubConv = onSnapshot(
      convRef,
      (snap) => {
        const loadedConv = snap.docs.map((docSnap) => docSnap.data() as AiConversation);
        loadedConv.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
        setConversations(loadedConv);
      },
      (err) => console.error('AI conversations snapshot error:', err)
    );

    // J. Listen to User-Isolated Knowledge Base Docs (Global & Repo-linked)
    const kbRef = query(
      collection(db, 'users', firebaseUser.uid, 'knowledge_docs'),
      where('ownerId', '==', firebaseUser.uid)
    );
    const unsubKnowledge = onSnapshot(
      kbRef,
      (snap) => {
        const loadedKb = snap.docs.map((docSnap) => docSnap.data() as KnowledgeDocument);
        loadedKb.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
        setUserKnowledgeDocs(loadedKb);
      },
      (err) => console.error('Knowledge Base snapshot error:', err)
    );

    return () => {
      unsubWorkspaces();
      unsubWorkflows();
      unsubVault();
      unsubMeta();
      unsubAudit();
      unsubAgents();
      unsubRuns();
      unsubConv();
      unsubKnowledge();
    };
  }, [firebaseUser, userProfile]);

  // Hydrate shared repository knowledge docs & live real-time collab listeners when active workspace changes
  useEffect(() => {
    if (!firebaseUser || !activeWorkspace?.id) {
      setWorkspacePresence([]);
      setWorkspaceActivity([]);
      return;
    }

    if (isDemoWorkspace(activeWorkspace)) {
      return;
    }

    fetchWorkspaceKnowledgeDocs(activeWorkspace.id)
      .then((docsList) => setSharedRepoKnowledgeDocs(docsList))
      .catch(() => {});

    const unsubSharedWs = subscribeSharedWorkspaceDoc(activeWorkspace.id, (updatedWs) => {
      setWorkspaces((prev) => {
        const exists = prev.some((w) => w.id === updatedWs.id);
        return exists ? prev.map((w) => (w.id === updatedWs.id ? updatedWs : w)) : [updatedWs, ...prev];
      });
      setActiveWorkspace((curr) => (curr?.id === updatedWs.id ? updatedWs : curr));
    });

    const unsubWsWorkflows = subscribeWorkspaceWorkflows(activeWorkspace.id, (sharedWfs) => {
      if (sharedWfs.length === 0) return;
      setWorkflows((prev) => {
        const byId = new Map<string, N8nWorkflow>();
        prev.forEach((w) => byId.set(w.id, w));
        sharedWfs.forEach((w) => byId.set(w.id, w));
        return Array.from(byId.values());
      });
    });

    const unsubWsAgents = subscribeWorkspaceAgents(activeWorkspace.id, (sharedAgents) => {
      if (sharedAgents.length === 0) return;
      setAgents((prev) => {
        const byId = new Map<string, AIAgent>();
        prev.forEach((a) => byId.set(a.id, a));
        sharedAgents.forEach((a) => byId.set(a.id, a));
        return Array.from(byId.values());
      });
    });

    const unsubPresence = subscribeWorkspacePresence(activeWorkspace.id, setWorkspacePresence);
    const unsubActivity = subscribeWorkspaceActivity(activeWorkspace.id, setWorkspaceActivity);

    return () => {
      unsubSharedWs();
      unsubWsWorkflows();
      unsubWsAgents();
      unsubPresence();
      unsubActivity();
    };
  }, [firebaseUser, activeWorkspace?.id]);

  // Real-time presence heartbeat while viewing/editing an authenticated workspace
  useEffect(() => {
    if (!firebaseUser || !activeWorkspace?.id || isDemoWorkspace(activeWorkspace)) return;

    const currentWf = [...workflows, ...EXAMPLE_WORKFLOWS].find((w) => w.id === selectedWorkflowId) || workflows[0];
    const sendPresence = () => {
      upsertWorkspacePresence(activeWorkspace.id, {
        uid: firebaseUser.uid,
        displayName: userProfile?.name || firebaseUser.displayName || firebaseUser.email || 'Collaborator',
        avatar: userProfile?.avatar,
        workflowId: currentWf?.id,
        workflowName: currentWf?.name,
        mode: activeSection === 'automation' ? 'editing' : 'viewing',
        lastActiveAt: new Date().toISOString()
      });
    };

    sendPresence();
    const intervalId = window.setInterval(sendPresence, 45_000);
    return () => {
      window.clearInterval(intervalId);
      removeWorkspacePresence(activeWorkspace.id, firebaseUser.uid);
    };
  }, [firebaseUser, activeWorkspace?.id, activeSection, selectedWorkflowId, userProfile?.name]);

  const handleSelectWorkspace = (ws: ProjectWorkspace) => {
    setActiveWorkspace(ws);
    if (firebaseUser && !isDemoWorkspace(ws)) {
      fetchRepositorySubcollections(ws)
        .then((hydrated) => {
          setWorkspaces((prev) => prev.map((w) => (w.id === hydrated.id ? hydrated : w)));
          setActiveWorkspace((curr) => (curr?.id === hydrated.id ? hydrated : curr));
        })
        .catch((err) => console.warn('Workspace subcollection refresh warning:', err));
    }
  };

  // Firestore-backed Handlers
  const handleSaveWorkspace = async (ws: ProjectWorkspace) => {
    if (isDemoWorkspace(ws)) {
      return;
    }
    const isNewUserProject = !workspaces.some((w) => w.id === ws.id);
    const normalizedWs: ProjectWorkspace = { ...ws, isDemo: false };

    setWorkspaces((prev) => {
      const idx = prev.findIndex((w) => w.id === normalizedWs.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = normalizedWs;
        return copy;
      }
      return [normalizedWs, ...prev];
    });
    setActiveWorkspace(normalizedWs);
    if (isNewUserProject) {
      markProjectUnopened(normalizedWs.id);
    }

    if (firebaseUser) {
      await persistWorkspace(normalizedWs, firebaseUser.uid);
    }
    addActivity('workspace', 'persisted', `Saved autoship "${normalizedWs.name}"`);
    showToast(`Autoship "${normalizedWs.name}" saved`);
  };

  const handleForkProject = async (sourceWs: ProjectWorkspace) => {
    const forked: ProjectWorkspace = {
      ...sourceWs,
      id: `ws_fork_${Date.now()}`,
      name: `${sourceWs.name} (Fork)`,
      slug: `${sourceWs.slug || 'repo'}-fork`,
      ownerId: firebaseUser?.uid || 'usr_dev_01',
      ownerName: userProfile?.name || 'Alex Rivera',
      visibility: 'private',
      isPublic: false,
      isDemo: false,
      license: sourceWs.license || 'MIT',
      starsCount: 1,
      forksCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    await handleSaveWorkspace(forked);
    setActiveWorkspace(forked);
    setActiveSection('projects');
    showToast(`Forked "${sourceWs.name}" into your autoships!`);
  };

  const handleAcceptUserInvite = async (invite: WorkspaceInvite) => {
    if (!firebaseUser || !invite.workspaceId) return;
    await acceptInvite(invite.workspaceId, invite.id, {
      uid: firebaseUser.uid,
      displayName: userProfile?.name || firebaseUser.displayName || firebaseUser.email || 'Collaborator',
      email: firebaseUser.email || invite.email
    });
    setPendingInvites((prev) => prev.filter((i) => i.id !== invite.id));
    const sharedList = await fetchMemberWorkspaces(firebaseUser.uid);
    if (sharedList.length > 0) {
      setWorkspaces((prev) => {
        const byId = new Map<string, ProjectWorkspace>();
        prev.forEach((w) => byId.set(w.id, w));
        sharedList.forEach((w) => byId.set(w.id, w));
        return Array.from(byId.values());
      });
    }
    showToast(`Joined workspace as ${invite.role}`);
  };

  const recordCollabActivity = (
    action: WorkspaceActivityItem['action'],
    targetName: string,
    details?: string,
    targetWorkspaceId?: string
  ) => {
    const wsId = targetWorkspaceId || activeWorkspace?.id;
    if (!firebaseUser || !wsId || EXAMPLE_WORKSPACES.some((e) => e.id === wsId)) return;
    logWorkspaceActivity(wsId, {
      actorId: firebaseUser.uid,
      actorName: userProfile?.name || firebaseUser.displayName || firebaseUser.email || 'Team Member',
      actorAvatar: userProfile?.avatar,
      action,
      targetName,
      details
    });
  };

  const handleCloneWorkflow = async (sourceWf: N8nWorkflow, targetWsIdOverride?: string) => {
    const targetWsId = targetWsIdOverride || (activeWorkspace && !isDemoWorkspace(activeWorkspace) ? activeWorkspace.id : 'personal');
    const clonedId = `wf_clone_${Date.now()}`;
    const clonedWf: N8nWorkflow = {
      ...JSON.parse(JSON.stringify(sourceWf)),
      id: clonedId,
      workspaceId: targetWsId,
      name: `${sourceWf.name} (Copy)`,
      ownerId: firebaseUser?.uid || 'usr_dev_01',
      ownerName: userProfile?.name || 'Alex Rivera',
      visibility: 'private',
      isPublic: false,
      clonedFromId: sourceWf.id,
      clonedFromName: sourceWf.name,
      executionsCount: 0,
      source: 'user',
      isDemo: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await handleSaveWorkflow(clonedWf);
    setSelectedWorkflowId(clonedId);
    setSharedWorkflowPreview(null);
    setActiveSection('automation');
    recordCollabActivity('workflow_cloned', clonedWf.name, `Cloned from "${sourceWf.name}"`, targetWsId);
    showToast(`Copied "${sourceWf.name}" into Your Work!`);
  };

  const handleShareWorkflow = async (
    wf: N8nWorkflow,
    visibility: WorkspaceVisibility,
    autoRedact = false
  ): Promise<{ ok: boolean; shareUrl?: string; findings?: any[]; error?: string }> => {
    const shareUrl = `${window.location.origin}/?workflow=${encodeURIComponent(wf.id)}`;

    if (!firebaseUser) {
      if (!isDemoWorkflow(wf)) {
        const updatedLocal: N8nWorkflow = {
          ...wf,
          visibility,
          isPublic: visibility === 'public',
          updatedAt: new Date().toISOString()
        };
        setWorkflows((prev) => prev.map((item) => (item.id === wf.id ? updatedLocal : item)));
      }
      if (visibility !== 'private') {
        navigator.clipboard?.writeText(shareUrl);
        showToast('Share link copied (Guest mode)!');
      } else {
        showToast('Workflow set to Private.');
      }
      return { ok: true, shareUrl: visibility === 'private' ? undefined : shareUrl };
    }

    const res = await shareWorkflowWithScan(wf, visibility, autoRedact);
    if (!res.ok || !res.workflow) {
      return { ok: false, error: res.error, findings: res.findings };
    }

    setWorkflows((prev) =>
      prev.some((item) => item.id === res.workflow!.id)
        ? prev.map((item) => (item.id === res.workflow!.id ? res.workflow! : item))
        : [res.workflow!, ...prev]
    );

    if (visibility !== 'private') {
      navigator.clipboard?.writeText(shareUrl);
      recordCollabActivity('workflow_shared', res.workflow.name, `Visibility set to ${visibility}`, res.workflow.workspaceId);
      showToast('Share link ready and copied!');
    } else {
      recordCollabActivity('visibility_changed', res.workflow.name, 'Set workflow to Private', res.workflow.workspaceId);
      showToast('Workflow is now Private.');
    }

    return { ok: true, shareUrl: visibility === 'private' ? undefined : shareUrl };
  };

  const handleDuplicateTemplate = async (tpl: AutomationTemplate, targetWsId: string) => {
    const blueprint = tpl.workflowBlueprint || {};
    const newWorkflowId = `wf_tpl_${Date.now()}`;
    const mappedNodes = (blueprint.nodes || tpl.workflowStructure.nodes || []).map((n: any, idx: number) => ({
      id: n.id || `node_${idx + 1}`,
      name: n.name,
      type: n.type || 'ai_agent',
      x: typeof n.x === 'number' ? n.x : 80 + (idx % 4) * 270,
      y: typeof n.y === 'number' ? n.y : 140 + Math.floor(idx / 4) * 165,
      status: 'ready' as const,
      parameters: n.parameters || {},
      outputPreview: n.outputPreview || { status: 'template_ready' }
    }));

    const existingConns = Array.isArray(blueprint.connections)
      ? JSON.parse(JSON.stringify(blueprint.connections))
      : [];
    const mappedConnections =
      existingConns.length > 0
        ? existingConns
        : mappedNodes.slice(0, -1).map((n: any, idx: number) => ({
            fromNodeId: n.id,
            toNodeId: mappedNodes[idx + 1].id
          }));

    const newWf: N8nWorkflow = {
      id: newWorkflowId,
      workspaceId: targetWsId,
      name: blueprint.name || tpl.title,
      description: tpl.description,
      active: true,
      triggerType: (blueprint.triggerType as any) || tpl.workflowStructure.triggerType || 'webhook',
      category: tpl.category,
      tags: ['template', tpl.category.toLowerCase().replace(/\s+/g, '-')],
      executionsCount: 0,
      source: 'user',
      isDemo: false,
      sourcePlatform: 'arvify',
      visibility: 'private',
      isPublic: false,
      clonedFromId: tpl.id,
      clonedFromName: tpl.title,
      connections: mappedConnections,
      nodes: mappedNodes,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await handleSaveWorkflow(newWf);
    setSelectedWorkflowId(newWorkflowId);
    setActiveSection('automation');
    recordCollabActivity('workflow_cloned', newWf.name, `Cloned from template "${tpl.title}"`, targetWsId);
    showToast(`Cloned "${tpl.title}" into ${activeWorkspace?.name || 'Your Work'}!`);
  };

  const handleDeleteWorkspace = async (wsId: string) => {
    const filtered = workspaces.filter((w) => w.id !== wsId);
    setWorkspaces(filtered);
    setActiveWorkspace((curr) => (curr?.id === wsId ? filtered[0] : curr));
    showToast('Autoship deleted');
  };

  const handleSaveVaultSecret = async (secret: VaultSecret) => {
    const normalizedSecret: VaultSecret = isDemoVaultSecret(secret)
      ? secret
      : { ...secret, isDemo: false };

    setVaultSecrets((prev) => {
      const idx = prev.findIndex((s) => s.id === normalizedSecret.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = normalizedSecret;
        return copy;
      }
      return [normalizedSecret, ...prev];
    });

    if (firebaseUser) {
      await persistVaultSecret(normalizedSecret, firebaseUser.uid);
    }
    addActivity('vault', 'encrypted', `Saved secret key "${normalizedSecret.name}"`);
    showToast(`Key "${normalizedSecret.name}" encrypted & saved`);
  };

  const handleDeleteVaultSecret = async (id: string) => {
    setVaultSecrets((prev) => prev.filter((s) => s.id !== id));
    if (firebaseUser) {
      await removeVaultSecret(id, firebaseUser.uid);
    }
    showToast('secret purged from vault');
  };

  const handleInitializeVault = async (metadata: VaultMetadata, initialSecret?: VaultSecret) => {
    setVaultMetadata(metadata);
    if (firebaseUser) {
      await persistVaultMetadata(metadata, firebaseUser.uid);
      if (initialSecret) {
        await persistVaultSecret(initialSecret, firebaseUser.uid);
      }
    }
    showToast('master vault security canary initialized');
  };

  const handleAddAuditLog = async (log: VaultAuditLog) => {
    setAuditLogs((prev) => [log, ...prev]);
    if (firebaseUser) {
      await persistVaultAuditLog(log, firebaseUser.uid);
    }
  };

  const handleRestoreBackup = async (restoredSecrets: VaultSecret[]) => {
    setVaultSecrets(restoredSecrets);
    if (firebaseUser) {
      for (const s of restoredSecrets) {
        await persistVaultSecret(s, firebaseUser.uid);
      }
    }
    showToast(`restored ${restoredSecrets.length} credentials to vault`);
  };

  const handleSaveWorkflow = async (workflow: N8nWorkflow) => {
    if (isDemoWorkflow(workflow)) {
      return;
    }
    const isNewUserWf = !workflows.some((w) => w.id === workflow.id);
    const normalizedWf: N8nWorkflow = { ...workflow, isDemo: false, source: workflow.source || 'user' };

    setWorkflows((prev) => {
      const idx = prev.findIndex((w) => w.id === normalizedWf.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = normalizedWf;
        return copy;
      }
      return [normalizedWf, ...prev];
    });
    if (isNewUserWf) {
      markWorkflowUnopened(normalizedWf.id);
    }

    if (activeWorkspace && !isDemoWorkspace(activeWorkspace)) {
      // Synchronize into active user repository file tree
      const slug = (workflow.name || 'workflow').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
      const filePath = `workflows/${slug}.json`;
      const wfJson = JSON.stringify(
        {
          id: workflow.id,
          name: workflow.name,
          description: workflow.description,
          triggerType: workflow.triggerType,
          active: workflow.active,
          nodes: workflow.nodes,
          connections: workflow.connections
        },
        null,
        2
      );

      const updatedFiles = {
        ...(activeWorkspace.files || {}),
        [filePath]: {
          path: filePath,
          name: `${workflow.name}.json`,
          type: 'workflow' as const,
          content: wfJson,
          sha: generateHash(wfJson),
          sizeBytes: new Blob([wfJson]).size,
          updatedAt: new Date().toISOString()
        }
      };

      const updatedWorkspace: ProjectWorkspace = {
        ...activeWorkspace,
        files: updatedFiles,
        workflowIds: Array.from(new Set([...(activeWorkspace.workflowIds || []), workflow.id])),
        updatedAt: new Date().toISOString()
      };
      handleSaveWorkspace(updatedWorkspace);
    }

    if (firebaseUser) {
      await persistWorkflow(normalizedWf, firebaseUser.uid);
    }
    recordCollabActivity('workflow_updated', normalizedWf.name, `${normalizedWf.nodes.length} steps`, normalizedWf.workspaceId);
    addActivity('automation', 'executed', `Saved workflow "${normalizedWf.name}"`);
  };

  const handleDeleteWorkflow = async (workflowId: string) => {
    setWorkflows((prev) => prev.filter((w) => w.id !== workflowId));
    if (firebaseUser) {
      await removeWorkflow(workflowId, firebaseUser.uid);
    }
    showToast('Workflow deleted');
  };

  const handleRecordExecutionRun = async (run: ExecutionRun) => {
    const normalizedRun: ExecutionRun = { ...run, isDemo: false };
    setExecutionRuns((prev) => [normalizedRun, ...prev]);
    if (firebaseUser) {
      await persistExecutionRun(normalizedRun, firebaseUser.uid);
    }
  };

  const handleSaveCustomTemplate = (template: AutomationTemplate) => {
    const normalizedTpl: AutomationTemplate = {
      ...template,
      isDemo: false,
      createdAt: template.createdAt || new Date().toISOString()
    };
    setCustomTemplates((prev) => {
      const next = [normalizedTpl, ...prev.filter((t) => t.id !== normalizedTpl.id)];
      writeStoredTemplates(next);
      return next;
    });
    addActivity('automation', 'template', `Saved workflow template "${normalizedTpl.title}"`);
    showToast(`Saved "${normalizedTpl.title}" to Your Templates!`);
  };

  const handleDeleteCustomTemplate = (templateId: string) => {
    setCustomTemplates((prev) => {
      const next = prev.filter((t) => t.id !== templateId);
      writeStoredTemplates(next);
      return next;
    });
    showToast('Saved template removed');
  };

  const handleSaveAgent = async (agent: AIAgent) => {
    if (isDemoAgent(agent)) {
      return;
    }
    const isNewUserAgent = !agents.some((a) => a.id === agent.id);
    const normalizedAgent: AIAgent = { ...agent, isDemo: false };

    setAgents((prev) => {
      const idx = prev.findIndex((a) => a.id === normalizedAgent.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = normalizedAgent;
        return copy;
      }
      return [normalizedAgent, ...prev];
    });
    if (isNewUserAgent) {
      markAgentUnopened(normalizedAgent.id);
      setSelectedAgentId(normalizedAgent.id);
    }

    if (activeWorkspace && !isDemoWorkspace(activeWorkspace)) {
      // Synchronize into active user repository file tree
      const slug = (normalizedAgent.name || 'agent').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
      const filePath = `agents/${slug}.json`;
      const agJson = JSON.stringify(
        {
          id: normalizedAgent.id,
          name: normalizedAgent.name,
          model: normalizedAgent.model,
          systemPrompt: normalizedAgent.systemPrompt,
          tools: normalizedAgent.tools,
          instructions: normalizedAgent.instructions
        },
        null,
        2
      );

      const updatedFiles = {
        ...(activeWorkspace.files || {}),
        [filePath]: {
          path: filePath,
          name: `${normalizedAgent.name}.json`,
          type: 'agent' as const,
          content: agJson,
          sha: generateHash(agJson),
          sizeBytes: new Blob([agJson]).size,
          updatedAt: new Date().toISOString()
        }
      };

      const updatedWorkspace: ProjectWorkspace = {
        ...activeWorkspace,
        files: updatedFiles,
        agentIds: Array.from(new Set([...(activeWorkspace.agentIds || []), normalizedAgent.id])),
        updatedAt: new Date().toISOString()
      };
      handleSaveWorkspace(updatedWorkspace);
    }

    if (firebaseUser) {
      await persistAiAgent(normalizedAgent, firebaseUser.uid);
    }
    recordCollabActivity('agent_updated', normalizedAgent.name, normalizedAgent.model, normalizedAgent.workspaceId);
    addActivity('agents', 'configured', `Updated AI assistant "${normalizedAgent.name}"`);
    showToast(`Assistant "${normalizedAgent.name}" saved`);
  };

  const handleDeleteAgent = async (agentId: string) => {
    setAgents((prev) => prev.filter((a) => a.id !== agentId));
    if (firebaseUser) {
      await removeAiAgent(agentId, firebaseUser.uid);
    }
    showToast('Assistant deleted');
  };

  const handleQuickCreateProject = async (
    name: string,
    description: string,
    visibility: 'private' | 'public'
  ) => {
    const nowIso = new Date().toISOString();
    const slug =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || `project-${Date.now()}`;
    const ownerName = userProfile?.name || firebaseUser?.displayName || 'Alex Rivera';
    const ownerId = firebaseUser?.uid || userProfile?.id || 'usr_dev_01';
    const readmeText = `# ${name}\n\n${description}\n\n## Quick Start\n- Open Automation Studio to add visual steps.\n- Invite teammates from the Team tab.\n`;

    const newWs: ProjectWorkspace = {
      id: `ws_${Date.now()}`,
      name,
      slug,
      description,
      environment: 'development',
      ownerId,
      ownerName,
      visibility,
      isPublic: visibility === 'public',
      isDemo: false,
      category: 'Automation',
      tags: ['arvify', 'workflow'],
      starsCount: 1,
      forksCount: 0,
      version: '1.0.0',
      defaultBranch: 'main',
      readme: readmeText,
      members: [
        {
          id: `wm_${Date.now()}`,
          userId: ownerId,
          name: ownerName,
          email: firebaseUser?.email || userProfile?.email || 'creator@arvify.app',
          avatar: userProfile?.avatar || generateInitialsAvatar(ownerName),
          role: 'owner',
          joinedAt: nowIso.slice(0, 10)
        }
      ],
      apiEndpointIds: [],
      vaultSecretIds: [],
      workflowIds: [],
      snippetIds: [],
      agentIds: [],
      files: {
        'README.md': {
          path: 'README.md',
          name: 'README.md',
          type: 'doc',
          content: readmeText,
          sha: generateHash(readmeText),
          sizeBytes: new Blob([readmeText]).size,
          updatedAt: nowIso
        }
      },
      createdAt: nowIso,
      updatedAt: nowIso
    };

    await handleSaveWorkspace(newWs);
    setActiveWorkspace(newWs);
    setActiveSection('projects');
    showToast(`Created autoship "${name}"!`);
  };

  const handleQuickCreateWorkflow = async (
    name: string,
    triggerType: 'webhook' | 'schedule' | 'manual'
  ) => {
    const wfId = `wf_${Date.now()}`;
    const newWf: N8nWorkflow = {
      id: wfId,
      workspaceId: (activeWorkspace && !isDemoWorkspace(activeWorkspace) ? activeWorkspace.id : 'personal'),
      name,
      description: `Created via Quick Actions${activeWorkspace && !isDemoWorkspace(activeWorkspace) ? ` in ${activeWorkspace.name}` : ''}.`,
      active: true,
      triggerType,
      category: 'Operations',
      tags: ['quick-create', triggerType],
      executionsCount: 0,
      source: 'user',
      isDemo: false,
      sourcePlatform: 'arvify',
      visibility: 'private',
      isPublic: false,
      ownerId: firebaseUser?.uid || userProfile?.id || 'usr_dev_01',
      ownerName: userProfile?.name || 'Alex Rivera',
      nodes: [
        {
          id: 'node_1',
          name:
            triggerType === 'schedule'
              ? 'Run on Schedule'
              : triggerType === 'manual'
              ? 'Manual Start'
              : 'When Webhook Fires',
          type: triggerType,
          x: 120,
          y: 160,
          status: 'ready',
          parameters: { triggerType },
          outputPreview: { ok: true }
        },
        {
          id: 'node_2',
          name: 'AI Process & Summarize',
          type: 'ai_agent',
          x: 420,
          y: 160,
          status: 'ready',
          parameters: { model: 'gemini-3.5-flash-lite' },
          outputPreview: { summary: 'Ready to run' }
        }
      ],
      connections: [{ fromNodeId: 'node_1', toNodeId: 'node_2' }],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await handleSaveWorkflow(newWf);
    setSelectedWorkflowId(wfId);
    setActiveSection('automation');
    showToast(`Created workflow "${name}" in Workflow Studio!`);
  };

  const handleQuickCreateAgent = async (name: string, tagline: string) => {
    const newAg: AIAgent = {
      id: `agent_${Date.now()}`,
      workspaceId: (activeWorkspace && !isDemoWorkspace(activeWorkspace) ? activeWorkspace.id : 'personal'),
      name,
      tagline,
      description: tagline,
      avatar: generateInitialsAvatar(name),
      model: 'gemini-3.1-flash-lite',
      systemPrompt: `You are ${name}. ${tagline}. Give clear, friendly, accurate responses.`,
      instructions: ['Be concise, warm, and practical.', 'Cite autoship guides when available.'],
      temperature: 0.5,
      status: 'configured',
      tools: [],
      knowledgeSources: [],
      memoryConfig: { enabled: true, windowSize: 10, memoryType: 'buffer' },
      evaluationsCount: 0,
      isDemo: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await handleSaveAgent(newAg);
    setSelectedAgentId(newAg.id);
    setActiveSection('agents');
    showToast(`Created AI assistant "${name}"!`);
  };

  const handleCommitWorkflowToRepo = async (workflow: N8nWorkflow, commitMessage: string, branchName: string) => {
    if (!activeWorkspace || isDemoWorkspace(activeWorkspace)) {
      await handleSaveWorkflow(workflow);
      showToast(`Saved "${workflow.name}"! Create an autoship to track snapshot history.`);
      return;
    }
    const slug = (workflow.name || 'workflow').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    const filePath = `workflows/${slug}.json`;
    const wfJson = JSON.stringify(
      {
        id: workflow.id,
        name: workflow.name,
        description: workflow.description,
        triggerType: workflow.triggerType,
        active: workflow.active,
        nodes: workflow.nodes,
        connections: workflow.connections
      },
      null,
      2
    );

    const author = {
      id: userProfile?.id || firebaseUser?.uid || 'usr_dev_01',
      name: userProfile?.name || 'Lead Builder',
      avatar: userProfile?.avatar || generateInitialsAvatar(userProfile?.name || 'Lead Builder')
    };

    const { updatedRepo, newCommit } = commitChanges(
      activeWorkspace,
      branchName,
      commitMessage,
      { [filePath]: wfJson },
      author
    );

    await handleSaveWorkspace(updatedRepo);
    await handleSaveWorkflow(workflow);
    addActivity('automation', 'updated', `Committed "${workflow.name}" to ${branchName} (${newCommit.id.slice(0, 7)})`);
    showToast(`Committed "${workflow.name}" to branch ${branchName}!`);
  };

  const handleCommitAgentToRepo = async (agent: AIAgent, commitMessage: string, branchName: string) => {
    if (!activeWorkspace || isDemoWorkspace(activeWorkspace)) {
      await handleSaveAgent(agent);
      showToast(`Saved "${agent.name}"! Create an autoship to track snapshot history.`);
      return;
    }
    const slug = (agent.name || 'agent').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    const filePath = `agents/${slug}.json`;
    const agJson = JSON.stringify(
      {
        id: agent.id,
        name: agent.name,
        model: agent.model,
        systemPrompt: agent.systemPrompt,
        tools: agent.tools,
        instructions: agent.instructions
      },
      null,
      2
    );

    const author = {
      id: userProfile?.id || firebaseUser?.uid || 'usr_dev_01',
      name: userProfile?.name || 'Lead Builder',
      avatar: userProfile?.avatar || generateInitialsAvatar(userProfile?.name || 'Lead Builder')
    };

    const { updatedRepo, newCommit } = commitChanges(
      activeWorkspace,
      branchName,
      commitMessage,
      { [filePath]: agJson },
      author
    );

    await handleSaveWorkspace(updatedRepo);
    await handleSaveAgent(agent);
    addActivity('agents', 'updated', `Committed agent "${agent.name}" to ${branchName} (${newCommit.id.slice(0, 7)})`);
    showToast(`Committed agent "${agent.name}" to branch ${branchName}!`);
  };

  const handleSaveConversation = async (conv: AiConversation) => {
    setConversations((prev) => {
      const idx = prev.findIndex((c) => c.id === conv.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = conv;
        return copy;
      }
      return [conv, ...prev];
    });
    if (firebaseUser) {
      await persistAiConversation(conv, firebaseUser.uid);
    }
  };

  const handleDeleteConversation = async (convId: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== convId));
    if (firebaseUser) {
      await removeAiConversation(convId, firebaseUser.uid);
    }
    showToast('Conversation removed');
  };

  const handleAttachDocToWorkspace = async (docItem: WorkflowDocumentation) => {
    if (!activeWorkspace || isDemoWorkspace(activeWorkspace)) {
      if (firebaseUser) {
        await persistWorkflowDoc(docItem, firebaseUser.uid);
      }
      showToast('Guide saved! Create an autoship to attach repository files.');
      return;
    }

    const slug = (docItem.workflowName || 'workflow').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    const docPath = `docs/${slug}_spec.md`;
    const updatedFiles = {
      ...(activeWorkspace.files || {}),
      [docPath]: {
        path: docPath,
        name: `${slug}_spec.md`,
        type: 'doc' as const,
        content: docItem.markdown,
        sha: generateHash(docItem.markdown),
        sizeBytes: new Blob([docItem.markdown]).size,
        updatedAt: new Date().toISOString()
      }
    };

    await handleSaveWorkspace({
      ...activeWorkspace,
      files: updatedFiles,
      updatedAt: new Date().toISOString()
    });

    if (firebaseUser) {
      await persistWorkflowDoc(docItem, firebaseUser.uid);
    }
    showToast(`Documentation for "${docItem.workflowName}" attached to repository`);
  };

  const handleSaveKnowledgeDoc = async (kbDoc: KnowledgeDocument) => {
    const normalizedDoc: KnowledgeDocument = {
      ...kbDoc,
      isStarter: false,
      isDemo: false
    };
    setUserKnowledgeDocs((prev) => {
      const idx = prev.findIndex((d) => d.id === normalizedDoc.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = normalizedDoc;
        return copy;
      }
      return [normalizedDoc, ...prev];
    });
    if (firebaseUser) {
      await persistKnowledgeDoc(normalizedDoc, firebaseUser.uid);
    }
    addActivity('knowledge', 'indexed', `Added help guide "${normalizedDoc.title}"`);
    showToast(`Saved "${normalizedDoc.title}"`);
  };

  const handleDeleteKnowledgeDoc = async (docId: string, workspaceId?: string) => {
    setUserKnowledgeDocs((prev) => prev.filter((d) => d.id !== docId));
    setSharedRepoKnowledgeDocs((prev) => prev.filter((d) => d.id !== docId));
    if (firebaseUser) {
      await removeKnowledgeDoc(docId, firebaseUser.uid, workspaceId);
    }
    showToast('Knowledge Base article deleted');
  };

  const handleSyncKnowledgeDocToRepo = async (kbDoc: KnowledgeDocument, targetWorkspaceId: string) => {
    const targetRepo = workspaces.find((w) => w.id === targetWorkspaceId) || activeWorkspace;
    if (!targetRepo || isDemoWorkspace(targetRepo)) {
      showToast('Create an autoship first to attach guides.');
      return;
    }

    const slug = (kbDoc.title || 'runbook')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 64);
    const filePath = `docs/${slug}.md`;

    const author = {
      id: userProfile?.id || firebaseUser?.uid || 'usr_dev_01',
      name: userProfile?.name || 'Lead Builder',
      avatar: userProfile?.avatar || generateInitialsAvatar(userProfile?.name || 'Lead Builder')
    };

    const { updatedRepo } = commitChanges(
      targetRepo,
      targetRepo.currentBranch || 'main',
      `docs(knowledge): sync "${kbDoc.title}" runbook`,
      { [filePath]: kbDoc.markdownContent },
      author
    );

    await handleSaveWorkspace(updatedRepo);
    if (!kbDoc.isStarter) {
      await handleSaveKnowledgeDoc({
        ...kbDoc,
        syncedRepoPath: filePath,
        updatedAt: new Date().toISOString()
      });
    }
    addActivity('knowledge', 'committed', `Committed "${filePath}" to ${targetRepo.name}`);
  };

  // Theme Mode State
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('devmatrix_theme') === 'dark';
  });

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      localStorage.setItem('devmatrix_theme', next ? 'dark' : 'light');
      if (next) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      return next;
    });
  };

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // Short Section Titles Map (clean & unclipped at 375px mobile width)
  const sectionTitles: Record<string, string> = {
    dashboard: 'Dashboard',
    automation: 'Studio',
    agents: 'Assistants',
    saved: 'Saved',
    my_automations: 'Saved',
    workflows: 'Saved',
    my_agents: 'Saved',
    executions: 'History',
    integrations: 'Apps',
    ai_assistant: 'Ask Arvify',
    vault: 'Keys',
    activity: 'Activity',
    knowledge: 'Guides',
    projects: 'Autoships',
    templates: 'Templates',
    explore: 'Marketplace',
    credits: 'Credits'
  };

  return (
    <div
      className={`min-h-[100dvh] w-full overflow-x-clip flex font-sans transition-colors duration-200 arvify-canvas-bg ${
        darkMode ? 'dark text-[#f0f5ef]' : 'text-[#191c18]'
      }`}
    >
      {/* Zone 1: Left Collapsible Navigation Sidebar */}
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        workspaces={workspaces}
        workflows={workflows}
        agents={agents}
        activeWorkspace={activeWorkspace}
        onSelectWorkspace={(ws) => {
          handleSelectWorkspace(ws);
          markProjectOpened(ws.id);
        }}
        currentUser={userProfile}
        isVaultUnlocked={isVaultUnlocked}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        mobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        creditBalance={creditBalance}
        isGuestMode={isGuestMode}
      />

      {/* Zone 2: Main Workspace Content Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          activeSectionTitle={sectionTitles[activeSection] || 'Automation'}
          activeWorkspace={activeWorkspace}
          isVaultUnlocked={isVaultUnlocked}
          onToggleVaultLock={() => {
            if (isVaultUnlocked) {
              vaultMasterKeyRef.current = null;
              setVaultDecryptedCache({});
              setIsVaultUnlocked(false);
              showToast('Secret Keys locked');
            } else {
              setActiveSection('vault');
            }
          }}
          activityEvents={activityEvents}
          onGlobalSearch={(q) => {
            if (q.trim()) {
              const lower = q.toLowerCase();
              if (lower.includes('autoship') || lower.includes('project') || lower.includes('repo')) setActiveSection('projects');
              else if (lower.includes('template') || lower.includes('notion')) setActiveSection('templates');
              else if (lower.includes('explore') || lower.includes('discover')) setActiveSection('explore');
              else if (lower.includes('agent') || lower.includes('bot') || lower.includes('prompt')) setActiveSection('agents');
              else if (lower.includes('flow') || lower.includes('n8n') || lower.includes('dify') || lower.includes('node') || lower.includes('studio')) setActiveSection('automation');
              else if (lower.includes('work') || lower.includes('scenario')) setActiveSection('my_automations');
              else if (lower.includes('exec') || lower.includes('trace') || lower.includes('run')) setActiveSection('executions');
              else if (lower.includes('int') || lower.includes('platform') || lower.includes('bridge') || lower.includes('api') || lower.includes('hook')) setActiveSection('integrations');
              else if (lower.includes('vault') || lower.includes('secret') || lower.includes('key')) setActiveSection('vault');
              else if (lower.includes('activity') || lower.includes('audit')) setActiveSection('activity');
              else setActiveSection('dashboard');
            }
          }}
          currentUser={userProfile}
          onOpenAuthModal={() => setIsAuthModalOpen(true)}
          onSignOut={logout}
          darkMode={darkMode}
          onToggleDarkMode={toggleDarkMode}
          onOpenCopilot={() => setIsCopilotOpen((prev) => !prev)}
          onOpenHelp={() => setActiveSection('knowledge')}
          onStartTour={handleStartTour}
          onOpenMobileMenu={() => setIsMobileSidebarOpen((prev) => !prev)}
          onOpenCommandPalette={() => setPaletteState({ open: true, view: 'palette' })}
          onOpenShortcuts={() => setPaletteState({ open: true, view: 'shortcuts' })}
          showShortcutTips={showShortcutTips}
          onToggleShortcutTips={handleToggleShortcutTips}
          isRightPanelOpen={isRightPanelOpen}
          onToggleRightPanel={() => setIsRightPanelOpen((prev) => !prev)}
          creditBalance={creditBalance}
          isGuestMode={isGuestMode}
          onOpenCredits={() => setActiveSection('credits')}
        />

        {/* Cloud Sync & Dismissible Guest Mode Banner */}
        {(firebaseUser || !isGuestBannerDismissed) && (
          <div
            className={`px-3 sm:px-6 py-2 backdrop-blur-xs border-b flex flex-wrap items-center justify-between gap-2 text-xs transition-colors ${
              firebaseUser
                ? 'bg-[#f5f0e7]/90 dark:bg-[#161e16]/90 border-[#e5dcd0] dark:border-[#243023] text-[#50584b] dark:text-[#a3b2a0]'
                : 'bg-[#fdf7ec] dark:bg-[#231d13] border-[#ead8ba] dark:border-[#493a21] text-[#5a4220] dark:text-[#ebd0a4]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  firebaseUser ? 'bg-[#1f7a67] dark:bg-[#38b296]' : 'bg-[#b4691e] dark:bg-[#e29a4b]'
                }`}
              />
              {firebaseUser ? (
                <span className="flex items-center gap-1.5 text-[#1c221b] dark:text-[#e1ebe0] truncate">
                  <span className="font-semibold">Cloud Save On</span>
                  <span className="text-[#8e988b]">·</span>
                  <span className="text-[#852137] dark:text-[#f092a8] font-medium truncate">
                    {firebaseUser.email || firebaseUser.uid.substring(0, 8)}
                  </span>
                </span>
              ) : (
                <span className="font-medium leading-snug">
                  You&apos;re in guest mode. Your work is lost when you close this tab. Sign in to save it.
                </span>
              )}
            </div>

            {!firebaseUser && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsAuthModalOpen(true)}
                  className="px-2.5 py-1 rounded-lg bg-[#852137] hover:bg-[#6f192c] text-white flex items-center gap-1.5 font-semibold text-[11px] whitespace-nowrap transition-colors shadow-xs"
                >
                  <LogIn className="w-3 h-3" />
                  <span>Sign in to save</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsGuestBannerDismissed(true)}
                  aria-label="Dismiss guest mode banner"
                  title="Dismiss"
                  className="p-1 rounded-lg text-[#7d5e30] dark:text-[#d8b884] hover:bg-[#efe2ca] dark:hover:bg-[#362c1c] transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Dynamic Section Container */}
        <main className="flex-1 p-3 sm:p-6 max-w-7xl w-full mx-auto min-w-0">
          {authLoading ? (
            <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3 text-center">
              <Loader2 className="w-6 h-6 text-[#3d523c] dark:text-[#86b37e] animate-spin" />
              <p className="text-xs font-medium text-[#50584b] dark:text-[#a3b2a0]">
                Loading workspace…
              </p>
            </div>
          ) : (
          <div key={activeSection} className="arvify-section-enter space-y-5">
          {sharedWorkflowPreview && (
            <div className="bg-gradient-to-br from-white via-white to-[#f6efe3] dark:from-[#182018] dark:via-[#182018] dark:to-[#1f291e] border-2 border-[#3d523c]/50 dark:border-[#5b8753] rounded-2xl p-5 shadow-warm-md space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#eaf1e9] text-[#3d523c] dark:bg-[#202c1f] dark:text-[#7da575]">
                      {sharedWorkflowPreview.visibility === 'unlisted' ? (
                        <EyeOff className="w-3 h-3" />
                      ) : (
                        <Globe className="w-3 h-3" />
                      )}
                      <span>Shared Workflow</span>
                    </span>
                    {sharedWorkflowPreview.sourcePlatform && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold uppercase bg-[#fbf3f5] text-[#852137] dark:bg-[#351821] dark:text-[#f092a8]">
                        {sharedWorkflowPreview.sourcePlatform}
                      </span>
                    )}
                    <span className="text-[11px] text-[#50584b] dark:text-[#a3b2a0]">
                      by {sharedWorkflowPreview.ownerName || 'Arvify Creator'} · {sharedWorkflowPreview.nodes?.length || 0} steps
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-[#191c18] dark:text-[#f0f5ef]">
                    {sharedWorkflowPreview.name}
                  </h2>
                  <p className="text-xs text-[#50584b] dark:text-[#a3b2a0] max-w-2xl leading-relaxed">
                    {sharedWorkflowPreview.description}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleCloneWorkflow(sharedWorkflowPreview)}
                    className="flex items-center gap-1.5 px-4 py-2 bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-semibold rounded-xl shadow-olive-cta transition-all whitespace-nowrap"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Clone this Workflow</span>
                  </button>
                  <button
                    onClick={() => {
                      setSelectedWorkflowId(sharedWorkflowPreview.id);
                      setActiveSection('automation');
                    }}
                    className="px-3.5 py-2 bg-white dark:bg-[#202c1f] hover:bg-[#f4f0e8] text-[#191c18] dark:text-[#f0f5ef] text-xs font-semibold rounded-xl border border-[#ded5c7] dark:border-[#374934] whitespace-nowrap"
                  >
                    Inspect Steps
                  </button>
                  <button
                    onClick={() => setSharedWorkflowPreview(null)}
                    aria-label="Dismiss shared workflow banner"
                    className="p-2 text-[#50584b] hover:text-[#191c18] dark:hover:text-white rounded-lg"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {sharedWorkflowPreview.nodes?.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {sharedWorkflowPreview.nodes.map((n, idx) => (
                    <div
                      key={n.id || idx}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2c3a2b] text-[11px] shrink-0"
                    >
                      <span className="w-4 h-4 rounded-full bg-[#3d523c] text-white text-[10px] font-bold flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">{n.name}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          {/* HOME GROUP */}
          {activeSection === 'dashboard' && (
            <AutomationDashboard
              activeWorkspace={activeWorkspace}
              workspaces={workspaces}
              onSelectWorkspace={(ws) => {
                handleSelectWorkspace(ws);
                markProjectOpened(ws.id);
              }}
              workflows={workflows}
              onSelectWorkflowForStudio={(wf) => {
                setSelectedWorkflowId(wf.id);
                markWorkflowOpened(wf.id);
                setActiveSection('automation');
              }}
              agents={agents}
              onSelectAgentForBuilder={(ag) => {
                setSelectedAgentId(ag.id);
                markAgentOpened(ag.id);
                setActiveSection('agents');
              }}
              customTemplates={customTemplates}
              executionRuns={executionRuns}
              activityEvents={activityEvents}
              webhooks={webhooks}
              currentUser={userProfile}
              onNavigateSection={setActiveSection}
              onOpenCopilot={() => setIsCopilotOpen(true)}
              unopenedProjectIds={unopenedProjectIds}
              unopenedWorkflowIds={unopenedWorkflowIds}
              unopenedAgentIds={unopenedAgentIds}
              hideExampleProjects={hideExampleProjects}
              onToggleHideExampleProjects={toggleHideExampleProjects}
              hideExampleWorkflows={hideExampleWorkflows}
              onToggleHideExampleWorkflows={toggleHideExampleWorkflows}
              hideExampleAgents={hideExampleAgents}
              onToggleHideExampleAgents={toggleHideExampleAgents}
              hideExampleRuns={hideExampleRuns}
              onToggleHideExampleRuns={toggleHideExampleRuns}
              hideExampleActivity={hideExampleActivity}
              onToggleHideExampleActivity={toggleHideExampleActivity}
              hideExampleTemplates={hideExampleTemplates}
              onToggleHideExampleTemplates={toggleHideExampleTemplates}
              onOpenNewProject={() => setPaletteState({ open: true, view: 'create_project' })}
              onOpenNewWorkflow={() => setPaletteState({ open: true, view: 'create_workflow' })}
              onOpenNewAgent={() => setPaletteState({ open: true, view: 'create_agent' })}
            />
          )}

          {activeSection === 'activity' && (
            <ActivityCentre
              activityEvents={activityEvents}
              hideExampleActivity={hideExampleActivity}
              onToggleHideExampleActivity={toggleHideExampleActivity}
              onNavigateSection={setActiveSection}
            />
          )}

          {/* BUILD GROUP */}
          {activeSection === 'automation' && (
            <AutomationStudio
              workflows={workflows}
              previewWorkflow={sharedWorkflowPreview}
              vaultSecrets={vaultSecrets}
              agents={agents}
              onSaveWorkflow={handleSaveWorkflow}
              onDeleteWorkflow={handleDeleteWorkflow}
              onRecordExecutionRun={handleRecordExecutionRun}
              onAttachDocToWorkspace={handleAttachDocToWorkspace}
              onSaveCustomTemplate={handleSaveCustomTemplate}
              userId={firebaseUser?.uid}
              workspaces={workspaces}
              activeWorkspace={activeWorkspace}
              onSelectWorkspace={(ws) => {
                handleSelectWorkspace(ws);
                markProjectOpened(ws.id);
              }}
              onCommitWorkflowToRepo={handleCommitWorkflowToRepo}
              onNavigateSection={setActiveSection}
              selectedWorkflowId={selectedWorkflowId}
              onSelectWorkflowId={(id) => {
                setSelectedWorkflowId(id);
                markWorkflowOpened(id);
              }}
              unopenedWorkflowIds={unopenedWorkflowIds}
              hideExampleWorkflows={hideExampleWorkflows}
              onToggleHideExampleWorkflows={toggleHideExampleWorkflows}
              onMarkWorkflowOpened={markWorkflowOpened}
              onCloneWorkflow={handleCloneWorkflow}
              onShareWorkflow={handleShareWorkflow}
              workspacePresence={workspacePresence}
              currentUserId={firebaseUser?.uid}
              isGuestMode={isGuestMode}
              hasAiKey={Boolean(vaultGeminiKey || serverHasGeminiKey !== false)}
              hasLockedVaultGeminiKey={hasLockedVaultGeminiKey}
              onOpenAuthModal={() => setIsAuthModalOpen(true)}
              onRequireAuthForSave={() => setIsGuestSaveModalOpen(true)}
              onOpenBuyCredits={() => setIsBuyCreditsModalOpen(true)}
              onShowToast={showToast}
              onWorkflowExported={(wf, target) => {
                recordCollabActivity(
                  'workflow_exported',
                  wf.name,
                  `Converted & downloaded as ${target.toUpperCase()}`,
                  wf.workspaceId
                );
              }}
            />
          )}

          {activeSection === 'agents' && (
            <AIAgentBuilder
              agents={agents}
              selectedAgentId={selectedAgentId}
              onSelectAgentId={(id) => {
                setSelectedAgentId(id);
                markAgentOpened(id);
              }}
              unopenedAgentIds={unopenedAgentIds}
              hideExampleAgents={hideExampleAgents}
              onToggleHideExampleAgents={toggleHideExampleAgents}
              vaultSecrets={vaultSecrets}
              workflows={workflows}
              knowledgeDocs={knowledgeDocs}
              onSaveAgent={handleSaveAgent}
              onDeleteAgent={handleDeleteAgent}
              onNavigateSection={setActiveSection}
              workspaces={workspaces}
              activeWorkspace={activeWorkspace}
              onSelectWorkspace={handleSelectWorkspace}
              onCommitAgentToRepo={handleCommitAgentToRepo}
              vaultGeminiKey={vaultGeminiKey}
              hasLockedVaultGeminiKey={hasLockedVaultGeminiKey}
              serverHasGeminiKey={serverHasGeminiKey}
              isGuestMode={isGuestMode}
              onOpenAuthModal={() => setIsAuthModalOpen(true)}
              onRequireAuthForSave={() => setIsGuestSaveModalOpen(true)}
            />
          )}

          {/* LIBRARY GROUP (Merged Saved Workflows & Assistants) */}
          {(activeSection === 'saved' ||
            activeSection === 'my_automations' ||
            activeSection === 'workflows' ||
            activeSection === 'my_agents') && (
            <SavedLibraryView
              initialTab={activeSection === 'my_agents' ? 'assistants' : 'workflows'}
              workflows={workflows}
              agents={agents}
              workspaces={workspaces}
              activeWorkspace={activeWorkspace}
              onSelectWorkflowForStudio={(wf) => {
                setSelectedWorkflowId(wf.id);
                markWorkflowOpened(wf.id);
                setActiveSection('automation');
              }}
              onSaveWorkflow={handleSaveWorkflow}
              onDeleteWorkflow={handleDeleteWorkflow}
              onCloneWorkflow={handleCloneWorkflow}
              onShareWorkflow={handleShareWorkflow}
              onSelectAgentForEdit={(agent) => {
                setSelectedAgentId(agent.id);
                markAgentOpened(agent.id);
                setActiveSection('agents');
              }}
              onSaveAgent={handleSaveAgent}
              onDeleteAgent={handleDeleteAgent}
              onNavigateSection={setActiveSection}
              unopenedWorkflowIds={unopenedWorkflowIds}
              unopenedAgentIds={unopenedAgentIds}
              hideExampleWorkflows={hideExampleWorkflows}
              hideExampleAgents={hideExampleAgents}
              onToggleHideExampleWorkflows={toggleHideExampleWorkflows}
              onToggleHideExampleAgents={toggleHideExampleAgents}
              onOpenNewWorkflow={() => setPaletteState({ open: true, view: 'create_workflow' })}
              onOpenNewAgent={() => setPaletteState({ open: true, view: 'create_agent' })}
            />
          )}

          {activeSection === 'executions' && (
            <ExecutionMonitor
              executionRuns={executionRuns}
              hideExampleRuns={hideExampleRuns}
              onToggleHideExampleRuns={toggleHideExampleRuns}
              onNavigateSection={setActiveSection}
            />
          )}

          {/* CONNECTIONS GROUP */}
          {activeSection === 'integrations' && (
            <IntegrationsHub
              vaultSecrets={vaultSecrets}
              onNavigateSection={setActiveSection}
            />
          )}

          {/* ACCOUNT GROUP */}
          {activeSection === 'credits' && (
            <CreditsWalletPage
              isGuestMode={isGuestMode}
              onOpenAuthModal={() => setIsAuthModalOpen(true)}
              onOpenBuyCredits={() => setIsBuyCreditsModalOpen(true)}
              onNavigateSection={setActiveSection}
            />
          )}

          {/* AI GROUP */}
          {activeSection === 'ai_assistant' && (
            <DevMatrixAIAssistant
              conversations={conversations}
              onSaveConversation={handleSaveConversation}
              onDeleteConversation={handleDeleteConversation}
              onTransferToWorkflowStudio={(proposal: any) => {
                const rawNodes = (proposal.nodes || []).map((n: any, idx: number) => ({
                  id: `node_gen_${idx}`,
                  name: n.name || `Step ${idx + 1}`,
                  type: n.type || 'ai_agent',
                  x: typeof n.x === 'number' ? n.x : 80 + (idx % 4) * 270,
                  y: typeof n.y === 'number' ? n.y : 140 + Math.floor(idx / 4) * 165,
                  status: 'ready' as const,
                  parameters: n.parameters || {},
                  outputPreview: { generatedByAi: true }
                }));
                const nowIso = new Date().toISOString();
                const newWf: N8nWorkflow = {
                  id: `wf_${Date.now()}`,
                  workspaceId: activeWorkspace?.id || 'default',
                  name: proposal.name || 'AI Generated Automation',
                  description: proposal.description || 'Generated by Arvify AI',
                  active: true,
                  triggerType: (proposal.trigger as any) || 'webhook',
                  category: 'Operations',
                  tags: ['ai-generated', 'automation'],
                  executionsCount: 0,
                  source: 'user',
                  isDemo: false,
                  createdAt: nowIso,
                  updatedAt: nowIso,
                  connections: rawNodes.slice(0, -1).map((n: any, idx: number) => ({
                    fromNodeId: n.id,
                    toNodeId: rawNodes[idx + 1].id
                  })),
                  nodes: rawNodes
                };
                handleSaveWorkflow(newWf);
                setSelectedWorkflowId(newWf.id);
                setActiveSection('automation');
                showToast(`Imported "${newWf.name}" into Automation Studio!`);
              }}
              onTransferToAgentBuilder={(agentProposal: any) => {
                const newAg: AIAgent = {
                  id: `agent_${Date.now()}`,
                  workspaceId: activeWorkspace?.id || 'default',
                  name: agentProposal.name || 'AI Generated Assistant',
                  tagline: 'Helpful AI assistant',
                  description: agentProposal.description || 'Configured by Arvify AI',
                  avatar: generateInitialsAvatar(agentProposal.name || 'AI Assistant'),
                  model: agentProposal.model || 'gemini-3.1-flash-lite',
                  systemPrompt: agentProposal.systemPrompt || '',
                  instructions: agentProposal.instructions || [],
                  temperature: agentProposal.temperature || 0.7,
                  status: 'configured',
                  tools: agentProposal.tools || [],
                  knowledgeSources: [],
                  memoryConfig: { enabled: true, windowSize: 10, memoryType: 'buffer' },
                  evaluationsCount: 0,
                  isDemo: false,
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString()
                };
                handleSaveAgent(newAg);
                setSelectedAgentId(newAg.id);
                setActiveSection('agents');
                showToast(`Opened "${newAg.name}" in AI Assistant Builder!`);
              }}
              workflows={workflows}
              agents={agents}
              knowledgeDocs={knowledgeDocs}
              activeWorkspace={activeWorkspace}
              onNavigateSection={setActiveSection}
              vaultGeminiKey={vaultGeminiKey}
              hasLockedVaultGeminiKey={hasLockedVaultGeminiKey}
              serverHasGeminiKey={serverHasGeminiKey}
              isGuestMode={isGuestMode}
              onOpenAuthModal={() => setIsAuthModalOpen(true)}
            />
          )}

          {/* KNOWLEDGE HUB */}
          {activeSection === 'knowledge' && (
            <KnowledgeBase
              documents={knowledgeDocs}
              workspaces={workspaces}
              activeWorkspace={activeWorkspace}
              currentUserId={firebaseUser?.uid || userProfile?.id || 'usr_dev_01'}
              currentUserName={userProfile?.name || firebaseUser?.displayName || 'Arvify Engineer'}
              onSaveDocument={handleSaveKnowledgeDoc}
              onDeleteDocument={handleDeleteKnowledgeDoc}
              onSyncDocToRepo={handleSyncKnowledgeDocToRepo}
              onNavigateSection={setActiveSection}
            />
          )}

          {/* WORKSPACE & REPOSITORY (GitHub-Style Repository Console) */}
          {activeSection === 'projects' && (
            <RepositoryView
              workspaces={workspaces}
              activeWorkspace={activeWorkspace}
              onSelectWorkspace={handleSelectWorkspace}
              onMarkProjectOpened={markProjectOpened}
              unopenedProjectIds={unopenedProjectIds}
              hideExampleProjects={hideExampleProjects}
              onToggleHideExampleProjects={toggleHideExampleProjects}
              onSaveWorkspace={handleSaveWorkspace}
              onDeleteWorkspace={handleDeleteWorkspace}
              onForkProject={handleForkProject}
              onNavigateSection={setActiveSection}
              workflows={workflows}
              agents={agents}
              vaultSecrets={vaultSecrets}
              knowledgeDocs={knowledgeDocs}
              currentUser={userProfile}
              onSelectWorkflowForStudio={(wf) => {
                setSelectedWorkflowId(wf.id);
                markWorkflowOpened(wf.id);
                setActiveSection('automation');
              }}
              onSelectAgentForBuilder={(ag) => {
                setSelectedAgentId(ag.id);
                markAgentOpened(ag.id);
                setActiveSection('agents');
              }}
              onCloneWorkflow={handleCloneWorkflow}
              workspacePresence={workspacePresence}
              workspaceActivity={workspaceActivity}
              pendingInvitesForUser={pendingInvites}
              onAcceptUserInvite={handleAcceptUserInvite}
              onLeaveWorkspace={(leftWsId) => {
                setWorkspaces((prev) => {
                  const remaining = prev.filter((w) => w.id !== leftWsId);
                  if (activeWorkspace?.id === leftWsId) {
                    setActiveWorkspace(remaining[0]);
                  }
                  return remaining;
                });
                showToast('Left shared workspace.');
              }}
            />
          )}

          {/* TEMPLATES (Notion-Style Reusable Automation Library) */}
          {activeSection === 'templates' && (
            <AutomationTemplateLibrary
              activeWorkspace={activeWorkspace}
              customTemplates={customTemplates}
              onDeleteCustomTemplate={handleDeleteCustomTemplate}
              hideExampleTemplates={hideExampleTemplates}
              onToggleHideExampleTemplates={toggleHideExampleTemplates}
              onDuplicateTemplate={handleDuplicateTemplate}
              onNavigateSection={setActiveSection}
            />
          )}

          {/* EXPLORE (GitHub Explore Community Discovery) */}
          {activeSection === 'explore' && (
            <AutomationExploreView
              workspaces={Array.from(
                new Map([...workspaces, ...EXAMPLE_WORKSPACES, ...publicExploreWorkspaces].map((w) => [w.id, w])).values()
              )}
              workflows={Array.from(
                new Map([...workflows, ...EXAMPLE_WORKFLOWS, ...publicExploreWorkflows].map((w) => [w.id, w])).values()
              )}
              agents={Array.from(
                new Map([...agents, ...EXAMPLE_AGENTS].map((a) => [a.id, a])).values()
              )}
              onForkProject={handleForkProject}
              onSelectProject={(ws) => {
                handleSelectWorkspace(ws);
              }}
              onSelectWorkflowForStudio={(wf) => {
                if (!isDemoWorkflow(wf) && !workflows.some((x) => x.id === wf.id)) {
                  setSharedWorkflowPreview(wf);
                }
                setSelectedWorkflowId(wf.id);
              }}
              onCloneWorkflow={handleCloneWorkflow}
              onNavigateSection={setActiveSection}
              currentUser={userProfile}
            />
          )}

          {activeSection === 'vault' && (
            <DeveloperVault
              secrets={vaultSecrets}
              auditLogs={auditLogs}
              vaultMetadata={vaultMetadata}
              onSaveSecret={handleSaveVaultSecret}
              onDeleteSecret={handleDeleteVaultSecret}
              onAddAuditLog={handleAddAuditLog}
              onInitializeVault={handleInitializeVault}
              onRestoreBackup={handleRestoreBackup}
              currentUserName={userProfile?.name || firebaseUser?.displayName || 'engineer'}
              sessionMasterKey={vaultMasterKeyRef.current}
              sessionDecryptedCache={vaultDecryptedCache}
              isSessionUnlocked={isVaultUnlocked}
              onUnlockSession={(key, decryptedMap) => {
                vaultMasterKeyRef.current = key;
                setVaultDecryptedCache(decryptedMap);
                setIsVaultUnlocked(true);
              }}
              onLockSession={() => {
                vaultMasterKeyRef.current = null;
                setVaultDecryptedCache({});
                setIsVaultUnlocked(false);
              }}
              onCacheSecretPlaintext={(secretId, plaintext) => {
                setVaultDecryptedCache((prev) => ({ ...prev, [secretId]: plaintext }));
              }}
            />
          )}
          </div>
          )}
        </main>
      </div>

      {/* Zone 3: Optional Collapsible Right Contextual Panel (LangSmith / LangGraph inspired) */}
      <RightContextPanel
        isOpen={isRightPanelOpen}
        onClose={() => setIsRightPanelOpen(false)}
        activeSection={activeSection}
        activeWorkspace={activeWorkspace}
        workflows={workflows}
        agents={agents}
        executionRuns={executionRuns}
        activityEvents={activityEvents}
        onNavigateSection={setActiveSection}
      />

      {/* Global DevMatrix AI Copilot Drawer */}
      <DevMatrixAICopilot
        isOpen={isCopilotOpen}
        onClose={() => setIsCopilotOpen(false)}
        activeWorkspace={activeWorkspace}
        workflows={workflows}
        agents={agents}
        knowledgeDocs={knowledgeDocs}
        activeSection={activeSection}
        vaultGeminiKey={vaultGeminiKey}
        hasLockedVaultGeminiKey={hasLockedVaultGeminiKey}
        serverHasGeminiKey={serverHasGeminiKey}
        isGuestMode={isGuestMode}
        onNavigateSection={setActiveSection}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
      />

      {/* Auth Modal */}
      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />

      {/* Global Buy Credits Modal (Demo Mode) */}
      <BuyCreditsModal
        isOpen={isBuyCreditsModalOpen}
        onClose={() => setIsBuyCreditsModalOpen(false)}
        isGuestMode={isGuestMode}
        currentBalance={creditBalance}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        onPurchased={(pack, nextBalance) => {
          showToast(
            `+${pack.credits.toLocaleString()} demo credits added (${nextBalance.toLocaleString()} left)`
          );
        }}
      />

      {/* Friendly Guest Save Prompt Modal */}
      {isGuestSaveModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsGuestSaveModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="guest-save-modal-title"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#fbf9f6] dark:bg-[#161e16] border border-[#e5dcd0] dark:border-[#2a3829] rounded-2xl p-6 shadow-warm-xl space-y-4 arvify-section-enter"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#fbf3f5] dark:bg-[#351821] border border-[#ebd7dc] dark:border-[#4e2230] flex items-center justify-center shrink-0">
                <LogIn className="w-5 h-5 text-[#852137] dark:text-[#f092a8]" />
              </div>
              <button
                type="button"
                onClick={() => setIsGuestSaveModalOpen(false)}
                aria-label="Close"
                className="p-1.5 rounded-lg text-[#6d7768] hover:text-[#1c221b] dark:text-[#9aa897] dark:hover:text-white hover:bg-[#ece6dc] dark:hover:bg-[#222e22] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <h3
                id="guest-save-modal-title"
                className="text-base font-bold text-[#1c221b] dark:text-[#f0f5ef]"
              >
                Sign in to keep this. Guest work isn&apos;t saved.
              </h3>
              <p className="text-xs text-[#50584b] dark:text-[#a3b2a0] leading-relaxed">
                Create a free account or sign in so your workflows and AI assistants stay safe when you come back.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsGuestSaveModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#1e271e] hover:bg-[#f1ebe1] dark:hover:bg-[#253124] text-[#323c30] dark:text-[#d7e2d5] border border-[#ded5c7] dark:border-[#2e3c2d] transition-colors"
              >
                Keep exploring
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsGuestSaveModalOpen(false);
                  setIsAuthModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#852137] hover:bg-[#6f192c] text-white shadow-burgundy-cta flex items-center justify-center gap-1.5 transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign in</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Guided Onboarding Tour */}
      <GuidedTour
        isOpen={isTourOpen}
        steps={ARVIFY_ONBOARDING_TOUR_STEPS}
        currentStepIndex={tourStepIndex}
        onStepChange={setTourStepIndex}
        onClose={handleCloseTour}
        activeSection={activeSection}
        onNavigateSection={setActiveSection}
      />

      {/* Command Palette & Keyboard Shortcuts Modal */}
      <CommandPaletteModal
        isOpen={paletteState.open}
        initialView={paletteState.view}
        onClose={() => setPaletteState((prev) => ({ ...prev, open: false }))}
        onNavigateSection={setActiveSection}
        onCreateProject={handleQuickCreateProject}
        onCreateWorkflow={handleQuickCreateWorkflow}
        onCreateAgent={handleQuickCreateAgent}
        onToggleCopilot={() => setIsCopilotOpen((prev) => !prev)}
        onToggleSidebar={() => {
          if (typeof window !== 'undefined' && window.innerWidth < 1024) {
            setIsMobileSidebarOpen((prev) => !prev);
          } else {
            setIsSidebarCollapsed((prev) => !prev);
          }
        }}
        onToggleDarkMode={toggleDarkMode}
        darkMode={darkMode}
        onStartTour={handleStartTour}
      />

      {/* Keyboard Chord Hint Indicator */}
      {chordPrefix && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[75] bg-[#191c18] border border-[#3d523c] text-[#f5ece5] px-4 py-2 rounded-xl shadow-warm-lg text-xs font-medium flex items-center gap-2 arvify-tour-card-enter">
          <span className="px-1.5 py-0.5 rounded bg-[#3d523c] text-white font-mono text-[11px] uppercase font-bold">
            {chordPrefix}
          </span>
          <span>
            {chordPrefix === 'c'
              ? 'Create: P (Autoship) · W (Workflow) · A (Assistant) · S (Secret)'
              : 'Go to: D (Dashboard) · P (Autoships) · W (Studio) · A (Assistants) · R (Runs) · T (Templates)'}
          </span>
        </div>
      )}

      {/* Contextual Relatable Shortcut Pop-up Guide */}
      <ShortcutGuidePopup
        guide={activeShortcutGuide}
        onDismiss={() => setActiveShortcutGuide(null)}
        onDisableTips={() => {
          setShowShortcutTips(false);
          setActiveShortcutGuide(null);
          try {
            localStorage.setItem('arvify_hide_shortcut_guides', 'true');
          } catch {
            // Ignore storage errors
          }
          showToast('Shortcut pop-up tips hidden (re-enable anytime from ? Help menu)');
        }}
        onOpenAllShortcuts={() => {
          setActiveShortcutGuide(null);
          setPaletteState({ open: true, view: 'shortcuts' });
        }}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#191c18] border border-[#3d523c] text-[#f5ece5] px-4 py-2.5 rounded-xl shadow-warm-lg arvify-section-enter text-xs font-mono flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#38b296]" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <DevMatrixApp />
    </AuthProvider>
  );
}
