import React, { useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { ShieldAlert, Compass, Activity, Download, Image as ImageIcon } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { PulseTelemetry, computeHeartbeatTelemetry } from '../utils/somaticPulse';
import { exportStressHeatmapPng, exportStressHeatmapSvg } from '../utils/heatmapExporter';
import { useGeneratorStore } from '../store/generatorStore';
import { openHysteresisDrawerWithSinoHighlight } from '../utils/telemetryBus';

export interface StressTrajectoryInput {
  turn: number;
  hysteresisLevel: number;
  traitEntropy: number;
  stress: number;
  trust: number;
  volatility: number;
  timestamp: string;
}

export interface StressHeatmapNode {
  id: string;
  turnLabel: string;
  turnIndex: number;
  entropy: number;
  hysteresisLevel: number;
  stress: number;
  trust: number;
  sSmooth: number;
  triadNode: 'HEART' | 'HEAD' | 'GUT';
  breakdownRisk: number;
  isProjected: boolean;
  isBreakdown: boolean;
}

interface StressHeatmapOverlayProps {
  turnHistory: StressTrajectoryInput[];
  currentGameState: {
    entropy: number;
    trust: number;
    stress: number;
    battery?: number;
    arousal?: number;
    activeTriad?: string;
  };
  pulseTelemetry?: PulseTelemetry;
  containerRef?: React.MutableRefObject<HTMLDivElement | null>;
  compact?: boolean;
  onIntervene?: (actionType: 'anchor' | 'comfort', label: string) => void;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function computeStabilityAndRisk(
  entropyPct: number,
  trustPct: number,
  hysteresisPct: number,
  stressPct: number
): {
  sSmooth: number;
  triadNode: 'HEART' | 'HEAD' | 'GUT';
  breakdownRisk: number;
  isBreakdown: boolean;
} {
  const eNorm = clamp(entropyPct / 100, 0.01, 1);
  const tNorm = clamp(trustPct / 100, 0.05, 1);
  const sRaw = (tNorm * 1.0) / (eNorm * eNorm + 0.2 + 0.15);
  const sSmooth = Number((1 / (1 + Math.exp(-8.0 * (sRaw - 0.5)))).toFixed(3));
  const triadNode: 'HEART' | 'HEAD' | 'GUT' =
    sSmooth > 0.75 ? 'HEART' : sSmooth < 0.35 ? 'GUT' : 'HEAD';

  // Breakdown risk blends low hysteresis reserve, high entropy, and acute stress load
  const hysteresisDeficit = clamp((100 - hysteresisPct) / 100, 0, 1);
  const stressNorm = clamp(stressPct / 100, 0, 1);
  const breakdownRisk = Math.round(
    clamp((hysteresisDeficit * 0.42 + eNorm * 0.34 + stressNorm * 0.24) * 100, 0, 100)
  );
  const isBreakdown =
    hysteresisPct <= 34 || entropyPct >= 76 || sSmooth < 0.35 || breakdownRisk >= 72;

  return { sSmooth, triadNode, breakdownRisk, isBreakdown };
}

export const StressHeatmapOverlay: React.FC<StressHeatmapOverlayProps> = ({
  turnHistory,
  currentGameState,
  pulseTelemetry,
  containerRef,
  compact = false,
  onIntervene,
}) => {
  const [lookaheadTurns, setLookaheadTurns] = useState<3 | 6 | 9>(6);
  const [contourBandwidth, setContourBandwidth] = useState<number>(30);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [exportState, setExportState] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const resolvedPulse = useMemo<PulseTelemetry>(() => {
    if (pulseTelemetry) return pulseTelemetry;
    return computeHeartbeatTelemetry({
      stress: currentGameState.stress,
      entropy: currentGameState.entropy,
      trust: currentGameState.trust,
      arousal: currentGameState.arousal ?? 0,
      chatIntensity: 0,
    });
  }, [
    pulseTelemetry,
    currentGameState.stress,
    currentGameState.entropy,
    currentGameState.trust,
    currentGameState.arousal,
  ]);

  const width = 760;
  const height = compact ? 235 : 320;
  const margin = compact
    ? { top: 14, right: 20, bottom: 32, left: 42 }
    : { top: 18, right: 24, bottom: 38, left: 48 };
  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;

  const { nodes, firstBreakdownNode, currentRiskState } = useMemo(() => {
    const recent = (turnHistory || []).slice(-18);
    const mappedHistory: StressHeatmapNode[] = recent.map((pt, idx) => {
      const calc = computeStabilityAndRisk(
        pt.traitEntropy,
        pt.trust,
        pt.hysteresisLevel,
        pt.stress
      );
      return {
        id: `hist-${pt.turn}-${idx}`,
        turnLabel: `T${pt.turn}`,
        turnIndex: pt.turn,
        entropy: clamp(pt.traitEntropy, 0, 100),
        hysteresisLevel: clamp(pt.hysteresisLevel, 0, 100),
        stress: clamp(pt.stress, 0, 100),
        trust: clamp(pt.trust, 0, 100),
        ...calc,
        isProjected: false,
      };
    });

    // Calculate trailing velocity across the most recent window (3-5 turns)
    const tail = mappedHistory.slice(-5);
    let dEntropy = 0;
    let dHysteresis = 0;
    let dStress = 0;
    let dTrust = 0;

    if (tail.length >= 2) {
      const span = tail.length - 1;
      dEntropy = (tail[tail.length - 1].entropy - tail[0].entropy) / span;
      dHysteresis = (tail[tail.length - 1].hysteresisLevel - tail[0].hysteresisLevel) / span;
      dStress = (tail[tail.length - 1].stress - tail[0].stress) / span;
      dTrust = (tail[tail.length - 1].trust - tail[0].trust) / span;
    }

    // Anchor extrapolation at current live gameState
    const lastTurnNumber =
      mappedHistory.length > 0 ? mappedHistory[mappedHistory.length - 1].turnIndex : 0;
    const liveHysteresis = clamp(
      Math.round(
        100 -
          currentGameState.stress * 0.4 -
          currentGameState.entropy * 0.2 +
          currentGameState.trust * 0.2
      ),
      5,
      100
    );

    const anchorCalc = computeStabilityAndRisk(
      currentGameState.entropy,
      currentGameState.trust,
      liveHysteresis,
      currentGameState.stress
    );

    const liveNode: StressHeatmapNode = {
      id: 'live-now',
      turnLabel: 'NOW',
      turnIndex: lastTurnNumber + 0.2,
      entropy: clamp(currentGameState.entropy, 0, 100),
      hysteresisLevel: liveHysteresis,
      stress: clamp(currentGameState.stress, 0, 100),
      trust: clamp(currentGameState.trust, 0, 100),
      ...anchorCalc,
      isProjected: false,
    };

    const projected: StressHeatmapNode[] = [];
    let pEntropy = liveNode.entropy;
    let pHysteresis = liveNode.hysteresisLevel;
    let pStress = liveNode.stress;
    let pTrust = liveNode.trust;

    // Include somatic pressure drift if entropy or stress is elevated
    const pressureBias = pEntropy > 55 || pStress > 50 ? 2.4 : -0.8;

    for (let step = 1; step <= lookaheadTurns; step++) {
      const damping = Math.pow(0.86, step - 1);
      pEntropy = clamp(pEntropy + (dEntropy * damping + pressureBias * 0.65), 4, 99);
      pStress = clamp(pStress + (dStress * damping + pressureBias * 0.8), 4, 99);
      pTrust = clamp(pTrust + dTrust * 0.5 * damping - (pStress > 65 ? 1.5 : 0), 5, 99);
      const structuralHystTarget = clamp(
        100 - pStress * 0.42 - pEntropy * 0.24 + pTrust * 0.18,
        5,
        98
      );
      pHysteresis = clamp(
        pHysteresis * 0.55 + structuralHystTarget * 0.45 + dHysteresis * 0.35 * damping,
        5,
        98
      );

      const stepCalc = computeStabilityAndRisk(pEntropy, pTrust, pHysteresis, pStress);
      projected.push({
        id: `proj-${step}`,
        turnLabel: `+${step}`,
        turnIndex: lastTurnNumber + step,
        entropy: Number(pEntropy.toFixed(1)),
        hysteresisLevel: Number(pHysteresis.toFixed(1)),
        stress: Number(pStress.toFixed(1)),
        trust: Number(pTrust.toFixed(1)),
        ...stepCalc,
        isProjected: true,
      });
    }

    const combined = [...mappedHistory, liveNode, ...projected];
    const firstBreakdown = projected.find((n) => n.isBreakdown) || null;
    return {
      nodes: combined,
      firstBreakdownNode: firstBreakdown,
      currentRiskState: liveNode,
    };
  }, [turnHistory, currentGameState, lookaheadTurns]);

  const {
    xScale,
    yScale,
    contours,
    colorScale,
    historicalPathD,
    projectedPathD,
    breakdownCurveD,
    breakdownPolygonD,
  } = useMemo(() => {
    const x = d3.scaleLinear().domain([0, 100]).range([0, innerW]);
    const y = d3.scaleLinear().domain([0, 100]).range([innerH, 0]);

    // Combine baseline somatic potential surface + actual trajectory points so 2D contours
    // highlight both global breakdown zones and dense session hot-spots.
    type DensitySample = { px: number; py: number; weight: number };
    const samples: DensitySample[] = [];

    for (let gx = 10; gx <= 95; gx += 17) {
      for (let gy = 10; gy <= 95; gy += 17) {
        const potentialStress = clamp((gx / 100) * 0.65 + ((100 - gy) / 100) * 0.55, 0.05, 1.4);
        samples.push({
          px: x(gx),
          py: y(gy),
          weight: potentialStress * 0.35,
        });
      }
    }

    for (const node of nodes) {
      const nodeIntensity =
        0.5 + (node.breakdownRisk / 100) * (node.isProjected ? 1.85 : 1.4);
      samples.push({
        px: x(node.entropy),
        py: y(node.hysteresisLevel),
        weight: nodeIntensity,
      });
    }

    const densityGenerator = d3
      .contourDensity<DensitySample>()
      .x((d) => d.px)
      .y((d) => d.py)
      .weight((d) => d.weight)
      .size([innerW, innerH])
      .bandwidth(contourBandwidth)
      .thresholds(9);

    const computedContours = densityGenerator(samples);
    const maxVal = d3.max(computedContours, (c) => c.value) || 0.01;
    const minVal = d3.min(computedContours, (c) => c.value) || 0;

    const scaleColor = d3
      .scaleLinear<string>()
      .domain([
        minVal,
        minVal + (maxVal - minVal) * 0.42,
        minVal + (maxVal - minVal) * 0.72,
        maxVal,
      ])
      .range([
        'rgba(16, 185, 129, 0.08)',
        'rgba(16, 185, 129, 0.16)',
        'rgba(245, 158, 11, 0.24)',
        'rgba(220, 38, 38, 0.36)',
      ]);

    const lineGen = d3
      .line<StressHeatmapNode>()
      .x((d) => x(d.entropy))
      .y((d) => y(d.hysteresisLevel))
      .curve(d3.curveMonotoneX);

    const histNodes = nodes.filter((n) => !n.isProjected);
    const liveIdx = Math.max(0, histNodes.length - 1);
    const projNodes =
      histNodes.length > 0
        ? [histNodes[liveIdx], ...nodes.filter((n) => n.isProjected)]
        : nodes.filter((n) => n.isProjected);

    // Breakdown threshold boundary curve: Hysteresis <= max(34, 0.48 * Entropy - 2)
    const boundaryPts: Array<[number, number]> = [
      [0, 34],
      [45, 34],
      [76, 42],
      [88, 62],
      [100, 74],
    ];
    const boundaryLine = d3
      .line<[number, number]>()
      .x((d) => x(d[0]))
      .y((d) => y(d[1]))
      .curve(d3.curveMonotoneX);

    const polygonPts: Array<[number, number]> = [
      ...boundaryPts,
      [100, 0],
      [0, 0],
    ];
    const polyLine = d3
      .line<[number, number]>()
      .x((d) => x(d[0]))
      .y((d) => y(d[1]));

    return {
      xScale: x,
      yScale: y,
      contours: computedContours,
      colorScale: scaleColor,
      historicalPathD: histNodes.length >= 2 ? lineGen(histNodes) || '' : '',
      projectedPathD: projNodes.length >= 2 ? lineGen(projNodes) || '' : '',
      breakdownCurveD: boundaryLine(boundaryPts) || '',
      breakdownPolygonD: (polyLine(polygonPts) || '') + 'Z',
    };
  }, [nodes, innerW, innerH, contourBandwidth]);

  const geoPath = useMemo(() => d3.geoPath(), []);

  const inspectedNode =
    nodes.find((n) => n.id === selectedNodeId) ||
    firstBreakdownNode ||
    currentRiskState;

  const statusLabel = currentRiskState.isBreakdown
    ? 'BREAKDOWN RISK'
    : firstBreakdownNode
    ? 'STRAIN'
    : 'NOMINAL';

  const statusToneClass =
    statusLabel === 'BREAKDOWN RISK'
      ? 'text-red-400'
      : statusLabel === 'STRAIN'
      ? 'text-amber-400'
      : 'text-emerald-400';

  const handleExportSvg = () => {
    if (!svgRef.current || nodes.length < 2) return;
    exportStressHeatmapSvg(svgRef.current, {
      bpm: resolvedPulse.bpm,
      thresholdBpm: resolvedPulse.thresholdBpm,
      hysteresisStrain: resolvedPulse.hysteresisStrain,
      hysteresisReserve: resolvedPulse.hysteresisReserve,
      breakdownRisk: currentRiskState.breakdownRisk,
      triadNode: currentRiskState.triadNode,
      statusLabel,
      lookaheadTurns,
      contourBandwidth,
      chatIntensityPct: Math.round(resolvedPulse.chatIntensity * 100),
    });
    useGeneratorStore.getState().recordEngineMilestone('simulation_tested');
    setExportState('Saved SVG');
    setTimeout(() => setExportState(null), 2200);
  };

  const handleExportPng = async () => {
    if (!svgRef.current || nodes.length < 2) return;
    setExportState('Exporting PNG...');
    try {
      await exportStressHeatmapPng(
        svgRef.current,
        {
          bpm: resolvedPulse.bpm,
          thresholdBpm: resolvedPulse.thresholdBpm,
          hysteresisStrain: resolvedPulse.hysteresisStrain,
          hysteresisReserve: resolvedPulse.hysteresisReserve,
          breakdownRisk: currentRiskState.breakdownRisk,
          triadNode: currentRiskState.triadNode,
          statusLabel,
          lookaheadTurns,
          contourBandwidth,
          chatIntensityPct: Math.round(resolvedPulse.chatIntensity * 100),
        },
        3
      );
      useGeneratorStore.getState().recordEngineMilestone('simulation_tested');
      setExportState('Saved 3x PNG');
    } catch {
      setExportState('Export failed');
    } finally {
      setTimeout(() => setExportState(null), 2400);
    }
  };

  return (
    <div
      ref={(el) => {
        if (containerRef) {
          containerRef.current = el;
        }
      }}
      data-pulse-active={resolvedPulse.isPulsing ? 'true' : 'false'}
      data-recovery-decay={resolvedPulse.isBaselineRecovery ? 'true' : 'false'}
      className={`relative bg-zinc-950 border rounded-xl p-4 space-y-3 apex-heatmap-container ${
        resolvedPulse.isPulsing
          ? 'border-red-500/60'
          : resolvedPulse.isBaselineRecovery
          ? 'border-emerald-500/35'
          : 'border-zinc-800'
      }`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 rounded-xl border border-red-500/50 apex-heatmap-pulse-ring"
      />

      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 pb-3">
        <div>
          <h4
            role="button"
            tabIndex={0}
            onClick={() =>
              openHysteresisDrawerWithSinoHighlight({
                highlightSinoDependencies: true,
                sinoLock: currentRiskState.triadNode,
                triadNode: currentRiskState.triadNode,
                source: 'StressHeatmapOverlay',
              })
            }
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openHysteresisDrawerWithSinoHighlight({
                  highlightSinoDependencies: true,
                  sinoLock: currentRiskState.triadNode,
                  triadNode: currentRiskState.triadNode,
                  source: 'StressHeatmapOverlay',
                });
              }
            }}
            title="Click to open Hysteresis Telemetry Drawer & highlight Sino-Lock matrix dependencies"
            className="text-xs font-semibold text-zinc-100 hover:text-emerald-300 flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Compass size={14} className="text-emerald-400" />
            2D Somatic Stress Heatmap & Trajectory Lookahead
          </h4>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-zinc-400 mt-0.5">
            <span>
              Status: <strong className={statusToneClass}>{statusLabel}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>Current Risk: {currentRiskState.breakdownRisk}%</span>
            <span aria-hidden="true">·</span>
            <span>
              {firstBreakdownNode
                ? `Projected Breakdown: ${firstBreakdownNode.turnLabel} turns (${firstBreakdownNode.triadNode})`
                : `No breakdown inside +${lookaheadTurns} turn window`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-zinc-400 mt-1">
            <span className="inline-flex items-center gap-1">
              <Activity
                size={11}
                className={resolvedPulse.isPulsing ? 'text-red-400' : 'text-emerald-400'}
              />
              Pulse:{' '}
              <strong className={resolvedPulse.isPulsing ? 'text-red-400' : 'text-zinc-200'}>
                {resolvedPulse.bpm} BPM
              </strong>{' '}
              (Threshold {resolvedPulse.thresholdBpm})
            </span>
            <span aria-hidden="true">·</span>
            <span>Chat Intensity: {Math.round(resolvedPulse.chatIntensity * 100)}%</span>
            <span aria-hidden="true">·</span>
            <span>
              Hysteresis Strain:{' '}
              <strong
                className={
                  resolvedPulse.isBaselineRecovery ? 'text-emerald-400' : 'text-amber-400'
                }
              >
                {resolvedPulse.hysteresisStrain}%
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={
                resolvedPulse.isPulsing
                  ? 'text-red-400 font-semibold'
                  : resolvedPulse.isBaselineRecovery
                  ? 'text-emerald-400 font-semibold'
                  : 'text-zinc-400'
              }
            >
              {resolvedPulse.isPulsing
                ? 'PULSE THRESHOLD EXCEEDED'
                : resolvedPulse.isBaselineRecovery
                ? 'BASELINE RECOVERY DECAY (<20%)'
                : 'STEADY HYSTERESIS'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-0.5 bg-zinc-900 rounded-lg border border-zinc-800 text-[11px] font-mono">
            {([3, 6, 9] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setLookaheadTurns(h)}
                className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  lookaheadTurns === h
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                +{h}T Horizon
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              setContourBandwidth((prev) => (prev === 30 ? 20 : prev === 20 ? 42 : 30))
            }
            className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-mono text-zinc-300 transition-colors whitespace-nowrap shrink-0"
          >
            Contour σ={contourBandwidth}
          </button>

          <motion.button
            type="button"
            onClick={handleExportSvg}
            disabled={nodes.length < 2}
            whileHover={{ scale: 1.05, rotate: -2 }}
            whileTap={{ scale: 0.94, rotate: 2.5 }}
            transition={{ type: 'spring', stiffness: 450, damping: 24 }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-emerald-500/40 text-[11px] font-mono text-zinc-200 transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer"
            title="Download Vector SVG with biometric metadata"
          >
            <Download size={11} className="text-emerald-400" />
            Export SVG
          </motion.button>

          <button
            type="button"
            onClick={handleExportPng}
            disabled={nodes.length < 2}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-[11px] font-mono text-emerald-300 transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
            title="Download 3x HiDPI PNG snapshot with biometric metadata"
          >
            <ImageIcon size={11} />
            {exportState || 'Export PNG'}
          </button>
        </div>
      </div>

      {/* Impending Breakdown Pre-Chat Alert Banner */}
      {(firstBreakdownNode || currentRiskState.isBreakdown) && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs">
          <div className="flex items-center gap-2 text-red-300 font-mono tabular-nums">
            <ShieldAlert size={15} className="text-red-400 shrink-0" />
            <span>
              {currentRiskState.isBreakdown
                ? `Active Breakdown Zone Entered (Risk ${currentRiskState.breakdownRisk}% · Node ${currentRiskState.triadNode}).`
                : `Trajectory crosses Breakdown Boundary in ${firstBreakdownNode?.turnLabel} turns (S_smooth=${firstBreakdownNode?.sSmooth}, Risk ${firstBreakdownNode?.breakdownRisk}%).`}
            </span>
          </div>
          {onIntervene && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onIntervene('anchor', 'Sensory Anchor')}
                className="px-2.5 py-1 rounded-md bg-zinc-900 hover:bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[11px] font-mono transition-colors whitespace-nowrap shrink-0"
              >
                Use Sensory Anchor
              </button>
              <button
                type="button"
                onClick={() => onIntervene('comfort', 'Offer Comfort')}
                className="px-2.5 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-[11px] font-mono transition-colors whitespace-nowrap shrink-0"
              >
                Offer Comfort
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main D3 Contour & Trajectory SVG Canvas */}
      {nodes.length < 2 ? (
        <div className="py-10 text-center text-xs font-mono text-zinc-500 border border-zinc-800 rounded-lg bg-zinc-900/30">
          Run chat turns or interactive mechanics to populate 2D somatic trajectory nodes.
        </div>
      ) : (
        <div className="w-full overflow-hidden rounded-lg border border-zinc-800/80 bg-zinc-950">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto block select-none"
            role="img"
            aria-label="2D D3 Somatic Stress Heatmap with character trajectory nodes and breakdown boundary"
          >
            <defs>
              <clipPath id={`heatmap-clip-${compact ? 'compact' : 'full'}`}>
                <rect x={0} y={0} width={innerW} height={innerH} />
              </clipPath>
            </defs>

            <g transform={`translate(${margin.left},${margin.top})`}>
              {/* Grid Lines */}
              {[0, 25, 50, 75, 100].map((tick) => (
                <g key={`grid-${tick}`}>
                  <line
                    x1={xScale(tick)}
                    x2={xScale(tick)}
                    y1={0}
                    y2={innerH}
                    stroke="#27272a"
                    strokeDasharray="2 3"
                  />
                  <line
                    x1={0}
                    x2={innerW}
                    y1={yScale(tick)}
                    y2={yScale(tick)}
                    stroke="#27272a"
                    strokeDasharray="2 3"
                  />
                </g>
              ))}

              {/* Clipped D3 Contours + Breakdown Zone */}
              <g clipPath={`url(#heatmap-clip-${compact ? 'compact' : 'full'})`}>
                {/* D3 2D Kernel Density Contour Bands (CSS baseline decay when hysteresis < 20) */}
                <g
                  className={`apex-heatmap-contours ${
                    resolvedPulse.isBaselineRecovery ? 'apex-heatmap-contours--decaying' : ''
                  }`}
                >
                  {contours.map((contour, i) => (
                    <path
                      key={`contour-${i}`}
                      d={geoPath(contour as any) || ''}
                      fill={colorScale(contour.value)}
                      stroke={i >= contours.length - 2 ? 'rgba(239, 68, 68, 0.35)' : 'rgba(161, 161, 170, 0.14)'}
                      strokeWidth={0.75}
                    />
                  ))}
                </g>

                {/* Breakdown Threshold Zone Shading */}
                <path d={breakdownPolygonD} fill="rgba(220, 38, 38, 0.10)" />
                <path
                  d={breakdownCurveD}
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth={1.5}
                  strokeDasharray="5 4"
                />

                {/* Historical Trajectory Line */}
                {historicalPathD && (
                  <path
                    d={historicalPathD}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth={2}
                    strokeOpacity={0.85}
                  />
                )}

                {/* Projected Lookahead Trajectory Arc */}
                {projectedPathD && (
                  <path
                    d={projectedPathD}
                    fill="none"
                    stroke={firstBreakdownNode ? '#ef4444' : '#f59e0b'}
                    strokeWidth={2}
                    strokeDasharray="4 3"
                  />
                )}
              </g>

              {/* Zone Labels (Not Hue-Only) */}
              <text
                x={8}
                y={16}
                fill="#34d399"
                fontSize={10}
                fontFamily="monospace"
                opacity={0.85}
              >
                NOMINAL HYSTERESIS RESERVE
              </text>
              <text
                x={innerW - 8}
                y={innerH - 10}
                textAnchor="end"
                fill="#f87171"
                fontSize={10}
                fontFamily="monospace"
                opacity={0.9}
              >
                BREAKDOWN THRESHOLD ZONE
              </text>

              {/* Trajectory Nodes */}
              {nodes.map((node, idx) => {
                const cx = xScale(node.entropy);
                const cy = yScale(node.hysteresisLevel);
                const isSelected = inspectedNode?.id === node.id;
                const isLive = node.id === 'live-now';
                const fill = node.isBreakdown
                  ? '#ef4444'
                  : node.isProjected
                  ? '#f59e0b'
                  : isLive
                  ? '#34d399'
                  : '#10b981';

                const showLabel =
                  isLive ||
                  node.isProjected ||
                  node.isBreakdown ||
                  idx === 0 ||
                  idx === nodes.length - 1 ||
                  isSelected;

                return (
                  <g
                    key={node.id}
                    transform={`translate(${cx},${cy})`}
                    className="cursor-pointer"
                    onMouseEnter={() => setSelectedNodeId(node.id)}
                    onClick={() => setSelectedNodeId(node.id)}
                  >
                    {(isLive || node.isBreakdown) && (
                      <circle
                        r={isLive ? 9 : 8}
                        fill="none"
                        stroke={fill}
                        strokeOpacity={0.45}
                        strokeWidth={1.5}
                      />
                    )}
                    <circle
                      r={isSelected ? 6 : isLive ? 5.5 : node.isProjected ? 4.5 : 3.5}
                      fill={node.isProjected ? '#09090b' : fill}
                      stroke={fill}
                      strokeWidth={node.isProjected ? 2 : 1.5}
                    />
                    {showLabel && (
                      <text
                        y={-9}
                        textAnchor="middle"
                        fill={isSelected ? '#fafafa' : fill}
                        fontSize={9}
                        fontFamily="monospace"
                        fontWeight={isLive || node.isBreakdown ? 'bold' : 'normal'}
                      >
                        {node.turnLabel}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* X-Axis */}
              <line x1={0} x2={innerW} y1={innerH} y2={innerH} stroke="#3f3f46" />
              {[0, 25, 50, 75, 100].map((tick) => (
                <text
                  key={`xt-${tick}`}
                  x={xScale(tick)}
                  y={innerH + 14}
                  textAnchor="middle"
                  fill="#71717a"
                  fontSize={9}
                  fontFamily="monospace"
                >
                  {tick}%
                </text>
              ))}
              <text
                x={innerW / 2}
                y={innerH + 28}
                textAnchor="middle"
                fill="#a1a1aa"
                fontSize={10}
                fontFamily="monospace"
              >
                Trait Entropy & Cognitive Load (%)
              </text>

              {/* Y-Axis */}
              <line x1={0} x2={0} y1={0} y2={innerH} stroke="#3f3f46" />
              {[0, 25, 50, 75, 100].map((tick) => (
                <text
                  key={`yt-${tick}`}
                  x={-8}
                  y={yScale(tick) + 3}
                  textAnchor="end"
                  fill="#71717a"
                  fontSize={9}
                  fontFamily="monospace"
                >
                  {tick}%
                </text>
              ))}
              <text
                transform={`translate(-34, ${innerH / 2}) rotate(-90)`}
                textAnchor="middle"
                fill="#a1a1aa"
                fontSize={10}
                fontFamily="monospace"
              >
                Somatic Hysteresis (%)
              </text>
            </g>
          </svg>
        </div>
      )}

      {/* Selected Node Inspection Readout */}
      {inspectedNode && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 rounded-lg bg-zinc-900/60 border border-zinc-800 text-[11px] font-mono tabular-nums text-zinc-300">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-emerald-400 font-semibold">
              Node {inspectedNode.turnLabel} ({inspectedNode.isProjected ? 'Projected' : 'Observed'})
            </span>
            <span aria-hidden="true">·</span>
            <span>Entropy: {inspectedNode.entropy}%</span>
            <span aria-hidden="true">·</span>
            <span>Hysteresis: {inspectedNode.hysteresisLevel}%</span>
            <span aria-hidden="true">·</span>
            <span>Stress: {inspectedNode.stress}%</span>
            <span aria-hidden="true">·</span>
            <span>S_smooth: {inspectedNode.sSmooth}</span>
          </div>
          <div className="flex items-center gap-2">
            <span>Triad: {inspectedNode.triadNode}</span>
            <span aria-hidden="true">·</span>
            <span
              className={
                inspectedNode.isBreakdown
                  ? 'text-red-400 font-bold'
                  : inspectedNode.breakdownRisk >= 50
                  ? 'text-amber-400 font-bold'
                  : 'text-emerald-400'
              }
            >
              Breakdown Risk: {inspectedNode.breakdownRisk}%
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
