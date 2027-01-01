import type { Database } from '@arvify/db/client';
import { HttpError } from '../lib/errors';
import { redactContent, scanContent, type Finding } from '../shared/scanner';
import {
  createWorkflowRepository,
  type WorkflowDto,
  type WorkflowStepDto,
  type WorkflowVisibility
} from '../workflows/repository';
import { createWorkspaceRepository, type WorkspaceDto } from '../workspaces/repository';
import { createWorkspaceService } from '../workspaces/service';
import { createListingRepository, type ListingDto, type ListingRepository } from './repository';
import type { PublishBody, ShareWorkflowBody } from './schemas';

/**
 * Publish / share / public reads (PR4), preserving the pre-deletion
 * Firebase-era route semantics minus Firestore:
 * - Publish (old POST /api/publish): owner or workspace maintainer
 *   only; scan everything that becomes readable; high findings block
 *   with 422 + findings and no listing; on pass, flip workspace
 *   visibility and snapshot a sanitized listing per workflow.
 * - Share (old POST /api/workflows/share): workflow owner or its
 *   workspace owner/maintainer; high findings block unless
 *   autoRedact, which persists the redacted steps; private never blocks.
 * - Public reads (old /api/public/*): no session; allowlist
 *   projections only, free text redacted, connection ids stripped.
 *   Private/missing rows answer 404 so existence is not leaked
 *   (deviation from the old 403-for-private).
 */

export class ScanBlockedError extends HttpError {
  readonly findings: Finding[];
  constructor(message: string, findings: Finding[]) {
    super(422, message);
    this.findings = findings;
  }
}

export interface PublishResult {
  workspaceId: string;
  visibility: 'public' | 'unlisted';
  isPublic: boolean;
  findings: Finding[];
  listing: ListingDto | null;
  listings: ListingDto[];
  workflows: WorkflowDto[];
}

