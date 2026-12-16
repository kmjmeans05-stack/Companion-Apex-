import React, { useState, useRef, useEffect } from 'react';
import {
  Settings2,
  Hash,
  History,
  RefreshCw,
  Download,
  FileJson,
  FileSpreadsheet,
  ChevronDown,
  Save,
  Sliders,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Play,
} from 'lucide-react';
import {
  generateGatedNumericSequence,
  NumericRngOptions,
  NumericGatingMode,
  NumericTraitGateDiagnostics,
} from '../utils/numericRng';
import {
  runNumericRngValidationSuite,
  NumericRngValidationSuiteReport,
} from '../services/numericRngValidationSuite';
import { ParameterHelpTooltip } from './Tooltip';
import * as d3 from 'd3';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { encodeState, decodeState } from '../utils/compression';
import { useEvolutionStore } from '../store/evolutionStore';
import { useGeneratorStore } from '../store/generatorStore';
import { copyTextSafe, triggerTextDownload } from '../utils/fileDownloader';

const D3SparklineHistogram = ({ data }: { data: number[] }) => {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current || data.length === 0) return;
    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const width = 120;
    const height = 30;
    const margin = { top: 2, right: 2, bottom: 2, left: 2 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const x = d3
      .scaleLinear()
      .domain([d3.min(data) || 0, d3.max(data) || 1])
      .range([0, innerWidth]);

    const bins = d3
      .bin()
      .domain(x.domain() as [number, number])
      .thresholds(x.ticks(10))(data);

    const y = d3
      .scaleLinear()
      .domain([0, d3.max(bins, (d) => d.length) || 1])
      .range([innerHeight, 0]);

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    g.selectAll('rect')
      .data(bins)
      .enter()
      .append('rect')
      .attr('x', 1)
      .attr('transform', (d) => `translate(${x(d.x0 || 0)},${y(d.length)})`)
      .attr('width', (d) => Math.max(0, x(d.x1 || 0) - x(d.x0 || 0) - 1))
      .attr('height', (d) => Math.max(0, innerHeight - y(d.length)))
      .attr('fill', '#10b981');
  }, [data]);

  return <svg ref={svgRef} width="120" height="30" className="inline-block opacity-80" />;
};

interface GenerationHistory {
  id: string;
  timestamp: string;
  options: NumericRngOptions;
  results: number[];
  diagnostics?: NumericTraitGateDiagnostics;
}

