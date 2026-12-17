import { useState, useMemo } from 'react';
import {
  Copy,
  Check,
  Sparkles,
  Scissors,
  ChevronDown,
  ChevronUp,
  Layers,
  FileText,
  Calendar,
  RefreshCw,
  Upload,
  Download,
  ShieldCheck,
} from 'lucide-react';
import {
  getKingenSlots,
  squeezeSection,
  squeezeProfile,
  exportKingenReadyText,
  buildKingenAttestationBundle,
  verifyKingenAttestationBundle,
} from '../utils/kingenExporter';
import {
  syncOngoingThreadsWithCalendar,
  getActiveCalendarDay,
  CalendarDayState,
} from '../utils/calendarSynchronizer';
import { parseKingenMarkdownOrJson } from '../utils/kingenReverseCompiler';
import { useGeneratorStore } from '../store/generatorStore';
import { copyTextSafe, sanitizeExportFilename, triggerTextDownload } from '../utils/fileDownloader';
import {
  attachMarkdownAttestationSeal,
  verifyMarkdownAttestationSeal,
  createCryptographicAttestation,
  verifyCryptographicAttestation,
} from '../services/cryptoAttestationService';
import { TraitEntropyArchiveModal } from './TraitEntropyArchiveModal';
import { Tooltip } from './Tooltip';

interface KingenExportDockProps {
  profile: any;
  traits: any;
  onUpdateProfile: (updatedProfile: any) => void;
}