export interface PublicWorkflowProjection {
  id: string;
  listingId: string | null;
  name: string;
  title: string;
  description: string;
  visibility: string;
  isPublic: boolean;
  ownerId: string;
  ownerName: string;
  category: string;
  tags: string[];
  status: string;
  workspaceId: string | null;
  steps: WorkflowStepDto[];
  nodesCount: number;
  forkCount: number;
  forksCount: number;
  requiredApps: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PublicWorkspaceProjection {
  id: string;
  name: string;
  slug: string;
  description: string;
  visibility: string;
  isPublic: boolean;
  license: string;
  readme: string;
  ownerId: string;
  ownerName: string;
  forkCount: number;
  forksCount: number;
  starsCount: number;
  defaultBranch: string;
  currentBranch: string;
  currentHeadCommit: string | null;
  members: Array<{ id: string; userId: string; name: string; role: string }>;
  createdAt: string;
  updatedAt: string;
}

const EXPLORE_WORKFLOW_LIMIT = 25;
const EXPLORE_WORKSPACE_LIMIT = 20;

function redactText(value: string): string {
  return value ? redactContent(value).content : '';
}

/** Redact a serialized value and parse it back (scanner output boundary). */
function redactJson<T>(value: T): T {
  const { content } = redactContent(JSON.stringify(value));
  return JSON.parse(content) as T;
}

function sanitizedStepsOf(workflow: WorkflowDto): WorkflowStepDto[] {
  const redacted = redactJson(workflow);
  return redacted.steps.map((s) => ({ ...s, connectionId: null }));
}

function requiredAppsOf(steps: WorkflowStepDto[]): string[] {
  return [...new Set(steps.map((s) => s.appId).filter(Boolean))];
}

export interface ListingService {
  publish(userId: string, body: PublishBody): Promise<PublishResult>;
  unpublish(userId: string, workspaceId: string): Promise<{ workspaceId: string; visibility: 'private'; isPublic: false }>;
  shareWorkflow(userId: string, workflowId: string, body: ShareWorkflowBody): Promise<{ workflow: WorkflowDto; visibility: WorkflowVisibility; findings: Finding[] }>;
  explore(): Promise<{ workflows: PublicWorkflowProjection[]; workspaces: PublicWorkspaceProjection[] }>;
  getPublicWorkflow(id: string): Promise<PublicWorkflowProjection>;
  getPublicWorkspace(id: string): Promise<{ workspace: PublicWorkspaceProjection; workflows: PublicWorkflowProjection[] }>;
}

export function createListingService(db: Database): ListingService {
  const listingsRepo: ListingRepository = createListingRepository(db);
  const workflowsRepo = createWorkflowRepository(db);
  const workspacesRepo = createWorkspaceRepository(db);
  const workspacesSvc = createWorkspaceService(db);

  async function canPublishWorkspace(userId: string, workspace: WorkspaceDto): Promise<boolean> {
    if (workspace.ownerId === userId) return true;
    const role = await workspacesRepo.getMemberRole(workspace.id, userId);
    return role === 'owner' || role === 'maintainer';
  }

  async function getWorkspaceOr404(id: string): Promise<WorkspaceDto> {
    const workspace = await workspacesRepo.getById(id);
    if (!workspace) throw new HttpError(404, 'Workspace not found.');
    return workspace;
  }

  async function publish(userId: string, body: PublishBody): Promise<PublishResult> {
    const workspace = await getWorkspaceOr404(body.workspaceId);
    if (!(await canPublishWorkspace(userId, workspace))) {
      throw new HttpError(403, 'Only workspace owners or maintainers may publish this repository.');
    }

    const workflows = await workflowsRepo.listForWorkspace(workspace.id);
    const findings: Finding[] = [];
    for (const wf of workflows) {
      findings.push(...scanContent(JSON.stringify(wf, null, 2), `workflows/${wf.id}.json`));
    }
    if (workspace.readme.trim()) {
      findings.push(...scanContent(workspace.readme, 'README.md'));
    }
    if (findings.some((f) => f.severity === 'high')) {
      throw new ScanBlockedError('Publishing blocked: high-severity secrets detected.', findings);
    }

    const created: ListingDto[] = [];
    const updatedWorkflows: WorkflowDto[] = [];
    for (const wf of workflows) {
      const steps = sanitizedStepsOf(wf);
      const listing = await listingsRepo.upsertForWorkflow({
        ownerId: wf.ownerId,
        workflow: wf,
        sanitizedSteps: steps,
        requiredApps: requiredAppsOf(steps)
      });
      created.push(listing);
      const updated =
        (await workflowsRepo.update(wf.id, {
          visibility: body.visibility,
          status: 'published',
          publishedListingId: listing.id
        })) ?? wf;
      updatedWorkflows.push(updated);
    }

    // Visibility flip goes through the workspaces service rules
    // (maintainer/owner gate enforced there as well as above).
    await workspacesSvc.updateForUser(userId, workspace.id, { visibility: body.visibility, currentHeadCommit: workspace.currentHeadCommit });

    return {
      workspaceId: workspace.id,
      visibility: body.visibility,
      isPublic: body.visibility === 'public',
      findings,
      listing: created[0] ?? null,
      listings: created,
      workflows: updatedWorkflows
    };
  }

  async function unpublish(
    userId: string,
    workspaceId: string
  ): Promise<{ workspaceId: string; visibility: 'private'; isPublic: false }> {
    const workspace = await getWorkspaceOr404(workspaceId);
    if (!(await canPublishWorkspace(userId, workspace))) {
      throw new HttpError(403, 'Only workspace owners or maintainers may publish this repository.');
    }
    const workflows = await workflowsRepo.listForWorkspace(workspace.id);
    await listingsRepo.setStatusByWorkflowIds(
      workflows.map((w) => w.id),
      'unpublished'
    );
    for (const wf of workflows) {
      await workflowsRepo.update(wf.id, { visibility: 'private', publishedListingId: null });
    }
    await workspacesSvc.updateForUser(userId, workspace.id, { visibility: 'private', currentHeadCommit: workspace.currentHeadCommit });
    return { workspaceId: workspace.id, visibility: 'private', isPublic: false };
  }

  async function shareWorkflow(
    userId: string,
    workflowId: string,
    body: ShareWorkflowBody
  ): Promise<{ workflow: WorkflowDto; visibility: WorkflowVisibility; findings: Finding[] }> {
    const workflow = await workflowsRepo.getById(workflowId);
    if (!workflow) throw new HttpError(404, 'Workflow not found.');

    let authorized = workflow.ownerId === userId;
    if (!authorized && workflow.workspaceId) {
      const ws = await workspacesRepo.getById(workflow.workspaceId);
      if (ws) authorized = await canPublishWorkspace(userId, ws);
    }
    if (!authorized) {
      throw new HttpError(403, 'You do not have permission to change sharing settings for this workflow.');
    }

    const visibility = body.visibility;
    let candidate = workflow;
    let findings = scanContent(JSON.stringify(candidate, null, 2), 'workflow.json');

    if (visibility !== 'private' && findings.some((f) => f.severity === 'high')) {
      if (body.autoRedact) {
        const redacted = redactJson(candidate);
        candidate = { ...candidate, steps: redacted.steps };
        findings = scanContent(JSON.stringify(candidate, null, 2), 'workflow.json');
      }
      if (findings.some((f) => f.severity === 'high')) {
        throw new ScanBlockedError(
          'Sharing blocked: high-severity secret keys or private addresses were found. Remove them or use Auto-Redact before sharing.',
          findings
        );
      }
    }

    const stepsChanged = JSON.stringify(candidate.steps) !== JSON.stringify(workflow.steps);
    const updated =
      (await workflowsRepo.update(workflow.id, {
        visibility,
        ...(stepsChanged ? { steps: candidate.steps } : {})
      })) ?? workflow;
    return { workflow: updated, visibility, findings };
  }

  function projectWorkflow(
    wf: WorkflowDto,
    listing: ListingDto | null,
    ownerNames: Map<string, string>
  ): PublicWorkflowProjection {
    const redacted = redactJson(wf);
    const steps = listing ? listing.sanitizedSteps : redacted.steps.map((s) => ({ ...s, connectionId: null }));
    const visibility = listing && wf.visibility === 'private' ? 'public' : wf.visibility;
    return {
      id: wf.id,
      listingId: listing?.id ?? wf.publishedListingId ?? null,
      name: wf.title,
      title: wf.title,
      description: redactText(wf.description),
      visibility,
      isPublic: visibility === 'public',
      ownerId: wf.ownerId,
      ownerName: ownerNames.get(wf.ownerId) ?? '',
      category: wf.category,
      tags: wf.tags,
      status: wf.status,
      workspaceId: wf.workspaceId,
      steps,
      nodesCount: steps.length,
      forkCount: listing?.forkCount ?? 0,
      forksCount: listing?.forkCount ?? 0,
      requiredApps: listing?.requiredApps ?? requiredAppsOf(steps),
      createdAt: wf.createdAt,
      updatedAt: wf.updatedAt
    };
  }

  async function workspaceProjection(
    ws: Awaited<ReturnType<ListingRepository['getWorkspaceById']>>,
    ownerNames: Map<string, string>
  ): Promise<PublicWorkspaceProjection> {
    if (!ws) throw new HttpError(404, 'Shared project not found.');
    const members = await listingsRepo.listMembers(ws.id);
    const hasOwner = members.some((m) => m.userId === ws.ownerId);
    if (!hasOwner) {
      members.unshift({
        id: ws.ownerId,
        userId: ws.ownerId,
        name: ownerNames.get(ws.ownerId) ?? '',
        role: 'owner'
      });
    }
    return {
      id: ws.id,
      name: ws.name,
      slug: '',
      description: redactText(ws.description),
      visibility: ws.visibility,
      isPublic: ws.visibility === 'public',
      license: ws.license,
      readme: redactText(ws.readme),
      ownerId: ws.ownerId,
      ownerName: ownerNames.get(ws.ownerId) ?? '',
      forkCount: 0,
      forksCount: 0,
      starsCount: 0,
      defaultBranch: ws.defaultBranch,
      currentBranch: ws.currentBranch,
      currentHeadCommit: ws.currentHeadCommit,
      members,
      createdAt: ws.createdAt,
      updatedAt: ws.updatedAt
    };
  }

  async function explore(): Promise<{
    workflows: PublicWorkflowProjection[];
    workspaces: PublicWorkspaceProjection[];
  }> {
    const [published, publicWorkflows, publicWorkspaces] = await Promise.all([
      listingsRepo.listPublished(EXPLORE_WORKFLOW_LIMIT),
      workflowsRepo.listPublic(EXPLORE_WORKFLOW_LIMIT),
      listingsRepo.listPublicWorkspaces(EXPLORE_WORKSPACE_LIMIT)
    ]);

    const byId = new Map<string, PublicWorkflowProjection>();
    const ownerIds = [
      ...published.map((l) => l.ownerId),
      ...publicWorkflows.map((w) => w.ownerId),
      ...publicWorkspaces.map((w) => w.ownerId)
    ];
    const ownerNames = await listingsRepo.displayNamesForUsers(ownerIds);

    // Published listings first (snapshot steps), then public workflows.
    for (const listing of published) {
      const wf = await workflowsRepo.getById(listing.workflowId);
      if (!wf) continue;
      // Unlisted listings are direct-link only: they stay out of explore.
      const ws = wf.workspaceId ? await listingsRepo.getWorkspaceById(wf.workspaceId) : null;
      const listedVisibility = ws?.visibility ?? wf.visibility;
      if (listedVisibility !== 'public' && wf.visibility !== 'public') continue;
      byId.set(wf.id, projectWorkflow(wf, listing, ownerNames));
    }
    for (const wf of publicWorkflows) {
      if (byId.has(wf.id)) continue;
      const listing = await listingsRepo.getAnyByWorkflowId(wf.id);
      byId.set(
        wf.id,
        projectWorkflow(wf, listing && listing.status === 'published' ? listing : null, ownerNames)
      );
    }

    const workspaces = await Promise.all(
      publicWorkspaces.map((ws) => workspaceProjection(ws, ownerNames))
    );
    return { workflows: [...byId.values()].slice(0, EXPLORE_WORKFLOW_LIMIT), workspaces };
  }

  async function getPublicWorkflow(id: string): Promise<PublicWorkflowProjection> {
    const wf = await workflowsRepo.getById(id);
    const listing = await listingsRepo.getAnyByWorkflowId(id);
    // Accept a listing id as well as a workflow id (old links vary).
    const listingById = wf ? null : await listingsRepo.getById(id);
    const targetListing = listing ?? listingById;
    const targetId = wf?.id ?? targetListing?.workflowId;
    if (!targetId) throw new HttpError(404, 'Shared workflow not found.');
    const target = wf ?? (await workflowsRepo.getById(targetId));
    if (!target) throw new HttpError(404, 'Shared workflow not found.');

    const isPublicWorkflow = target.visibility === 'public' || target.visibility === 'unlisted';
    const publishedListing =
      targetListing && targetListing.status === 'published' ? targetListing : null;
    if (!isPublicWorkflow && !publishedListing) {
      throw new HttpError(404, 'Shared workflow not found.');
    }
    const ownerNames = await listingsRepo.displayNamesForUsers([target.ownerId]);
    return projectWorkflow(target, publishedListing, ownerNames);
  }

  async function getPublicWorkspace(
    id: string
  ): Promise<{ workspace: PublicWorkspaceProjection; workflows: PublicWorkflowProjection[] }> {
    const ws = await listingsRepo.getWorkspaceById(id);
    if (!ws || (ws.visibility !== 'public' && ws.visibility !== 'unlisted')) {
      throw new HttpError(404, 'Shared project not found.');
    }
    const ownerNames = await listingsRepo.displayNamesForUsers([ws.ownerId]);
    const workspace = await workspaceProjection(ws, ownerNames);

    const wsWorkflows = await workflowsRepo.listForWorkspace(id);
    const published = await listingsRepo.listPublishedByWorkflowIds(wsWorkflows.map((w) => w.id));
    const listingByWorkflow = new Map(published.map((l) => [l.workflowId, l]));
    const visible = wsWorkflows.filter(
      (w) => w.visibility === 'public' || w.visibility === 'unlisted' || listingByWorkflow.has(w.id)
    );
    const names = await listingsRepo.displayNamesForUsers(visible.map((w) => w.ownerId));
    return {
      workspace,
      workflows: visible.map((w) => projectWorkflow(w, listingByWorkflow.get(w.id) ?? null, names))
    };
  }

  return { publish, unpublish, shareWorkflow, explore, getPublicWorkflow, getPublicWorkspace };
}
