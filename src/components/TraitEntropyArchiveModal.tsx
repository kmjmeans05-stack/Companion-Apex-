import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Download,
  Upload,
  ShieldCheck,
  Lock,
  Key,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Copy,
  Check,
  Cloud,
  Database,
  Eye,
  EyeOff,
} from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  TraitEntropyArchivePipeline,
  TraitMatrixEntropyArchive,
} from '../services/traitEntropyArchivePipeline';
import {
  generateOfflineExtensionKeyJwk,
  generateHighEntropyPassphrase,
  deriveWebCryptoKeyFingerprint,
} from '../services/cryptoAttestationService';
import { useProfile } from '../contexts/ProfileContext';
import { useGeneratorStore } from '../store/generatorStore';
import { copyTextSafe, sanitizeExportFilename, triggerTextDownload } from '../utils/fileDownloader';
import { auth, writeUserVaultDocument } from '../firebase';

interface TraitEntropyArchiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  hysteresisLevel?: number;
}

function estimatePassphraseEntropyBits(secret: string): {
  bits: number;
  label: 'Weak' | 'Moderate' | 'Strong' | 'High-Entropy Vault';
  toneClass: string;
} {
  if (!secret) {
    return { bits: 0, label: 'Weak', toneClass: 'text-zinc-500' };
  }
  let pool = 0;
  if (/[a-z]/.test(secret)) pool += 26;
  if (/[A-Z]/.test(secret)) pool += 26;
  if (/[0-9]/.test(secret)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(secret)) pool += 32;
  const bits = Math.round(secret.length * Math.log2(Math.max(2, pool)));
  if (bits >= 110) return { bits, label: 'High-Entropy Vault', toneClass: 'text-emerald-300' };
  if (bits >= 72) return { bits, label: 'Strong', toneClass: 'text-emerald-400' };
  if (bits >= 45) return { bits, label: 'Moderate', toneClass: 'text-amber-400' };
  return { bits, label: 'Weak', toneClass: 'text-rose-400' };
}