export function NumericRNG() {
  const {
    rngOptions,
    setRngOptions,
    options: generatorOptions,
    traitGateManifest,
    recordEngineMilestone,
  } = useGeneratorStore();

  const varianceNoise = useEvolutionStore((state) => state.varianceNoise);
  const setVarianceNoise = useEvolutionStore((state) => state.setVarianceNoise);

  const [options, setOptions] = useState<NumericRngOptions>(() => ({
    algorithm: rngOptions.algorithm || 'mulberry32',
    seed: rngOptions.seed || '',
    count: 24,
    format: 'integer',
    decimalPlaces: 2,
    min: 1,
    max: 100,
    filter: 'none',
    excludeStr: '',
    gatingMode: rngOptions.traitGating?.enabled ? 'balanced_directive' : 'off',
    sigmoidK: rngOptions.sigmoidKValue ?? 5.0,
    sCenter: rngOptions.sValue ?? 0.5,
    entropyNorm: (generatorOptions.entropy ?? 60) / 100,
    trustNorm: (generatorOptions.trust ?? 50) / 100,
    traitGating: {
      enabled: rngOptions.traitGating?.enabled ?? true,
      mathematicalThreshold:
        rngOptions.traitGating?.mathematicalThreshold ?? traitGateManifest.fixationThreshold ?? 0.75,
      enforcePrerequisites: rngOptions.traitGating?.enforcePrerequisites ?? true,
      enforceExclusions: rngOptions.traitGating?.enforceExclusions ?? true,
      somaticDriftTolerance: rngOptions.traitGating?.somaticDriftTolerance ?? 0.2,
      physicalDirectiveWeight: rngOptions.traitGating?.physicalDirectiveWeight ?? 0.5,
      psychologicalDirectiveWeight: rngOptions.traitGating?.psychologicalDirectiveWeight ?? 0.5,
    },
  }));

  const [history, setHistory] = useState<GenerationHistory[]>([]);
  const [currentResults, setCurrentResults] = useState<number[]>([]);
  const [lastDiagnostics, setLastDiagnostics] = useState<NumericTraitGateDiagnostics | null>(null);
  const [validationReport, setValidationReport] = useState<NumericRngValidationSuiteReport>(() =>
    runNumericRngValidationSuite()
  );
  const [error, setError] = useState<string>('');
  const [statusNotice, setStatusNotice] = useState<string>('');
  const [batchCount, setBatchCount] = useState<number>(10000);
  const [isAuditOpen, setIsAuditOpen] = useState<boolean>(false);
  const [newPresetName, setNewPresetName] = useState<string>('');
  const [newPresetCategory, setNewPresetCategory] = useState<string>('Standard');

  // Keep entropy/trust telemetry aligned when Generator sliders change
  useEffect(() => {
    setOptions((prev) => ({
      ...prev,
      entropyNorm: (generatorOptions.entropy ?? 60) / 100,
      trustNorm: (generatorOptions.trust ?? 50) / 100,
    }));
  }, [generatorOptions.entropy, generatorOptions.trust]);

  const syncGatingToGlobalStore = (nextOpts: NumericRngOptions) => {
    setRngOptions({
      algorithm: nextOpts.algorithm,
      seed: nextOpts.seed,
      sigmoidKValue: nextOpts.sigmoidK ?? 5.0,
      sValue: nextOpts.sCenter ?? 0.5,
      traitGating: {
        enabled: nextOpts.gatingMode !== 'off' && Boolean(nextOpts.traitGating?.enabled ?? true),
        mathematicalThreshold: nextOpts.traitGating?.mathematicalThreshold ?? 0.75,
        enforcePrerequisites: nextOpts.traitGating?.enforcePrerequisites ?? true,
        enforceExclusions: nextOpts.traitGating?.enforceExclusions ?? true,
        somaticDriftTolerance: nextOpts.traitGating?.somaticDriftTolerance ?? 0.2,
        physicalDirectiveWeight: nextOpts.traitGating?.physicalDirectiveWeight ?? 0.5,
        psychologicalDirectiveWeight: nextOpts.traitGating?.psychologicalDirectiveWeight ?? 0.5,
      },
    });
  };

  const updateAndSyncOptions = (updater: (prev: NumericRngOptions) => NumericRngOptions) => {
    setOptions((prev) => {
      const next = updater(prev);
      syncGatingToGlobalStore(next);
      return next;
    });
  };

  const handleRunValidationSuite = () => {
    const report = runNumericRngValidationSuite(options);
    setValidationReport(report);
    recordEngineMilestone('trait_randomized', { traitCount: report.passedCount });
    setStatusNotice(
      `Validation Suite Complete: ${report.passedCount}/${report.totalCount} mathematical checks passed in ${report.durationMs}ms.`
    );
    setTimeout(() => setStatusNotice(''), 3500);
  };

  const handleExportValidationReport = () => {
    triggerTextDownload(
      JSON.stringify(validationReport, null, 2),
      `kingen_numeric_rng_validation_${Date.now()}.json`,
      'application/json;charset=utf-8;'
    );
  };

  const handlePullFromGlobalManifest = () => {
    setOptions((prev) => ({
      ...prev,
      algorithm: rngOptions.algorithm || prev.algorithm,
      seed: rngOptions.seed ?? prev.seed,
      gatingMode: rngOptions.traitGating?.enabled === false ? 'off' : 'balanced_directive',
      sigmoidK: rngOptions.sigmoidKValue ?? 5.0,
      sCenter: rngOptions.sValue ?? 0.5,
      traitGating: {
        enabled: rngOptions.traitGating?.enabled ?? true,
        mathematicalThreshold:
          rngOptions.traitGating?.mathematicalThreshold ?? traitGateManifest.fixationThreshold ?? 0.75,
        enforcePrerequisites: rngOptions.traitGating?.enforcePrerequisites ?? true,
        enforceExclusions: rngOptions.traitGating?.enforceExclusions ?? true,
        somaticDriftTolerance: rngOptions.traitGating?.somaticDriftTolerance ?? 0.2,
        physicalDirectiveWeight: rngOptions.traitGating?.physicalDirectiveWeight ?? 0.5,
        psychologicalDirectiveWeight: rngOptions.traitGating?.psychologicalDirectiveWeight ?? 0.5,
      },
    }));
    setStatusNotice(`Pulled active TraitGateManifest (v${traitGateManifest.version} · ${traitGateManifest.strictness}).`);
    setTimeout(() => setStatusNotice(''), 3000);
  };

  const handleSaveRngPreset = () => {
    if (!newPresetName.trim()) {
      setError('Cannot save RNG preset without a name.');
      return;
    }
    const saved = localStorage.getItem('apex_saved_rng_presets');
    const existing = saved ? decodeState(saved) || [] : [];
    const newPreset = {
      id: Date.now().toString(),
      name: newPresetName.trim(),
      category: newPresetCategory,
      date: new Date().toISOString(),
      rngOptions: options,
    };
    localStorage.setItem('apex_saved_rng_presets', encodeState([newPreset, ...existing]));
    setNewPresetName('');
    setStatusNotice(`Saved preset '${newPreset.name}'.`);
    setTimeout(() => setStatusNotice(''), 3000);
  };

  const getHistogramData = () => {
    if (currentResults.length === 0) return [];
    const min = Math.min(...currentResults);
    const max = Math.max(...currentResults);
    const binCount = Math.min(10, new Set(currentResults).size) || 10;
    const binSize = (max - min) / binCount;
    if (binSize === 0) return [{ name: min.toFixed(2), count: currentResults.length }];

    const bins = Array.from({ length: binCount }, (_, i) => ({
      min: min + i * binSize,
      max: min + (i + 1) * binSize,
      count: 0,
    }));

    currentResults.forEach((val) => {
      let idx = Math.floor((val - min) / binSize);
      if (idx >= binCount) idx = binCount - 1;
      if (idx < 0) idx = 0;
      bins[idx].count++;
    });

    return bins.map((b) => ({
      name: `${b.min.toFixed(1)} - ${b.max.toFixed(1)}`,
      count: b.count,
    }));
  };

  const downloadFile = (content: string, filename: string, type: string) => {
    triggerTextDownload(content, filename, type);
  };

  const generate = () => {
    setError('');

    if (options.min > options.max) {
      setError('Minimum value cannot be greater than maximum value.');
      return;
    }
    if (options.count < 1 || options.count > 1000) {
      setError('Count must be between 1 and 1000.');
      return;
    }

    try {
      const { results, diagnostics } = generateGatedNumericSequence(options);
      setCurrentResults(results);
      setLastDiagnostics(diagnostics);

      if (results.length > 1) {
        setVarianceNoise(diagnostics.normalizedVarianceRho2);
      }

      syncGatingToGlobalStore(options);
      recordEngineMilestone('trait_randomized', { traitCount: results.length });

      const historyEntry: GenerationHistory = {
        id: `rng_${Date.now().toString(36)}`,
        timestamp: new Date().toISOString(),
        options: { ...options, traitGating: { ...options.traitGating } },
        results,
        diagnostics,
      };

      setHistory((prev) => [historyEntry, ...prev].slice(0, 50));
    } catch {
      setError('An error occurred during generation.');
    }
  };

  const revertToHistory = (entry: GenerationHistory) => {
    setOptions(entry.options);
    syncGatingToGlobalStore(entry.options);
    setCurrentResults(entry.results);
    setLastDiagnostics(entry.diagnostics || null);
  };

  const handleCopyCSV = async () => {
    if (currentResults.length === 0) return;
    const csvContent = currentResults.join('\n');
    await copyTextSafe(csvContent);
    setStatusNotice('Copied CSV sequence to clipboard.');
    setTimeout(() => setStatusNotice(''), 2500);
  };

  const handleExportSequenceJSON = () => {
    if (currentResults.length === 0) return;
    const exportData = {
      timestamp: new Date().toISOString(),
      options,
      diagnostics: lastDiagnostics,
      results: currentResults,
    };
    const dataStr = JSON.stringify(exportData, null, 2);
    downloadFile(dataStr, `rng_sequence_${Date.now()}.json`, 'application/json;charset=utf-8;');
  };

  const handleBatchGenerateAndDownload = () => {
    setError('');

    if (options.min > options.max) {
      setError('Minimum value cannot be greater than maximum value.');
      return;
    }
    if (batchCount < 1 || batchCount > 100000) {
      setError('Batch count must be between 1 and 100000.');
      return;
    }

    try {
      const batchOptions = { ...options, count: batchCount };
      const { results, diagnostics } = generateGatedNumericSequence(batchOptions);

      const csvContent =
        [
          `Algorithm,${batchOptions.algorithm}`,
          `Seed,${batchOptions.seed || 'TimestampSeeded'}`,
          `GatingMode,${diagnostics.gatingMode}`,
          `GatePassRate,${diagnostics.gatePassRate}%`,
          `NormalizedVarianceRho2,${diagnostics.normalizedVarianceRho2}`,
          `Format,${batchOptions.format}`,
          `Range,${batchOptions.min} to ${batchOptions.max}`,
          `Timestamp,${new Date().toISOString()}`,
          ``,
          `Result`,
        ].join('\n') +
        '\n' +
        results.join('\n');

      downloadFile(csvContent, 'batch_rng_results.csv', 'text/csv;charset=utf-8;');
    } catch {
      setError('An error occurred during batch generation.');
    }
  };

  const rollDeterministicSeed = () => {
    const nextSeed = `apex-${Date.now().toString(36)}-${(history.length + 1).toString(36)}`;
    updateAndSyncOptions((prev) => ({ ...prev, seed: nextSeed }));
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-zinc-950 overflow-y-auto">
      <header className="p-6 border-b border-zinc-800 bg-zinc-900/50 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <Hash size={20} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-zinc-100">Trait-Gated Numeric RNG Pipeline</h2>
            <p className="text-sm text-zinc-400">
              Deterministic PRNG engine with custom sigmoid curve shaping, directive skew, and mathematical trait gating.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums">
          <span className="text-zinc-400 flex items-center">
            Evolutionary Noise ρ²: <strong className="text-emerald-400 ml-1">{varianceNoise.toFixed(3)}</strong>
            <ParameterHelpTooltip
              align="right"
              title="Evolutionary Variance Noise (ρ²)"
              summary="Normalized dispersion exported from NumericRNG directly into the Trait Centrifuge mutation engine."
              mathEffect="Clamped strictly within [0.01, 3.50] to prevent NaN or runaway trait mutation drift."
              tuningTip="Wider domain spreads or flatter sigmoid k values raise ρ² for bolder phenotype mutations."
            />
          </span>
          <button
            type="button"
            onClick={handlePullFromGlobalManifest}
            className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 transition-colors whitespace-nowrap shrink-0"
          >
            Sync Manifest (v{traitGateManifest.version})
          </button>
          <button
            type="button"
            onClick={handleRunValidationSuite}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Play size={13} />
            Run Validation Suite
          </button>
        </div>
      </header>

      <div className="p-6 space-y-6">
        {/* Interactive NumericRNG Pipeline Validation Suite Panel */}
        <section className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-zinc-800">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck
                  size={17}
                  className={validationReport.allPassed ? 'text-emerald-400' : 'text-amber-400'}
                />
                <h3 className="text-sm font-semibold text-zinc-100">
                  NumericRNG Pipeline Validation Suite
                </h3>
                <span className="text-xs font-mono tabular-nums text-zinc-400">
                  · {validationReport.passedCount}/{validationReport.totalCount} Checks Verified ·{' '}
                  {validationReport.durationMs}ms · {validationReport.algorithmsVerified} PRNG Engines
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                Verifies seed reproducibility across all 9 PRNG algorithms, normalized logistic boundary reachability, physical/psychological directive skew monotonicity, and Gaussian drift-tolerance rejection gating.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleRunValidationSuite}
                className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-medium text-zinc-100 transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <RefreshCw size={12} />
                Re-Run Suite
              </button>
              <button
                type="button"
                onClick={handleExportValidationReport}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileJson size={12} />
                Export JSON Report
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-400 font-mono">
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 pr-4 font-medium">Category</th>
                  <th className="py-2 pr-4 font-medium">Mathematical Invariant</th>
                  <th className="py-2 pr-4 font-medium text-right">Measured Telemetry</th>
                  <th className="py-2 font-medium">Specification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {validationReport.checks.map((chk) => (
                  <tr key={chk.id} className="hover:bg-zinc-800/25 transition-colors">
                    <td className="py-2.5 pr-4 font-mono whitespace-nowrap">
                      {chk.passed ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold">
                          <CheckCircle2 size={13} />
                          PASS
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-amber-400 font-semibold">
                          <AlertTriangle size={13} />
                          WARN
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-4 text-zinc-400 whitespace-nowrap">{chk.category}</td>
                    <td className="py-2.5 pr-4">
                      <div className="font-medium text-zinc-200">{chk.title}</div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">{chk.detail}</div>
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-emerald-300 whitespace-nowrap">
                      {chk.metricValue}
                    </td>
                    <td className="py-2.5 font-mono text-[11px] text-zinc-400">
                      {chk.expectedSpec}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 space-y-6">
            {/* Core PRNG & Domain Controls */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                  <Settings2 size={16} className="text-emerald-400" />
                  Generator &amp; Sequence Domain
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Configure the underlying pseudo-random number generator, reproducible seed string, and output quantization range.
                </p>
              </div>

              {error && (
                <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-red-400">
                  {error}
                </div>
              )}

              {statusNotice && (
                <div className="mb-4 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-xs font-mono text-emerald-300">
                  {statusNotice}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="flex items-center text-xs font-mono text-zinc-400 mb-1">
                    PRNG Algorithm
                    <ParameterHelpTooltip
                      align="left"
                      title="Seeded PRNG Engine"
                      summary="Selects the deterministic bit-stream generator used before trait-gating curves are applied."
                      mathEffect="SFC32, Xoshiro128, and PCG32 provide high statistical equidistribution; Mulberry32 offers ultra-fast 32-bit state stepping."
                      tuningTip="All 9 algorithms guarantee 100% reproducible draws when paired with the same seed."
                    />
                  </label>
                  <select
                    value={options.algorithm}
                    onChange={(e) => updateAndSyncOptions((prev) => ({ ...prev, algorithm: e.target.value }))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200"
                  >
                    <option value="mulberry32">Mulberry32</option>
                    <option value="sfc32">SFC32</option>
                    <option value="sfc64">SFC64</option>
                    <option value="xoshiro128">Xoshiro128</option>
                    <option value="xoroshiro128plusplus">Xoroshiro128++</option>
                    <option value="xorshift128+">Xorshift128+</option>
                    <option value="pcg32">PCG32</option>
                    <option value="lcg">Linear Congruential Generator (LCG)</option>
                    <option value="mersenne-twister">Mersenne Twister (MT19937)</option>
                  </select>
                </div>

                <div>
                  <label className="flex items-center text-xs font-mono text-zinc-400 mb-1">
                    Deterministic Seed
                    <ParameterHelpTooltip
                      title="Reproducible Entropy Seed"
                      summary="Hashes your text string into 32-bit state words so any trait roll or numeric sequence can be replayed identically."
                      tuningTip="Share a seed string in GitHub issues or companion cards to reproduce exact trait distributions."
                    />
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={options.seed}
                      onChange={(e) => updateAndSyncOptions((prev) => ({ ...prev, seed: e.target.value }))}
                      placeholder="Enter seed for reproducible draws"
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 font-mono"
                    />
                    <button
                      type="button"
                      onClick={rollDeterministicSeed}
                      title="Generate timestamp seed"
                      className="px-3 bg-zinc-800 rounded-lg shrink-0 hover:bg-zinc-700"
                    >
                      <RefreshCw size={14} className="text-zinc-300" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-mono text-zinc-400 mb-1">Format</label>
                  <select
                    value={options.format}
                    onChange={(e) =>
                      setOptions({ ...options, format: e.target.value as 'integer' | 'float' })
                    }
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200"
                  >
                    <option value="integer">Integer</option>
                    <option value="float">Float</option>
                  </select>
                </div>

                {options.format === 'float' && (
                  <div>
                    <label className="block text-xs font-mono text-zinc-400 mb-1">Decimal Places</label>
                    <input
                      type="number"
                      min="0"
                      max="10"
                      value={options.decimalPlaces}
                      onChange={(e) =>
                        setOptions({ ...options, decimalPlaces: parseInt(e.target.value, 10) || 0 })
                      }
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 font-mono tabular-nums"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-mono text-zinc-400 mb-1">Domain Range (Min / Max)</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={options.min}
                      onChange={(e) => setOptions({ ...options, min: parseFloat(e.target.value) || 0 })}
                      placeholder="Min"
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 font-mono tabular-nums"
                    />
                    <input
                      type="number"
                      value={options.max}
                      onChange={(e) => setOptions({ ...options, max: parseFloat(e.target.value) || 0 })}
                      placeholder="Max"
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-mono text-zinc-400 mb-1">Sample Count</label>
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    value={options.count}
                    onChange={(e) => setOptions({ ...options, count: parseInt(e.target.value, 10) || 1 })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono text-zinc-400 mb-1">Parity Filter</label>
                  <select
                    value={options.filter}
                    onChange={(e) =>
                      setOptions({ ...options, filter: e.target.value as 'none' | 'even' | 'odd' })
                    }
                    disabled={options.format !== 'integer'}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 disabled:opacity-50"
                  >
                    <option value="none">None</option>
                    <option value="even">Even Only</option>
                    <option value="odd">Odd Only</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-mono text-zinc-400 mb-1">Excluded Values (comma separated)</label>
                  <input
                    type="text"
                    value={options.excludeStr}
                    onChange={(e) => setOptions({ ...options, excludeStr: e.target.value })}
                    placeholder="ex: 10, 42, 69"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 font-mono"
                  />
                </div>
              </div>

              {/* Custom-Tailored Trait Gating Mathematical Engine */}
              <div className="mt-6 pt-5 border-t border-zinc-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Sliders size={15} className="text-emerald-400" />
                      <h4 className="text-sm font-semibold text-zinc-100">
                        Custom-Tailored Trait Gating Engine
                      </h4>
                      <ParameterHelpTooltip
                        align="left"
                        title="Mathematical Trait Gating"
                        summary="Warps raw [0, 1) PRNG draws through a normalized logistic curve and deterministic Gaussian acceptance kernel instead of un-gated uniform noise."
                        mathEffect="Synchronizes live with GeneratorStore.rngOptions.traitGating so companion trait synthesis inherits your exact curve."
                      />
                    </div>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Shapes probability density toward grounded somatic or cognitive bands before quantizing draws.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-xs font-mono text-zinc-400">Gating Mode:</label>
                    <select
                      value={options.gatingMode || 'balanced_directive'}
                      onChange={(e) => {
                        const mode = e.target.value as NumericGatingMode;
                        updateAndSyncOptions((prev) => ({
                          ...prev,
                          gatingMode: mode,
                          traitGating: {
                            ...prev.traitGating,
                            enabled: mode !== 'off',
                          },
                        }));
                      }}
                      className="bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-mono text-emerald-300"
                    >
                      <option value="balanced_directive">Balanced Directive + Sigmoid</option>
                      <option value="sigmoid_bias">Sigmoid Inverse-CDF Curve</option>
                      <option value="threshold_gate">Strict Threshold Acceptance Gate</option>
                      <option value="off">Bypassed (Uniform Un-Gated)</option>
                    </select>
                  </div>
                </div>

                {options.gatingMode !== 'off' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs tabular-nums">
                    <div className="space-y-1">
                      <div className="flex justify-between text-zinc-300">
                        <span className="flex items-center">
                          Mathematical Threshold
                          <ParameterHelpTooltip
                            align="left"
                            title="Mathematical Threshold (τ)"
                            summary="Sets the target attractor band center in [0, 1] where candidate draws pass without penalty."
                            mathEffect="targetBand = clamp(0.7·τ + 0.15 + 0.15·skew, 0.08, 0.95)"
                            tuningTip="0.70–0.80 favors high-cohesion dominant traits; 0.35–0.50 centers around balanced mid-band traits."
                          />
                        </span>
                        <span className="text-emerald-400">
                          {(options.traitGating?.mathematicalThreshold ?? 0.75).toFixed(2)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.1}
                        max={0.95}
                        step={0.05}
                        value={options.traitGating?.mathematicalThreshold ?? 0.75}
                        onChange={(e) =>
                          updateAndSyncOptions((prev) => ({
                            ...prev,
                            traitGating: {
                              ...prev.traitGating,
                              mathematicalThreshold: parseFloat(e.target.value),
                            },
                          }))
                        }
                        className="w-full accent-emerald-500 cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-zinc-300">
                        <span className="flex items-center">
                          Somatic Drift Tolerance
                          <ParameterHelpTooltip
                            title="Somatic Drift Tolerance"
                            summary="Controls how strictly out-of-band random draws are rejected AND how tightly Hysteresis clamps sudden chat stress spikes."
                            mathEffect="Lower values narrow Gaussian acceptance width σ and tighten per-turn stress slew limits."
                            tuningTip="0.15–0.25 enforces grounded realism; >0.50 permits volatile shadow swings."
                          />
                        </span>
                        <span className="text-emerald-400">
                          {(options.traitGating?.somaticDriftTolerance ?? 0.2).toFixed(2)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.05}
                        max={0.8}
                        step={0.05}
                        value={options.traitGating?.somaticDriftTolerance ?? 0.2}
                        onChange={(e) =>
                          updateAndSyncOptions((prev) => ({
                            ...prev,
                            traitGating: {
                              ...prev.traitGating,
                              somaticDriftTolerance: parseFloat(e.target.value),
                            },
                          }))
                        }
                        className="w-full accent-emerald-500 cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-zinc-300">
                        <span className="flex items-center">
                          Physical Directive Weight
                          <ParameterHelpTooltip
                            align="left"
                            title="Physical Directive Weight (w_phys)"
                            summary="Biases gated sampling toward physical, anatomical, and proxemic trait expressions."
                            mathEffect="skew = w_phys - w_psych; positive skew lowers γ = exp(-0.85·skew), shifting mass upward."
                          />
                        </span>
                        <span className="text-emerald-400">
                          {(options.traitGating?.physicalDirectiveWeight ?? 0.5).toFixed(2)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={options.traitGating?.physicalDirectiveWeight ?? 0.5}
                        onChange={(e) =>
                          updateAndSyncOptions((prev) => ({
                            ...prev,
                            traitGating: {
                              ...prev.traitGating,
                              physicalDirectiveWeight: parseFloat(e.target.value),
                            },
                          }))
                        }
                        className="w-full accent-emerald-500 cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-zinc-300">
                        <span className="flex items-center">
                          Psychological Directive Weight
                          <ParameterHelpTooltip
                            title="Psychological Directive Weight (w_psych)"
                            summary="Counter-balances physical weight toward internal cognitive, analytical, and subtextual traits."
                            mathEffect="When w_psych > w_phys, skew < 0 raises exponent γ > 1, concentrating draws in lower-to-mid bands."
                          />
                        </span>
                        <span className="text-emerald-400">
                          {(options.traitGating?.psychologicalDirectiveWeight ?? 0.5).toFixed(2)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={options.traitGating?.psychologicalDirectiveWeight ?? 0.5}
                        onChange={(e) =>
                          updateAndSyncOptions((prev) => ({
                            ...prev,
                            traitGating: {
                              ...prev.traitGating,
                              psychologicalDirectiveWeight: parseFloat(e.target.value),
                            },
                          }))
                        }
                        className="w-full accent-emerald-500 cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-zinc-300">
                        <span className="flex items-center">
                          Sigmoid Steepness (k)
                          <ParameterHelpTooltip
                            align="left"
                            title="Sigmoid Curve Steepness (k)"
                            summary="Controls how sharply the S-curve compresses mid-range draws vs. extreme tails."
                            mathEffect="Normalized logistic f(u) = (σ(k(u - S)) - σ(-kS)) / (σ(k(1 - S)) - σ(-kS))."
                            tuningTip="k = 2–4 gives gentle shaping; k = 8–12 creates crisp bimodal polarization."
                          />
                        </span>
                        <span className="text-emerald-400">{(options.sigmoidK ?? 5.0).toFixed(1)}</span>
                      </div>
                      <input
                        type="range"
                        min={1.0}
                        max={12.0}
                        step={0.5}
                        value={options.sigmoidK ?? 5.0}
                        onChange={(e) =>
                          updateAndSyncOptions((prev) => ({
                            ...prev,
                            sigmoidK: parseFloat(e.target.value),
                          }))
                        }
                        className="w-full accent-emerald-500 cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-zinc-300">
                        <span className="flex items-center">
                          Inflection Center (S)
                          <ParameterHelpTooltip
                            title="Logistic Inflection Midpoint (S)"
                            summary="Sets the horizontal pivot point of the S-curve across the [0, 1] unit interval."
                            mathEffect="Lower S (< 0.45) shifts output density toward higher domain values; higher S (> 0.55) shifts density lower."
                          />
                        </span>
                        <span className="text-emerald-400">{(options.sCenter ?? 0.5).toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        min={0.15}
                        max={0.85}
                        step={0.05}
                        value={options.sCenter ?? 0.5}
                        onChange={(e) =>
                          updateAndSyncOptions((prev) => ({
                            ...prev,
                            sCenter: parseFloat(e.target.value),
                          }))
                        }
                        className="w-full accent-emerald-500 cursor-pointer"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-6 flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={generate}
                  className="flex-1 py-3 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <Hash size={18} />
                  Generate Gated Sequence
                </button>
              </div>
            </div>

            {/* Results & Live Gating Telemetry */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h3 className="text-sm font-semibold text-zinc-100">Sequence Distribution &amp; Gate Telemetry</h3>
                {lastDiagnostics && (
                  <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-zinc-400">
                    <span className="flex items-center gap-1 text-emerald-400">
                      <ShieldCheck size={13} />
                      Pass Rate: {lastDiagnostics.gatePassRate}%
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Rejected: {lastDiagnostics.rejectedByGate}</span>
                    <span aria-hidden="true">·</span>
                    <span>Mean: {lastDiagnostics.effectiveMean}</span>
                    <span aria-hidden="true">·</span>
                    <span>Skew: {lastDiagnostics.appliedDirectiveSkew >= 0 ? '+' : ''}{lastDiagnostics.appliedDirectiveSkew}</span>
                  </div>
                )}
              </div>

              {currentResults.length > 0 && (
                <div className="mb-4 h-48 w-full bg-zinc-950/50 rounded-lg border border-zinc-800 p-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={getHistogramData()} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                      <XAxis dataKey="name" stroke="#52525b" fontSize={10} tickLine={false} />
                      <YAxis stroke="#52525b" fontSize={10} tickLine={false} axisLine={false} />
                      <RechartsTooltip
                        cursor={{ fill: '#27272a', opacity: 0.4 }}
                        contentStyle={{
                          backgroundColor: '#09090b',
                          borderColor: '#27272a',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                        itemStyle={{ color: '#10b981' }}
                      />
                      <Bar dataKey="count" fill="#10b981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-4 font-mono tabular-nums text-sm text-zinc-300 min-h-[120px] break-all max-h-[250px] overflow-y-auto">
                {currentResults.length > 0 ? (
                  currentResults.join(', ')
                ) : (
                  <span className="text-zinc-600">No sequence generated yet. Click Generate Gated Sequence above.</span>
                )}
              </div>

              {currentResults.length > 0 && (
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await copyTextSafe(currentResults.join(', '));
                      setStatusNotice('Copied sequence values to clipboard.');
                      setTimeout(() => setStatusNotice(''), 2500);
                    }}
                    className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-sm transition-colors"
                  >
                    Copy to Clipboard
                  </button>
                </div>
              )}

              {/* RNG Audit & Export Module */}
              <div className="mt-6 border border-zinc-800 rounded-xl overflow-hidden bg-zinc-950/50">
                <button
                  type="button"
                  className="w-full p-4 flex items-center justify-between text-left hover:bg-zinc-800/30 transition-colors"
                  onClick={() => setIsAuditOpen(!isAuditOpen)}
                >
                  <div className="flex items-center gap-2">
                    <Settings2 size={16} className="text-amber-400" />
                    <span className="text-sm font-semibold text-zinc-100">RNG Audit &amp; Batch Export</span>
                  </div>
                  <ChevronDown
                    size={16}
                    className={`text-zinc-500 transition-transform ${isAuditOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {isAuditOpen && (
                  <div className="p-4 border-t border-zinc-800 space-y-6">
                    {currentResults.length > 0 && (
                      <div>
                        <h4 className="text-xs font-mono text-zinc-400 mb-3">Compact Distribution (D3)</h4>
                        <D3SparklineHistogram data={currentResults} />
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <h4 className="text-xs font-mono text-zinc-400 mb-3">Sequence Export</h4>
                        <div className="flex flex-col gap-2">
                          <button
                            type="button"
                            onClick={handleExportSequenceJSON}
                            className="w-full py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 rounded-lg text-sm transition-colors flex items-center justify-center gap-2"
                          >
                            <FileJson size={14} /> JSON Format
                          </button>
                          <button
                            type="button"
                            onClick={handleCopyCSV}
                            className="w-full py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 rounded-lg text-sm transition-colors flex items-center justify-center gap-2"
                          >
                            <FileSpreadsheet size={14} /> Copy CSV
                          </button>
                        </div>
                      </div>

                      <div>
                        <h4 className="text-xs font-mono text-zinc-400 mb-3">Batch Testing</h4>
                        <div className="flex flex-col gap-2">
                          <input
                            type="number"
                            min="1"
                            max="100000"
                            value={batchCount}
                            onChange={(e) => setBatchCount(parseInt(e.target.value, 10) || 1)}
                            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 font-mono tabular-nums focus:outline-none"
                            title="Batch Size"
                            placeholder="Batch Count (e.g. 10000)"
                          />
                          <button
                            type="button"
                            onClick={handleBatchGenerateAndDownload}
                            className="w-full py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-lg text-sm transition-colors flex items-center justify-center gap-2"
                          >
                            <Download size={14} /> Download Batch CSV
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-zinc-800">
                      <h4 className="text-xs font-mono text-zinc-400 mb-3">Save Preset</h4>
                      <div className="flex flex-col gap-3">
                        <input
                          type="text"
                          placeholder="Preset Name"
                          value={newPresetName}
                          onChange={(e) => setNewPresetName(e.target.value)}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 focus:outline-none focus:border-emerald-500/50"
                        />
                        <select
                          value={newPresetCategory}
                          onChange={(e) => setNewPresetCategory(e.target.value)}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 focus:outline-none"
                        >
                          <option value="Standard">Standard</option>
                          <option value="Statistical">Statistical</option>
                          <option value="Entropy-Focused">Entropy-Focused</option>
                          <option value="Chaotic">Chaotic</option>
                        </select>
                        <button
                          type="button"
                          onClick={handleSaveRngPreset}
                          className="w-full py-2 flex items-center justify-center gap-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-sm transition-colors"
                        >
                          <Save size={14} /> Save to Presets
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 h-fit max-h-[800px] flex flex-col">
            <h3 className="text-sm font-semibold text-zinc-100 mb-4 flex items-center gap-2 shrink-0">
              <History size={16} className="text-emerald-400" />
              Version History
            </h3>
            <div className="flex-1 overflow-y-auto space-y-3 pr-2">
              {history.length > 0 ? (
                history.map((entry) => (
                  <div key={entry.id} className="p-3 bg-zinc-950 border border-zinc-800 rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] text-zinc-500 font-mono tabular-nums">
                        {new Date(entry.timestamp).toLocaleTimeString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => revertToHistory(entry)}
                        className="text-[10px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
                      >
                        <RefreshCw size={10} />
                        Revert
                      </button>
                    </div>
                    <div className="text-xs text-zinc-400 mb-1 truncate font-mono tabular-nums">
                      {entry.options.algorithm} · [{entry.options.min}, {entry.options.max}] ·{' '}
                      {entry.diagnostics?.gatingMode || 'off'}
                    </div>
                    <div className="text-xs font-mono tabular-nums text-zinc-300 truncate">
                      {entry.results.slice(0, 5).join(', ')}
                      {entry.results.length > 5 ? '...' : ''}
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-zinc-600 text-center py-8">No history yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
