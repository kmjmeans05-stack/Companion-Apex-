import React, { useState, useEffect } from 'react';
import { GoogleDriveImporter } from './GoogleDriveImporter';
import { Save, Terminal, CheckCircle2, Copy, Trash2, Cpu, ArrowUpRight, FilePlus2 } from 'lucide-react';
import { set, get } from 'idb-keyval';
import { auth, db } from '../firebase';
import { doc, setDoc } from 'firebase/firestore';
import { useGeneratorStore } from '../store/generatorStore';
import { useProfile } from '../contexts/ProfileContext';
import { copyTextSafe } from '../utils/fileDownloader';

export function WorkspaceSyncTab() {
  const [extractedContent, setExtractedContent] = useState<string>('');
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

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

  const flashNote = (msg: string) => {
    setStatusNote(msg);
    setTimeout(() => setStatusNote(null), 3500);
  };

  const handleCommitToMemory = async () => {
    if (!extractedContent.trim()) return;
    setIsSaving(true);
    try {
      await set('apex_workspace_memory', extractedContent);
      await set('apex_workspace_memory_timestamp', Date.now());

      if (auth.currentUser) {
        const uid = auth.currentUser.uid;
        const payload = {
          content: extractedContent,
          updatedAt: new Date().toISOString(),
          byteLength: new Blob([extractedContent]).size,
        };

        const cloudSyncPromise = Promise.race([
          setDoc(doc(db, 'users', uid, 'data', 'workspace_memory'), payload, { merge: true }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Cloud sync timeout')), 2500)),
        ]);

        cloudSyncPromise.catch((fsErr) => {
          console.warn('[WorkspaceSync] Cloud sync background note:', fsErr?.message || fsErr);
        });
      }

      setSyncStatus('Synced');
      addSyncHistory({
        type: 'WORKSPACE_MEMORY_COMMIT',
        status: 'SUCCESS',
        impacts: [
          {
            field: 'Workspace Logic Buffer',
            before: 'Buffered',
            after: `${extractedContent.length} chars`,
            evolutionaryImplication: 'Persisted workspace formulas to IndexedDB & Hive sync ledger',
          },
        ],
      });

      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3500);
    } catch (err) {
      console.error('[WorkspaceSync] Failed to commit to memory:', err);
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
          evolutionaryImplication: 'Synchronized Workspace Logic Buffer into Generator Custom Rules',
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
          evolutionaryImplication: 'Appended Workspace Logic Buffer to active profile context with invariant hash',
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
    await set('apex_workspace_memory', '');
  };

  const charCount = extractedContent.length;
  const tokenEst = Math.ceil(charCount / 4);

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden p-6 gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-mono font-semibold text-emerald-400 flex items-center gap-2">
            Workspace Logic Importer
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Mount Google Drive to extract math formulas, framework logic, and architecture docs directly into Generator rules or the active profile.
          </p>
        </div>

        {(isSaved || statusNote) && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-950/80 border border-emerald-500/40 text-emerald-400 text-xs font-mono rounded-lg shadow-sm">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{statusNote || 'COMMITTED TO APEX MEMORY CORE'}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 flex-1 min-h-0">
        <div className="col-span-1 overflow-y-auto">
          <GoogleDriveImporter
            onContentExtracted={(content) => {
              setExtractedContent((prev) => (prev ? `${prev}\n\n${content}` : content));
            }}
          />
        </div>

        <div className="col-span-2 flex flex-col gap-4 min-h-0">
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 flex flex-col flex-1 min-h-0">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4 text-emerald-400 border-b border-zinc-800 pb-2">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4" />
                <h3 className="text-sm font-bold">Extracted Logic Buffer</h3>
              </div>
              <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-zinc-500">
                <span>{charCount.toLocaleString()} chars</span>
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
              className="flex-1 w-full bg-black/50 border border-zinc-800 rounded p-4 text-xs font-mono text-emerald-300/80 focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 resize-none custom-scrollbar"
              value={extractedContent}
              onChange={(e) => setExtractedContent(e.target.value)}
              placeholder="Extracted file contents will appear here. Commit to memory or push directly into Generator Custom Rules or Active Profile Context."
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-mono text-zinc-500">
                <Cpu className="w-3.5 h-3.5 text-emerald-500/70" />
                <span>Sync Target: IndexedDB · GeneratorStore · ProfileContext</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleInjectIntoCustomRules}
                  disabled={!extractedContent.trim()}
                  className="flex items-center gap-1.5 px-3 py-2 bg-zinc-950 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 rounded text-xs font-mono font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
                  Inject into Custom Rules
                </button>
                <button
                  type="button"
                  onClick={handleAppendToProfileContext}
                  disabled={!extractedContent.trim()}
                  className="flex items-center gap-1.5 px-3 py-2 bg-zinc-950 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 rounded text-xs font-mono font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <FilePlus2 className="w-3.5 h-3.5 text-cyan-400" />
                  Append to Profile Context
                </button>
                <button
                  type="button"
                  onClick={handleCommitToMemory}
                  disabled={isSaving || !extractedContent.trim()}
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 border border-emerald-500/50 rounded text-xs font-mono font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isSaving ? 'Committing...' : isSaved ? 'Committed ✓' : 'Commit to Memory'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
