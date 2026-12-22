import React, { useState } from 'react';
import {
  FolderTree,
  Users,
  Key,
  Workflow,
  Code2,
  Play,
  Clock,
  Plus,
  ArrowRight,
  ShieldCheck,
  Send,
  BookOpen
} from 'lucide-react';
import { ProjectWorkspace, WorkspaceMember, UserRole, ActivityEvent } from '../../shared/types/index';

interface ProjectWorkspaceViewProps {
  workspaces: ProjectWorkspace[];
  activeWorkspace: ProjectWorkspace;
  onSelectWorkspace: (ws: ProjectWorkspace) => void;
  onSaveWorkspace: (ws: ProjectWorkspace) => void;
  onNavigateSection: (sectionKey: string) => void;
  activityEvents: ActivityEvent[];
}

export const ProjectWorkspaceView: React.FC<ProjectWorkspaceViewProps> = ({
  workspaces,
  activeWorkspace,
  onSelectWorkspace,
  onSaveWorkspace,
  onNavigateSection,
  activityEvents
}) => {
  // Invite Collaborator Modal
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('member');

  // Create Workspace Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newWsName, setNewWsName] = useState('');
  const [newWsDesc, setNewWsDesc] = useState('');

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || !inviteName.trim()) return;

    const newMember: WorkspaceMember = {
      id: `wm_${Date.now()}`,
      userId: `usr_${Date.now()}`,
      name: inviteName.trim(),
      email: inviteEmail.trim(),
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
      role: inviteRole,
      joinedAt: new Date().toISOString().split('T')[0]
    };

    onSaveWorkspace({
      ...activeWorkspace,
      members: [...activeWorkspace.members, newMember]
    });

    setShowInviteModal(false);
    setInviteEmail('');
    setInviteName('');
  };

  const handleCreateWorkspace = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWsName.trim()) return;

    const ws: ProjectWorkspace = {
      id: `ws_${Date.now()}`,
      name: newWsName.trim(),
      slug: newWsName.trim().toLowerCase().replace(/\s+/g, '-'),
      description: newWsDesc.trim() || 'Custom project workspace environment.',
      environment: 'development',
      members: [
        {
          id: `wm_owner_${Date.now()}`,
          userId: 'usr_dev_01',
          name: 'Alex Rivera',
          email: 'alex.rivera@devmatrix.io',
          avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
          role: 'owner',
          joinedAt: new Date().toISOString().split('T')[0]
        }
      ],
      apiEndpointIds: [],
      vaultSecretIds: [],
      workflowIds: [],
      snippetIds: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    onSaveWorkspace(ws);
    onSelectWorkspace(ws);
    setShowCreateModal(false);
    setNewWsName('');
    setNewWsDesc('');
  };

  return (
    <div className="space-y-6">
      {/* Workspace Hero Banner - Warm Notion Style */}
      <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-6 shadow-xs transition-colors">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#edf3ec] dark:bg-[#202d1f] border border-[#cdddc9] dark:border-[#384936] text-[#3d523c] dark:text-[#7da575] flex items-center justify-center shrink-0 shadow-xs">
              <FolderTree className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight">
                  {activeWorkspace.name}
                </h2>
                <span className="text-[11px] font-semibold text-[#3d523c] dark:text-[#7da575] bg-[#edf3ec] dark:bg-[#202d1f] px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                  {activeWorkspace.environment}
                </span>
              </div>
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-0.5 leading-relaxed">
                {activeWorkspace.description}
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => setShowInviteModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[#f6f2eb] dark:bg-[#202b20] hover:bg-[#ede7dd] dark:hover:bg-[#283628] text-[#384335] dark:text-[#d3ddd0] text-xs font-semibold rounded-xl border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors"
            >
              <Users className="w-3.5 h-3.5 text-[#5e6659] dark:text-[#9aa897]" />
              <span>Invite Team</span>
            </button>

            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#7a1c30] hover:bg-[#8c223a] text-white font-semibold text-xs rounded-xl transition-all shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>New Workspace</span>
            </button>
          </div>
        </div>

        {/* Project Binding Pillars Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 pt-5 mt-5 border-t border-[#e7dfd5] dark:border-[#2b382a]">
          <button
            onClick={() => onNavigateSection('toolbox')}
            className="p-3.5 bg-[#faf7f2] dark:bg-[#141b14] hover:bg-[#f3eee5] dark:hover:bg-[#1c241c] border border-[#eadecf] dark:border-[#222d21] rounded-2xl text-left transition-all group"
          >
            <div className="flex items-center justify-between text-[#7d8778] dark:text-[#889885] mb-1.5">
              <span className="text-xs font-semibold">API Tester</span>
              <Send className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575] group-hover:translate-x-0.5 transition-transform" />
            </div>
            <div className="text-lg font-bold text-[#191c18] dark:text-[#f0f5ef]">
              {activeWorkspace.apiEndpointIds.length} <span className="text-xs font-normal text-[#7d8778] dark:text-[#889885]">endpoints</span>
            </div>
            <span className="text-xs font-semibold text-[#7a1c30] dark:text-[#f092a8] mt-1.5 block">
              Open Tester →
            </span>
          </button>

          <button
            onClick={() => onNavigateSection('vault')}
            className="p-3.5 bg-[#faf7f2] dark:bg-[#141b14] hover:bg-[#f3eee5] dark:hover:bg-[#1c241c] border border-[#eadecf] dark:border-[#222d21] rounded-2xl text-left transition-all group"
          >
            <div className="flex items-center justify-between text-[#7d8778] dark:text-[#889885] mb-1.5">
              <span className="text-xs font-semibold">Secure Vault</span>
              <Key className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575] group-hover:translate-x-0.5 transition-transform" />
            </div>
            <div className="text-lg font-bold text-[#191c18] dark:text-[#f0f5ef]">
              {activeWorkspace.vaultSecretIds.length} <span className="text-xs font-normal text-[#7d8778] dark:text-[#889885]">secrets</span>
            </div>
            <span className="text-xs font-semibold text-[#7a1c30] dark:text-[#f092a8] mt-1.5 block">
              Open Vault →
            </span>
          </button>

          <button
            onClick={() => onNavigateSection('automation')}
            className="p-3.5 bg-[#faf7f2] dark:bg-[#141b14] hover:bg-[#f3eee5] dark:hover:bg-[#1c241c] border border-[#eadecf] dark:border-[#222d21] rounded-2xl text-left transition-all group"
          >
            <div className="flex items-center justify-between text-[#7d8778] dark:text-[#889885] mb-1.5">
              <span className="text-xs font-semibold">Automations</span>
              <Workflow className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575] group-hover:translate-x-0.5 transition-transform" />
            </div>
            <div className="text-lg font-bold text-[#191c18] dark:text-[#f0f5ef]">
              {activeWorkspace.workflowIds.length} <span className="text-xs font-normal text-[#7d8778] dark:text-[#889885]">workflows</span>
            </div>
            <span className="text-xs font-semibold text-[#7a1c30] dark:text-[#f092a8] mt-1.5 block">
              Open Automations →
            </span>
          </button>

          <button
            onClick={() => onNavigateSection('library')}
            className="p-3.5 bg-[#faf7f2] dark:bg-[#141b14] hover:bg-[#f3eee5] dark:hover:bg-[#1c241c] border border-[#eadecf] dark:border-[#222d21] rounded-2xl text-left transition-all group"
          >
            <div className="flex items-center justify-between text-[#7d8778] dark:text-[#889885] mb-1.5">
              <span className="text-xs font-semibold">My Library</span>
              <BookOpen className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575] group-hover:translate-x-0.5 transition-transform" />
            </div>
            <div className="text-lg font-bold text-[#191c18] dark:text-[#f0f5ef]">
              {activeWorkspace.snippetIds.length} <span className="text-xs font-normal text-[#7d8778] dark:text-[#889885]">saved items</span>
            </div>
            <span className="text-xs font-semibold text-[#7a1c30] dark:text-[#f092a8] mt-1.5 block">
              Open Library →
            </span>
          </button>
        </div>
      </div>

      {/* Main Split: Collaborators & Live Activity Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 6 Cols: Collaborators & Roles */}
        <div className="lg:col-span-6 bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 space-y-4 shadow-xs transition-colors">
          <div className="flex items-center justify-between border-b border-[#ece6dc] dark:border-[#263325] pb-3">
            <div>
              <h3 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">
                Team Collaborators
              </h3>
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-0.5">
                Access permissions for APIs, secrets, and workflows
              </p>
            </div>
            <button
              onClick={() => setShowInviteModal(true)}
              className="text-xs font-semibold text-[#7a1c30] dark:text-[#f092a8] hover:underline flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Invite
            </button>
          </div>

          <div className="space-y-2.5">
            {activeWorkspace.members.map((member) => (
              <div
                key={member.id}
                className="flex items-center justify-between p-3 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#222d21] text-xs transition-colors"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={member.avatar}
                    alt={member.name}
                    className="w-8 h-8 rounded-full object-cover ring-2 ring-[#3d523c]/20"
                  />
                  <div>
                    <h4 className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">{member.name}</h4>
                    <p className="text-[11px] text-[#7d8778] dark:text-[#889885]">{member.email}</p>
                  </div>
                </div>

                <span
                  className={`text-[11px] uppercase font-semibold px-2.5 py-0.5 rounded-full border ${
                    member.role === 'owner'
                      ? 'bg-[#fbf3f5] dark:bg-[#351821] text-[#7a1c30] dark:text-[#f092a8] border-[#e2b0bc] dark:border-[#5f2937]'
                      : member.role === 'admin'
                      ? 'bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] border-[#cdddc9] dark:border-[#384936]'
                      : 'bg-[#f6f2eb] dark:bg-[#1a221a] text-[#5e6659] dark:text-[#9aa897] border-[#ded5c7] dark:border-[#2b382a]'
                  }`}
                >
                  {member.role}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-2 text-[11px] text-[#7d8778] dark:text-[#889885] space-y-1 border-t border-[#ece6dc] dark:border-[#263325]">
            <div>• <strong className="text-[#191c18] dark:text-[#f0f5ef]">Owner:</strong> Full admin, credential rotation, and billing</div>
            <div>• <strong className="text-[#191c18] dark:text-[#f0f5ef]">Admin:</strong> Vault access, n8n deployment, and member invites</div>
            <div>• <strong className="text-[#191c18] dark:text-[#f0f5ef]">Member:</strong> Execute endpoints, view docs, and inspect logs</div>
          </div>
        </div>

        {/* Right 6 Cols: Live Activity Stream */}
        <div className="lg:col-span-6 bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 space-y-4 shadow-xs transition-colors">
          <div className="flex items-center justify-between border-b border-[#ece6dc] dark:border-[#263325] pb-3">
            <div>
              <h3 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">
                Recent Workspace Activity
              </h3>
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-0.5">
                Real-time updates across all workspace modules
              </p>
            </div>
            <span className="w-2.5 h-2.5 rounded-full bg-[#3d523c] dark:bg-[#5b8753]" />
          </div>

          <div className="space-y-2 max-h-[380px] overflow-y-auto">
            {activityEvents.map((evt) => (
              <div
                key={evt.id}
                className="flex items-start gap-3 p-3 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#222d21] text-xs transition-colors"
              >
                <span className="p-1.5 rounded-lg bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] shrink-0 mt-0.5">
                  <Clock className="w-3.5 h-3.5" />
                </span>
                <div className="flex-1 space-y-0.5">
                  <p className="text-[#191c18] dark:text-[#f0f5ef] text-xs font-medium leading-snug">{evt.title}</p>
                  <div className="flex items-center gap-2 text-[11px] text-[#7d8778] dark:text-[#889885]">
                    <span className="font-semibold text-[#3d523c] dark:text-[#7da575]">{evt.section}</span>
                    <span>•</span>
                    <span>{evt.actor}</span>
                    <span>•</span>
                    <span>{evt.timestamp}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Invite Member Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#ece6dc] dark:border-[#263325]">
              <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">Invite Team Member</h3>
              <button
                onClick={() => setShowInviteModal(false)}
                className="text-xs text-[#7d8778] hover:text-[#191c18] dark:hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleInviteSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="e.g. Elena Rostova"
                  className="w-full bg-[#f6f2eb] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="elena@company.com"
                  className="w-full bg-[#f6f2eb] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">Workspace Role</label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as any)}
                  className="w-full bg-[#f6f2eb] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
                >
                  <option value="member">Member (Run APIs, view docs)</option>
                  <option value="admin">Admin (Manage vault & integrations)</option>
                  <option value="viewer">Viewer (Read-only)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="px-4 py-2 text-xs text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#7a1c30] hover:bg-[#8c223a] text-white font-semibold rounded-xl shadow-xs transition-colors"
                >
                  Send Invitation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Workspace Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#ece6dc] dark:border-[#263325]">
              <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">Create New Workspace</h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-xs text-[#7d8778] hover:text-[#191c18] dark:hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateWorkspace} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">Workspace Name</label>
                <input
                  type="text"
                  required
                  value={newWsName}
                  onChange={(e) => setNewWsName(e.target.value)}
                  placeholder="e.g. Production n8n Cluster"
                  className="w-full bg-[#f6f2eb] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">Description</label>
                <textarea
                  rows={3}
                  value={newWsDesc}
                  onChange={(e) => setNewWsDesc(e.target.value)}
                  placeholder="Describe the target project environment and purpose..."
                  className="w-full bg-[#f6f2eb] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-xs text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#3d523c] hover:bg-[#466c40] text-white font-semibold rounded-xl shadow-xs transition-colors"
                >
                  Create Workspace
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
