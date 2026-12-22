import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Lock,
  Unlock,
  Key,
  Eye,
  EyeOff,
  Copy,
  Check,
  Plus,
  Trash2,
  Clock,
  ShieldCheck,
  AlertTriangle,
  RotateCw,
  Edit2,
  Download,
  Upload,
  Search,
  Tag,
  FileCode,
  ShieldAlert,
  Info,
  Server,
  Layers,
  ChevronRight,
  RefreshCw
} from 'lucide-react';
import {
  VaultSecret,
  VaultAuditLog,
  VaultMetadata,
  VaultBackupEnvelope,
  SecretCategory,
  SecretEnvironment,
  VaultAuditAction
} from '../../shared/types/index';
import {
  deriveMasterKey,
  createVaultCanary,
  verifyVaultCanary,
  encryptWithKey,
  decryptWithKey,
  generateSalt,
  computeSHA256,
  PBKDF2_RECOMMENDED_ITERATIONS
} from './crypto';
import {
  isDemoVaultSecret,
  splitVaultSecrets,
  HIDE_EXAMPLE_SECRETS_KEY,
  readStoredBoolean,
  writeStoredBoolean
} from '../../shared/workItems';
import { EXAMPLE_VAULT_SECRETS } from '../../shared/data/examples';

interface DeveloperVaultProps {
  secrets: VaultSecret[];
  auditLogs: VaultAuditLog[];
  vaultMetadata: VaultMetadata | null;
  onSaveSecret: (secret: VaultSecret) => void;
  onDeleteSecret: (id: string) => void;
  onAddAuditLog: (log: VaultAuditLog) => void;
  onInitializeVault: (metadata: VaultMetadata, initialSecret?: VaultSecret) => Promise<void>;
  onRestoreBackup: (secrets: VaultSecret[]) => Promise<void>;
  currentUserName?: string;
  sessionMasterKey?: CryptoKey | null;
  sessionDecryptedCache?: Record<string, string>;
  isSessionUnlocked?: boolean;
  onUnlockSession?: (key: CryptoKey, decryptedMap: Record<string, string>) => void;
  onLockSession?: () => void;
  onCacheSecretPlaintext?: (secretId: string, plaintext: string) => void;
}

