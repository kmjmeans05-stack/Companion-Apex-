import React, { useMemo, useState } from 'react';
import * as d3 from 'd3';
import { Activity, AlertTriangle, ChevronRight, Flame } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';

export interface SomaticHysteresisSparklineProps {
  history: number[];
  currentLevel: number;
  forecastLevel: number;
  elevatedThreshold?: number;
  criticalThreshold?: number;
  recoveryLambda?: number;
  activeSinoLock?: string;
  activeTriadNode?: string;
  onInspectDrawer?: () => void;
  recalcSeq?: number;
}

export function SomaticHysteresisSparkline({
  history,
  currentLevel,
  forecastLevel,
  elevatedThreshold = 40,
  criticalThreshold = 70,
  recoveryLambda = 0.035,
  activeSinoLock = '守/Shou (Guard)',
  activeTriadNode = 'HEAD',
  onInspectDrawer,
  recalcSeq = 0,
}: SomaticHysteresisSparklineProps) {
  const prefersReducedMotion = useReducedMotion();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const points = useMemo(() => {
    const safe = Array.isArray(history) && history.length >= 2 ? history.slice(-32) : [0, currentLevel];
    return safe.map((val, idx) => ({
      idx,
      value: Math.max(0, Math.min(100, Number(val) || 0)),
    }));
  }, [history, currentLevel]);

  const width = 320;
  const height = 44;
  const padX = 6;
  const padY = 6;

  const geometry = useMemo(() => {
    const xScale = d3
      .scaleLinear()
      .domain([0, Math.max(1, points.length - 1)])
      .range([padX, width - padX]);

    const yScale = d3
      .scaleLinear()
      .domain([0, 100])
      .range([height - padY, padY]);

    const lineGen = d3
      .line<{ idx: number; value: number }>()
      .x((d) => xScale(d.idx))
      .y((d) => yScale(d.value))
      .curve(d3.curveMonotoneX);

    const areaGen = d3
      .area<{ idx: number; value: number }>()
      .x((d) => xScale(d.idx))
      .y0(height - padY)
      .y1((d) => yScale(d.value))
      .curve(d3.curveMonotoneX);

    const linePath = lineGen(points) || '';
    const areaPath = areaGen(points) || '';
    const elevatedY = yScale(elevatedThreshold);
    const criticalY = yScale(criticalThreshold);

    const spikes = points
      .filter((pt) => pt.value >= elevatedThreshold)
      .map((pt) => ({
        ...pt,
        cx: xScale(pt.idx),
        cy: yScale(pt.value),
        isCritical: pt.value >= criticalThreshold,
      }));

    const coords = points.map((pt) => ({
      ...pt,
      cx: xScale(pt.idx),
      cy: yScale(pt.value),
    }));

    return { linePath, areaPath, elevatedY, criticalY, spikes, coords };
  }, [points, elevatedThreshold, criticalThreshold]);

  const peakLevel = useMemo(
    () => Math.round(Math.max(currentLevel, ...points.map((p) => p.value))),
    [points, currentLevel]
  );

  const criticalSpikesCount = geometry.spikes.filter((s) => s.isCritical).length;
  const elevatedSpikesCount = geometry.spikes.length;
  const strokeColor =
    currentLevel >= criticalThreshold
      ? '#fb7185'
      : currentLevel >= elevatedThreshold
        ? '#fbbf24'
        : '#34d399';

  const hoveredPoint = hoveredIdx !== null ? geometry.coords[hoveredIdx] : null;

  return (
    <motion.div
      key={`sparkline-wrap-${recalcSeq > 0 ? 'live' : 'init'}`}
      initial={false}
      animate={
        recalcSeq > 0 && !prefersReducedMotion
          ? { borderColor: ['rgba(16,185,129,0.55)', 'rgba(39,39,42,0.9)'] }
          : undefined
      }
      transition={{ duration: 0.45 }}
      className="w-full border-b border-zinc-800/90 bg-zinc-950/90 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 shrink-0"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`w-2 h-2 rounded-full ${
              currentLevel >= criticalThreshold
                ? 'bg-rose-400 animate-pulse'
                : currentLevel >= elevatedThreshold
                  ? 'bg-amber-400'
                  : 'bg-emerald-400'
            }`}
          />
          <Activity size={13} className="text-emerald-400 shrink-0" />
          <span className="text-[11px] font-mono font-semibold text-zinc-200 tracking-wide uppercase">
            D3 Somatic Hysteresis
          </span>
        </div>

        <div className="relative flex items-center">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-56 sm:w-72 md:w-80 h-11 overflow-visible select-none"
            role="img"
            aria-label={`Real-time D3 somatic hysteresis sparkline showing current level ${Math.round(currentLevel)} percent`}
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <defs>
              <linearGradient id="apexHysteresisAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeColor} stopOpacity="0.30" />
                <stop offset="100%" stopColor={strokeColor} stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Elevated & Critical threshold guide lines */}
            <line
              x1={padX}
              x2={width - padX}
              y1={geometry.elevatedY}
              y2={geometry.elevatedY}
              stroke="#f59e0b"
              strokeOpacity="0.32"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <line
              x1={padX}
              x2={width - padX}
              y1={geometry.criticalY}
              y2={geometry.criticalY}
              stroke="#f43f5e"
              strokeOpacity="0.42"
              strokeDasharray="3 3"
              strokeWidth="1"
            />

            {/* Area fill and monotone curve */}
            {geometry.areaPath && (
              <path d={geometry.areaPath} fill="url(#apexHysteresisAreaGrad)" />
            )}
            {geometry.linePath && (
              <path
                d={geometry.linePath}
                fill="none"
                stroke={strokeColor}
                strokeWidth="1.85"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Stress spike markers */}
            {geometry.spikes.map((sp) => (
              <circle
                key={`spike-${sp.idx}`}
                cx={sp.cx}
                cy={sp.cy}
                r={sp.isCritical ? 3.2 : 2.3}
                fill={sp.isCritical ? '#fb7185' : '#fbbf24'}
                stroke="#09090b"
                strokeWidth="1"
              />
            ))}

            {/* Latest live sample dot */}
            {geometry.coords.length > 0 && (
              <circle
                cx={geometry.coords[geometry.coords.length - 1].cx}
                cy={geometry.coords[geometry.coords.length - 1].cy}
                r="3.2"
                fill={strokeColor}
                stroke="#09090b"
                strokeWidth="1.2"
              />
            )}

            {/* Hover scrub hit targets */}
            {geometry.coords.map((pt) => (
              <rect
                key={`hit-${pt.idx}`}
                x={Math.max(0, pt.cx - 6)}
                y={0}
                width={12}
                height={height}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoveredIdx(pt.idx)}
              />
            ))}

            {hoveredPoint && (
              <g>
                <line
                  x1={hoveredPoint.cx}
                  x2={hoveredPoint.cx}
                  y1={padY}
                  y2={height - padY}
                  stroke="#a1a1aa"
                  strokeOpacity="0.45"
                  strokeWidth="1"
                />
                <circle
                  cx={hoveredPoint.cx}
                  cy={hoveredPoint.cy}
                  r="4"
                  fill="#10b981"
                  stroke="#09090b"
                  strokeWidth="1.5"
                />
              </g>
            )}
          </svg>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono tabular-nums text-zinc-400">
        {hoveredPoint ? (
          <span className="text-emerald-300 font-semibold">
            Sample T-{points.length - 1 - hoveredPoint.idx}: {Math.round(hoveredPoint.value)}%
          </span>
        ) : (
          <>
            <span>
              Live:{' '}
              <strong
                className={
                  currentLevel >= criticalThreshold
                    ? 'text-rose-400'
                    : currentLevel >= elevatedThreshold
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                }
              >
                {Math.round(currentLevel)}%
              </strong>
            </span>
            <span className="text-zinc-700" aria-hidden="true">·</span>
            <span>
              T+1: <strong className="text-cyan-300">{Math.round(forecastLevel)}%</strong>
            </span>
            <span className="text-zinc-700" aria-hidden="true">·</span>
            <span>
              Peak: <strong className="text-zinc-200">{peakLevel}%</strong>
            </span>
            <span className="text-zinc-700" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              {criticalSpikesCount > 0 ? (
                <AlertTriangle size={11} className="text-rose-400" />
              ) : (
                <Flame size={11} className={elevatedSpikesCount > 0 ? 'text-amber-400' : 'text-zinc-500'} />
              )}
              Spikes:{' '}
              <strong className={criticalSpikesCount > 0 ? 'text-rose-400' : elevatedSpikesCount > 0 ? 'text-amber-300' : 'text-zinc-300'}>
                {elevatedSpikesCount}
              </strong>
            </span>
            <span className="hidden xl:inline text-zinc-700" aria-hidden="true">·</span>
            <span className="hidden xl:inline">
              λ=<strong className="text-zinc-200">{recoveryLambda.toFixed(3)}</strong> ({activeTriadNode} · {activeSinoLock})
            </span>
          </>
        )}

        {onInspectDrawer && (
          <button
            type="button"
            onClick={onInspectDrawer}
            className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-emerald-500/40 text-[10px] text-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Inspect</span>
            <ChevronRight size={11} />
          </button>
        )}
      </div>
    </motion.div>
  );
}
