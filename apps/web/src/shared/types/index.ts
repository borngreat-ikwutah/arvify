/**
 * DevMatrix Ecosystem - Core Type Definitions
 * Covers all 8 modules and shared workspace state
 */

// Global User & Workspace Types
export type UserRole = 'owner' | 'admin' | 'member' | 'contributor' | 'viewer';

export interface UserProfile {
  id: string;
  name: string;
  username: string;
  email: string;
  avatar: string;
  role: string;
  reputation: number;
  bio: string;
  badges: string[];
  skills: string[];
  contributionsCount: number;
}

export type WorkspaceVisibility = 'private' | 'unlisted' | 'public';
export type WorkspaceInviteRole = 'maintainer' | 'write' | 'read';
export type WorkspaceCollabRole = 'owner' | WorkspaceInviteRole;
export type WorkspaceInviteStatus = 'pending' | 'accepted' | 'revoked';

export interface WorkspaceMember {
  id: string;
  userId: string;
  name: string;
  email: string;
  avatar: string;
  role: UserRole;
  joinedAt: string;
}

export interface WorkspaceMemberRecord {
  uid: string;
  role: WorkspaceCollabRole;
  addedBy: string;
  addedAt: string;
  displayName: string;
  email: string;
  inviteId?: string;
}

export interface WorkspaceInvite {
  id: string;
  email: string;
  role: WorkspaceInviteRole;
  invitedBy: string;
  status: WorkspaceInviteStatus;
  createdAt: string;
  expiresAt: string;
  workspaceId?: string;
  workspaceName?: string;
}

export interface WorkspacePresence {
  uid: string;
  displayName: string;
  avatar?: string;
  workflowId?: string;
  workflowName?: string;
  mode: 'viewing' | 'editing';
  lastActiveAt: string;
}

export type WorkspaceActivityAction =
  | 'workflow_updated'
  | 'workflow_cloned'
  | 'workflow_shared'
  | 'workflow_exported'
  | 'agent_updated'
  | 'commit_pushed'
  | 'member_joined'
  | 'invite_sent'
  | 'visibility_changed';

export interface WorkspaceActivityItem {
  id: string;
  workspaceId: string;
  actorId: string;
  actorName: string;
  actorAvatar?: string;
  action: WorkspaceActivityAction;
  targetName: string;
  details?: string;
  timestamp: string;
}

export interface RepositoryFile {
  path: string;
  name: string;
  type: 'workflow' | 'agent' | 'doc' | 'config' | 'schema' | 'prompt' | 'dsl';
  platform?: AutomationPlatformType;
  content: string;
  sha: string;
  sizeBytes: number;
  updatedAt: string;
}

export interface RepositoryBlob {
  sha: string;
  content: string;
  sizeBytes: number;
  updatedAt: string;
}

export interface RepositoryCommitFileEntry {
  path: string;
  name: string;
  type: RepositoryFile['type'];
  platform?: AutomationPlatformType;
  sha: string;
  sizeBytes: number;
  updatedAt: string;
}

export interface CommitStats {
  additions: number;
  deletions: number;
  filesChanged: number;
}

export interface RepositoryCommit {
  id: string; // SHA-1 hash (e.g. "a3f89e2...")
  parentCommitId: string | null;
  branch: string;
  author: {
    id: string;
    name: string;
    avatar: string;
    email?: string;
  };
  message: string;
  timestamp: string;
  tree: Record<string, RepositoryFile>;
  fileIndex?: Record<string, RepositoryCommitFileEntry>;
  stats: CommitStats;
}

export interface RepositoryBranch {
  name: string;
  headCommitId: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  isDefault?: boolean;
}

export interface AiPrReviewSuggestion {
  file: string;
  severity: 'info' | 'warning' | 'critical';
  comment: string;
}

export interface AiPrReview {
  verdict: 'approve' | 'comment' | 'request_changes';
  summary: string;
  securityChecksPassed: boolean;
  suggestions: AiPrReviewSuggestion[];
  reviewedAt: string;
}