export function KingenExportDock({ profile, traits, onUpdateProfile }: KingenExportDockProps) {
  const additionalContextTier = useGeneratorStore(
    (state) => state.options.additionalContextTier || 'standard'
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(true);
  const [squeezeLog, setSqueezeLog] = useState<string | null>(null);
  const [selectedDayOverride, setSelectedDayOverride] = useState<string>('');
  const [showImportModal, setShowImportModal] = useState(false);
  const [showTraitEntropyArchiveModal, setShowTraitEntropyArchiveModal] = useState(false);
  const [rawImportInput, setRawImportInput] = useState('');
  const [importStatus, setImportStatus] = useState<string | null>(null);

  const slots = useMemo(
    () => getKingenSlots(profile, additionalContextTier),
    [profile, additionalContextTier]
  );

  const hasOverflow = useMemo(() => slots.some((s) => s.status === 'OVERFLOW'), [slots]);
  const totalChars = useMemo(() => slots.reduce((acc, s) => acc + s.current, 0), [slots]);

  const activeCalendarState: CalendarDayState | null = useMemo(() => {
    return getActiveCalendarDay(profile?.calendar || '', selectedDayOverride || undefined);
  }, [profile?.calendar, selectedDayOverride]);

  const handleCopy = async (text: string, key: string) => {
    await copyTextSafe(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleCopyAllMarkdown = async () => {
    const rawMarkdown = exportKingenReadyText(profile, traits);
    const optInFb = Boolean(useGeneratorStore.getState().options.enableFirebaseSync);
    const { attestedMarkdown, seal } = await attachMarkdownAttestationSeal(rawMarkdown, optInFb);
    await copyTextSafe(attestedMarkdown);
    useGeneratorStore.getState().recordEngineMilestone('profile_exported');
    setCopiedKey('all_markdown');
    setSqueezeLog(`Copied Markdown with SHA-256 attestation seal (${seal.payloadSha256.slice(0, 14)}…)`);
    setTimeout(() => {
      setCopiedKey(null);
      setSqueezeLog(null);
    }, 2600);
  };

  const handleDownloadMarkdown = async () => {
    const rawMarkdown = exportKingenReadyText(profile, traits);
    const optInFb = Boolean(useGeneratorStore.getState().options.enableFirebaseSync);
    const { attestedMarkdown, seal } = await attachMarkdownAttestationSeal(rawMarkdown, optInFb);
    const safeName = sanitizeExportFilename(traits?.name || profile?.name || 'character_profile');
    triggerTextDownload(attestedMarkdown, `${safeName}_kingen.md`, 'text/markdown;charset=utf-8');
    useGeneratorStore.getState().recordEngineMilestone('profile_exported');
    setSqueezeLog(
      `Exported SHA-256 attested Markdown (${seal.payloadSha256.slice(0, 14)}…): ${safeName}_kingen.md`
    );
    setTimeout(() => setSqueezeLog(null), 3500);
  };

  const handleDownloadJson = async () => {
    const safeName = sanitizeExportFilename(traits?.name || profile?.name || 'character_profile');
    const attestation = buildKingenAttestationBundle(profile);
    const optInFb = Boolean(useGeneratorStore.getState().options.enableFirebaseSync);
    const baseBody = {
      kingen_partitions: profile,
      profile,
      traits,
      attestation,
      exportedAt: new Date().toISOString(),
    };
    const cryptographicAttestation = await createCryptographicAttestation(baseBody, 'json', optInFb);
    const payload = JSON.stringify(
      {
        ...baseBody,
        cryptographicAttestation,
      },
      null,
      2
    );
    triggerTextDownload(payload, `${safeName}_kingen_profile.json`, 'application/json;charset=utf-8');
    useGeneratorStore.getState().recordEngineMilestone('profile_exported');
    setSqueezeLog(
      `Exported SHA-256 attested KinGen JSON (${cryptographicAttestation.payloadSha256.slice(0, 14)}…): ${safeName}_kingen_profile.json`
    );
    setTimeout(() => setSqueezeLog(null), 3500);
  };

  const handleSqueezeSlot = (key: string, targetMax: number) => {
    const currentText = profile[key] || '';
    const initialLen = currentText.length;
    const squeezed = squeezeSection(currentText, targetMax);
    const diff = initialLen - squeezed.length;

    onUpdateProfile({
      ...profile,
      [key]: squeezed,
    });
    useGeneratorStore.getState().recordEngineMilestone('profile_exported');

    setSqueezeLog(`Optimized [${key}]: Pruned ${diff} chars (${initialLen} → ${squeezed.length})`);
    setTimeout(() => setSqueezeLog(null), 3500);
  };

  const handleSqueezeAll = () => {
    const initialTotal = totalChars;
    const squeezed = squeezeProfile(profile, additionalContextTier);
    const newSlots = getKingenSlots(squeezed, additionalContextTier);
    const newTotal = newSlots.reduce((acc, s) => acc + s.current, 0);
    const diff = initialTotal - newTotal;

    onUpdateProfile(squeezed);
    useGeneratorStore.getState().recordEngineMilestone('profile_exported');

    setSqueezeLog(
      `Universal Squeezebox: Pruned ${diff} total chars across all partitions (${initialTotal} → ${newTotal})`
    );
    setTimeout(() => setSqueezeLog(null), 4000);
  };

  const handleSyncCalendar = (dayOverride?: string) => {
    const { updatedThreads, activeState } = syncOngoingThreadsWithCalendar(
      profile?.ongoingThreads || '',
      profile?.calendar || '',
      dayOverride || selectedDayOverride || undefined
    );

    if (activeState) {
      onUpdateProfile({
        ...profile,
        ongoingThreads: updatedThreads,
      });
      setSqueezeLog(
        `Calendar Synced: Loaded [${activeState.day}: ${activeState.worldState}] into Ongoing Threads.`
      );
      setTimeout(() => setSqueezeLog(null), 4000);
    } else {
      setSqueezeLog('No calendar schedule found to synchronize.');
      setTimeout(() => setSqueezeLog(null), 3000);
    }
  };

  const handleExecuteReverseImport = async () => {
    if (!rawImportInput.trim()) return;
    try {
      const trimmed = rawImportInput.trim();
      let shaSealNotice = '';
      let inputForParser = trimmed;

      if (trimmed.startsWith('{')) {
        try {
          const jsonObj = JSON.parse(trimmed);
          if (jsonObj?.cryptographicAttestation) {
            const { cryptographicAttestation, ...rest } = jsonObj;
            const check = await verifyCryptographicAttestation(rest, cryptographicAttestation, 'json');
            shaSealNotice = check.verified
              ? ` · SHA-256 Verified (${check.computedPayloadSha256.slice(0, 12)}…)`
              : ` · SHA-256 Modified (${check.computedPayloadSha256.slice(0, 12)}…)`;
          }
        } catch {
          // Handled by downstream parser
        }
      } else if (trimmed.includes('APEX_CRYPTO_ATTESTATION_V1')) {
        const mdVerify = await verifyMarkdownAttestationSeal(trimmed);
        inputForParser = mdVerify.cleanMarkdown;
        shaSealNotice = mdVerify.report.verified
          ? ` · Markdown SHA-256 Verified (${mdVerify.report.computedPayloadSha256.slice(0, 12)}…)`
          : ` · Markdown SHA-256 Modified (${mdVerify.report.computedPayloadSha256.slice(0, 12)}…)`;
      }

      const parsed = parseKingenMarkdownOrJson(inputForParser);
      const nextProfile = {
        ...profile,
        name: parsed.name || profile.name,
        backstory: parsed.backstory || profile.backstory,
        additionalContext: parsed.additionalContext || profile.additionalContext,
        importantFacts: parsed.importantFacts || profile.importantFacts,
        ongoingThreads: parsed.ongoingThreads || profile.ongoingThreads,
        responseDirective: parsed.responseDirective || profile.responseDirective,
        exampleMessage: parsed.exampleMessage || profile.exampleMessage,
        calendar: parsed.calendar || profile.calendar,
      };
      const attestationCheck = verifyKingenAttestationBundle(parsed.attestation, nextProfile);
      onUpdateProfile(nextProfile);
      const sealMsg =
        shaSealNotice ||
        (parsed.attestation
          ? attestationCheck.verified
            ? ` · Attestation Verified (${attestationCheck.computedHash})`
            : ` · Re-Attested (${attestationCheck.computedHash})`
          : '');
      setImportStatus(
        `Successfully reverse-compiled [${parsed.name}] with ${parsed.hanziAnchors.length} Hanzi anchors${sealMsg}.`
      );
      setTimeout(() => {
        setImportStatus(null);
        setShowImportModal(false);
        setRawImportInput('');
      }, 2400);
    } catch (err: any) {
      setImportStatus(`Import error: ${err.message}`);
    }
  };

  if (!profile) return null;

  return (
    <div className="bg-zinc-950/90 border border-emerald-500/30 rounded-2xl p-5 shadow-xl mb-8 font-mono">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-800/80">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400">
            <Layers size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-zinc-100 uppercase tracking-wider">
                KinGen 2026 Direct Export Dock
              </h3>
              <span
                className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${
                  hasOverflow
                    ? 'bg-red-500/20 text-red-400 border border-red-500/40 animate-pulse'
                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                }`}
              >
                {hasOverflow ? '⚠ Partition Overflow' : '✓ KinGen Ready'}
              </span>
            </div>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              One-click clipboard dispatch, cryptographic attestation, calendar sync & lossless Squeezebox compaction.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all"
            title="Lossless Reverse Compiler: Ingest KinGen or legacy companion card Markdown/JSON"
          >
            <Upload size={13} />
            <span>Reverse Import</span>
          </button>

          <button
            type="button"
            onClick={handleSqueezeAll}
            className="px-3.5 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all shadow-[0_0_12px_rgba(16,185,129,0.15)]"
            title="Losslessly prune whitespace and compact syntax across all partitions"
          >
            <Tooltip
              align="center"
              content={
                <div className="text-left font-sans space-y-1">
                  <div className="font-semibold text-zinc-100">Direct Partition Sync &amp; Compaction</div>
                  <p className="text-[11px] text-zinc-300 leading-snug">
                    Triggers an immediate lossless Squeezebox pass across all profile partitions and syncs the compacted payload directly to the active IndexedDB profile state.
                  </p>
                </div>
              }
            >
              <Scissors size={13} />
            </Tooltip>
            <span>Squeezebox Auto-Prune All</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-emerald-300 border border-emerald-500/30 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all"
            title="Download formatted KinGen companion profile as a .md file"
          >
            <Download size={13} />
            <span>Download .MD</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap"
            title="Download cryptographically attested KinGen companion profile and traits as .json"
          >
            <ShieldCheck size={13} className="text-emerald-400" />
            <span>Attested .JSON</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTraitEntropyArchiveModal(true)}
            className="px-3 py-1.5 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/40 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all whitespace-nowrap"
            title="Export or encrypt standalone Trait Matrix & Somatic Entropy JSON Archive (SHA-256 + Web Crypto AES-256-GCM)"
          >
            <ShieldCheck size={13} className="text-cyan-400" />
            <span>Trait &amp; Entropy Archive</span>
          </button>

          <button
            type="button"
            onClick={handleCopyAllMarkdown}
            className="px-3.5 py-1.5 bg-emerald-500 text-zinc-950 hover:bg-emerald-400 font-bold rounded-lg text-xs flex items-center gap-1.5 transition-all"
            title="Copy all formatted sections as raw KinGen Markdown"
          >
            {copiedKey === 'all_markdown' ? <Check size={14} /> : <FileText size={14} />}
            <span>Copy Full Markdown</span>
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-800 rounded-lg transition-colors"
          >
            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>

      {/* Squeeze Feedback Notification */}
      {squeezeLog && (
        <div className="mt-3 p-2.5 bg-emerald-950/40 border border-emerald-500/30 rounded-lg text-emerald-300 text-xs flex items-center gap-2 animate-fadeIn">
          <Sparkles size={14} className="text-emerald-400 shrink-0" />
          <span>{squeezeLog}</span>
        </div>
      )}

      {/* Calendar Synchronizer Strip */}
      {isExpanded && profile?.calendar && (
        <div className="mt-4 p-3 bg-zinc-900/80 border border-zinc-800 rounded-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <Calendar size={15} className="text-emerald-400 shrink-0" />
            <div>
              <span className="text-zinc-300 font-bold">Auto Calendar Sync: </span>
              {activeCalendarState ? (
                <span className="text-zinc-400">
                  Active: <span className="text-emerald-400 font-semibold">{activeCalendarState.day}</span> ({activeCalendarState.worldState})
                </span>
              ) : (
                <span className="text-zinc-500">7-Day schedule ready to link.</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedDayOverride}
              onChange={(e) => setSelectedDayOverride(e.target.value)}
              className="bg-zinc-950 border border-zinc-700 text-zinc-300 rounded px-2 py-1 text-[11px] focus:outline-none focus:border-emerald-500"
            >
              <option value="">Today's Day (Auto)</option>
              <option value="Monday">Monday</option>
              <option value="Tuesday">Tuesday</option>
              <option value="Wednesday">Wednesday</option>
              <option value="Thursday">Thursday</option>
              <option value="Friday">Friday</option>
              <option value="Saturday">Saturday</option>
              <option value="Sunday">Sunday</option>
            </select>
            <button
              type="button"
              onClick={() => handleSyncCalendar()}
              className="px-2.5 py-1 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 rounded text-[11px] font-bold flex items-center gap-1 transition-colors"
            >
              <Tooltip
                align="right"
                content={
                  <div className="text-left font-sans space-y-1">
                    <div className="font-semibold text-zinc-100">Direct Calendar-to-Threads Sync</div>
                    <p className="text-[11px] text-zinc-300 leading-snug">
                      Immediately synchronizes the selected day&apos;s world-state schedule into the active Ongoing Threads partition.
                    </p>
                  </div>
                }
              >
                <RefreshCw size={11} />
              </Tooltip>
              <span>Sync to Threads</span>
            </button>
          </div>
        </div>
      )}

      {/* Partition Cards Grid */}
      {isExpanded && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
          {slots.map((slot) => {
            const isOverflow = slot.status === 'OVERFLOW';
            const isApproaching = slot.status === 'APPROACHING';
            const overflowDiff = slot.current - slot.max;

            return (
              <div
                key={slot.key}
                className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between ${
                  isOverflow
                    ? 'bg-red-950/20 border-red-500/40 shadow-sm shadow-red-500/10'
                    : isApproaching
                    ? 'bg-amber-950/15 border-amber-500/30'
                    : 'bg-zinc-900/60 border-zinc-800 hover:border-zinc-700'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-zinc-200">{slot.label}</span>
                    <span
                      className={`text-[10px] font-mono tabular-nums font-bold ${
                        isOverflow ? 'text-red-400' : isApproaching ? 'text-amber-400' : 'text-zinc-400'
                      }`}
                    >
                      {slot.current} / {slot.max}
                    </span>
                  </div>

                  {/* Character Gauge Progress Bar */}
                  <svg
                    viewBox="0 0 100 3"
                    preserveAspectRatio="none"
                    className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden mb-2"
                  >
                    <rect
                      x="0"
                      y="0"
                      width={Math.min(100, slot.percentage)}
                      height="3"
                      className={
                        isOverflow
                          ? 'fill-red-500'
                          : isApproaching
                          ? 'fill-amber-500'
                          : 'fill-emerald-400'
                      }
                    />
                  </svg>

                  {/* Overflow badge / percentage */}
                  <div className="flex items-center justify-between text-[10px] text-zinc-500 mb-3 tabular-nums">
                    <span>{slot.percentage}% of cap</span>
                    {isOverflow && (
                      <span className="text-red-400 font-bold">+{overflowDiff} chars overflow</span>
                    )}
                  </div>
                </div>

                {/* Slot Actions */}
                <div className="flex items-center gap-2 pt-2 border-t border-zinc-800/60">
                  <button
                    type="button"
                    onClick={() => handleCopy(slot.content, slot.key)}
                    disabled={!slot.content}
                    className="flex-1 py-1.5 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-200 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    {copiedKey === slot.key ? (
                      <>
                        <Check size={12} className="text-emerald-400" />
                        <span className="text-emerald-400">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={12} />
                        <span>Copy Field</span>
                      </>
                    )}
                  </button>

                  {isOverflow && (
                    <button
                      type="button"
                      onClick={() => handleSqueezeSlot(slot.key, slot.max)}
                      className="px-2.5 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-colors"
                      title="Compress this specific slot to fit within limit"
                    >
                      <Scissors size={11} />
                      <span>Squeeze</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reverse Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2 text-emerald-400">
                <Upload size={18} />
                <h3 className="font-bold text-sm text-zinc-100 uppercase tracking-wide">
                  Lossless KinGen Reverse Compiler
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="text-zinc-500 hover:text-zinc-300 text-xs"
              >
                ✕ Close
              </button>
            </div>

            <p className="text-xs text-zinc-400">
              Paste raw KinGen Markdown sections or JSON backup payloads (legacy companion card formats are also supported seamlessly). The reverse compiler reconstructs partition slots, verifies cryptographic attestation, and extracts Hanzi anchors.
            </p>

            <textarea
              rows={8}
              value={rawImportInput}
              onChange={(e) => setRawImportInput(e.target.value)}
              placeholder="Paste raw KinGen profile markdown (### [BACKSTORY]...) or JSON here..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-xs text-zinc-200 font-mono focus:outline-none focus:border-emerald-500/60"
            />

            {importStatus && (
              <div className="p-2.5 bg-emerald-950/40 border border-emerald-500/30 rounded text-xs text-emerald-300">
                {importStatus}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-lg text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteReverseImport}
                disabled={!rawImportInput.trim()}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 rounded-lg text-xs font-bold transition-colors disabled:opacity-50"
              >
                Execute Reverse Compilation
              </button>
            </div>
          </div>
        </div>
      )}
      <TraitEntropyArchiveModal
        isOpen={showTraitEntropyArchiveModal}
        onClose={() => setShowTraitEntropyArchiveModal(false)}
      />
    </div>
  );
}
