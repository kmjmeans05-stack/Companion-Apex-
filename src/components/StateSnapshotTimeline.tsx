import React, { useState, useEffect, useMemo } from 'react';
import {
  GitCommit,
  GitCompare,
  RotateCcw,
  Download,
  Trash2,
  PlusCircle,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import {
  DeterministicSnapshotter,
  DeterministicSnapshotNode,
} from '../services/deterministicSnapshotter';
import { createCryptographicAttestation } from '../services/cryptoAttestationService';
import { useProfile } from '../contexts/ProfileContext';
import { useGeneratorStore } from '../store/generatorStore';
import { triggerTextDownload } from '../utils/fileDownloader';

interface StateSnapshotTimelineProps {
  onRestoreProfile?: (profile: any, traits: any) => void;
}

export function StateSnapshotTimeline({ onRestoreProfile }: StateSnapshotTimelineProps) {
  const { profile, traits, handleSetProfile, setTraits } = useProfile();
  const { options, addSyncHistory } = useGeneratorStore();

  const [snapshots, setSnapshots] = useState<DeterministicSnapshotNode[]>([]);
  const [sessionEpoch, setSessionEpoch] = useState<number>(1);
  const [olderId, setOlderId] = useState<string>('');
  const [newerId, setNewerId] = useState<string>('');
  const [checkpointLabel, setCheckpointLabel] = useState<string>('');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const refreshChain = async () => {
    const [chain, epoch] = await Promise.all([
      DeterministicSnapshotter.getSnapshotChain(),
      DeterministicSnapshotter.getCurrentSessionEpoch(),
    ]);
    setSnapshots(chain);
    setSessionEpoch(epoch);
    if (chain.length >= 2) {
      setNewerId((prev) => (prev && chain.some((n) => n.id === prev) ? prev : chain[0].id));
      setOlderId((prev) => (prev && chain.some((n) => n.id === prev) ? prev : chain[1].id));
    } else if (chain.length === 1) {
      setNewerId(chain[0].id);
      setOlderId(chain[0].id);
    }
  };

  useEffect(() => {
    refreshChain();
  }, []);

  const handleCaptureManualCheckpoint = async () => {
    if (!profile) {
      setStatusBanner('Synthesize or load an active profile first before capturing a state snapshot.');
      return;
    }
    const created = await DeterministicSnapshotter.captureSnapshot({
      profile,
      traits,
      entropy: options.entropy ?? 60,
      trust: options.trust ?? 50,
      hysteresisLevel: 0,
      label:
        checkpointLabel.trim() ||
        `Manual Checkpoint · ${profile.name || traits?.name || 'Companion'} (Session #${sessionEpoch})`,
      force: true,
    });
    setCheckpointLabel('');
    await refreshChain();
    if (created) {
      setStatusBanner(
        `Captured deterministic checkpoint ${created.id} (SHA-256 ${created.sha256Hash.slice(0, 12)}…).`
      );
      setTimeout(() => setStatusBanner(null), 3500);
    }
  };

  const handleRestoreNode = (node: DeterministicSnapshotNode) => {
    if (onRestoreProfile) {
      onRestoreProfile(node.profileSnapshot, node.traitsSnapshot);
    } else {
      handleSetProfile(node.profileSnapshot, false);
      if (node.traitsSnapshot && Object.keys(node.traitsSnapshot).length > 0) {
        setTraits(node.traitsSnapshot);
      }
    }
    addSyncHistory({
      type: `SNAPSHOT_RESTORE_SESSION_${node.sessionEpoch}`,
      status: 'SUCCESS',
    });
    setStatusBanner(`Restored workspace to snapshot ${node.id} from Offline Session #${node.sessionEpoch}.`);
    setTimeout(() => setStatusBanner(null), 3500);
  };

  const handleDeleteNode = async (id: string) => {
    await DeterministicSnapshotter.deleteSnapshot(id);
    await refreshChain();
  };

  const handleExportChain = async () => {
    const payload = {
      schema: 'KINGEN_DETERMINISTIC_SNAPSHOT_CHAIN_V1',
      exportedAt: new Date().toISOString(),
      currentOfflineSessionEpoch: sessionEpoch,
      totalNodes: snapshots.length,
      snapshots,
    };
    const attestation = await createCryptographicAttestation(
      payload,
      'json',
      Boolean(options.enableFirebaseSync)
    );
    triggerTextDownload(
      JSON.stringify({ ...payload, cryptographicAttestation: attestation }, null, 2),
      `kingen_entropy_snapshot_chain_s${sessionEpoch}.json`,
      'application/json;charset=utf-8'
    );
    setStatusBanner(`Exported attested snapshot chain (${snapshots.length} checkpoints).`);
    setTimeout(() => setStatusBanner(null), 3500);
  };

  const comparison = useMemo(() => {
    const older = snapshots.find((s) => s.id === olderId);
    const newer = snapshots.find((s) => s.id === newerId);
    if (!older || !newer || older.id === newer.id) return null;
    return DeterministicSnapshotter.compareSnapshots(older, newer);
  }, [snapshots, olderId, newerId]);

  return (
    <div className="space-y-6">
      {/* Header & Capture Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-semibold tracking-tight text-zinc-100">
              Deterministic State Snapshotter
            </h2>
            <span className="text-xs font-mono text-emerald-400 tabular-nums">
              · Offline Session #{sessionEpoch}
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Diff-based IndexedDB snapshot chain tracking profile &amp; somatic entropy evolution across offline browser session resets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportChain}
            disabled={snapshots.length === 0}
            className="px-3 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-mono text-xs flex items-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap"
          >
            <Download size={13} className="text-emerald-400" />
            <span>Export Chain JSON</span>
          </button>
        </div>
      </div>

      {/* Capture Checkpoint Input Strip */}
      <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <input
          type="text"
          value={checkpointLabel}
          onChange={(e) => setCheckpointLabel(e.target.value)}
          placeholder={`Optional checkpoint label (defaults to active profile · Session #${sessionEpoch})…`}
          className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500"
        />
        <button
          type="button"
          onClick={handleCaptureManualCheckpoint}
          className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <PlusCircle size={14} />
          <span>Capture State Checkpoint</span>
        </button>
      </div>

      {statusBanner && (
        <div className="p-3 rounded-lg bg-emerald-950/30 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2 font-mono">
          <CheckCircle2 size={14} className="shrink-0" />
          <span>{statusBanner}</span>
        </div>
      )}

      {/* Cross-Session Diff Comparator */}
      {snapshots.length >= 2 && (
        <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-zinc-100 flex items-center gap-1.5">
              <GitCompare size={14} className="text-cyan-400" />
              Cross-Session Entropy &amp; Partition Diff Inspector
            </h3>
            {comparison?.crossedOfflineSessionReset && (
              <span className="text-[11px] font-mono text-amber-300 tabular-nums">
                Crossed Offline Session Reset (Δ {comparison.sessionDelta > 0 ? `+${comparison.sessionDelta}` : comparison.sessionDelta} sessions)
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[11px] font-mono text-zinc-400 mb-1">
                Baseline Checkpoint (From)
              </label>
              <select
                value={olderId}
                onChange={(e) => setOlderId(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 font-mono text-xs text-zinc-200 focus:outline-none focus:border-cyan-500"
              >
                {snapshots.map((s) => (
                  <option key={s.id} value={s.id}>
                    [S#{s.sessionEpoch}] {new Date(s.timestamp).toLocaleTimeString()} · {s.label.slice(0, 34)} ({s.sha256Hash.slice(0, 8)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-mono text-zinc-400 mb-1">
                Target Checkpoint (To)
              </label>
              <select
                value={newerId}
                onChange={(e) => setNewerId(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 font-mono text-xs text-zinc-200 focus:outline-none focus:border-cyan-500"
              >
                {snapshots.map((s) => (
                  <option key={s.id} value={s.id}>
                    [S#{s.sessionEpoch}] {new Date(s.timestamp).toLocaleTimeString()} · {s.label.slice(0, 34)} ({s.sha256Hash.slice(0, 8)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {comparison && (
            <div className="space-y-3 pt-2 border-t border-zinc-800/80">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono text-[11px] tabular-nums">
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800">
                  <span className="text-zinc-500 block">Entropy Δ</span>
                  <span
                    className={`font-bold ${
                      comparison.entropyDelta > 0
                        ? 'text-amber-400'
                        : comparison.entropyDelta < 0
                          ? 'text-emerald-400'
                          : 'text-zinc-300'
                    }`}
                  >
                    {comparison.entropyDelta > 0 ? `+${comparison.entropyDelta}` : comparison.entropyDelta}%
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800">
                  <span className="text-zinc-500 block">S_smooth Δ</span>
                  <span
                    className={`font-bold ${
                      comparison.sSmoothDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {comparison.sSmoothDelta > 0
                      ? `+${comparison.sSmoothDelta.toFixed(4)}`
                      : comparison.sSmoothDelta.toFixed(4)}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800">
                  <span className="text-zinc-500 block">Triad Shift</span>
                  <span className="text-zinc-200 font-semibold">
                    {comparison.fromSnapshot.entropyMetrics.triadNode} →{' '}
                    {comparison.toSnapshot.entropyMetrics.triadNode}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800">
                  <span className="text-zinc-500 block">Mutated Fields</span>
                  <span className="text-cyan-300 font-bold">{comparison.fieldDiffs.length}</span>
                </div>
              </div>

              {comparison.fieldDiffs.length === 0 ? (
                <p className="text-xs text-zinc-500 font-mono">
                  Zero structural partition diffs between selected checkpoints.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1 font-mono text-[11px]">
                  {comparison.fieldDiffs.map((diff) => (
                    <div
                      key={diff.key}
                      className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800/90 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-zinc-200">{diff.key}</span>
                        <span className="text-zinc-400 tabular-nums">
                          {diff.changeType.toUpperCase()} ({diff.charDelta >= 0 ? `+${diff.charDelta}` : diff.charDelta}c)
                        </span>
                      </div>
                      <div className="text-rose-400/90 truncate">- {diff.beforePreview}</div>
                      <div className="text-emerald-400/90 truncate">+ {diff.afterPreview}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Chronological Snapshot Chain List */}
      {snapshots.length === 0 ? (
        <div className="p-10 rounded-xl bg-zinc-900/40 border border-zinc-800 text-center space-y-3">
          <GitCommit size={28} className="text-zinc-600 mx-auto" />
          <div className="text-sm font-semibold text-zinc-200">No State Checkpoints Captured Yet</div>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            Click &ldquo;Capture State Checkpoint&rdquo; above or synthesize a companion profile to begin tracking deterministic SHA-256 state diffs across offline session resets.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {snapshots.map((node) => (
            <div
              key={node.id}
              className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 hover:border-zinc-700 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-zinc-100 truncate">{node.label}</span>
                  <span className="text-zinc-500">·</span>
                  <span className="font-mono text-[11px] text-emerald-400 tabular-nums">
                    Session #{node.sessionEpoch}
                  </span>
                  <span className="text-zinc-500">·</span>
                  <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                    {new Date(node.timestamp).toLocaleString()}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-zinc-400 tabular-nums">
                  <span className="flex items-center gap-1 text-zinc-300">
                    <ShieldCheck size={12} className="text-emerald-400" />
                    {node.sha256Hash.slice(0, 14)}…
                  </span>
                  <span>·</span>
                  <span>Entropy {node.entropyMetrics.entropy}%</span>
                  <span>·</span>
                  <span className="text-cyan-300">
                    S_smooth={node.entropyMetrics.sSmooth.toFixed(3)} ({node.entropyMetrics.triadNode})
                  </span>
                  <span>·</span>
                  <span>{node.diffsFromParent.length} field diffs</span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleRestoreNode(node)}
                  className="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-700 text-xs font-mono text-emerald-300 flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <RotateCcw size={12} />
                  <span>Restore</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteNode(node.id)}
                  title="Delete snapshot checkpoint"
                  className="p-1.5 rounded-lg bg-zinc-950 hover:bg-rose-950/50 border border-zinc-800 hover:border-rose-500/40 text-zinc-400 hover:text-rose-300 transition-colors"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