export interface PullRequest {
  id: string;
  number: number;
  title: string;
  description: string;
  author: {
    id: string;
    name: string;
    avatar: string;
  };
  sourceBranch: string;
  targetBranch: string;
  status: 'open' | 'merged' | 'closed';
  diffSummary: CommitStats;
  aiReviewSummary?: string;
  aiReview?: AiPrReview;
  mergedAt?: string;
  mergedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectWorkspace {
  id: string;
  name: string;
  slug: string;
  description: string;
  environment: 'development' | 'staging' | 'production';
  members: WorkspaceMember[];
  apiEndpointIds: string[];
  vaultSecretIds: string[];
  workflowIds: string[];
  snippetIds: string[];
  ownerId?: string;
  ownerName?: string;
  isPublic?: boolean;
  visibility?: WorkspaceVisibility;
  license?: string;
  readme?: string;
  tags?: string[];
  agentIds?: string[];
  starsCount?: number;
  forksCount?: number;
  category?: string;
  isArchived?: boolean;
  version?: string;
  defaultBranch?: string;
  currentBranch?: string;
  currentHeadCommit?: string;
  branches?: RepositoryBranch[];
  commits?: RepositoryCommit[];
  pullRequests?: PullRequest[];
  files?: Record<string, RepositoryFile>;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AutomationProject = ProjectWorkspace;
export type AutomationRepository = ProjectWorkspace;

export type AutomationTemplateCategory =
  | 'Business Automation'
  | 'Accounting and Finance'
  | 'Marketing'
  | 'Customer Management'
  | 'Human Resources'
  | 'Productivity'
  | 'AI Agents'
  | 'Data Processing'
  | 'Content Automation'
  | 'E-commerce';

export interface AutomationTemplate {
  id: string;
  title: string;
  description: string;
  category: AutomationTemplateCategory;
  requiredIntegrations: string[];
  workflowStructure: {
    nodeCount: number;
    triggerType: 'webhook' | 'schedule' | 'manual' | 'cron';
    nodes: Array<{
      name: string;
      type: string;
      description?: string;
    }>;
  };
  setupInstructions: string[];
  configurationRequirements: string[];
  creator: {
    name: string;
    avatar?: string;
    role?: string;
  };
  workflowBlueprint?: any;
  starsCount: number;
  downloadsCount: number;
  featured?: boolean;
  isDemo?: boolean;
  createdAt?: string;
}

// 1. Developer Toolbox Types
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS' | 'HEAD';

export interface ApiHeader {
  key: string;
  value: string;
  enabled: boolean;
}

export interface ApiParam {
  key: string;
  value: string;
  enabled: boolean;
}

export interface ApiEndpoint {
  id: string;
  workspaceId: string;
  name: string;
  method: HttpMethod;
  url: string;
  category: string;
  description?: string;
  headers: ApiHeader[];
  params: ApiParam[];
  authType: 'none' | 'bearer' | 'basic' | 'apikey' | 'vault';
  authConfig: {
    token?: string;
    username?: string;
    password?: string;
    keyName?: string;
    keyValue?: string;
    vaultSecretId?: string;
  };
  bodyType: 'none' | 'json' | 'form-data' | 'raw';
  bodyContent: string;
  lastExecutedAt?: string;
  lastStatus?: number;
  lastLatencyMs?: number;
}

export interface ApiResponseData {
  status: number;
  statusText: string;
  latencyMs: number;
  headers: Record<string, string>;
  data: any;
  sizeBytes: number;
  timestamp: string;
}

export interface WebhookPayload {
  id: string;
  endpointId: string;
  timestamp: string;
  method: string;
  headers: Record<string, string>;
  queryParams: Record<string, string>;
  body: any;
  ipAddress: string;
  sizeBytes: number;
}

export interface WebhookEndpoint {
  id: string;
  workspaceId: string;
  name: string;
  slug: string;
  url: string;
  defaultStatusCode: number;
  responseBody: string;
  active: boolean;
  createdAt: string;
  payloads: WebhookPayload[];
}

// 2. Code & Resource Library Types
export type ResourceType = 'snippet' | 'script' | 'payload' | 'workflow' | 'documentation';
export type ProgrammingLanguage = 'typescript' | 'javascript' | 'python' | 'bash' | 'sql' | 'json' | 'go' | 'rust' | 'markdown';

export interface CodeVersion {
  versionNumber: number;
  content: string;
  changelog: string;
  timestamp: string;
  author: string;
}

export interface CodeResource {
  id: string;
  workspaceId: string;
  title: string;
  description: string;
  type: ResourceType;
  language: ProgrammingLanguage;
  content: string;
  tags: string[];
  isPublic: boolean;
  author: {
    id: string;
    name: string;
    avatar: string;
  };
  versions: CodeVersion[];
  forkCount: number;
  starsCount: number;
  createdAt: string;
  updatedAt: string;
}

// 3. Secure Developer Vault Types
export type SecretCategory = 'api_key' | 'token' | 'database_url' | 'env_var' | 'certificate' | 'oauth_secret' | 'private_key';
export type SecretEnvironment = 'development' | 'staging' | 'production' | 'testing';

export interface VaultSecret {
  id: string;
  workspaceId: string;
  name: string;
  category: SecretCategory;
  environment: SecretEnvironment;
  ciphertext: string;       // Base64 encrypted AES-GCM
  iv: string;               // Base64 96-bit IV
  authTag: string;          // Base64 GCM Tag
  salt: string;             // Base64 derivation salt
  decryptedValue?: string;  // Ephemeral only in client memory when unlocked
  description?: string;
  tags?: string[];
  version?: number;
  lastRotatedAt: string;
  createdBy: string;
  accessCount: number;
  ownerId?: string;
  isDemo?: boolean;
}

export type VaultAuditAction =
  | 'vault_initialized'
  | 'vault_unlocked'
  | 'vault_locked'
  | 'failed_unlock_attempt'
  | 'create'
  | 'decrypt'
  | 'rotate'
  | 'delete'
  | 'export'
  | 'restore';

export interface VaultAuditLog {
  id: string;
  secretId: string;
  secretName: string;
  action: VaultAuditAction;
  actor: string;
  deviceInfo?: string;
  ipAddress?: string;
  timestamp: string;
  ownerId?: string;
}

export interface VaultMetadata {
  id: string; // usually 'canary'
  ownerId: string;
  canaryCiphertext: string;
  canaryIv: string;
  canaryAuthTag: string;
  salt: string;
  iterations: number;
  algorithm: string;
  createdAt: string;
  updatedAt: string;
}

export interface VaultBackupEnvelope {
  version: 'devmatrix_vault_v2';
  exportedAt: string;
  vaultMetadata: {
    salt: string;
    iterations: number;
    algorithm: string;
    canaryCiphertext: string;
    canaryIv: string;
    canaryAuthTag: string;
  };
  secretsCount: number;
  encryptedSecrets: Omit<VaultSecret, 'decryptedValue'>[];
  checksum: string;
}

// 4. Automation Studio Types (n8n Integration)
export type WorkflowNodeStatus = 'idle' | 'running' | 'success' | 'error' | 'ready';
export type WorkflowNodeType =
  | 'trigger'
  | 'action'
  | 'ai_agent'
  | 'condition'
  | 'webhook'
  | 'http'
  | 'http_request'
  | 'schedule'
  | 'code'
  | 'notification'
  | 'end'
  | 'manual';

export interface WorkflowNode {
  id: string;
  name: string;
  type: WorkflowNodeType;
  icon?: string;
  x?: number;
  y?: number;
  /** Canonical Arvify step fields (Task 5 data model) */
  appId?: string;
  actionId?: string;
  connectionId?: string | null;
  config?: Record<string, any>;
  position?: { x: number; y: number };
  parameters: Record<string, any>;
  status?: WorkflowNodeStatus;
  outputPreview?: any;
}

export interface WorkflowConnection {
  fromNodeId: string;
  toNodeId: string;
  fromOutput?: number;
  toInput?: number;
}

export interface N8nWorkflow {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  active: boolean;
  n8nId?: string;
  nodes: WorkflowNode[];
  connections: WorkflowConnection[];
  triggerType: 'webhook' | 'cron' | 'event' | 'manual' | 'schedule';
  lastRunStatus?: 'success' | 'failed' | 'running';
  lastRunAt?: string;
  executionsCount: number;
  tags: string[];
  source?: 'cluster' | 'demo' | 'user';
  category?: 'DevOps & SRE' | 'Customer Ops' | 'Data & AI' | 'Fintech' | 'Security & Auth' | 'General' | 'Operations' | string;
  requiredIntegrations?: string[];
  associatedWorkspaceIds?: string[];
  ownerId?: string;
  ownerName?: string;
  visibility?: WorkspaceVisibility;
  isPublic?: boolean;
  clonedFromId?: string;
  clonedFromName?: string;
  sourcePlatform?: 'arvify' | 'n8n' | 'make' | 'zapier' | 'dify';
  sanitizedForTemplate?: boolean;
  isDemo?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface WorkflowExecutionLog {
  id: string;
  workflowId: string;
  nodeId: string;
  nodeName: string;
  status: 'running' | 'success' | 'failed';
  durationMs: number;
  input: any;
  output: any;
  error?: string;
  timestamp: string;
}

// Extensible Multi-Platform Automation Types
export type AutomationPlatformType = 'n8n' | 'dify' | 'make' | 'zapier' | 'custom_engine';

export interface ConnectedPlatform {
  id: string;
  type: AutomationPlatformType;
  name: string;
  instanceUrl: string;
  status: 'connected' | 'available' | 'disconnected' | 'error';
  lastTestedAt?: string;
  vaultSecretId?: string; // Reference to credential in DevMatrix Secure Vault
  metadata?: {
    version?: string;
    workflowCount?: number;
    latencyMs?: number;
    errorDetails?: string;
  };
  ownerId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowDocSection {
  title: string;
  content: string;
  status: 'determined' | 'partial' | 'unspecified';
}

export interface WorkflowDocumentation {
  id: string;
  workflowId: string;
  workflowName: string;
  platformType: AutomationPlatformType;
  markdown: string;
  sections: WorkflowDocSection[];
  externalServices: string[];
  nodesAnalyzedCount: number;
  unresolvedDependenciesCount: number;
  lastGeneratedAt: string;
  updatedAt: string;
  ownerId?: string;
  workspaceId?: string;
}

// 5. Video Learning Centre Types
export interface VideoChapter {
  title: string;
  timestampSeconds: number;
  durationLabel: string;
}

export interface DownloadableAsset {
  name: string;
  type: 'code_zip' | 'pdf_guide' | 'n8n_template' | 'dataset';
  sizeLabel: string;
  downloadUrl: string;
}

export interface VideoLesson {
  id: string;
  courseId: string;
  title: string;
  description: string;
  durationSeconds: number;
  videoUrl: string;
  order: number;
  chapters: VideoChapter[];
  assets: DownloadableAsset[];
  completed?: boolean;
}

export interface VideoCourse {
  id: string;
  title: string;
  slug: string;
  summary: string;
  instructor: {
    name: string;
    role: string;
    avatar: string;
  };
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  durationTotal: string;
  thumbnail: string;
  enrolledCount: number;
  rating: number;
  category: 'AI & Agents' | 'n8n & Workflows' | 'API Engineering' | 'Security';
  lessons: VideoLesson[];
  progressPercent: number;
}

// 6. Developer Community Types
export interface CommunityComment {
  id: string;
  author: UserProfile;
  content: string;
  createdAt: string;
  upvotes: number;
  isSolution?: boolean;
}

export interface CommunityDiscussion {
  id: string;
  title: string;
  category: 'q_and_a' | 'architecture' | 'ai_prompts' | 'showcase';
  author: UserProfile;
  content: string;
  codeSnippet?: {
    language: string;
    code: string;
  };
  tags: string[];
  upvotes: number;
  answersCount: number;
  hasAcceptedSolution: boolean;
  createdAt: string;
  comments: CommunityComment[];
}

export interface CommunityGroup {
  id: string;
  name: string;
  slug: string;
  description: string;
  membersCount: number;
  icon: string;
  category: string;
  isMember: boolean;
}

// 7. Resource Marketplace Types
export type MarketplaceCategory = 'workflow' | 'template' | 'ai_agent' | 'integration' | 'course';

export interface MarketplaceItem {
  id: string;
  title: string;
  creator: UserProfile;
  category: MarketplaceCategory;
  summary: string;
  description: string;
  priceUsd: number; // 0 = free
  rating: number;
  reviewsCount: number;
  downloadsCount: number;
  license: 'MIT' | 'Commercial' | 'Extended Team';
  tags: string[];
  thumbnail: string;
  manifest: {
    version: string;
    dependencies: string[];
    compatibleWith: string[];
    entrypoint?: string;
    schema?: any;
  };
  installed?: boolean;
}

// Activity Event Log
export interface ActivityEvent {
  id: string;
  section: 'toolbox' | 'library' | 'vault' | 'automation' | 'learning' | 'community' | 'marketplace' | 'workspace' | 'connect' | 'arcade' | 'knowledge';
  action: string;
  title: string;
  actor: string;
  timestamp: string;
  isDemo?: boolean;
}

// 8. DevMatrix Connect (Messaging & Channels)
export type ConversationType = 'direct' | 'group' | 'channel' | 'project';

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  text: string;
  timestamp: string;
  read: boolean;
  codeSnippet?: {
    language: string;
    code: string;
  };
  attachments?: {
    name: string;
    url: string;
    sizeLabel: string;
    type: string;
  }[];
  reactions?: Record<string, string[]>; // emoji -> userIds[]
  replyToId?: string;
}

export interface ConnectConversation {
  id: string;
  type: ConversationType;
  title: string;
  description?: string;
  avatar?: string;
  participants: {
    userId: string;
    name: string;
    avatar: string;
    role: string;
    status: 'online' | 'away' | 'offline';
  }[];
  unreadCount: number;
  lastMessage?: {
    text: string;
    senderName: string;
    timestamp: string;
  };
  channelCategory?: 'general' | 'ai_automation' | 'web_dev' | 'creative_tech' | 'programming' | 'career' | 'help';
  workspaceId?: string;
  createdAt: string;
}

// 9. DevMatrix Arcade (Gamified Developer Learning)
export type ArcadeGameType = 'bug_hunt' | 'code_trivia' | 'json_puzzle' | 'api_detective' | 'workflow_builder' | 'logic_challenge';

export interface ArcadeChallenge {
  id: string;
  type: ArcadeGameType;
  title: string;
  description: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';
  xpReward: number;
  timeLimitSeconds?: number;
  questionOrPrompt: string;
  codeSnippet?: string;
  options?: string[];
  correctAnswerIndex?: number;
  explanation: string;
  category: string;
  tags: string[];
}

export interface PlayerStats {
  xp: number;
  level: number;
  rankTitle: string;
  completedChallengesCount: number;
  dailyStreak: number;
  completedChallengeIds: string[];
  badges: {
    id: string;
    name: string;
    description: string;
    icon: string;
    unlockedAt: string;
  }[];
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  avatar: string;
  xp: number;
  level: number;
  badgeCount: number;
}

// 10. AI Agent Types
export interface AgentToolConfig {
  id: string;
  name: string;
  type: 'api_tool' | 'n8n_flow' | 'vault_secret' | 'rag_knowledge' | 'webhook';
  description: string;
  enabled: boolean;
  endpointOrId?: string;
  isConnected?: boolean;
  status?: 'connected' | 'not_configured' | 'error';
}

export interface AIAgent {
  id: string;
  workspaceId: string;
  name: string;
  tagline: string;
  description: string;
  avatar: string;
  status: 'configured' | 'tested' | 'deployed' | 'active' | 'draft' | 'paused';
  model: string;
  temperature: number;
  systemPrompt: string;
  instructions: string[];
  tools: AgentToolConfig[];
  knowledgeSources: {
    id: string;
    name: string;
    type: 'docs' | 'workspace' | 'url' | 'code';
    size: string;
    kbDocId?: string;
    scope?: KnowledgeScope;
    workspaceId?: string;
  }[];
  memoryConfig: {
    enabled: boolean;
    windowSize: number;
    memoryType: 'buffer' | 'summary' | 'vector';
  };
  evaluationsCount: number;
  lastExecutedAt?: string;
  lastTestedAt?: string;
  lastEvaluationResult?: {
    response: string;
    latencyMs: number;
    tokensUsed: number;
    timestamp: string;
    model?: string;
    requestedModel?: string;
    fallbackUsed?: boolean;
    fallbackNote?: string;
    citations?: KnowledgeCitation[];
  };
  ownerId?: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

// 11. Workflow Execution Monitor Types
export interface ExecutionRun {
  id: string;
  workflowId: string;
  workflowName: string;
  platform?: 'arvify' | 'n8n' | 'dify' | 'make' | 'zapier' | 'custom';
  trigger: string;
  status: 'success' | 'running' | 'error' | 'waiting';
  durationMs: number;
  startedAt: string;
  stepsTotal?: number;
  stepsCompleted?: number;
  stepsExecuted?: number;
  outputData?: any;
  errorMessage?: string;
  inputPayload?: any;
  outputPayload?: any;
  nodeExecutions?: {
    nodeId: string;
    nodeName: string;
    status: 'success' | 'running' | 'error' | 'skipped';
    durationMs: number;
  }[];
  isDemo?: boolean;
  /** Number of Arvify credits deducted for this run. */
  creditCost?: number;
}

// 12. Showcase & Opportunities Types
export interface ShowcaseItem {
  id: string;
  title: string;
  author: {
    name: string;
    avatar: string;
    role: string;
  };
  description: string;
  upvotes: number;
  views: number;
  category: 'agent' | 'n8n' | 'make' | 'custom';
  coverImage: string;
  tags: string[];
  liveDemoUrl?: string;
  githubUrl?: string;
}

export interface OpportunityItem {
  id: string;
  title: string;
  company: string;
  location: string;
  rate: string;
  type: 'contract' | 'full-time' | 'bounty';
  description: string;
  skills: string[];
  postedAt: string;
  applicantsCount: number;
}

// 13. DevMatrix AI Assistant Types
export interface AiChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  codeSnippet?: string;
  model?: string;
  fallbackNote?: string;
  citations?: KnowledgeCitation[];
  proposal?: {
    type: 'workflow' | 'agent';
    title: string;
    description: string;
    payload: any;
  };
}

export interface AiConversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: AiChatMessage[];
  context?: {
    workflowId?: string;
    agentId?: string;
    section?: string;
  };
  ownerId?: string;
}

// 14. Knowledge Base & Grounded RAG Types
export type KnowledgeCategory = 'security' | 'automations' | 'apis' | 'architecture' | 'runbooks';
export type KnowledgeScope = 'global' | 'repository';

export interface KnowledgeChunk {
  id: string;
  docId: string;
  docTitle: string;
  scope: KnowledgeScope;
  workspaceId?: string;
  workspaceName?: string;
  heading?: string;
  text: string;
  tokensCount: number;
  order: number;
}

export interface KnowledgeCitation {
  docId: string;
  docTitle: string;
  scope: KnowledgeScope;
  workspaceId?: string;
  workspaceName?: string;
  chunkId: string;
  excerpt: string;
  score: number;
}

export interface KnowledgeDocument {
  id: string;
  title: string;
  summary: string;
  markdownContent: string;
  category: KnowledgeCategory;
  categoryLabel: string;
  scope: KnowledgeScope;
  workspaceId?: string;
  workspaceName?: string;
  tags: string[];
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  readTime: string;
  authorId: string;
  authorName: string;
  ownerId?: string;
  isPublic: boolean;
  isStarter?: boolean;
  isDemo?: boolean;
  chunks: KnowledgeChunk[];
  syncedRepoPath?: string;
  keyPoints?: string[];
  bestPractices?: string[];
  codeExample?: {
    language: string;
    code: string;
  };
  suggestedTool?: {
    label: string;
    sectionKey: string;
  };
  createdAt: string;
  updatedAt: string;
}


