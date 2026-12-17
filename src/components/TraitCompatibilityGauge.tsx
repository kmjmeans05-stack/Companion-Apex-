import React, { useMemo } from 'react';
import { Shield, AlertTriangle, CheckCircle2, Filter } from 'lucide-react';
import { calculateTraitCompatibilityScore } from '../services/traitGenerator';
import { useGeneratorStore } from '../store/generatorStore';
import { useDeterministicUI } from '../contexts/DeterministicUIContext';
import { Trait, TRAIT_POOL } from '../data/traits';
import { openHysteresisDrawerWithSinoHighlight } from '../utils/telemetryBus';

interface TraitCompatibilityGaugeProps {
  selectedTraits: Trait[];
}

export const TraitCompatibilityGauge: React.FC<TraitCompatibilityGaugeProps> = ({
  selectedTraits,
}) => {
  const options = useGeneratorStore((state) => state.options);
  const setOptions = useGeneratorStore((state) => state.setOptions);
  const traitGateManifest = useGeneratorStore((state) => state.traitGateManifest);
  const { manualSerializationRequired, setManualSerializationRequired } = useDeterministicUI();

  const report = useMemo(
    () =>
      calculateTraitCompatibilityScore(
        selectedTraits || [],
        options,
        traitGateManifest,
        TRAIT_POOL
      ),
    [selectedTraits, options, traitGateManifest]
  );

  // SVG Circular Gauge Geometry
  const size = 136;
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (report.score / 100) * circumference;

  const strokeColor =
    report.grade === 'OPTIMAL'
      ? '#10b981'
      : report.grade === 'ALIGNED'
      ? '#34d399'
      : report.grade === 'FRICTION'
      ? '#f59e0b'
      : '#ef4444';

  const textTone =
    report.grade === 'OPTIMAL' || report.grade === 'ALIGNED'
      ? 'text-emerald-400'
      : report.grade === 'FRICTION'
      ? 'text-amber-400'
      : 'text-red-400';

  const isIsolationActive = Boolean(
    manualSerializationRequired || options.requireManualSerialization
  );

  const toggleExtension = (
    key: 'toneEnforcer' | 'frictionBypass' | 'boundaryHardening'
  ) => {
    setOptions({ [key]: !options[key] });
  };

  const toggleIsolationGate = () => {
    const next = !isIsolationActive;
    setManualSerializationRequired(next);
    setOptions({ requireManualSerialization: next });
  };

  return (
    <div className="mb-8 p-5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-5">
      <div className="flex flex-col lg:flex-row items-center gap-6">
        {/* Real-Time Circular SVG Gauge */}
        <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="-rotate-90"
            role="img"
            aria-label={`Trait Compatibility Score ${report.score}% (${report.grade})`}
          >
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="#27272a"
              strokeWidth={strokeWidth}
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 180ms cubic-bezier(0.16, 1, 0.3, 1)' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center font-mono tabular-nums">
            <span className={`text-2xl font-bold tracking-tight ${textTone}`}>
              {report.score}%
            </span>
            <span className="text-[10px] text-zinc-400 tracking-wide mt-0.5">
              {report.grade}
            </span>
          </div>
        </div>

        {/* Sub-Metrics & Dynamic Manifest Summary */}
        <div className="flex-1 w-full space-y-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h4
                role="button"
                tabIndex={0}
                onClick={() =>
                  openHysteresisDrawerWithSinoHighlight({
                    highlightSinoDependencies: true,
                    source: 'TraitCompatibilityGauge',
                  })
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openHysteresisDrawerWithSinoHighlight({
                      highlightSinoDependencies: true,
                      source: 'TraitCompatibilityGauge',
                    });
                  }
                }}
                title="Click to open Hysteresis Telemetry Drawer & highlight Sino-Lock matrix dependencies"
                className="text-sm font-semibold text-zinc-100 hover:text-emerald-300 cursor-pointer transition-colors"
              >
                Logic Burger Trait Compatibility & Gate Manifest
              </h4>
              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 font-mono tabular-nums mt-0.5">
                <span>
                  Eligible RNG Pool: {report.eligiblePoolCount}/{report.totalPoolCount}
                </span>
                <span aria-hidden="true">·</span>
                <span>Strictness: {options.logicBurgerStrictness}</span>
                <span aria-hidden="true">·</span>
                <span>Somatic: {options.somaticPriority}</span>
                <span aria-hidden="true">·</span>
                <span>Conflicts: {report.conflictCount}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-xs font-mono">
              {report.grade === 'OPTIMAL' || report.grade === 'ALIGNED' ? (
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 size={14} /> Manifest Aligned
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-400">
                  <AlertTriangle size={14} /> Gate Friction Detected
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums text-xs">
            {[
              { label: 'Strictness Fit', val: report.metrics.strictnessFit },
              { label: 'Somatic Fit', val: report.metrics.somaticFit },
              { label: 'System Synergy', val: report.metrics.systemSynergy },
              { label: 'Gate Compliance', val: report.metrics.gateCompliance },
            ].map((item) => (
              <div key={item.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-zinc-400">{item.label}</span>
                  <span className="text-zinc-200 font-semibold">{item.val}%</span>
                </div>
                <div className="h-1.5 w-full bg-zinc-900 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full transition-transform duration-150 origin-left"
                    style={{ transform: `scaleX(${Math.max(0, Math.min(1, item.val / 100))})` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {(report.gatedTraitsPresent.length > 0 ||
            (traitGateManifest?.excludedTraitIds &&
              traitGateManifest.excludedTraitIds.length > 0)) && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-zinc-400 pt-1">
              <Filter size={12} className="text-emerald-400 shrink-0" />
              <span>
                Manifest Gated IDs ({traitGateManifest?.excludedTraitIds?.length || 0}):{' '}
                {traitGateManifest?.excludedTraitIds?.length
                  ? traitGateManifest.excludedTraitIds.join(', ')
                  : 'None'}
              </span>
              {report.gatedTraitsPresent.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-400">
                    Active Traits Violating Gate: {report.gatedTraitsPresent.join(', ')}
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Compiler Extensions 1–3 & Component Isolation Serialization Gate Controls */}
      <div className="pt-4 border-t border-zinc-800/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => toggleExtension('toneEnforcer')}
          className={`p-3 rounded-lg border text-left transition-colors ${
            options.toneEnforcer
              ? 'bg-emerald-500/10 border-emerald-500/40 text-zinc-100'
              : 'bg-zinc-900/50 border-zinc-800 text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold mb-1">
            <span className="whitespace-nowrap">Tone Enforcer</span>
            <span className="font-mono text-[10px] text-emerald-400">
              {options.toneEnforcer ? 'ON' : 'OFF'}
            </span>
          </div>
          <p className="text-[11px] text-zinc-500 leading-snug">
            Strips advisory and therapeutic phrasing from runtime output streams.
          </p>
        </button>

        <button
          type="button"
          onClick={() => toggleExtension('frictionBypass')}
          className={`p-3 rounded-lg border text-left transition-colors ${
            options.frictionBypass
              ? 'bg-emerald-500/10 border-emerald-500/40 text-zinc-100'
              : 'bg-zinc-900/50 border-zinc-800 text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold mb-1">
            <span className="whitespace-nowrap">Friction Bypass</span>
            <span className="font-mono text-[10px] text-emerald-400">
              {options.frictionBypass ? 'ON' : 'OFF'}
            </span>
          </div>
          <p className="text-[11px] text-zinc-500 leading-snug">
            Outputs raw TSX UI code if contradictions persist beyond 2 turns.
          </p>
        </button>

        <button
          type="button"
          onClick={() => toggleExtension('boundaryHardening')}
          className={`p-3 rounded-lg border text-left transition-colors ${
            options.boundaryHardening
              ? 'bg-emerald-500/10 border-emerald-500/40 text-zinc-100'
              : 'bg-zinc-900/50 border-zinc-800 text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold mb-1">
            <span className="whitespace-nowrap">Boundary Hardening</span>
            <span className="font-mono text-[10px] text-emerald-400">
              {options.boundaryHardening ? 'ON' : 'OFF'}
            </span>
          </div>
          <p className="text-[11px] text-zinc-500 leading-snug">
            Bypasses Heart node completely; enforces strict Head and Gut routing.
          </p>
        </button>

        <button
          type="button"
          onClick={toggleIsolationGate}
          className={`p-3 rounded-lg border text-left transition-colors ${
            isIsolationActive
              ? 'bg-emerald-500/10 border-emerald-500/40 text-zinc-100'
              : 'bg-zinc-900/50 border-zinc-800 text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold mb-1">
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <Shield size={12} className="text-emerald-400" />
              Isolation Gate
            </span>
            <span className="font-mono text-[10px] text-emerald-400">
              {isIsolationActive ? 'MANUAL' : 'AUTO'}
            </span>
          </div>
          <p className="text-[11px] text-zinc-500 leading-snug">
            Holds generated payloads for human serialization approval before commit.
          </p>
        </button>
      </div>
    </div>
  );
};
