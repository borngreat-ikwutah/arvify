import React, { useEffect, useState } from 'react';
import {
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  ShieldCheck,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  Lock
} from 'lucide-react';
import { getAppById } from './appCatalog';
import {
  ConnectionRecord,
  createConnection,
  deleteConnection,
  getConnectableApps,
  getCredentialSchemaForApp,
  listConnections,
  renameConnection,
  refreshConnections,
  subscribeConnections
} from './connectionsService';
import { AppIcon, getAppAccentClasses } from './AppIcon';
import {
  connectGoogleWorkspace,
  disconnectGoogleWorkspace,
  getWorkspaceUserEmail,
  isWorkspaceConnected,
  subscribeWorkspaceAuth
} from './googleWorkspaceService';

interface NewConnectionModalProps {
  isOpen: boolean;
  initialAppId?: string;
  lockApp?: boolean;
  onClose: () => void;
  onCreated: (connection: ConnectionRecord) => void;
}

export const NewConnectionModal: React.FC<NewConnectionModalProps> = ({
  isOpen,
  initialAppId,
  lockApp = false,
  onClose,
  onCreated
}) => {
  const connectableApps = getConnectableApps();
  const [selectedAppId, setSelectedAppId] = useState(
    initialAppId || connectableApps[0]?.id || ''
  );
  const [connectionName, setConnectionName] = useState('');
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const nextAppId = initialAppId || connectableApps[0]?.id || '';
    setSelectedAppId(nextAppId);
    const app = getAppById(nextAppId);
    setConnectionName(app ? `My ${app.name}` : '');
    const schema = getCredentialSchemaForApp(nextAppId);
    const defaults: Record<string, string> = {};
    schema?.fields.forEach((f) => {
      defaults[f.key] = f.defaultValue || '';
    });
    setFieldValues(defaults);
    setError(null);
  }, [isOpen, initialAppId]);

  const handleAppChange = (appId: string) => {
    setSelectedAppId(appId);
    const app = getAppById(appId);
    setConnectionName(app ? `My ${app.name}` : '');
    const schema = getCredentialSchemaForApp(appId);
    const defaults: Record<string, string> = {};
    schema?.fields.forEach((f) => {
      defaults[f.key] = f.defaultValue || '';
    });
    setFieldValues(defaults);
    setError(null);
  };

  if (!isOpen) return null;

  const activeApp = getAppById(selectedAppId);
  const schema = getCredentialSchemaForApp(selectedAppId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await createConnection({
      name: connectionName,
      appId: selectedAppId,
      fields: fieldValues
    });
    if (!res.ok || !res.connection) {
      setError(res.error || 'Could not save connection.');
      return;
    }
    // Clear sensitive inputs immediately from React state
    setFieldValues({});
    setError(null);
    onCreated(res.connection);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          setFieldValues({});
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-label="New connection"
    >
      <div className="w-full sm:max-w-md bg-[#fffdf9] dark:bg-[#182018] border border-[#dfd6c8] dark:border-[#2c3a2b] rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#ece4da] dark:border-[#243023]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="p-2 rounded-xl bg-[#3d523c] text-white shrink-0">
              <KeyRound className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef] truncate">
                New Connection
              </h3>
              <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897] truncate">
                {activeApp ? `${activeApp.name} · ${schema?.label || 'Credentials'}` : 'Choose an app'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setFieldValues({});
              onClose();
            }}
            className="p-1.5 rounded-lg text-[#6d7768] hover:text-[#191c18] dark:hover:text-white hover:bg-[#f2ece3] dark:hover:bg-[#232f22]"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto text-xs">
          {!lockApp && (
            <div className="space-y-1">
              <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef]">
                App <span className="text-[#852137] dark:text-[#f092a8]">*</span>
              </label>
              <select
                value={selectedAppId}
                onChange={(e) => handleAppChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#faf7f2] dark:bg-[#121712] border border-[#ded5c7] dark:border-[#2c3a2b] text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c]"
              >
                {connectableApps.map((app) => (
                  <option key={app.id} value={app.id}>
                    {app.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1">
            <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef]">
              Connection Name <span className="text-[#852137] dark:text-[#f092a8]">*</span>
            </label>
            <input
              type="text"
              required
              value={connectionName}
              onChange={(e) => setConnectionName(e.target.value)}
              placeholder={activeApp ? `e.g. Support ${activeApp.name}` : 'Connection name'}
              className="w-full px-3 py-2 rounded-xl bg-[#faf7f2] dark:bg-[#121712] border border-[#ded5c7] dark:border-[#2c3a2b] text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c]"
            />
          </div>

          {schema && (
            <div className="space-y-3 pt-2 border-t border-[#ece4da] dark:border-[#243023]">
              <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897] leading-relaxed">
                {schema.description}
              </p>

              {schema.fields.map((field) => (
                <div key={field.key} className="space-y-1">
                  <label className="flex items-center justify-between font-semibold text-[#191c18] dark:text-[#f0f5ef]">
                    <span>
                      {field.label}{' '}
                      {field.required && (
                        <span className="text-[#852137] dark:text-[#f092a8]">*</span>
                      )}
                    </span>
                    {field.isSecret && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#3d523c] dark:text-[#86b37e]">
                        <Lock className="w-2.5 h-2.5" />
                        Masked after save
                      </span>
                    )}
                  </label>
                  <input
                    type={field.type}
                    required={field.required}
                    autoComplete="new-password"
                    value={fieldValues[field.key] || ''}
                    onChange={(e) =>
                      setFieldValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    placeholder={field.placeholder}
                    className={`w-full px-3 py-2 rounded-xl bg-[#faf7f2] dark:bg-[#121712] border border-[#ded5c7] dark:border-[#2c3a2b] text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#3d523c] ${
                      field.isSecret ? 'font-mono' : ''
                    }`}
                  />
                  {field.helpText && (
                    <p className="text-[10px] text-[#6d7768] dark:text-[#8fa08d]">
                      {field.helpText}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="p-3 rounded-xl bg-[#edf3ec] dark:bg-[#1c281b] border border-[#cdddc9] dark:border-[#314430] flex items-start gap-2 text-[11px] text-[#3d523c] dark:text-[#98c291]">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Secrets are masked right after saving and kept in temporary session memory only—never exported into workflow JSON files.
            </span>
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-[#fbf3f5] dark:bg-[#351821] border border-[#e2b0bc] dark:border-[#5f2937] text-[#852137] dark:text-[#f092a8] flex items-center gap-2 text-[11px] font-medium">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#ece4da] dark:border-[#243023]">
            <button
              type="button"
              onClick={() => {
                setFieldValues({});
                onClose();
              }}
              className="px-3.5 py-2 rounded-xl text-[#5e6659] dark:text-[#a3b2a0] hover:bg-[#f4f0e8] dark:hover:bg-[#232f22] font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#852137] hover:bg-[#6f192c] text-white font-bold shadow-burgundy-cta transition-colors"
            >
              Save Connection
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const ConnectionsManager: React.FC = () => {
  const [connections, setConnections] = useState<ConnectionRecord[]>(() => listConnections());
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [googleConnected, setGoogleConnected] = useState<boolean>(() => isWorkspaceConnected());
  const [googleEmail, setGoogleEmail] = useState<string | null>(() => getWorkspaceUserEmail());
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);

  useEffect(() => {
    void refreshConnections();
    setConnections(listConnections());
    return subscribeConnections(() => {
      setConnections(listConnections());
    });
  }, []);

  useEffect(() => {
    setGoogleConnected(isWorkspaceConnected());
    setGoogleEmail(getWorkspaceUserEmail());
    return subscribeWorkspaceAuth(() => {
      setGoogleConnected(isWorkspaceConnected());
      setGoogleEmail(getWorkspaceUserEmail());
    });
  }, []);

  const flashNotice = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => setStatusNotice(null), 2600);
  };

  const handleConnectGoogle = async () => {
    setIsConnectingGoogle(true);
    setGoogleError(null);
    try {
      const res = await connectGoogleWorkspace();
      flashNotice(`Connected Google Workspace${res.email ? ` (${res.email})` : ''}`);
    } catch (err: any) {
      setGoogleError(err?.message || 'Could not connect Google account. Please allow pop-ups and try again.');
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleDisconnectGoogle = () => {
    disconnectGoogleWorkspace();
    flashNotice('Disconnected Google Workspace session');
  };

  const handleRenameSubmit = async (id: string) => {
    const res = await renameConnection(id, editingName);
    if (res.ok) {
      setEditingId(null);
      setEditingName('');
      flashNotice('Connection renamed');
    }
  };

  const handleDelete = async (conn: ConnectionRecord) => {
    await deleteConnection(conn.id);
    flashNotice(`Deleted "${conn.name}"`);
  };

  return (
    <div className="bg-white dark:bg-[#182018] border border-[#e7dfd5] dark:border-[#243023] rounded-2xl p-5 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#ece4da] dark:border-[#243023] pb-3.5">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#852137] dark:text-[#f092a8]" />
            <h2 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
              Saved Step Connections
            </h2>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#edf3ec] dark:bg-[#202c1f] text-[#3d523c] dark:text-[#86b37e] tabular-nums">
              {connections.length + (googleConnected ? 1 : 0)}
            </span>
          </div>
          <p className="text-xs text-[#5e6659] dark:text-[#9aa897]">
            Add credentials for Telegram, Email, Slack, WhatsApp, or HTTP steps—or connect Google for Gmail &amp; Google Sheets.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsNewModalOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#852137] hover:bg-[#6f192c] text-white text-xs font-bold shadow-burgundy-cta transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Connection</span>
        </button>
      </div>

      {/* Google Workspace (Gmail & Google Sheets) Connection Card */}
      <div className="p-4 rounded-xl bg-[#faf7f2] dark:bg-[#131b13] border border-[#dfd5c5] dark:border-[#2b3a29] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef]">
              Google Workspace (Gmail &amp; Google Sheets)
            </span>
            {googleConnected ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#eef8f5] dark:bg-[#142b25] text-[#1f7a67] dark:text-[#5cc9b0]">
                <CheckCircle2 className="w-3 h-3" />
                Connected
              </span>
            ) : (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#f4f0e8] dark:bg-[#202920] text-[#677264] dark:text-[#8fa08d]">
                Not connected
              </span>
            )}
          </div>
          <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897]">
            {googleConnected
              ? `Active in-memory session${googleEmail ? ` for ${googleEmail}` : ''}. Access token is never saved to browser storage.`
              : 'Connect once to read & send Gmail messages and read & append rows in Google Sheets.'}
          </p>
          {googleError && (
            <p className="text-[11px] text-[#852137] dark:text-[#f092a8] font-medium flex items-center gap-1">
              <AlertCircle className="w-3 h-3 shrink-0" />
              <span>{googleError}</span>
            </p>
          )}
        </div>

        <div className="shrink-0">
          {googleConnected ? (
            <button
              type="button"
              onClick={handleDisconnectGoogle}
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#1d271c] hover:bg-[#fbf3f5] dark:hover:bg-[#351821] border border-[#ded5c7] dark:border-[#2e3e2d] text-xs font-semibold text-[#50584b] dark:text-[#c7d6c5] hover:text-[#852137] dark:hover:text-[#f092a8] transition-colors"
            >
              Disconnect
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConnectGoogle}
              disabled={isConnectingGoogle}
              className="px-4 py-2 rounded-xl bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              {isConnectingGoogle ? 'Connecting...' : 'Connect Google Workspace'}
            </button>
          )}
        </div>
      </div>

      {statusNotice && (
        <div className="px-3 py-2 rounded-xl bg-[#edf3ec] dark:bg-[#1c281b] border border-[#cdddc9] dark:border-[#314430] text-[#3d523c] dark:text-[#98c291] text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{statusNotice}</span>
        </div>
      )}

      {connections.length === 0 ? (
        <div className="p-6 rounded-2xl bg-[#fbf9f6] dark:bg-[#131a13] border-2 border-dashed border-[#dcd4c6] dark:border-[#2a3829] text-center space-y-2.5">
          <p className="text-xs font-medium text-[#50584b] dark:text-[#a3b2a0]">
            No app connections saved yet. Create one here or directly inside any workflow step.
          </p>
          <button
            type="button"
            onClick={() => setIsNewModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-semibold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add First Connection</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {connections.map((conn) => {
            const app = getAppById(conn.appId);
            const accent = getAppAccentClasses(app?.accent);
            const isEditing = editingId === conn.id;
            const maskedEntries = Object.entries(conn.maskedSecrets);
            const publicEntries = Object.entries(conn.publicFields);

            return (
              <div
                key={conn.id}
                className="p-4 rounded-xl bg-[#fbf9f6] dark:bg-[#141b14] border border-[#e5ddd1] dark:border-[#293628] space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${accent.iconBox}`}>
                      <AppIcon name={app?.icon} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            autoFocus
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleRenameSubmit(conn.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            className="w-full px-2 py-1 rounded-lg bg-white dark:bg-[#1b241b] border border-[#3d523c] text-xs font-semibold text-[#191c18] dark:text-[#f0f5ef]"
                          />
                          <button
                            type="button"
                            onClick={() => handleRenameSubmit(conn.id)}
                            className="p-1 rounded-lg bg-[#3d523c] text-white shrink-0"
                            aria-label="Save name"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="p-1 rounded-lg text-[#6d7768] hover:bg-[#e7dfd5] dark:hover:bg-[#232f22] shrink-0"
                            aria-label="Cancel rename"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <h3 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] truncate">
                            {conn.name}
                          </h3>
                          <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897] flex items-center gap-1.5">
                            <span>{conn.appName}</span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1 text-[#1f7a67] dark:text-[#5cc9b0] font-semibold">
                              <CheckCircle2 className="w-3 h-3" />
                              {conn.status}
                            </span>
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  {!isEditing && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(conn.id);
                          setEditingName(conn.name);
                        }}
                        className="p-1.5 rounded-lg text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white hover:bg-[#ece4da] dark:hover:bg-[#232f22] transition-colors"
                        title="Rename connection"
                        aria-label={`Rename ${conn.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(conn)}
                        className="p-1.5 rounded-lg text-[#5e6659] dark:text-[#9aa897] hover:text-[#852137] dark:hover:text-[#f092a8] hover:bg-[#fbf3f5] dark:hover:bg-[#351821] transition-colors"
                        title="Delete connection"
                        aria-label={`Delete ${conn.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Safe public details + masked secret previews */}
                <div className="space-y-1 text-[11px] pt-2 border-t border-[#ece4da] dark:border-[#243023]">
                  {publicEntries.map(([key, val]) => (
                    <div key={key} className="flex items-center justify-between gap-2">
                      <span className="text-[#6d7768] dark:text-[#8fa08d] capitalize">{key}</span>
                      <span className="font-mono text-[#191c18] dark:text-[#d8e3d6] truncate max-w-[180px]">
                        {val}
                      </span>
                    </div>
                  ))}
                  {maskedEntries.map(([key, masked]) => (
                    <div key={key} className="flex items-center justify-between gap-2">
                      <span className="text-[#6d7768] dark:text-[#8fa08d] flex items-center gap-1 capitalize">
                        <Lock className="w-2.5 h-2.5" />
                        {key}
                      </span>
                      <span className="font-mono text-[#3d523c] dark:text-[#86b37e]">
                        {masked}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-[10px] text-[#6d7768] dark:text-[#8fa08d] flex items-center gap-1.5">
        <ShieldCheck className="w-3 h-3 shrink-0" />
        <span>
          Connections use temporary session storage for now and are referenced in workflows by ID only.
        </span>
      </p>

      <NewConnectionModal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        onCreated={(conn) => flashNotice(`Saved connection "${conn.name}"`)}
      />
    </div>
  );
};