export const DeveloperVault: React.FC<DeveloperVaultProps> = ({
  secrets,
  auditLogs,
  vaultMetadata,
  onSaveSecret,
  onDeleteSecret,
  onAddAuditLog,
  onInitializeVault,
  onRestoreBackup,
  currentUserName = 'developer',
  sessionMasterKey = null,
  sessionDecryptedCache,
  isSessionUnlocked,
  onUnlockSession,
  onLockSession,
  onCacheSecretPlaintext
}) => {
  // Ephemeral Master CryptoKey (NEVER extractable, wiped on lock)
  const masterKeyRef = useRef<CryptoKey | null>(sessionMasterKey);
  const [localUnlocked, setLocalUnlocked] = useState(Boolean(isSessionUnlocked && sessionMasterKey));
  const isUnlocked = Boolean(isSessionUnlocked !== undefined ? isSessionUnlocked && masterKeyRef.current : localUnlocked);
  const [isDerivingKey, setIsDerivingKey] = useState(false);

  // Sync lifted session key on remount
  useEffect(() => {
    if (sessionMasterKey) {
      masterKeyRef.current = sessionMasterKey;
      setLocalUnlocked(true);
    } else if (isSessionUnlocked === false) {
      masterKeyRef.current = null;
      setLocalUnlocked(false);
    }
  }, [sessionMasterKey, isSessionUnlocked]);

  // Passphrase Inputs
  const [passphraseInput, setPassphraseInput] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [unlockError, setUnlockError] = useState('');
  const [initializationStep, setInitializationStep] = useState<'check' | 'init' | 'unlock'>('unlock');

  // Inactivity & Auto-lock Management
  const [autoLockDuration, setAutoLockDuration] = useState<number>(900); // 15 minutes default
  const [remainingLockSeconds, setRemainingLockSeconds] = useState<number>(900);
  const lastActivityTimeRef = useRef<number>(Date.now());

  // Cached decrypted plaintexts (ephemeral, strictly memory only)
  const [localDecryptedCache, setLocalDecryptedCache] = useState<Record<string, string>>(sessionDecryptedCache || {});
  const decryptedCache = sessionDecryptedCache ?? localDecryptedCache;
  const [revealedSecrets, setRevealedSecrets] = useState<Record<string, number>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Tabs & Filters
  const [viewTab, setViewTab] = useState<'secrets' | 'export_env' | 'backup_recovery' | 'audit_log'>('secrets');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEnv, setSelectedEnv] = useState<SecretEnvironment | 'all'>('all');
  const [selectedCategory, setSelectedCategory] = useState<SecretCategory | 'all'>('all');
  const [hideExampleSecrets, setHideExampleSecrets] = useState<boolean>(() =>
    readStoredBoolean(HIDE_EXAMPLE_SECRETS_KEY, false)
  );

  const toggleHideExampleSecrets = () => {
    setHideExampleSecrets((prev) => {
      const next = !prev;
      writeStoredBoolean(HIDE_EXAMPLE_SECRETS_KEY, next);
      return next;
    });
  };

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingSecret, setEditingSecret] = useState<VaultSecret | null>(null);
  const [deletingSecretId, setDeletingSecretId] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // Form Fields for Add / Edit
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState<SecretCategory>('api_key');
  const [formEnv, setFormEnv] = useState<SecretEnvironment>('development');
  const [formPlaintext, setFormPlaintext] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formTags, setFormTags] = useState('');
  const [rotateValueOnly, setRotateValueOnly] = useState(false);

  // Backup & Restore State
  const [backupStatusMessage, setBackupStatusMessage] = useState<string | null>(null);
  const [restorePreview, setRestorePreview] = useState<VaultBackupEnvelope | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Determine if vault needs initialization
  useEffect(() => {
    if (!vaultMetadata) {
      setInitializationStep('init');
    } else {
      setInitializationStep('unlock');
    }
  }, [vaultMetadata]);

  // Helper to record audit events (strictly sanitized - no secret values)
  const recordAudit = useCallback(
    (action: VaultAuditAction, secretId = 'all', secretName = 'VAULT_SYSTEM') => {
      const userAgentSnippet = typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 48) : 'WebClient';
      onAddAuditLog({
        id: `val_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        secretId,
        secretName,
        action,
        actor: currentUserName,
        deviceInfo: userAgentSnippet,
        timestamp: new Date().toISOString()
      });
    },
    [currentUserName, onAddAuditLog]
  );

  // True User Activity Tracking for Inactivity Auto-Lock
  const handleUserActivity = useCallback(() => {
    lastActivityTimeRef.current = Date.now();
  }, []);

  useEffect(() => {
    if (!isUnlocked) return;

    const events = ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'];
    events.forEach((evt) => window.addEventListener(evt, handleUserActivity, { passive: true }));

    const timerInterval = setInterval(() => {
      const elapsedSeconds = Math.floor((Date.now() - lastActivityTimeRef.current) / 1000);
      const remaining = Math.max(0, autoLockDuration - elapsedSeconds);
      setRemainingLockSeconds(remaining);

      if (remaining <= 0) {
        handleLockVault('auto_timeout');
      }
    }, 1000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, handleUserActivity));
      clearInterval(timerInterval);
    };
  }, [isUnlocked, autoLockDuration, handleUserActivity]);

  // Countdown timer for individual revealed secrets (30s auto-mask)
  useEffect(() => {
    const interval = setInterval(() => {
      setRevealedSecrets((prev) => {
        let changed = false;
        const next: Record<string, number> = {};
        for (const [id, seconds] of Object.entries(prev)) {
          if (seconds > 1) {
            next[id] = seconds - 1;
            changed = true;
          } else {
            // Drop revealed secret after 30s
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Lock Vault and securely wipe in-memory state
  const handleLockVault = (reason = 'user_action') => {
    masterKeyRef.current = null;
    setLocalUnlocked(false);
    setPassphraseInput('');
    setConfirmPassphrase('');
    setLocalDecryptedCache({});
    setRevealedSecrets({});
    setUnlockError('');
    if (onLockSession) onLockSession();
    recordAudit('vault_locked', 'all', reason === 'auto_timeout' ? 'VAULT_INACTIVITY_TIMEOUT' : 'VAULT_MANUAL_LOCK');
  };

  // Initialize new Vault with Master Passphrase & Canary
  const handleInitializeVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockError('');

    if (passphraseInput.length < 12) {
      setUnlockError('Master passphrase must be at least 12 characters.');
      return;
    }
    if (passphraseInput !== confirmPassphrase) {
      setUnlockError('Passphrases do not match. Please re-enter.');
      return;
    }

    setIsDerivingKey(true);
    try {
      // 1. Generate unique 32-byte CSPRNG salt
      const salt = generateSalt(32);

      // 2. Derive master key with 600,000 PBKDF2 iterations
      const key = await deriveMasterKey(passphraseInput, salt, PBKDF2_RECOMMENDED_ITERATIONS);

      // 3. Create canary validation token
      const canaryData = await createVaultCanary(key, salt, PBKDF2_RECOMMENDED_ITERATIONS);

      const metadata: VaultMetadata = {
        id: 'canary',
        ownerId: '',
        canaryCiphertext: canaryData.canaryCiphertext,
        canaryIv: canaryData.canaryIv,
        canaryAuthTag: canaryData.canaryAuthTag,
        salt: canaryData.salt,
        iterations: canaryData.iterations,
        algorithm: canaryData.algorithm,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      await onInitializeVault(metadata);

      masterKeyRef.current = key;
      setLocalUnlocked(true);
      if (onUnlockSession) onUnlockSession(key, {});
      setPassphraseInput('');
      setConfirmPassphrase('');
      lastActivityTimeRef.current = Date.now();
      setRemainingLockSeconds(autoLockDuration);

      recordAudit('vault_initialized', 'all', 'MASTER_CANARY_CREATED');
    } catch (err: any) {
      setUnlockError(`Failed to initialize vault: ${err.message || 'Crypto error'}`);
    } finally {
      setIsDerivingKey(false);
    }
  };

  // Unlock Vault by verifying canary
  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passphraseInput) {
      setUnlockError('Please enter your master passphrase.');
      return;
    }
    if (!vaultMetadata) {
      setUnlockError('No vault configuration found. Please initialize your vault.');
      return;
    }

    setUnlockError('');
    setIsDerivingKey(true);

    try {
      // 1. Derive candidate key from master passphrase and stored salt using 600,000 iterations
      const candidateKey = await deriveMasterKey(
        passphraseInput,
        vaultMetadata.salt,
        vaultMetadata.iterations || PBKDF2_RECOMMENDED_ITERATIONS
      );

      // 2. Validate against stored canary
      const isValid = await verifyVaultCanary(
        candidateKey,
        vaultMetadata.canaryCiphertext,
        vaultMetadata.canaryIv,
        vaultMetadata.canaryAuthTag
      );

      if (!isValid) {
        setUnlockError('Invalid master passphrase. Authentication tag mismatch or corrupt canary.');
        recordAudit('failed_unlock_attempt', 'all', 'CANARY_VALIDATION_FAILED');
        return;
      }

      // 3. Store non-extractable key in ref, decrypt saved secrets into ephemeral session cache
      const decryptedMap: Record<string, string> = {};
      for (const sec of secrets) {
        if (sec.ciphertext && sec.iv && sec.authTag) {
          try {
            decryptedMap[sec.id] = await decryptWithKey(sec.ciphertext, sec.iv, sec.authTag, candidateKey);
          } catch {
            // Skip demo/unencrypted entries safely
          }
        }
      }

      masterKeyRef.current = candidateKey;
      setLocalUnlocked(true);
      setLocalDecryptedCache(decryptedMap);
      if (onUnlockSession) onUnlockSession(candidateKey, decryptedMap);
      setPassphraseInput('');
      lastActivityTimeRef.current = Date.now();
      setRemainingLockSeconds(autoLockDuration);

      recordAudit('vault_unlocked', 'all', 'CANARY_VALIDATED_OK');
    } catch (err: any) {
      setUnlockError(`Unlock failed: ${err.message || 'Cryptographic error'}`);
      recordAudit('failed_unlock_attempt', 'all', 'CRYPTO_EXCEPTION');
    } finally {
      setIsDerivingKey(false);
    }
  };

  // Reveal or mask secret
  const handleToggleReveal = async (secret: VaultSecret) => {
    if (revealedSecrets[secret.id]) {
      // Re-mask
      setRevealedSecrets((prev) => {
        const copy = { ...prev };
        delete copy[secret.id];
        return copy;
      });
      return;
    }

    if (!masterKeyRef.current) return;

    try {
      let plaintext = decryptedCache[secret.id];
      if (!plaintext) {
        if (isDemoVaultSecret(secret)) {
          plaintext = secret.decryptedValue || 'sk_example_demo_placeholder';
        } else {
          plaintext = await decryptWithKey(secret.ciphertext, secret.iv, secret.authTag, masterKeyRef.current);
        }
        setLocalDecryptedCache((prev) => ({ ...prev, [secret.id]: plaintext }));
        if (onCacheSecretPlaintext) onCacheSecretPlaintext(secret.id, plaintext);
      }

      setRevealedSecrets((prev) => ({ ...prev, [secret.id]: 30 }));
      recordAudit('decrypt', secret.id, secret.name);
    } catch {
      setBackupStatusMessage('Decryption failed. Authentication tag mismatch or invalid key.');
      setTimeout(() => setBackupStatusMessage(null), 5000);
    }
  };

  // Copy secret to clipboard
  const handleCopySecret = async (secret: VaultSecret) => {
    if (!masterKeyRef.current) return;

    try {
      let plaintext = decryptedCache[secret.id];
      if (!plaintext) {
        if (isDemoVaultSecret(secret)) {
          plaintext = secret.decryptedValue || 'sk_example_demo_placeholder';
        } else {
          plaintext = await decryptWithKey(secret.ciphertext, secret.iv, secret.authTag, masterKeyRef.current);
        }
        setLocalDecryptedCache((prev) => ({ ...prev, [secret.id]: plaintext }));
        if (onCacheSecretPlaintext) onCacheSecretPlaintext(secret.id, plaintext);
      }

      await navigator.clipboard.writeText(plaintext);
      setCopiedId(secret.id);
      setTimeout(() => setCopiedId(null), 2500);

      recordAudit('decrypt', secret.id, secret.name);
    } catch {
      setBackupStatusMessage('Failed to decrypt secret for clipboard copy.');
      setTimeout(() => setBackupStatusMessage(null), 5000);
    }
  };

  // Add / Create Secret
  const handleCreateSecret = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formPlaintext.trim() || !masterKeyRef.current || !vaultMetadata) return;

    setIsProcessing(true);
    try {
      // Client-side encryption with fresh 96-bit CSPRNG IV
      const encrypted = await encryptWithKey(formPlaintext.trim(), masterKeyRef.current);

      const parsedTags = formTags
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);

      const newSecret: VaultSecret = {
        id: `sec_${Date.now()}`,
        workspaceId: 'default',
        name: formName.trim(),
        category: formCategory,
        environment: formEnv,
        ciphertext: encrypted.ciphertext,
        iv: encrypted.iv,
        authTag: encrypted.authTag,
        salt: vaultMetadata.salt,
        description: formDescription.trim(),
        tags: parsedTags,
        version: 1,
        lastRotatedAt: new Date().toISOString(),
        createdBy: currentUserName,
        accessCount: 0,
        isDemo: false
      };

      const trimmedPlaintext = formPlaintext.trim();
      setLocalDecryptedCache((prev) => ({ ...prev, [newSecret.id]: trimmedPlaintext }));
      if (onCacheSecretPlaintext) onCacheSecretPlaintext(newSecret.id, trimmedPlaintext);

      onSaveSecret(newSecret);
      recordAudit('create', newSecret.id, newSecret.name);

      setShowAddModal(false);
      resetForm();
    } catch (err: any) {
      setBackupStatusMessage(`Encryption failed: ${err.message}`);
      setTimeout(() => setBackupStatusMessage(null), 5000);
    } finally {
      setIsProcessing(false);
    }
  };

  // Save Edit / Rotate Secret
  const handleSaveEditSecret = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSecret || !masterKeyRef.current || !vaultMetadata) return;

    setIsProcessing(true);
    try {
      const parsedTags = formTags
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);

      let updatedSecret: VaultSecret = {
        ...editingSecret,
        name: formName.trim(),
        category: formCategory,
        environment: formEnv,
        description: formDescription.trim(),
        tags: parsedTags
      };

      // If rotating with new plaintext
      if (formPlaintext.trim()) {
        const trimmedPlaintext = formPlaintext.trim();
        const encrypted = await encryptWithKey(trimmedPlaintext, masterKeyRef.current);
        updatedSecret = {
          ...updatedSecret,
          ciphertext: encrypted.ciphertext,
          iv: encrypted.iv,
          authTag: encrypted.authTag,
          version: (editingSecret.version || 1) + 1,
          lastRotatedAt: new Date().toISOString()
        };

        setLocalDecryptedCache((prev) => ({ ...prev, [editingSecret.id]: trimmedPlaintext }));
        if (onCacheSecretPlaintext) onCacheSecretPlaintext(editingSecret.id, trimmedPlaintext);

        recordAudit('rotate', updatedSecret.id, updatedSecret.name);
      }

      onSaveSecret(updatedSecret);
      setEditingSecret(null);
      resetForm();
    } catch (err: any) {
      setBackupStatusMessage(`Secret update failed: ${err.message}`);
      setTimeout(() => setBackupStatusMessage(null), 5000);
    } finally {
      setIsProcessing(false);
    }
  };

  // Delete Secret Confirmation
  const handleConfirmDelete = (id: string) => {
    const target = secrets.find((s) => s.id === id);
    onDeleteSecret(id);
    recordAudit('delete', id, target?.name || 'UNKNOWN_SECRET');
    setDeletingSecretId(null);
  };

  const openEditModal = (secret: VaultSecret) => {
    setEditingSecret(secret);
    setFormName(secret.name);
    setFormCategory(secret.category);
    setFormEnv(secret.environment);
    setFormDescription(secret.description || '');
    setFormTags(secret.tags ? secret.tags.join(', ') : '');
    setFormPlaintext('');
    setRotateValueOnly(false);
  };

  const resetForm = () => {
    setFormName('');
    setFormCategory('api_key');
    setFormEnv('development');
    setFormPlaintext('');
    setFormDescription('');
    setFormTags('');
    setRotateValueOnly(false);
  };

  // Encrypted Backup Export (All records remain ciphertext AES-GCM)
  const handleExportEncryptedBackup = async () => {
    if (!vaultMetadata) return;

    try {
      // Export only sanitized ciphertext records from user secrets without any ephemeral in-memory plaintexts
      const encryptedSecrets = allUserSecrets.map(({ decryptedValue, ...persisted }) => persisted);

      const envelopeWithoutChecksum: Omit<VaultBackupEnvelope, 'checksum'> = {
        version: 'devmatrix_vault_v2',
        exportedAt: new Date().toISOString(),
        vaultMetadata: {
          salt: vaultMetadata.salt,
          iterations: vaultMetadata.iterations,
          algorithm: vaultMetadata.algorithm,
          canaryCiphertext: vaultMetadata.canaryCiphertext,
          canaryIv: vaultMetadata.canaryIv,
          canaryAuthTag: vaultMetadata.canaryAuthTag
        },
        secretsCount: encryptedSecrets.length,
        encryptedSecrets
      };

      const payloadString = JSON.stringify(envelopeWithoutChecksum);
      const checksum = await computeSHA256(payloadString);

      const backupEnvelope: VaultBackupEnvelope = {
        ...envelopeWithoutChecksum,
        checksum
      };

      const blob = new Blob([JSON.stringify(backupEnvelope, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `devmatrix-vault-backup-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);

      recordAudit('export', 'all', `EXPORTED_${encryptedSecrets.length}_ENCRYPTED_SECRETS`);
      setBackupStatusMessage(`Backup successfully downloaded! (${encryptedSecrets.length} encrypted credentials)`);
      setTimeout(() => setBackupStatusMessage(null), 5000);
    } catch (err: any) {
      setBackupStatusMessage(`Export failed: ${err.message}`);
      setTimeout(() => setBackupStatusMessage(null), 5000);
    }
  };

  // Handle file select for restore
  const handleBackupFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as VaultBackupEnvelope;

      if (parsed.version !== 'devmatrix_vault_v2' || !parsed.encryptedSecrets || !parsed.vaultMetadata) {
        setBackupStatusMessage('Invalid DevMatrix vault backup format. Missing schema headers.');
        setTimeout(() => setBackupStatusMessage(null), 5000);
        return;
      }

      // Verify SHA-256 Checksum
      const { checksum, ...payload } = parsed;
      const expectedChecksum = await computeSHA256(JSON.stringify(payload));
      if (checksum !== expectedChecksum) {
        setBackupStatusMessage('Checksum validation failed! The backup file may be corrupt or altered.');
        setTimeout(() => setBackupStatusMessage(null), 5000);
        return;
      }

      setRestorePreview(parsed);
    } catch {
      setBackupStatusMessage('Could not parse JSON backup file.');
      setTimeout(() => setBackupStatusMessage(null), 5000);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Confirm restore
  const handleConfirmRestore = async () => {
    if (!restorePreview || !masterKeyRef.current) return;

    try {
      setIsProcessing(true);
      const importedSecrets: VaultSecret[] = restorePreview.encryptedSecrets.map((s) => ({
        ...s,
        id: s.id || `sec_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`
      }));

      await onRestoreBackup(importedSecrets);
      recordAudit('restore', 'all', `RESTORED_${importedSecrets.length}_CREDENTIALS`);
      setBackupStatusMessage(`Successfully restored ${importedSecrets.length} credentials!`);
      setRestorePreview(null);
      setTimeout(() => setBackupStatusMessage(null), 5000);
    } catch (err: any) {
      setBackupStatusMessage(`Restore failed: ${err.message}`);
      setTimeout(() => setBackupStatusMessage(null), 5000);
    } finally {
      setIsProcessing(false);
    }
  };

  // Generate .env file string
  const generateEnvFile = async (env: SecretEnvironment) => {
    if (!masterKeyRef.current) return '';
    const envSecrets = allUserSecrets.filter((s) => s.environment === env);

    const lines: string[] = [
      `# DevMatrix Zero-Knowledge Export - [${env.toUpperCase()}]`,
      `# Generated: ${new Date().toISOString()}`,
      `# Warning: Store this decrypted file securely and do not commit to VCS`,
      ''
    ];

    for (const s of envSecrets) {
      const envKeyName = s.name.trim().toUpperCase().replace(/[^A-Z0-9_]+/g, '_');
      try {
        let val = decryptedCache[s.id];
        if (!val) {
          val = await decryptWithKey(s.ciphertext, s.iv, s.authTag, masterKeyRef.current);
          setLocalDecryptedCache((prev) => ({ ...prev, [s.id]: val }));
          if (onCacheSecretPlaintext) onCacheSecretPlaintext(s.id, val);
        }
        lines.push(`${envKeyName}="${val}"`);
      } catch {
        lines.push(`${envKeyName}="<DECRYPTION_FAILED>"`);
      }
    }

    return lines.join('\n');
  };

  // Split user secrets vs starter example secrets (from single examples file)
  const { userSecrets: allUserSecrets } = splitVaultSecrets(secrets);
  const allExampleSecrets = EXAMPLE_VAULT_SECRETS;

  // Filtered Secrets list
  const matchesSecretFilters = (s: VaultSecret) => {
    const matchesEnv = selectedEnv === 'all' || s.environment === selectedEnv;
    const matchesCat = selectedCategory === 'all' || s.category === selectedCategory;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      s.name.toLowerCase().includes(q) ||
      (s.description && s.description.toLowerCase().includes(q)) ||
      (s.tags && s.tags.some((t) => t.toLowerCase().includes(q)));
    return matchesEnv && matchesCat && matchesSearch;
  };

  const userFilteredSecrets = allUserSecrets.filter(matchesSecretFilters);
  const exampleFilteredSecrets = allExampleSecrets.filter(matchesSecretFilters);

  return (
    <div className="space-y-6 font-sans">
      {/* Top Header & Vault Status */}
      <div
        data-tour="secure-vault-main"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e7dfd5] dark:border-[#243023] pb-4"
      >
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight">Secret Keys</h2>
            <span
              className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                isUnlocked
                  ? 'bg-[#fbf3f5] dark:bg-[#351821] text-[#7a1c30] dark:text-[#f092a8] border-[#e2b0bc] dark:border-[#5f2937]'
                  : 'bg-[#f6f2eb] dark:bg-[#1a221a] text-[#5e6659] dark:text-[#9aa897] border-[#ded5c7] dark:border-[#2b382a]'
              }`}
            >
              {isUnlocked ? <Unlock className="w-3.5 h-3.5 text-[#7a1c30] dark:text-[#f092a8]" /> : <Lock className="w-3.5 h-3.5 text-[#5e6659] dark:text-[#8a9987]" />}
              <span>{isUnlocked ? 'Unlocked' : 'Locked'}</span>
            </span>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] border border-[#cdddc9] dark:border-[#384936]">
              Encrypted Locally
            </span>
          </div>
          <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-1">
            Safely store your API keys and passwords. Everything stays locked in your browser and is never shared in plain text.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {isUnlocked && (
            <>
              {/* Inactivity countdown */}
              <div
                title="Resets on user interaction (typing, clicking, mouse movement)"
                className="flex items-center gap-1.5 text-xs text-[#191c18] dark:text-[#d3ddd0] bg-[#faf7f2] dark:bg-[#1a221a] border border-[#ded5c7] dark:border-[#2b382a] px-2.5 py-1.5 rounded-xl font-mono tabular-nums"
              >
                <Clock className="w-3.5 h-3.5 text-[#7a1c30] dark:text-[#f092a8]" />
                <span>
                  Auto-locks in {Math.floor(remainingLockSeconds / 60)}:
                  {(remainingLockSeconds % 60).toString().padStart(2, '0')}
                </span>
              </div>

              {/* Inactivity duration selector */}
              <select
                value={autoLockDuration}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setAutoLockDuration(val);
                  setRemainingLockSeconds(val);
                }}
                className="bg-white dark:bg-[#1a221a] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-2.5 py-1.5 text-xs text-[#191c18] dark:text-[#f0f5ef]"
              >
                <option value={300}>Lock after 5m</option>
                <option value={900}>Lock after 15m</option>
                <option value={1800}>Lock after 30m</option>
                <option value={3600}>Lock after 60m</option>
              </select>

              <button
                onClick={() => handleLockVault('user_action')}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-[#202b20] hover:bg-[#f4f0e8] text-[#191c18] dark:text-[#f0f5ef] text-xs font-medium rounded-xl border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors"
              >
                <Lock className="w-3.5 h-3.5 text-[#5e6659] dark:text-[#9aa897]" />
                <span>Lock Keys</span>
              </button>

              <button
                onClick={() => {
                  resetForm();
                  setShowAddModal(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#7a1c30] hover:bg-[#8c223a] text-white font-semibold text-xs rounded-xl transition-colors shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Key</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* STATE 1: VAULT LOCKED (Initialization or Master Passphrase Verification) */}
      {!isUnlocked ? (
        <div className="max-w-md mx-auto my-12 bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-6 text-center space-y-4 shadow-xs">
          <div className="w-12 h-12 rounded-xl bg-[#fbf3f5] dark:bg-[#351821] border border-[#e2b0bc] dark:border-[#542131] text-[#7a1c30] dark:text-[#f092a8] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>

          <div>
            <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
              {initializationStep === 'init' ? 'Set a Master Password' : 'Secret Keys Are Locked'}
            </h3>
            <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-1">
              {initializationStep === 'init'
                ? 'Create a master password to lock your keys. Only you can unlock them.'
                : 'Enter your master password to view or copy your saved keys.'}
            </p>
          </div>

          {initializationStep === 'init' ? (
            /* INITIALIZE FORM */
            <form onSubmit={handleInitializeVault} className="space-y-4 text-left">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897]">Master Password (min 12 characters)</label>
                <input
                  type="password"
                  required
                  value={passphraseInput}
                  onChange={(e) => setPassphraseInput(e.target.value)}
                  placeholder="Enter a strong master password..."
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#7a1c30]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897]">Confirm Password</label>
                <input
                  type="password"
                  required
                  value={confirmPassphrase}
                  onChange={(e) => setConfirmPassphrase(e.target.value)}
                  placeholder="Re-enter master password..."
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#7a1c30]"
                />
              </div>

              {unlockError && (
                <div className="p-2.5 rounded-xl bg-[#fbf3f5] dark:bg-[#2a1318] border border-[#e2b0bc] dark:border-[#542131] text-[#7a1c30] dark:text-[#f092a8] text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{unlockError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isDerivingKey}
                className="w-full py-2.5 bg-[#7a1c30] hover:bg-[#8c223a] disabled:opacity-50 text-white font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-2 shadow-xs"
              >
                {isDerivingKey ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Creating encryption key...</span>
                  </>
                ) : (
                  <>
                    <Key className="w-3.5 h-3.5" />
                    <span>Create Key Vault</span>
                  </>
                )}
              </button>
            </form>
          ) : (
            /* UNLOCK FORM */
            <form onSubmit={handleUnlock} className="space-y-4 text-left">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-semibold text-[#5e6659] dark:text-[#9aa897]">Master Password</label>
                  <span className="text-[10px] text-[#3d523c] dark:text-[#7da575] font-medium">Private &amp; Local</span>
                </div>
                <input
                  type="password"
                  required
                  autoFocus
                  value={passphraseInput}
                  onChange={(e) => setPassphraseInput(e.target.value)}
                  placeholder="Enter your master password..."
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:border-[#7a1c30]"
                />
              </div>

              {unlockError && (
                <div className="p-2.5 rounded-xl bg-[#fbf3f5] dark:bg-[#2a1318] border border-[#e2b0bc] dark:border-[#542131] text-[#7a1c30] dark:text-[#f092a8] text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{unlockError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isDerivingKey}
                className="w-full py-2.5 bg-[#7a1c30] hover:bg-[#8c223a] disabled:opacity-50 text-white font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-2 shadow-xs"
              >
                {isDerivingKey ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Unlocking...</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Unlock Keys</span>
                  </>
                )}
              </button>
            </form>
          )}

          <div className="p-3 bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl text-[11px] text-[#5e6659] dark:text-[#9aa897] text-left space-y-1">
            <div className="flex items-center gap-1.5 text-[#191c18] dark:text-[#f0f5ef] font-bold">
              <ShieldAlert className="w-3.5 h-3.5 text-[#7a1c30] dark:text-[#f092a8]" />
              <span>Private &amp; Local</span>
            </div>
            <p>
              Your master password never leaves your browser. Keep a backup file safe in case you ever forget it.
            </p>
          </div>
        </div>
      ) : (
        /* STATE 2: VAULT UNLOCKED */
        <div className="space-y-6">
          {/* Sub Navigation Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#fbf9f6] dark:bg-[#182018] border border-[#e7dfd5] dark:border-[#243023] rounded-2xl p-3">
            <div className="flex items-center gap-1">
              <button
                onClick={() => setViewTab('secrets')}
                className={`px-3 py-1.5 text-xs rounded-xl transition-colors ${
                  viewTab === 'secrets'
                    ? 'bg-[#3d523c] text-white font-semibold shadow-xs'
                    : 'text-[#5e6659] dark:text-[#9aa897] hover:bg-[#ece6dc] dark:hover:bg-[#202c1f]'
                }`}
              >
                Your Keys ({allUserSecrets.length})
              </button>
              <button
                onClick={() => setViewTab('backup_recovery')}
                className={`px-3 py-1.5 text-xs rounded-xl transition-colors ${
                  viewTab === 'backup_recovery'
                    ? 'bg-[#3d523c] text-white font-semibold shadow-xs'
                    : 'text-[#5e6659] dark:text-[#9aa897] hover:bg-[#ece6dc] dark:hover:bg-[#202c1f]'
                }`}
              >
                Backup &amp; Restore
              </button>
              <button
                onClick={() => setViewTab('export_env')}
                className={`px-3 py-1.5 text-xs rounded-xl transition-colors ${
                  viewTab === 'export_env'
                    ? 'bg-[#3d523c] text-white font-semibold shadow-xs'
                    : 'text-[#5e6659] dark:text-[#9aa897] hover:bg-[#ece6dc] dark:hover:bg-[#202c1f]'
                }`}
              >
                Export .env
              </button>
              <button
                onClick={() => setViewTab('audit_log')}
                className={`px-3 py-1.5 text-xs rounded-xl transition-colors ${
                  viewTab === 'audit_log'
                    ? 'bg-[#3d523c] text-white font-semibold shadow-xs'
                    : 'text-[#5e6659] dark:text-[#9aa897] hover:bg-[#ece6dc] dark:hover:bg-[#202c1f]'
                }`}
              >
                Activity Log ({auditLogs.length})
              </button>
            </div>

            {/* Filter controls on Secrets view */}
            {viewTab === 'secrets' && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#5e6659] dark:text-[#9aa897] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search keys..."
                    className="bg-white dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-lg pl-8 pr-2.5 py-1 text-xs text-[#191c18] dark:text-[#f0f5ef] placeholder-[#889384] focus:outline-none focus:border-[#3d523c]"
                  />
                </div>

                <select
                  value={selectedEnv}
                  onChange={(e) => setSelectedEnv(e.target.value as any)}
                  className="bg-white dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-lg px-2.5 py-1 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                >
                  <option value="all">All Environments</option>
                  <option value="development">Development</option>
                  <option value="staging">Staging</option>
                  <option value="production">Production</option>
                  <option value="testing">Testing</option>
                </select>

                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value as any)}
                  className="bg-white dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-lg px-2.5 py-1 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                >
                  <option value="all">All Types</option>
                  <option value="api_key">API Key</option>
                  <option value="token">Access Token</option>
                  <option value="database_url">Database Link</option>
                  <option value="env_var">App Setting</option>
                  <option value="certificate">Certificate</option>
                  <option value="oauth_secret">App Login Secret</option>
                  <option value="private_key">Private Key</option>
                </select>
              </div>
            )}
          </div>

          {backupStatusMessage && (
            <div className="p-3 bg-[#fbf3f5] dark:bg-[#1e1316] border border-[#e2b0bc] dark:border-[#542131] rounded-xl text-xs text-[#7a1c30] dark:text-[#f092a8] flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{backupStatusMessage}</span>
            </div>
          )}

          {/* VIEW 1: SECRETS REPOSITORY (Your Secret Keys vs Example Keys) */}
          {viewTab === 'secrets' && (
            <div className="space-y-6">
              {/* Section 1: Your Secret Keys */}
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#191c18] dark:text-[#f0f5ef]">
                      Your Secret Keys
                    </h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] border border-[#cdddc9] dark:border-[#344832]">
                      {userFilteredSecrets.length}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-[#5e6659] dark:text-[#9aa897]">
                    Your Work
                  </span>
                </div>

                {userFilteredSecrets.length === 0 ? (
                  <div className="p-8 text-center bg-white dark:bg-[#1a221a] border border-dashed border-[#d2c8b8] dark:border-[#2b382a] rounded-2xl space-y-3 shadow-xs">
                    <Key className="w-8 h-8 text-[#3d523c] dark:text-[#7da575] mx-auto opacity-80" />
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">
                        {allUserSecrets.length === 0
                          ? 'You have no saved secret keys yet'
                          : 'No saved keys match your filter'}
                      </h4>
                      <p className="text-xs text-[#5e6659] dark:text-[#9aa897]">
                        Add your Gemini API key or other credentials safely using local browser encryption.
                      </p>
                    </div>
                    <div className="flex items-center justify-center gap-2 flex-wrap">
                      <button
                        onClick={() => {
                          resetForm();
                          setShowAddModal(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#7a1c30] hover:bg-[#8c223a] text-white text-xs font-semibold rounded-xl transition-colors shadow-xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Key</span>
                      </button>
                      <button
                        onClick={() => {
                          resetForm();
                          setFormName('Gemini API Key');
                          setFormCategory('api_key');
                          setFormEnv('production');
                          setFormTags('gemini, ai');
                          setFormDescription('Google Gemini API key for live AI assistants and agent evaluation');
                          setShowAddModal(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#3d523c] hover:bg-[#324331] text-white text-xs font-semibold rounded-xl transition-colors shadow-xs"
                      >
                        <Key className="w-3.5 h-3.5" />
                        <span>Add Gemini API Key</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {userFilteredSecrets.map((secret) => {
                      const isRevealed = Boolean(revealedSecrets[secret.id]);
                      const remainingSeconds = revealedSecrets[secret.id] || 0;
                      const decryptedVal = decryptedCache[secret.id];

                      return (
                        <div
                          key={secret.id}
                          className="p-4 bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl hover:border-[#3d523c] transition-colors space-y-3 shadow-xs"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="text-xs font-bold font-mono text-[#191c18] dark:text-[#f0f5ef]">{secret.name}</h4>
                                <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#fbf3f5] dark:bg-[#351821] text-[#7a1c30] dark:text-[#f092a8] border border-[#e2b0bc] dark:border-[#542131] font-semibold uppercase">
                                  {secret.environment}
                                </span>
                                <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#faf7f2] dark:bg-[#141b14] text-[#5e6659] dark:text-[#9aa897] border border-[#ded5c7] dark:border-[#2b382a]">
                                  {secret.category}
                                </span>
                                {secret.version && secret.version > 1 && (
                                  <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#edf3ec] dark:bg-[#202d1f] text-[#3d523c] dark:text-[#7da575] border border-[#cdddc9] dark:border-[#384936] font-mono">
                                    v{secret.version}
                                  </span>
                                )}
                              </div>
                              {secret.description && (
                                <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897]">{secret.description}</p>
                              )}
                              {secret.tags && secret.tags.length > 0 && (
                                <div className="flex items-center gap-1 mt-1">
                                  {secret.tags.map((tag) => (
                                    <span
                                      key={tag}
                                      className="text-[9px] px-1.5 py-0.5 rounded bg-[#faf7f2] dark:bg-[#141b14] text-[#5e6659] dark:text-[#9aa897] border border-[#e7dfd5] dark:border-[#2b382a]"
                                    >
                                      #{tag}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Control buttons */}
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                onClick={() => handleToggleReveal(secret)}
                                className="flex items-center gap-1 px-3 py-1.5 bg-[#faf7f2] dark:bg-[#202b20] hover:bg-[#f0eae0] text-[#191c18] dark:text-[#f0f5ef] text-xs font-semibold rounded-xl border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors"
                              >
                                {isRevealed ? (
                                  <EyeOff className="w-3.5 h-3.5 text-[#7a1c30] dark:text-[#f092a8]" />
                                ) : (
                                  <Eye className="w-3.5 h-3.5" />
                                )}
                                <span>{isRevealed ? `Hide (${remainingSeconds}s)` : 'Show Key'}</span>
                              </button>

                              <button
                                onClick={() => handleCopySecret(secret)}
                                className="flex items-center gap-1 px-3 py-1.5 bg-[#faf7f2] dark:bg-[#202b20] hover:bg-[#f0eae0] text-[#191c18] dark:text-[#f0f5ef] text-xs font-semibold rounded-xl border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors"
                              >
                                {copiedId === secret.id ? (
                                  <Check className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575]" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                                <span>{copiedId === secret.id ? 'Copied' : 'Copy'}</span>
                              </button>

                              <button
                                onClick={() => openEditModal(secret)}
                                title="Edit or Rotate Secret"
                                className="p-1.5 text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white transition-colors rounded-lg"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              <button
                                onClick={() => setDeletingSecretId(secret.id)}
                                title="Delete Secret"
                                className="p-1.5 text-[#5e6659] dark:text-[#9aa897] hover:text-[#7a1c30] dark:hover:text-[#f092a8] transition-colors rounded-lg"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Masked / Plaintext Bar */}
                          <div className="bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl p-2.5 flex items-center justify-between text-xs">
                            <span className={isRevealed ? 'text-[#191c18] dark:text-[#f0f5ef] select-all break-all font-mono' : 'text-[#8e988b] select-none tracking-widest'}>
                              {isRevealed && decryptedVal
                                ? decryptedVal
                                : '••••••••••••••••••••••••••••••••••••••••••••••••'}
                            </span>
                            <span className="text-[10px] text-[#5e6659] dark:text-[#9aa897] shrink-0 ml-2 font-mono">
                              Rotated: {new Date(secret.lastRotatedAt).toLocaleDateString()}
                            </span>
                          </div>

                          {/* Cryptographic Proof Details (Expandable) */}
                          <details className="text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                            <summary className="cursor-pointer hover:text-[#191c18] dark:hover:text-white transition-colors select-none flex items-center gap-1.5">
                              <ShieldCheck className="w-3 h-3 text-[#3d523c] dark:text-[#7da575]" />
                              <span>Encryption Details (AES-256)</span>
                            </summary>
                            <div className="mt-1.5 p-2.5 bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl text-[10px] font-mono text-[#5e6659] dark:text-[#9aa897] space-y-0.5">
                              <div>Algorithm: AES-GCM-256 (authenticated encryption)</div>
                              <div>Initialization Vector (IV): {secret.iv}</div>
                              <div>Authentication Tag: {secret.authTag}</div>
                              <div>Salt: {secret.salt || 'vault_root'}</div>
                            </div>
                          </details>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Section 2: Example Keys (Collapsible, Secondary Styling) */}
              {allExampleSecrets.length > 0 && (
                <div className="pt-4 border-t border-[#e7dfd5] dark:border-[#243023] space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#5e6659] dark:text-[#8fa08d]">
                        Example Keys
                      </h3>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#f4efe7] dark:bg-[#1f291e] text-[#6d7768] dark:text-[#8fa08d] border border-[#ded5c7] dark:border-[#2b382a]">
                        Examples · {exampleFilteredSecrets.length}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={toggleHideExampleSecrets}
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#50584b] dark:text-[#a3b2a0] hover:text-[#191c18] dark:hover:text-white px-2.5 py-1 rounded-lg hover:bg-[#ece6dc] dark:hover:bg-[#202b1f] transition-colors"
                    >
                      {hideExampleSecrets ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span>{hideExampleSecrets ? 'Show Examples' : 'Hide Examples'}</span>
                    </button>
                  </div>

                  {!hideExampleSecrets && (
                    <div className="space-y-2.5">
                      {exampleFilteredSecrets.length === 0 ? (
                        <p className="text-xs text-[#6d7768] dark:text-[#8a9987] p-4 text-center bg-[#faf7f2] dark:bg-[#141b14] rounded-xl border border-[#e7dfd5] dark:border-[#243023]">
                          No example keys match your filter.
                        </p>
                      ) : (
                        exampleFilteredSecrets.map((secret) => {
                          const isRevealed = Boolean(revealedSecrets[secret.id]);
                          const remainingSeconds = revealedSecrets[secret.id] || 0;
                          const decryptedVal = decryptedCache[secret.id];

                          return (
                            <div
                              key={secret.id}
                              className="p-4 bg-[#faf7f2]/80 dark:bg-[#141b14]/80 border border-[#e7dfd5] dark:border-[#243023] rounded-2xl hover:border-[#3d523c]/40 transition-colors space-y-3"
                            >
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="space-y-0.5">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <h4 className="text-xs font-bold font-mono text-[#2d332a] dark:text-[#dce6db]">{secret.name}</h4>
                                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#f4efe7] dark:bg-[#222d21] text-[#6d7768] dark:text-[#8fa08d] border border-[#ded5c7] dark:border-[#2e3d2d] font-semibold">
                                      Example
                                    </span>
                                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#fbf3f5] dark:bg-[#351821] text-[#7a1c30] dark:text-[#f092a8] border border-[#e2b0bc] dark:border-[#542131] font-semibold uppercase">
                                      {secret.environment}
                                    </span>
                                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-white dark:bg-[#1a221a] text-[#5e6659] dark:text-[#9aa897] border border-[#ded5c7] dark:border-[#2b382a]">
                                      {secret.category}
                                    </span>
                                  </div>
                                  {secret.description && (
                                    <p className="text-[11px] text-[#5e6659] dark:text-[#9aa897]">{secret.description}</p>
                                  )}
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    onClick={() => handleToggleReveal(secret)}
                                    className="flex items-center gap-1 px-3 py-1.5 bg-white dark:bg-[#202b20] hover:bg-[#f0eae0] text-[#191c18] dark:text-[#f0f5ef] text-xs font-semibold rounded-xl border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors"
                                  >
                                    {isRevealed ? (
                                      <EyeOff className="w-3.5 h-3.5 text-[#7a1c30] dark:text-[#f092a8]" />
                                    ) : (
                                      <Eye className="w-3.5 h-3.5" />
                                    )}
                                    <span>{isRevealed ? `Hide (${remainingSeconds}s)` : 'Show Key'}</span>
                                  </button>

                                  <button
                                    onClick={() => handleCopySecret(secret)}
                                    className="flex items-center gap-1 px-3 py-1.5 bg-white dark:bg-[#202b20] hover:bg-[#f0eae0] text-[#191c18] dark:text-[#f0f5ef] text-xs font-semibold rounded-xl border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors"
                                  >
                                    {copiedId === secret.id ? (
                                      <Check className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575]" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                    <span>{copiedId === secret.id ? 'Copied' : 'Copy'}</span>
                                  </button>
                                </div>
                              </div>

                              <div className="bg-white/80 dark:bg-[#1a221a]/80 border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl p-2.5 flex items-center justify-between text-xs">
                                <span className={isRevealed ? 'text-[#191c18] dark:text-[#f0f5ef] select-all break-all font-mono' : 'text-[#8e988b] select-none tracking-widest'}>
                                  {isRevealed && decryptedVal
                                    ? decryptedVal
                                    : '••••••••••••••••••••••••••••••••••••••••••••••••'}
                                </span>
                                <span className="text-[10px] text-[#5e6659] dark:text-[#9aa897] shrink-0 ml-2 font-mono">
                                  Example Entry
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* VIEW 2: ENCRYPTED BACKUP & RECOVERY */}
          {viewTab === 'backup_recovery' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Export Panel */}
              <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 space-y-4 shadow-xs">
                <div className="flex items-center gap-2 text-[#191c18] dark:text-[#f0f5ef] font-bold text-xs">
                  <Download className="w-4 h-4 text-[#7a1c30] dark:text-[#f092a8]" />
                  <span>Download Encrypted Backup</span>
                </div>
                <p className="text-xs text-[#5e6659] dark:text-[#9aa897]">
                  Download a safe, encrypted copy of your keys. All values stay locked so nobody else can read them.
                </p>
                <div className="bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] p-3 rounded-xl text-[11px] text-[#5e6659] dark:text-[#9aa897] space-y-1">
                  <div className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">What’s inside:</div>
                  <div>· Saved keys: {allUserSecrets.length}</div>
                  <div>· Protected with your master password</div>
                  <div>· No readable passwords stored</div>
                </div>
                <button
                  onClick={handleExportEncryptedBackup}
                  className="w-full py-2.5 bg-[#7a1c30] hover:bg-[#8c223a] text-white font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-2"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Backup File (.json)</span>
                </button>
              </div>

              {/* Restore Panel */}
              <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 space-y-4 shadow-xs">
                <div className="flex items-center gap-2 text-[#191c18] dark:text-[#f0f5ef] font-bold text-xs">
                  <Upload className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />
                  <span>Restore Keys from Backup</span>
                </div>
                <p className="text-xs text-[#5e6659] dark:text-[#9aa897]">
                  Upload a saved Arvify backup file. We check that the file is safe and intact before restoring your keys.
                </p>

                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".json"
                  onChange={handleBackupFileSelect}
                  className="hidden"
                />

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2.5 bg-[#faf7f2] dark:bg-[#202b20] hover:bg-[#f0eae0] text-[#191c18] dark:text-[#f0f5ef] border border-[#ded5c7] dark:border-[#2d3b2c] text-xs font-semibold rounded-xl transition-colors flex items-center justify-center gap-2"
                >
                  <Upload className="w-3.5 h-3.5 text-[#5e6659] dark:text-[#9aa897]" />
                  <span>Choose Backup File</span>
                </button>

                {restorePreview && (
                  <div className="bg-[#faf7f2] dark:bg-[#141b14] border border-[#e2b0bc] dark:border-[#542131] p-3.5 rounded-xl text-xs space-y-2">
                    <div className="text-[#191c18] dark:text-[#f0f5ef] font-bold flex items-center justify-between">
                      <span>Backup Validated</span>
                      <span className="text-[10px] text-[#3d523c] dark:text-[#7da575] font-semibold">Integrity: OK</span>
                    </div>
                    <div className="text-[11px] text-[#5e6659] dark:text-[#9aa897]">
                      Credentials to import: {restorePreview.secretsCount} (Exported on {new Date(restorePreview.exportedAt).toLocaleDateString()})
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a]">
                      <button
                        onClick={() => setRestorePreview(null)}
                        className="text-xs text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white px-2 py-1 font-semibold"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleConfirmRestore}
                        disabled={isProcessing}
                        className="px-3.5 py-1.5 bg-[#7a1c30] hover:bg-[#8c223a] text-white font-semibold text-xs rounded-lg"
                      >
                        {isProcessing ? 'Importing...' : 'Confirm and Restore'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* VIEW 3: EXPORT .ENV FILES */}
          {viewTab === 'export_env' && (
            <div className="space-y-4">
              <div className="p-3 bg-[#fbf9f6] dark:bg-[#182018] border border-[#e7dfd5] dark:border-[#243023] rounded-xl text-xs text-[#5e6659] dark:text-[#9aa897] flex items-center gap-2">
                <Info className="w-4 h-4 text-[#7a1c30] dark:text-[#f092a8] shrink-0" />
                <span>
                  Copy your keys as a ready-to-use .env file right in your browser. Be careful never to share or upload unlocked .env files publicly.
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {(['development', 'staging', 'production'] as const).map((env) => {
                  const envSecrets = allUserSecrets.filter((s) => s.environment === env);

                  return (
                    <div key={env} className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-4 space-y-3 shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-xs uppercase font-bold text-[#191c18] dark:text-[#f0f5ef] font-mono">{env}.env</span>
                        <button
                          onClick={async () => {
                            const content = await generateEnvFile(env);
                            await navigator.clipboard.writeText(content);
                            recordAudit('export', 'all', `EXPORTED_${env.toUpperCase()}_ENV_FILE`);
                            setBackupStatusMessage(`Copied ${env} keys to your clipboard.`);
                            setTimeout(() => setBackupStatusMessage(null), 5000);
                          }}
                          className="text-xs text-[#7a1c30] dark:text-[#f092a8] font-semibold hover:underline flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" /> Copy .env
                        </button>
                      </div>

                      <pre className="bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl p-3 text-[11px] text-[#191c18] dark:text-[#f0f5ef] font-mono overflow-x-auto max-h-56">
                        {`# Arvify - ${env.toUpperCase()}\n` +
                          envSecrets.map((s) => `${s.name}="••••••••••••••••"`).join('\n')}
                      </pre>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* VIEW 4: AUDIT TRAIL */}
          {viewTab === 'audit_log' && (
            <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">Key Activity History</h4>
                <span className="text-[10px] text-[#5e6659] dark:text-[#9aa897]">Actual key values are never shown here</span>
              </div>

              <div className="space-y-1.5 max-h-96 overflow-y-auto">
                {auditLogs.length === 0 ? (
                  <p className="text-xs text-[#5e6659] dark:text-[#9aa897] py-4 text-center">No activity recorded yet.</p>
                ) : (
                  auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between p-2.5 bg-[#faf7f2] dark:bg-[#141b14] border border-[#e7dfd5] dark:border-[#2b382a] rounded-xl text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`text-[9px] uppercase font-bold px-1.5 py-0.5 rounded border font-mono ${
                            log.action === 'failed_unlock_attempt'
                              ? 'bg-[#fbf3f5] dark:bg-[#3b1216] text-[#7a1c30] dark:text-[#f092a8] border-[#e2b0bc] dark:border-[#542131]'
                              : log.action === 'rotate'
                              ? 'bg-[#edf3ec] dark:bg-[#1a2e22] text-[#3d523c] dark:text-[#7eb38b] border-[#cdddc9] dark:border-[#2d5239]'
                              : 'bg-[#f4f0e8] dark:bg-[#202b20] text-[#191c18] dark:text-[#f0f5ef] border-[#ded5c7] dark:border-[#2d3b2c]'
                          }`}
                        >
                          {log.action}
                        </span>
                        <span className="text-[#191c18] dark:text-[#f0f5ef] font-semibold font-mono">{log.secretName}</span>
                      </div>

                      <div className="flex items-center gap-2 text-[#5e6659] dark:text-[#9aa897] text-[11px] font-mono">
                        <span>{log.actor}</span>
                        <span>·</span>
                        <span title={log.deviceInfo}>{log.deviceInfo ? log.deviceInfo.slice(0, 20) : 'client'}</span>
                        <span>·</span>
                        <span>{new Date(log.timestamp).toLocaleTimeString()}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Production Disclaimer Panel */}
          <div className="p-3.5 bg-[#fbf9f6] dark:bg-[#182018] border border-[#e7dfd5] dark:border-[#243023] rounded-2xl text-xs space-y-1.5 text-[#5e6659] dark:text-[#9aa897]">
            <div className="flex items-center gap-1.5 text-[#191c18] dark:text-[#f0f5ef] font-bold text-[11px]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#3d523c] dark:text-[#7da575]" />
              <span>How Your Keys Stay Private</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              Arvify locks and encrypts every key right inside your browser using your master password. Nobody else—not even our servers—can see your actual keys.
            </p>
          </div>
        </div>
      )}

      {/* MODAL 1: ADD SECRET MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl w-full max-w-lg p-6 space-y-4 text-xs shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e7dfd5] dark:border-[#2b382a] pb-2">
              <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">Add Key</h3>
              <span className="text-[10px] text-[#3d523c] dark:text-[#7da575] font-mono">Locked & Private</span>
            </div>

            <form onSubmit={handleCreateSecret} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[#5e6659] dark:text-[#9aa897] font-semibold">Key Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Gemini API Key"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef] font-mono focus:outline-none focus:border-[#3d523c]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[#5e6659] dark:text-[#9aa897] font-semibold">Environment</label>
                  <select
                    value={formEnv}
                    onChange={(e) => setFormEnv(e.target.value as SecretEnvironment)}
                    className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                  >
                    <option value="development">Development</option>
                    <option value="staging">Staging</option>
                    <option value="production">Production</option>
                    <option value="testing">Testing</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[#5e6659] dark:text-[#9aa897] font-semibold">Category</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as SecretCategory)}
                    className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                  >
                    <option value="api_key">API Key</option>
                    <option value="token">Access Token</option>
                    <option value="database_url">Database URI</option>
                    <option value="env_var">Environment Variable</option>
                    <option value="certificate">Certificate</option>
                    <option value="oauth_secret">OAuth Secret</option>
                    <option value="private_key">Private Key</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[#5e6659] dark:text-[#9aa897] font-semibold">Key Value</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Paste your API key or password here..."
                  value={formPlaintext}
                  onChange={(e) => setFormPlaintext(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl p-2.5 text-xs text-[#191c18] dark:text-[#f0f5ef] font-mono focus:outline-none focus:border-[#3d523c]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[#5e6659] dark:text-[#9aa897] font-semibold">Tags (comma separated)</label>
                <input
                  type="text"
                  placeholder="e.g. payment, stripe, billing"
                  value={formTags}
                  onChange={(e) => setFormTags(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[#5e6659] dark:text-[#9aa897] font-semibold">Description (optional)</label>
                <input
                  type="text"
                  placeholder="Notes about usage or scopes..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a]">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3 py-1.5 text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="px-4 py-1.5 bg-[#7a1c30] hover:bg-[#8c223a] disabled:opacity-50 text-white font-semibold text-xs rounded-xl transition-colors flex items-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{isProcessing ? 'Saving...' : 'Save Key'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: EDIT / ROTATE SECRET MODAL */}
      {editingSecret && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl w-full max-w-lg p-6 space-y-4 text-xs shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e7dfd5] dark:border-[#2b382a] pb-2">
              <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">Edit Key</h3>
              <span className="text-[10px] text-[#7a1c30] dark:text-[#f092a8] font-mono">Version {editingSecret.version || 1}</span>
            </div>

            <form onSubmit={handleSaveEditSecret} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[#5e6659] dark:text-[#9aa897] font-semibold">Key Name</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef] font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[#5e6659] dark:text-[#9aa897] font-semibold">Environment</label>
                  <select
                    value={formEnv}
                    onChange={(e) => setFormEnv(e.target.value as SecretEnvironment)}
                    className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                  >
                    <option value="development">Development</option>
                    <option value="staging">Staging</option>
                    <option value="production">Production</option>
                    <option value="testing">Testing</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[#5e6659] dark:text-[#9aa897] font-semibold">Category</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as SecretCategory)}
                    className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                  >
                    <option value="api_key">API Key</option>
                    <option value="token">Access Token</option>
                    <option value="database_url">Database URI</option>
                    <option value="env_var">Environment Variable</option>
                    <option value="certificate">Certificate</option>
                    <option value="oauth_secret">OAuth Secret</option>
                    <option value="private_key">Private Key</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label className="text-[#5e6659] dark:text-[#9aa897] font-semibold">New Key Value (optional)</label>
                  <span className="text-[10px] text-[#5e6659] dark:text-[#9aa897]">Leave blank to keep existing value</span>
                </div>
                <textarea
                  rows={2}
                  placeholder="Paste a new key value to replace the old one..."
                  value={formPlaintext}
                  onChange={(e) => setFormPlaintext(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl p-2.5 text-xs text-[#191c18] dark:text-[#f0f5ef] font-mono focus:outline-none focus:border-[#3d523c]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[#5e6659] dark:text-[#9aa897] font-semibold">Tags (comma separated)</label>
                <input
                  type="text"
                  value={formTags}
                  onChange={(e) => setFormTags(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[#5e6659] dark:text-[#9aa897] font-semibold">Description</label>
                <input
                  type="text"
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full bg-[#faf7f2] dark:bg-[#141b14] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e7dfd5] dark:border-[#2b382a]">
                <button
                  type="button"
                  onClick={() => setEditingSecret(null)}
                  className="px-3 py-1.5 text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="px-4 py-1.5 bg-[#7a1c30] hover:bg-[#8c223a] disabled:opacity-50 text-white font-semibold text-xs rounded-xl transition-colors flex items-center gap-1.5"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>{isProcessing ? 'Updating...' : 'Save Changes'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: DELETE CONFIRMATION MODAL */}
      {deletingSecretId && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl w-full max-w-sm p-5 space-y-4 text-xs text-center shadow-2xl">
            <div className="w-10 h-10 rounded-xl bg-[#fbf3f5] dark:bg-[#351821] border border-[#e2b0bc] dark:border-[#542131] text-[#7a1c30] dark:text-[#f092a8] flex items-center justify-center mx-auto">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">Delete Key</h4>
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-1">
                Are you sure you want to permanently remove this saved key? This cannot be undone.
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={() => setDeletingSecretId(null)}
                className="px-4 py-1.5 text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={() => handleConfirmDelete(deletingSecretId)}
                className="px-4 py-1.5 bg-[#7a1c30] hover:bg-[#8c223a] text-white font-semibold text-xs rounded-xl"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
