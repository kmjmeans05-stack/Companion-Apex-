import React, { useState } from 'react';
import {
  Cpu,
  Dices,
  ShieldCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lock,
  Sparkles,
} from 'lucide-react';
import {
  UNIVERSAL_SKELETON_REGISTRY,
  PrngDistributionMode,
  UniversalSynthesisOutput,
  airGappedCompanionGenerator,
  verifySeedDeterminism,
} from '../services/universalGeneratorFramework';
import { DeterministicSnapshotter } from '../services/deterministicSnapshotter';
import { TraitEntropyArchivePipeline } from '../services/traitEntropyArchivePipeline';
import { useGeneratorStore } from '../store/generatorStore';

interface AirGappedSkeletonForgePanelProps {
  traits: any;
  setTraits: (traits: any) => void;
  setProfile: (profile: any) => void;
  onForgeComplete?: (statusMessage: string) => void;
}

export function AirGappedSkeletonForgePanel({
  traits,
  setTraits,
  setProfile,
  onForgeComplete,
}: AirGappedSkeletonForgePanelProps) {
  const { options, rngOptions, setRngOptions, recordEngineMilestone, recordTraitGateHits, addGenerationToHistory } =
    useGeneratorStore();

  const [isExpanded, setIsExpanded] = useState(true);
  const [selectedSkeletonId, setSelectedSkeletonId] = useState<string>(
    UNIVERSAL_SKELETON_REGISTRY[0].id
  );
  const [distribution, setDistribution] = useState<PrngDistributionMode>(
    (['uniform', 'gaussian', 'pareto', 'sigmoid'].includes(rngOptions.distribution)
      ? (rngOptions.distribution as PrngDistributionMode)
      : 'uniform')
  );
  const [seedInput, setSeedInput] = useState<string>(
    rngOptions.seed || 'APEX-AIRGAP-2026'
  );
  const [preserveIdentityFields, setPreserveIdentityFields] = useState<boolean>(false);
  const [lastSynthesis, setLastSynthesis] = useState<UniversalSynthesisOutput | null>(null);
  const [determinismProof, setDeterminismProof] = useState<{
    deterministic: boolean;
    hashA: string;
  } | null>(null);
  const [isForging, setIsForging] = useState(false);

  const selectedBlueprint =
    UNIVERSAL_SKELETON_REGISTRY.find((s) => s.id === selectedSkeletonId) ||
    UNIVERSAL_SKELETON_REGISTRY[0];

  const handleRollNewSeed = () => {
    const arr = new Uint32Array(2);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(arr);
    } else {
      arr[0] = Math.floor(Math.random() * 0xffffffff);
      arr[1] = Math.floor(Math.random() * 0xffffffff);
    }
    const nextSeed = `AG-${arr[0].toString(16).toUpperCase().slice(0, 6)}-${arr[1]
      .toString(16)
      .toUpperCase()
      .slice(0, 4)}`;
    setSeedInput(nextSeed);
    setRngOptions({ seed: nextSeed, distribution });
    setDeterminismProof(null);
  };

  const handleVerifyDeterminism = async () => {
    const proof = await verifySeedDeterminism({
      seed: seedInput || 'APEX-AIRGAP-2026',
      algorithm: rngOptions.algorithm || 'sfc32',
      distribution,
      skeletonId: selectedSkeletonId,
      entropy: options.entropy ?? 60,
      trust: options.trust ?? 50,
      intensity: options.intensity ?? 5,
      sigmoidK: rngOptions.sigmoidKValue ?? 5.0,
      minTraits: rngOptions.minTraits ?? 5,
      maxTraits: rngOptions.maxTraits ?? 8,
      genderPreference: options.genderPreference || 'any',
    });
    setDeterminismProof({ deterministic: proof.deterministic, hashA: proof.hashA });
  };

  const handleForgeAirGappedProfile = async () => {
    setIsForging(true);
    try {
      const effectiveSeed = seedInput.trim() || 'APEX-AIRGAP-2026';
      setRngOptions({ seed: effectiveSeed, distribution });

      const result = await airGappedCompanionGenerator.generate({
        seed: effectiveSeed,
        algorithm: rngOptions.algorithm || 'sfc32',
        distribution,
        skeletonId: selectedSkeletonId,
        entropy: options.entropy ?? 60,
        trust: options.trust ?? 50,
        intensity: options.intensity ?? 5,
        sigmoidK: rngOptions.sigmoidKValue ?? 5.0,
        minTraits: rngOptions.minTraits ?? 5,
        maxTraits: rngOptions.maxTraits ?? 8,
        lockedName: preserveIdentityFields ? traits?.name : undefined,
        lockedGender: preserveIdentityFields ? traits?.gender : undefined,
        genderPreference: options.genderPreference || 'any',
        lockedRole: preserveIdentityFields ? traits?.role : undefined,
        lockedLocation: preserveIdentityFields ? traits?.location : undefined,
      });

      const mergedTraits = {
        ...(traits || {}),
        ...result.traits,
      };

      setTraits(mergedTraits);
      setProfile(result.profile);
      setLastSynthesis(result);

      if (Array.isArray(result.traits.generatedTraits)) {
        recordTraitGateHits(result.traits.generatedTraits);
      }
      addGenerationToHistory({ traits: mergedTraits, profile: result.profile });
      recordEngineMilestone('profile_forged', {
        entropy: options.entropy,
        strictness: options.logicBurgerStrictness,
        traitCount: result.traits.generatedTraits?.length || 0,
      });

      await Promise.all([
        DeterministicSnapshotter.captureSnapshot({
          profile: result.profile,
          traits: mergedTraits,
          entropy: options.entropy ?? 60,
          trust: options.trust ?? 50,
          hysteresisLevel: 0,
          label: `Air-Gapped Forge · ${result.skeletonName} (${effectiveSeed})`,
          force: true,
        }),
        TraitEntropyArchivePipeline.appendSomaticEntropyLog({
          entropy: options.entropy ?? 60,
          trust: options.trust ?? 50,
          hysteresisLevel: 0,
          sRaw: result.thermodynamics.sRaw,
          sSmooth: result.thermodynamics.sSmooth,
          sMod: result.thermodynamics.sMod,
          triadNode: result.thermodynamics.triadNode,
          sinoLock: result.thermodynamics.sinoLock,
          eventSource: `AIRGAP_SKELETON:${result.skeletonId}`,
        }),
      ]);

      onForgeComplete?.(
        `Forged air-gapped profile [${mergedTraits.name}] from ${result.skeletonName} · SHA-256 ${result.attestation.payloadSha256.slice(0, 12)}…`
      );
    } finally {
      setIsForging(false);
    }
  };

  return (
    <div className="mb-8 bg-zinc-900/70 border border-zinc-800 rounded-2xl overflow-hidden">
      <div className="px-5 py-4 bg-zinc-900 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <Cpu size={18} className="text-emerald-400" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-zinc-100">
              <span>Air-Gapped Universal Skeleton Generator</span>
              <span className="text-xs font-mono font-normal text-zinc-400">
                · Zero External API · Seeded PRNG · SHA-256 Attested
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Deterministic base-class synthesis engine for isolated offline environments.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="px-2.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-xs font-mono text-zinc-300 flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <span>{isExpanded ? 'Collapse' : 'Configure Air-Gap Forge'}</span>
          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {isExpanded && (
        <div className="p-5 border-t border-zinc-800 space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Template Skeleton Blueprint */}
            <div>
              <label className="block text-[11px] font-mono text-zinc-400 mb-1.5">
                Template Skeleton Blueprint
              </label>
              <select
                value={selectedSkeletonId}
                onChange={(e) => {
                  setSelectedSkeletonId(e.target.value);
                  setDeterminismProof(null);
                }}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500"
              >
                {UNIVERSAL_SKELETON_REGISTRY.map((sk) => (
                  <option key={sk.id} value={sk.id}>
                    {sk.name} (Friction ≥ {sk.frictionFloor.toFixed(2)})
                  </option>
                ))}
              </select>
            </div>

            {/* Deterministic Seed */}
            <div>
              <label className="block text-[11px] font-mono text-zinc-400 mb-1.5">
                Deterministic PRNG Seed ({rngOptions.algorithm || 'sfc32'})
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={seedInput}
                  onChange={(e) => {
                    setSeedInput(e.target.value);
                    setDeterminismProof(null);
                  }}
                  placeholder="Enter deterministic seed…"
                  className="flex-1 min-w-0 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 font-mono text-xs text-zinc-100 focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={handleRollNewSeed}
                  title="Roll cryptographic CSPRNG seed"
                  className="px-2.5 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-emerald-400 transition-colors shrink-0"
                >
                  <Dices size={15} />
                </button>
              </div>
            </div>

            {/* Probability Distribution Shaping */}
            <div>
              <label className="block text-[11px] font-mono text-zinc-400 mb-1.5">
                RNG Distribution Curve
              </label>
              <select
                value={distribution}
                onChange={(e) => {
                  const nextDist = e.target.value as PrngDistributionMode;
                  setDistribution(nextDist);
                  setRngOptions({ distribution: nextDist });
                  setDeterminismProof(null);
                }}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 font-mono text-xs text-zinc-100 focus:outline-none focus:border-emerald-500"
              >
                <option value="uniform">Uniform [0, 1] Flat Draw</option>
                <option value="gaussian">Gaussian (Box-Muller Bell)</option>
                <option value="pareto">Bounded Pareto (Heavy Tail)</option>
                <option value="sigmoid">Sigmoid-Gated (k={rngOptions.sigmoidKValue ?? 5.0})</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="space-y-1">
              <p className="text-[11px] text-zinc-400">{selectedBlueprint.description}</p>
              <label className="inline-flex items-center gap-2 text-[11px] text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preserveIdentityFields}
                  onChange={(e) => setPreserveIdentityFields(e.target.checked)}
                  className="rounded border-zinc-700 bg-zinc-950 accent-emerald-500"
                />
                <span className="flex items-center gap-1">
                  <Lock size={11} className="text-zinc-400" />
                  Keep current Name, Role &amp; Location if populated
                </span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleVerifyDeterminism}
                className="px-3 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-mono text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <ShieldCheck size={14} className="text-cyan-400" />
                <span>Verify Seed Determinism</span>
              </button>

              <button
                type="button"
                onClick={handleForgeAirGappedProfile}
                disabled={isForging}
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <Sparkles size={14} />
                <span>{isForging ? 'Synthesizing Offline…' : 'Forge Air-Gapped Profile'}</span>
              </button>
            </div>
          </div>

          {determinismProof && (
            <div className="p-2.5 rounded-lg bg-zinc-950 border border-cyan-500/30 font-mono text-[11px] text-cyan-300 flex flex-wrap items-center justify-between gap-2 tabular-nums">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                {determinismProof.deterministic
                  ? 'Bit-Exact Seed Determinism Verified (2 independent executions produced identical SHA-256)'
                  : 'Determinism deviation detected'}
              </span>
              <span className="text-zinc-400">SHA-256: {determinismProof.hashA.slice(0, 20)}…</span>
            </div>
          )}

          {lastSynthesis && (
            <div className="p-3.5 rounded-xl bg-zinc-950/90 border border-zinc-800 space-y-2 font-mono text-[11px] tabular-nums">
              <div className="flex flex-wrap items-center justify-between gap-2 text-zinc-300">
                <span>
                  Forged <strong className="text-emerald-300">{lastSynthesis.traits.name}</strong> ·{' '}
                  {lastSynthesis.traits.mbti} · {lastSynthesis.thermodynamics.triadNode} (
                  {lastSynthesis.thermodynamics.sinoLock}) · S_smooth=
                  {lastSynthesis.thermodynamics.sSmooth.toFixed(3)}
                </span>
                <span className="text-zinc-400">
                  Draws: {lastSynthesis.prngTelemetry.totalDraws} · Mean:{' '}
                  {lastSynthesis.prngTelemetry.sampleMean}
                </span>
              </div>
              <div className="text-zinc-400 truncate">
                Attestation SHA-256: {lastSynthesis.attestation.payloadSha256}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
