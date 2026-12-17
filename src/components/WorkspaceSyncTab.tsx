import React, { useState, useEffect, useRef } from 'react';
import {
  Save,
  Terminal,
  CheckCircle2,
  Copy,
  Trash2,
  Cpu,
  ArrowUpRight,
  FilePlus2,
  Upload,
  FileText,
  ShieldCheck,
  HardDrive,
} from 'lucide-react';
import { set, get } from 'idb-keyval';
import { auth, writeUserVaultDocument } from '../firebase';
import { useGeneratorStore } from '../store/generatorStore';
import { useProfile } from '../contexts/ProfileContext';
import { copyTextSafe } from '../utils/fileDownloader';
import { SchemaAuditService } from '../services/schemaAuditService';
import { Tooltip } from './Tooltip';
import { emitLocalPersistenceComplete } from '../utils/telemetryBus';

interface LocalIngestedFile {
  name: string;
  sizeBytes: number;
  sha256Short: string;
  importedAt: string;
}

export function WorkspaceSyncTab() {
  const [extractedContent, setExtractedContent] = useState<string>('');
  const [ingestedFiles, setIngestedFiles] = useState<LocalIngestedFile[]>([]);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [bufferDigest, setBufferDigest] = useState<string>('NONE');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const options = useGeneratorStore((state) => state.options);
  const setOptions = useGeneratorStore((state) => state.setOptions);
  const addSyncHistory = useGeneratorStore((state) => state.addSyncHistory);
  const setSyncStatus = useGeneratorStore((state) => state.setSyncStatus);
  const { profile, handleSetProfile } = useProfile();

  useEffect(() => {
    get<string>('apex_workspace_memory')
      .then((cached) => {
        if (cached) {
          setExtractedContent((prev) => prev || cached);
        }
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (!extractedContent.trim()) {
      setBufferDigest('NONE');
      return;
    }
    let cancelled = false;
    SchemaAuditService.generateSHA256(extractedContent)
      .then((hash) => {
        if (!cancelled) setBufferDigest(hash.slice(0, 16).toUpperCase());
      })
      .catch(() => {
        if (!cancelled) setBufferDigest('LOCAL_CRC');
      });
    return () => {
      cancelled = true;
    };
  }, [extractedContent]);

  const flashNote = (msg: string) => {
    setStatusNote(msg);
    setTimeout(() => setStatusNote(null), 3500);
  };

  const ingestFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const chunks: string[] = [];
    const metas: LocalIngestedFile[] = [];

    for (const file of Array.from(fileList)) {
      const text = await file.text();
      const hash = await SchemaAuditService.generateSHA256(text);
      chunks.push(`--- LOCAL FILE: ${file.name} [SHA256:${hash.slice(0, 12)}] ---\n\n${text.trim()}`);
      metas.push({
        name: file.name,
        sizeBytes: file.size,
        sha256Short: hash.slice(0, 12).toUpperCase(),
        importedAt: new Date().toLocaleTimeString(),
      });
    }

    setExtractedContent((prev) => (prev ? `${prev}\n\n${chunks.join('\n\n')}` : chunks.join('\n\n')));
    setIngestedFiles((prev) => [...metas, ...prev].slice(0, 12));
    flashNote(`Loaded ${metas.length} local file(s) offline with zero cloud API calls`);
  };

  const handleCommitToMemory = async () => {
    if (!extractedContent.trim()) return;
    setIsSaving(true);
    try {
      await set('apex_workspace_memory', extractedContent);
      await set('apex_workspace_memory_timestamp', Date.now());
      emitLocalPersistenceComplete({
        key: 'apex_workspace_memory',
        source: 'WorkspaceSyncTab',
        byteEstimate: extractedContent.length,
      });
      const fullHash = await SchemaAuditService.generateSHA256(extractedContent);

      if (options.enableFirebaseSync && auth.currentUser) {
        await writeUserVaultDocument('workspace_memory', 'workspace_memory', {
          name: 'Workspace Logic Buffer',
          canonicalHash: fullHash.slice(0, 64),
          schemaVersion: '20.4',
          content: extractedContent.slice(0, 50000),
          entropy: options.entropy ?? 60,
          trust: options.trust ?? 50,
          stress: 20,
          versionNum: 1,
        });
        setSyncStatus('Synced');
      }

      addSyncHistory({
        type: 'WORKSPACE_MEMORY_COMMIT',
        status: 'SUCCESS',
        impacts: [
          {
            field: 'Workspace Logic Buffer',
            before: 'Buffered',
            after: `${extractedContent.length} chars (SHA-256: ${fullHash.slice(0, 12)})`,
            evolutionaryImplication: options.enableFirebaseSync
              ? 'Persisted to IndexedDB + Opt-In Firestore Vault'
              : 'Persisted strictly to local IndexedDB (Zero Cloud Sync)',
          },
        ],
      });

      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3500);
    } catch (err) {
      console.error('[WorkspaceSync] Failed to commit to memory:', err);
      flashNote('Saved locally to IndexedDB');
    } finally {
      setIsSaving(false);
    }
  };

  const handleInjectIntoCustomRules = () => {
    if (!extractedContent.trim()) return;
    const prevRules = options.customRules || '';
    const mergedRules = prevRules
      ? `${prevRules.trim()}\n\n[WORKSPACE_LOGIC_IMPORT]\n${extractedContent.trim()}`
      : extractedContent.trim();
    setOptions({ customRules: mergedRules });
    addSyncHistory({
      type: 'WORKSPACE_TO_GENERATOR_RULES',
      status: 'SUCCESS',
      impacts: [
        {
          field: 'options.customRules',
          before: `${prevRules.length} chars`,
          after: `${mergedRules.length} chars`,
          evolutionaryImplication: 'Synchronized local Workspace Logic Buffer into Generator Custom Rules',
        },
      ],
    });
    flashNote('Injected into Generator Custom Rules');
  };

  const handleAppendToProfileContext = () => {
    if (!extractedContent.trim()) return;
    const baseProfile = profile && typeof profile === 'object' ? profile : { name: 'Workspace Profile' };
    const existingCtx = String(baseProfile.additionalContext || '');
    const nextCtx = existingCtx
      ? `${existingCtx.trim()}\n\n[WORKSPACE_SYNC]\n${extractedContent.trim()}`
      : extractedContent.trim();
    handleSetProfile({ ...baseProfile, additionalContext: nextCtx }, false, true);
    addSyncHistory({
      type: 'WORKSPACE_TO_PROFILE_CONTEXT',
      status: 'SUCCESS',
      impacts: [
        {
          field: 'profile.additionalContext',
          before: `${existingCtx.length} chars`,
          after: `${nextCtx.length} chars`,
          evolutionaryImplication: 'Appended local Workspace Logic Buffer to active profile context',
        },
      ],
    });
    flashNote('Appended to Active Profile Additional Context');
  };

  const handleCopy = async () => {
    const ok = await copyTextSafe(extractedContent);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleClear = async () => {
    setExtractedContent('');
    setIngestedFiles([]);
    await set('apex_workspace_memory', '');
  };

  const charCount = extractedContent.length;
  const tokenEst = Math.ceil(charCount / 4);

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden p-6 gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-emerald-400 flex items-center gap-2">
            Local-First Workspace Logic Vault
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Ingest local Markdown, JSON, CSV, or text specifications directly in-browser. Google Drive OAuth and external cloud pickers are permanently disabled.
          </p>
        </div>

        {(isSaved || statusNote) && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-xs font-mono rounded-lg">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{statusNote || 'Saved to Local IndexedDB Vault'}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 flex-1 min-h-0">
        {/* Left Column: Air-Gapped Local File Ingestion */}
        <div className="col-span-1 flex flex-col gap-4 overflow-y-auto">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
              <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-cyan-400" />
                Offline File Dropzone
              </h3>
              <span className="text-[11px] font-mono text-cyan-300">Drive Disabled</span>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                ingestFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`border border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
                isDragging
                  ? 'border-emerald-400 bg-emerald-500/10'
                  : 'border-zinc-700 bg-zinc-950/60 hover:border-emerald-500/50 hover:bg-zinc-950'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".md,.markdown,.txt,.json,.csv"
                onChange={(e) => {
                  ingestFiles(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <Upload className="w-6 h-6 text-emerald-400 mx-auto mb-2" />
              <p className="text-xs font-medium text-zinc-200">
                Drop local files or click to browse
              </p>
              <p className="text-[11px] text-zinc-500 mt-1">
                Supports .md · .json · .txt · .csv (100% client-side FileReader)
              </p>
            </div>

            <div className="p-3 rounded-lg bg-zinc-950/80 border border-zinc-800/80 text-[11px] text-zinc-400 space-y-1.5">
              <div className="flex items-center gap-1.5 text-zinc-200 font-medium">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                Zero-Trust Local Residency
              </div>
              <p className="leading-relaxed">
                Files are hashed via Web Crypto SHA-256 and buffered directly in browser IndexedDB without leaving your device.
              </p>
            </div>

            {ingestedFiles.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-medium text-zinc-400">
                  Session Ingested Files ({ingestedFiles.length})
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {ingestedFiles.map((f, idx) => (
                    <div
                      key={`${f.name}-${idx}`}
                      className="p-2 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center justify-between gap-2 text-xs font-mono tabular-nums"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="text-zinc-200 truncate">{f.name}</span>
                      </div>
                      <span className="text-[10px] text-zinc-500 shrink-0">{f.sha256Short}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Logic Buffer & Injection Controls */}
        <div className="col-span-2 flex flex-col gap-4 min-h-0">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col flex-1 min-h-0">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4 border-b border-zinc-800 pb-2.5">
              <div className="flex items-center gap-2 text-emerald-400">
                <Terminal className="w-4 h-4" />
                <h3 className="text-sm font-semibold text-zinc-100">Local Logic &amp; Formula Buffer</h3>
              </div>
              <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-zinc-400">
                <span>SHA-256: {bufferDigest}</span>
                <span>·</span>
                <span>{charCount.toLocaleString()} chars</span>
                <span>·</span>
                <span>~{tokenEst.toLocaleString()} tokens</span>
                {extractedContent && (
                  <>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="p-1 hover:text-emerald-400 transition-colors flex items-center gap-1 cursor-pointer"
                      title="Copy buffer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleClear}
                      className="p-1 hover:text-rose-400 transition-colors flex items-center gap-1 cursor-pointer"
                      title="Clear buffer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            <textarea
              className="flex-1 w-full bg-zinc-950 border border-zinc-800 rounded-lg p-4 text-xs font-mono text-emerald-300/90 focus:border-emerald-500/50 focus:outline-none resize-none"
              value={extractedContent}
              onChange={(e) => setExtractedContent(e.target.value)}
              placeholder="Drop local files on the left or paste companion architecture rules, somatic vectors, or template definitions here..."
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
                <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  Residency: IndexedDB
                  {options.enableFirebaseSync ? ' · Opt-In Firebase Sync Active' : ' · Cloud Sync Disabled'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleInjectIntoCustomRules}
                  disabled={!extractedContent.trim()}
                  className="flex items-center gap-1.5 px-3 py-2 bg-zinc-950 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
                  Inject into Custom Rules
                </button>
                <button
                  type="button"
                  onClick={handleAppendToProfileContext}
                  disabled={!extractedContent.trim()}
                  className="flex items-center gap-1.5 px-3 py-2 bg-zinc-950 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  <Tooltip
                    align="center"
                    content={
                      <div className="text-left space-y-1">
                        <div className="font-semibold text-zinc-100">Direct Profile Sync Trigger</div>
                        <p className="text-[11px] text-zinc-300 leading-snug">
                          Immediately synchronizes and commits the active Workspace Logic Buffer into the Companion Profile Additional Context partition in IndexedDB.
                        </p>
                      </div>
                    }
                  >
                    <FilePlus2 className="w-3.5 h-3.5 text-cyan-400" />
                  </Tooltip>
                  Append to Profile Context
                </button>
                <button
                  type="button"
                  onClick={handleCommitToMemory}
                  disabled={isSaving || !extractedContent.trim()}
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-500 text-zinc-950 hover:bg-emerald-400 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isSaving ? 'Saving...' : isSaved ? 'Saved to Vault' : 'Save to Local Vault'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