export function TraitEntropyArchiveModal({
  isOpen,
  onClose,
  hysteresisLevel = 0,
}: TraitEntropyArchiveModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const {
    profile,
    traits,
    setTraits,
    handleSetProfile,
    traitInteractions,
    archetypeCohesion,
  } = useProfile();
  const { options, recordEngineMilestone, addSyncHistory } = useGeneratorStore();

  const [activeTab, setActiveTab] = useState<'export' | 'import'>('export');
  const [archivePreview, setArchivePreview] = useState<TraitMatrixEntropyArchive | null>(null);
  const [isBuilding, setIsBuilding] = useState(false);
  const [includeProfilePartitions, setIncludeProfilePartitions] = useState(true);

  // Web Crypto Encryption controls & Dedicated AES-256-GCM Passphrase / Key Generation Dialog
  const [enableEncryption, setEnableEncryption] = useState(false);
  const [isKeyDialogOpen, setIsKeyDialogOpen] = useState(false);
  const [encryptionMode, setEncryptionMode] = useState<'passphrase' | 'jwk'>('passphrase');
  const [secretInput, setSecretInput] = useState('');
  const [confirmPassphraseInput, setConfirmPassphraseInput] = useState('');
  const [showPassphraseText, setShowPassphraseText] = useState(false);
  const [keyHint, setKeyHint] = useState('');
  const [derivedKeyFingerprint, setDerivedKeyFingerprint] = useState<string | null>(null);
  const [isDerivingKey, setIsDerivingKey] = useState(false);
  const [keyDialogError, setKeyDialogError] = useState<string | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [isBackingUpCloud, setIsBackingUpCloud] = useState(false);

  // Verify & Import controls
  const [importJsonText, setImportJsonText] = useState('');
  const [decryptionSecret, setDecryptionSecret] = useState('');
  const [verifiedImport, setVerifiedImport] = useState<{
    archive: TraitMatrixEntropyArchive;
    wasEncrypted: boolean;
    attestationVerified: boolean;
    computedSha256: string;
    verificationMessage: string;
  } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setIsKeyDialogOpen(false);
      return;
    }
    let cancelled = false;
    const loadArchive = async () => {
      setIsBuilding(true);
      try {
        const built = await TraitEntropyArchivePipeline.buildStandaloneArchive({
          profile,
          traits,
          traitInteractions,
          archetypeCohesion,
          hysteresisLevel,
          includeProfilePartitions,
        });
        if (!cancelled) {
          setArchivePreview(built);
        }
      } catch (e: any) {
        if (!cancelled) {
          setExportStatus({ ok: false, msg: e?.message || 'Failed to build archive preview.' });
        }
      } finally {
        if (!cancelled) setIsBuilding(false);
      }
    };
    loadArchive();
    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    profile,
    traits,
    traitInteractions,
    archetypeCohesion,
    hysteresisLevel,
    includeProfilePartitions,
  ]);

  // Live Web Crypto PBKDF2-SHA256 / JWK key derivation fingerprint verification inside modal
  useEffect(() => {
    if (!isKeyDialogOpen || !secretInput.trim()) {
      setDerivedKeyFingerprint(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsDerivingKey(true);
      try {
        const res = await deriveWebCryptoKeyFingerprint(
          secretInput.trim(),
          encryptionMode === 'jwk'
        );
        if (!cancelled) {
          setDerivedKeyFingerprint(res.fingerprintHex);
          setKeyDialogError(null);
        }
      } catch (e: any) {
        if (!cancelled) {
          setDerivedKeyFingerprint(null);
          if (encryptionMode === 'jwk') {
            setKeyDialogError(e?.message || 'Invalid AES-256-GCM JWK JSON format.');
          }
        }
      } finally {
        if (!cancelled) setIsDerivingKey(false);
      }
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isKeyDialogOpen, secretInput, encryptionMode]);

  const handleCopyText = async (text: string, key: string) => {
    await copyTextSafe(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleGenerateJwkKey = async () => {
    try {
      const jwk = await generateOfflineExtensionKeyJwk();
      setEncryptionMode('jwk');
      setSecretInput(jwk);
      setConfirmPassphraseInput('');
      setEnableEncryption(true);
      setKeyDialogError(null);
      setExportStatus({
        ok: true,
        msg: 'Generated exportable AES-256-GCM Web Crypto JWK key. Copy and store this key offline before downloading the encrypted vault.',
      });
    } catch (e: any) {
      setKeyDialogError(e?.message || 'Web Crypto JWK generation failed.');
    }
  };

  const handleGenerateRandomPassphrase = () => {
    const generated = generateHighEntropyPassphrase(4, 6);
    setEncryptionMode('passphrase');
    setSecretInput(generated);
    setConfirmPassphraseInput(generated);
    setShowPassphraseText(true);
    setEnableEncryption(true);
    setKeyDialogError(null);
  };

  const executeSerializedDownload = async (forceEncrypted: boolean) => {
    if (!archivePreview) return false;
    setExportStatus(null);
    setKeyDialogError(null);

    const shouldEncrypt = forceEncrypted || enableEncryption;
    if (shouldEncrypt) {
      if (!secretInput.trim()) {
        const errMsg =
          'Enter a passphrase or generate an AES-256-GCM key before encrypting the archive.';
        setKeyDialogError(errMsg);
        setExportStatus({ ok: false, msg: errMsg });
        return false;
      }
      if (
        encryptionMode === 'passphrase' &&
        isKeyDialogOpen &&
        confirmPassphraseInput !== secretInput
      ) {
        setKeyDialogError('Confirmation passphrase does not match.');
        return false;
      }
    }

    try {
      const serialized = await TraitEntropyArchivePipeline.serializeArchiveForExport(
        archivePreview,
        shouldEncrypt
          ? {
              enabled: true,
              secretOrJwk: secretInput.trim(),
              useRawJwk: encryptionMode === 'jwk',
              hint: keyHint.trim() || undefined,
            }
          : undefined
      );

      const safeBase = sanitizeExportFilename(
        archivePreview.profileIdentity.name || 'companion_trait_entropy'
      );
      const ext = serialized.isEncrypted ? 'vault.json' : 'trait_entropy_archive.json';
      triggerTextDownload(serialized.jsonText, `${safeBase}_${ext}`, 'application/json;charset=utf-8');
      recordEngineMilestone('profile_exported');
      setExportStatus({
        ok: true,
        msg: serialized.isEncrypted
          ? `Encrypted & downloaded AES-256-GCM vault (${safeBase}_${ext}) · SHA-256 ${serialized.sha256Digest.slice(0, 16)}…`
          : `Downloaded SHA-256 attested JSON archive (${safeBase}_${ext}) · SHA-256 ${serialized.sha256Digest.slice(0, 16)}…`,
      });
      return true;
    } catch (e: any) {
      const errMsg = e?.message || 'Failed to serialize archive.';
      setKeyDialogError(errMsg);
      setExportStatus({ ok: false, msg: errMsg });
      return false;
    }
  };

  const handleDownloadArchive = async () => {
    if (enableEncryption && !secretInput.trim()) {
      setIsKeyDialogOpen(true);
      return;
    }
    await executeSerializedDownload(false);
  };

  const handleOpenPassphraseModal = () => {
    setEnableEncryption(true);
    setKeyDialogError(null);
    if (encryptionMode === 'passphrase' && secretInput && !confirmPassphraseInput) {
      setConfirmPassphraseInput(secretInput);
    }
    setIsKeyDialogOpen(true);
  };

  const handleConfirmPassphraseAndDownload = async () => {
    setEnableEncryption(true);
    const ok = await executeSerializedDownload(true);
    if (ok) {
      setIsKeyDialogOpen(false);
    }
  };

  const handleApplyKeyWithoutDownloading = () => {
    if (!secretInput.trim()) {
      setKeyDialogError('Enter a passphrase or generate a Web Crypto key first.');
      return;
    }
    if (encryptionMode === 'passphrase' && confirmPassphraseInput !== secretInput) {
      setKeyDialogError('Confirmation passphrase does not match.');
      return;
    }
    setEnableEncryption(true);
    setKeyDialogError(null);
    setIsKeyDialogOpen(false);
    setExportStatus({
      ok: true,
      msg:
        encryptionMode === 'jwk'
          ? 'AES-256-GCM JWK key armed for encrypted archive export.'
          : 'PBKDF2-SHA256 passphrase armed for AES-256-GCM archive export.',
    });
  };

  const handleBackupMetadataToFirebase = async () => {
    if (!archivePreview) return;
    if (!options.enableFirebaseSync) {
      setExportStatus({
        ok: false,
        msg: 'Opt-In Firebase Cloud Sync is disabled. Enable it in Settings → Connectivity to mirror vault summaries.',
      });
      return;
    }
    if (!auth.currentUser) {
      setExportStatus({
        ok: false,
        msg: 'Sign in with Google in Settings → Connectivity before syncing archive metadata to Firestore.',
      });
      return;
    }

    setIsBackingUpCloud(true);
    setExportStatus(null);
    try {
      const compactSummary = JSON.stringify({
        archiveSchema: archivePreview.archiveSchema,
        exportedAt: archivePreview.exportedAt,
        profileIdentity: archivePreview.profileIdentity,
        traitCount: archivePreview.traitMatrix.activeTraits.length,
        thermodynamics: archivePreview.somaticEntropyLogs.currentThermodynamics,
        logCount: archivePreview.somaticEntropyLogs.chronologicalLogs.length,
        attestation: archivePreview.cryptographicAttestation,
      });

      const docId = `entropy_archive_${Date.now()}`;
      await writeUserVaultDocument(docId, 'entropy_archive', {
        name: `${archivePreview.profileIdentity.name} · Trait & Entropy Archive`,
        canonicalHash:
          archivePreview.cryptographicAttestation?.payloadSha256.slice(0, 64) || 'ATTESTED',
        schemaVersion: archivePreview.profileIdentity.schemaVersion,
        content: compactSummary,
        entropy: archivePreview.somaticEntropyLogs.currentThermodynamics.entropy,
        trust: archivePreview.somaticEntropyLogs.currentThermodynamics.trust,
        stress: archivePreview.somaticEntropyLogs.currentThermodynamics.hysteresisLevel,
      });

      addSyncHistory({
        type: 'ENTROPY_ARCHIVE_CLOUD_BACKUP',
        status: 'SUCCESS',
      });
      setExportStatus({
        ok: true,
        msg: 'Synced attested Trait & Somatic Entropy summary to your opt-in Firebase vault.',
      });
    } catch (e: any) {
      setExportStatus({
        ok: false,
        msg: e?.message || 'Failed to back up archive metadata to Firestore.',
      });
    } finally {
      setIsBackingUpCloud(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setImportJsonText(text);
      setVerifiedImport(null);
      setImportError(null);
    } catch (err: any) {
      setImportError(err?.message || 'Failed to read uploaded file.');
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleVerifyImport = async () => {
    if (!importJsonText.trim()) return;
    setImportError(null);
    setVerifiedImport(null);
    try {
      const report = await TraitEntropyArchivePipeline.parseAndVerifyImportedArchive(
        importJsonText.trim(),
        decryptionSecret.trim() || undefined
      );
      setVerifiedImport(report);
    } catch (e: any) {
      setImportError(e?.message || 'Archive verification failed.');
    }
  };

  const handleRestoreVerifiedArchive = () => {
    if (!verifiedImport) return;
    const { archive } = verifiedImport;
    const restoredTraits = {
      ...(traits || {}),
      name: archive.profileIdentity.name,
      mbti: archive.profileIdentity.mbti,
      enneagram: archive.profileIdentity.enneagram,
      instinct: archive.profileIdentity.instinct,
      alignment: archive.profileIdentity.alignment,
      generatedTraits: archive.traitMatrix.activeTraits,
    };
    setTraits(restoredTraits);
    if (archive.profilePartitions) {
      handleSetProfile(archive.profilePartitions, false);
    }
    addSyncHistory({
      type: 'TRAIT_ENTROPY_ARCHIVE_RESTORE',
      status: 'SUCCESS',
    });
    onClose();
  };

  const entropyMeter = estimatePassphraseEntropyBits(secretInput);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-xs"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Trait Matrix and Somatic Entropy JSON Archive Pipeline"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
            transition={
              prefersReducedMotion
                ? { duration: 0.1 }
                : { type: 'spring', stiffness: 450, damping: 30 }
            }
            className="relative w-full max-w-3xl max-h-[90vh] bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-zinc-800 bg-zinc-900/70 flex items-center justify-between gap-4 shrink-0">
              <div>
                <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                  <ShieldCheck size={18} className="text-emerald-400 shrink-0" />
                  Trait Matrix &amp; Somatic Entropy JSON Archive
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Standalone SHA-256 attested archive export with client-side Web Crypto AES-256-GCM passphrase &amp; key encryption.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close archive modal"
                className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-zinc-100 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            {/* Segmented Mode Tabs */}
            <div className="px-6 pt-3 border-b border-zinc-800 bg-zinc-900/40 flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('export')}
                className={`px-3.5 py-2 text-xs font-mono font-semibold border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === 'export'
                    ? 'border-emerald-400 text-emerald-300'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                1. Export &amp; Encrypt Archive
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('import')}
                className={`px-3.5 py-2 text-xs font-mono font-semibold border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === 'import'
                    ? 'border-cyan-400 text-cyan-300'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                2. Verify Attestation &amp; Restore
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
              {activeTab === 'export' && (
                <>
                  {/* Telemetry Summary Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
                    <div className="p-3 rounded-lg bg-zinc-900/70 border border-zinc-800">
                      <div className="text-[11px] text-zinc-400">Active Traits</div>
                      <div className="text-base font-bold text-zinc-100 mt-0.5">
                        {archivePreview?.traitMatrix.activeTraits.length ?? 0}
                      </div>
                      <div className="text-[10px] text-zinc-500 mt-0.5">
                        Gate Pass {archivePreview?.traitMatrix.analytics.gatePassRate ?? 98.4}%
                      </div>
                    </div>

                    <div className="p-3 rounded-lg bg-zinc-900/70 border border-zinc-800">
                      <div className="text-[11px] text-zinc-400">Entropy Logs</div>
                      <div className="text-base font-bold text-emerald-400 mt-0.5">
                        {archivePreview?.somaticEntropyLogs.chronologicalLogs.length ?? 0}
                      </div>
                      <div className="text-[10px] text-zinc-500 mt-0.5">+ 24-Turn Decay Curve</div>
                    </div>

                    <div className="p-3 rounded-lg bg-zinc-900/70 border border-zinc-800">
                      <div className="text-[11px] text-zinc-400">Stability S_smooth</div>
                      <div className="text-base font-bold text-cyan-300 mt-0.5">
                        {archivePreview?.somaticEntropyLogs.currentThermodynamics.sSmooth.toFixed(3) ?? '0.500'}
                      </div>
                      <div className="text-[10px] text-zinc-500 mt-0.5">
                        {archivePreview?.somaticEntropyLogs.currentThermodynamics.triadNode ?? 'HEAD'} ·{' '}
                        {archivePreview?.somaticEntropyLogs.currentThermodynamics.sinoLock ?? '守/Shǒu'}
                      </div>
                    </div>

                    <div className="p-3 rounded-lg bg-zinc-900/70 border border-zinc-800">
                      <div className="text-[11px] text-zinc-400">Snapshot Chain</div>
                      <div className="text-base font-bold text-zinc-100 mt-0.5">
                        {archivePreview?.snapshotEvolutionSummary.totalSnapshotsStored ?? 0}
                      </div>
                      <div className="text-[10px] text-zinc-500 mt-0.5">
                        Session #{archivePreview?.snapshotEvolutionSummary.currentSessionEpoch ?? 1}
                      </div>
                    </div>
                  </div>

                  {/* Live SHA-256 Cryptographic Attestation Readout */}
                  <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2.5 font-mono">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                        <ShieldCheck size={14} className="text-emerald-400" />
                        Cryptographic Export Attestation (Always Attached · SHA-256)
                      </span>
                      <span className="text-[11px] text-zinc-400 tabular-nums">
                        {isBuilding
                          ? 'Computing digest…'
                          : `${((archivePreview?.cryptographicAttestation?.byteLength || 0) / 1024).toFixed(2)} KB`}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-[11px] tabular-nums">
                      <div className="flex items-center justify-between gap-2 bg-zinc-950 border border-zinc-800/90 rounded px-3 py-1.5">
                        <span className="text-zinc-400 shrink-0">Payload SHA-256:</span>
                        <span className="text-zinc-200 truncate">
                          {archivePreview?.cryptographicAttestation?.payloadSha256 || '—'}
                        </span>
                        {archivePreview?.cryptographicAttestation?.payloadSha256 && (
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyText(
                                archivePreview.cryptographicAttestation!.payloadSha256,
                                'payload_hash'
                              )
                            }
                            className="text-zinc-400 hover:text-emerald-300 shrink-0"
                            title="Copy SHA-256 payload digest"
                          >
                            {copiedId === 'payload_hash' ? <Check size={13} /> : <Copy size={13} />}
                          </button>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 bg-zinc-950 border border-zinc-800/90 rounded px-3 py-1.5">
                        <span className="text-zinc-400 shrink-0">Template Schema SHA-256:</span>
                        <span className="text-zinc-300 truncate">
                          {archivePreview?.cryptographicAttestation?.schemaStructureSha256 || '—'}
                        </span>
                      </div>
                    </div>

                    <label className="flex items-center gap-2 pt-1 text-zinc-300 font-sans cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeProfilePartitions}
                        onChange={(e) => setIncludeProfilePartitions(e.target.checked)}
                        className="rounded border-zinc-700 bg-zinc-900 accent-emerald-500"
                      />
                      <span>Include compiled companion profile partitions inside standalone JSON archive</span>
                    </label>
                  </div>

                  {/* Client-Side Web Crypto AES-256-GCM Vault Status & Key Dialog Launcher */}
                  <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
                          <Lock size={14} className="text-cyan-400" />
                          Client-Side Web Crypto API Encryption (AES-256-GCM)
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5">
                          Secures exported profile, trait matrix, and entropy payloads locally in memory using PBKDF2-SHA256 (100,000 iterations) or an AES-256-GCM JWK key.
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={handleOpenPassphraseModal}
                          className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 font-mono text-[11px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Key size={12} />
                          <span>
                            {secretInput.trim()
                              ? 'Configure AES-256-GCM Key'
                              : 'Open AES-256-GCM Key Dialog'}
                          </span>
                        </button>

                        <label className="inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                          <input
                            type="checkbox"
                            checked={enableEncryption}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setEnableEncryption(checked);
                              if (checked && !secretInput.trim()) {
                                setIsKeyDialogOpen(true);
                              }
                            }}
                            className="h-4 w-4 rounded border-zinc-700 bg-zinc-950 accent-cyan-400"
                          />
                          <span className="font-mono text-xs text-zinc-200">Encrypt</span>
                        </label>
                      </div>
                    </div>

                    {enableEncryption && (
                      <div className="pt-2.5 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
                        <div className="flex items-center gap-2 text-zinc-300">
                          <span>
                            KDF:{' '}
                            <strong className="text-cyan-300">
                              {encryptionMode === 'jwk' ? 'RAW-JWK-AES256' : 'PBKDF2-SHA256 (100k iter)'}
                            </strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            Key Status:{' '}
                            <strong
                              className={secretInput.trim() ? 'text-emerald-400' : 'text-amber-400'}
                            >
                              {secretInput.trim() ? 'Armed in Memory' : 'Awaiting Passphrase'}
                            </strong>
                          </span>
                        </div>
                        {keyHint.trim() && (
                          <span className="text-zinc-400 truncate max-w-xs">
                            Hint: {keyHint.trim()}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {exportStatus && (
                    <div
                      className={`p-3 rounded-lg border flex items-start gap-2 ${
                        exportStatus.ok
                          ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-300'
                          : 'bg-rose-950/30 border-rose-500/30 text-rose-300'
                      }`}
                    >
                      {exportStatus.ok ? (
                        <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
                      ) : (
                        <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                      )}
                      <span>{exportStatus.msg}</span>
                    </div>
                  )}

                  {/* Export Action Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-400">
                      <Database size={13} className="text-emerald-400" />
                      <span>
                        {options.enableFirebaseSync
                          ? 'Local-First + Opt-In Firebase Ready'
                          : '100% Local-First Isolation'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {options.enableFirebaseSync && (
                        <button
                          type="button"
                          onClick={handleBackupMetadataToFirebase}
                          disabled={isBackingUpCloud || !archivePreview}
                          className="px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap"
                        >
                          {isBackingUpCloud ? (
                            <RefreshCw size={13} className="animate-spin" />
                          ) : (
                            <Cloud size={13} className="text-cyan-400" />
                          )}
                          <span>Sync Metadata to Firebase</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleOpenPassphraseModal}
                        disabled={isBuilding || !archivePreview}
                        className="px-3.5 py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
                      >
                        <Lock size={13} className="text-cyan-400" />
                        <span>Encrypt with Passphrase…</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleDownloadArchive}
                        disabled={isBuilding || !archivePreview}
                        className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
                      >
                        <Download size={14} />
                        <span>
                          {enableEncryption
                            ? 'Download Encrypted .vault.json'
                            : 'Download Standalone .json Archive'}
                        </span>
                      </button>
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'import' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-zinc-400">
                      Load a standalone <code className="font-mono text-zinc-200">.json</code> or encrypted{' '}
                      <code className="font-mono text-zinc-200">.vault.json</code> archive to verify its SHA-256 attestation digest and restore its trait matrix.
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Upload size={13} className="text-cyan-400" />
                      <span>Choose .json File</span>
                    </button>
                  </div>

                  <textarea
                    rows={7}
                    value={importJsonText}
                    onChange={(e) => {
                      setImportJsonText(e.target.value);
                      setVerifiedImport(null);
                    }}
                    placeholder="Paste standalone KINGEN_TRAIT_SOMATIC_ENTROPY_ARCHIVE_V1 or KINGEN_WEBCRYPTO_VAULT_V1 JSON payload here…"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 font-mono text-[11px] text-zinc-200 focus:outline-none focus:border-cyan-500"
                  />

                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">
                      Decryption Passphrase or Web Crypto JWK Key (Required only for encrypted .vault.json archives)
                    </label>
                    <input
                      type="password"
                      value={decryptionSecret}
                      onChange={(e) => setDecryptionSecret(e.target.value)}
                      placeholder="Leave blank for unencrypted SHA-256 JSON archives…"
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 font-mono text-xs text-zinc-100 focus:outline-none focus:border-cyan-500"
                    />
                  </div>

                  {importError && (
                    <div className="p-3 rounded-lg bg-rose-950/30 border border-rose-500/30 text-rose-300 flex items-start gap-2">
                      <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                      <span>{importError}</span>
                    </div>
                  )}

                  {verifiedImport && (
                    <div className="p-4 rounded-xl bg-zinc-900/80 border border-emerald-500/30 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                          <CheckCircle2 size={15} className="text-emerald-400" />
                          {verifiedImport.attestationVerified
                            ? 'Cryptographic Attestation Verified'
                            : 'Archive Parsed (Unverified Seal)'}
                        </span>
                        <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                          {verifiedImport.wasEncrypted ? 'AES-256-GCM Decrypted' : 'Cleartext JSON'}
                        </span>
                      </div>

                      <p className="text-[11px] text-zinc-300">{verifiedImport.verificationMessage}</p>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px] tabular-nums">
                        <div className="p-2 rounded bg-zinc-950 border border-zinc-800">
                          <span className="text-zinc-500 block">Profile</span>
                          <span className="text-zinc-100 font-semibold truncate block">
                            {verifiedImport.archive.profileIdentity.name}
                          </span>
                        </div>
                        <div className="p-2 rounded bg-zinc-950 border border-zinc-800">
                          <span className="text-zinc-500 block">Traits</span>
                          <span className="text-emerald-400 font-semibold">
                            {verifiedImport.archive.traitMatrix.activeTraits.length} Active
                          </span>
                        </div>
                        <div className="p-2 rounded bg-zinc-950 border border-zinc-800">
                          <span className="text-zinc-500 block">Entropy Logs</span>
                          <span className="text-cyan-300 font-semibold">
                            {verifiedImport.archive.somaticEntropyLogs.chronologicalLogs.length} Samples
                          </span>
                        </div>
                        <div className="p-2 rounded bg-zinc-950 border border-zinc-800">
                          <span className="text-zinc-500 block">SHA-256</span>
                          <span className="text-zinc-300">
                            {verifiedImport.computedSha256.slice(0, 12)}…
                          </span>
                        </div>
                      </div>

                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          onClick={handleRestoreVerifiedArchive}
                          className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold transition-colors whitespace-nowrap"
                        >
                          Restore Trait Matrix &amp; Profile to Workspace
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleVerifyImport}
                      disabled={!importJsonText.trim()}
                      className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-zinc-950 font-bold transition-colors disabled:opacity-50 whitespace-nowrap"
                    >
                      Verify SHA-256 &amp; Inspect Archive
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Dedicated Nested Web Crypto AES-256-GCM Passphrase & Key Generation Modal */}
            <AnimatePresence>
              {isKeyDialogOpen && (
                <div className="fixed inset-0 z-60 flex items-center justify-center p-4">
                  <motion.div
                    key="aes-gcm-dialog-backdrop"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.14 }}
                    onClick={() => setIsKeyDialogOpen(false)}
                    className="absolute inset-0 bg-black/75 backdrop-blur-xs"
                  />

                  <motion.div
                    key="aes-gcm-dialog-panel"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Web Crypto AES-256-GCM Passphrase and Key Generation Dialog"
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 10 }}
                    animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 10 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.1 }
                        : { type: 'spring', stiffness: 450, damping: 30 }
                    }
                    className="relative w-full max-w-lg bg-zinc-950 border border-cyan-500/40 rounded-2xl shadow-2xl overflow-hidden text-xs"
                  >
                    <div className="px-5 py-4 border-b border-zinc-800 bg-zinc-900/80 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Key size={16} className="text-cyan-400 shrink-0" />
                        <div>
                          <h3 className="text-sm font-bold text-zinc-100">
                            Web Crypto AES-256-GCM Key &amp; Passphrase Vault
                          </h3>
                          <p className="text-[11px] text-zinc-400">
                            Derive a 256-bit key in-browser before downloading your encrypted .vault.json payload.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsKeyDialogOpen(false)}
                        aria-label="Close passphrase modal"
                        className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-zinc-100 transition-colors"
                      >
                        <X size={15} />
                      </button>
                    </div>

                    <div className="p-5 space-y-4">
                      {/* Segmented Key Derivation Mode */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-lg border border-zinc-800">
                          <button
                            type="button"
                            onClick={() => {
                              setEncryptionMode('passphrase');
                              setSecretInput('');
                              setConfirmPassphraseInput('');
                              setKeyDialogError(null);
                            }}
                            className={`px-3 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                              encryptionMode === 'passphrase'
                                ? 'bg-cyan-500/20 text-cyan-300'
                                : 'text-zinc-400 hover:text-zinc-200'
                            }`}
                          >
                            Passphrase (PBKDF2-SHA256)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEncryptionMode('jwk');
                              setSecretInput('');
                              setConfirmPassphraseInput('');
                              setKeyDialogError(null);
                            }}
                            className={`px-3 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                              encryptionMode === 'jwk'
                                ? 'bg-cyan-500/20 text-cyan-300'
                                : 'text-zinc-400 hover:text-zinc-200'
                            }`}
                          >
                            AES-256 JWK Key
                          </button>
                        </div>

                        {encryptionMode === 'passphrase' ? (
                          <button
                            type="button"
                            onClick={handleGenerateRandomPassphrase}
                            className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-emerald-300 font-mono text-[11px] flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Key size={12} />
                            Generate Passphrase
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={handleGenerateJwkKey}
                            className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-cyan-300 font-mono text-[11px] flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Key size={12} />
                            Generate AES-256 JWK
                          </button>
                        )}
                      </div>

                      {encryptionMode === 'passphrase' ? (
                        <div className="space-y-3">
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="text-[11px] text-zinc-300 font-medium">
                                Encryption Passphrase
                              </label>
                              <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                                <span className={entropyMeter.toneClass}>
                                  ~{entropyMeter.bits} bits ({entropyMeter.label})
                                </span>
                                {secretInput && (
                                  <button
                                    type="button"
                                    onClick={() => handleCopyText(secretInput, 'dialog_pass_copy')}
                                    className="text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1"
                                  >
                                    {copiedId === 'dialog_pass_copy' ? <Check size={11} /> : <Copy size={11} />}
                                    <span>{copiedId === 'dialog_pass_copy' ? 'Copied' : 'Copy'}</span>
                                  </button>
                                )}
                              </div>
                            </div>
                            <div className="relative">
                              <input
                                type={showPassphraseText ? 'text' : 'password'}
                                value={secretInput}
                                onChange={(e) => setSecretInput(e.target.value)}
                                placeholder="Enter or generate passphrase for PBKDF2-SHA256…"
                                autoFocus
                                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-3 pr-9 py-2 text-xs text-zinc-100 font-mono focus:outline-none focus:border-cyan-500"
                              />
                              <button
                                type="button"
                                onClick={() => setShowPassphraseText((prev) => !prev)}
                                aria-label={showPassphraseText ? 'Hide passphrase' : 'Show passphrase'}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200"
                              >
                                {showPassphraseText ? <EyeOff size={14} /> : <Eye size={14} />}
                              </button>
                            </div>
                          </div>

                          <div>
                            <label className="block text-[11px] text-zinc-300 font-medium mb-1">
                              Confirm Encryption Passphrase
                            </label>
                            <input
                              type={showPassphraseText ? 'text' : 'password'}
                              value={confirmPassphraseInput}
                              onChange={(e) => setConfirmPassphraseInput(e.target.value)}
                              placeholder="Re-enter passphrase to prevent lockout…"
                              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 font-mono focus:outline-none focus:border-cyan-500"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] text-zinc-400 mb-1">
                              Optional Unencrypted Key Hint (stored in outer envelope)
                            </label>
                            <input
                              type="text"
                              value={keyHint}
                              onChange={(e) => setKeyHint(e.target.value)}
                              placeholder="e.g. Air-gap hardware vault #2"
                              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-cyan-500"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="text-[11px] text-zinc-300 font-medium">
                                Exportable Web Crypto AES-256-GCM JSON Web Key (JWK)
                              </label>
                              {secretInput && (
                                <button
                                  type="button"
                                  onClick={() => handleCopyText(secretInput, 'dialog_jwk_copy')}
                                  className="text-[11px] font-mono text-cyan-300 hover:text-cyan-200 flex items-center gap-1"
                                >
                                  {copiedId === 'dialog_jwk_copy' ? <Check size={12} /> : <Copy size={12} />}
                                  <span>{copiedId === 'dialog_jwk_copy' ? 'Copied JWK' : 'Copy JWK Key'}</span>
                                </button>
                              )}
                            </div>
                            <textarea
                              rows={5}
                              value={secretInput}
                              onChange={(e) => setSecretInput(e.target.value)}
                              placeholder='Click "Generate AES-256 JWK" above or paste an existing AES-GCM JWK…'
                              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2.5 text-[11px] font-mono text-zinc-200 focus:outline-none focus:border-cyan-500"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] text-zinc-400 mb-1">
                              Optional Key Identifier Hint
                            </label>
                            <input
                              type="text"
                              value={keyHint}
                              onChange={(e) => setKeyHint(e.target.value)}
                              placeholder="e.g. Browser Extension Vault Key #1"
                              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-cyan-500"
                            />
                          </div>
                        </div>
                      )}

                      {/* Live Derived Web Crypto Key Commitment Preview */}
                      <div className="p-3 rounded-xl bg-zinc-900/70 border border-zinc-800 font-mono text-[11px] space-y-1 tabular-nums">
                        <div className="flex items-center justify-between text-zinc-400">
                          <span>Web Crypto Subtle Key Derivation Probe:</span>
                          <span className="text-cyan-300">
                            {isDerivingKey
                              ? 'Deriving…'
                              : derivedKeyFingerprint
                                ? 'AES-256-GCM Ready'
                                : 'Idle'}
                          </span>
                        </div>
                        <div className="text-zinc-300 truncate">
                          Commitment SHA-256:{' '}
                          <span className="text-emerald-300">
                            {derivedKeyFingerprint ? `${derivedKeyFingerprint.slice(0, 32)}…` : '—'}
                          </span>
                        </div>
                      </div>

                      {keyDialogError && (
                        <div className="p-2.5 rounded-lg bg-rose-950/35 border border-rose-500/35 text-rose-300 flex items-start gap-2">
                          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                          <span>{keyDialogError}</span>
                        </div>
                      )}
                    </div>

                    <div className="px-5 py-3.5 border-t border-zinc-800 bg-zinc-900/60 flex flex-wrap items-center justify-end gap-2.5">
                      <button
                        type="button"
                        onClick={() => setIsKeyDialogOpen(false)}
                        className="px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 font-medium transition-colors whitespace-nowrap"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleApplyKeyWithoutDownloading}
                        disabled={!secretInput.trim()}
                        className="px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-cyan-500/40 text-cyan-300 font-semibold transition-colors disabled:opacity-40 whitespace-nowrap"
                      >
                        Arm Key Only
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmPassphraseAndDownload}
                        disabled={!secretInput.trim() || isBuilding || !archivePreview}
                        className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold flex items-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
                      >
                        <Lock size={13} />
                        <span>Encrypt &amp; Download .vault.json</span>
                      </button>
                    </div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
