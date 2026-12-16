import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { useDeltaEventBus } from '../hooks/useDeltaEventBus';

export function HiveDiagnostics() {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const { deltaLogs } = useDeltaEventBus();

  useEffect(() => {
    if (!svgRef.current || !containerRef.current) return;

    const width = containerRef.current.clientWidth;
    const height = 400;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    svg.attr('width', width).attr('height', height);

    const simulation: any = d3.forceSimulation()
      .force('charge', d3.forceManyBody().strength(-200))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(30));

    // nodes and links based on deltaLogs
    const nodes: any[] = [{ id: 'Apex_Hive_Index', group: 1, label: 'Apex_Hive_Index' }];
    const links: any[] = [];

    // Map recent changes as memory chunks syncing
    const chunks = deltaLogs.slice(0, 10);
    chunks.forEach((log, index) => {
      const nodeId = `Chunk_${index}_${log.timestamp}`;
      nodes.push({
        id: nodeId,
        group: 2,
        label: `Memory Chunk ${index}`,
        detail: log.delta.evolutionaryImplication || 'Syncing...'
      });
      links.push({
        source: nodeId,
        target: 'Apex_Hive_Index',
        value: 1
      });
    });

    const link = svg.append('g')
      .selectAll('line')
      .data(links)
      .join('line')
      .attr('stroke', '#a855f7')
      .attr('stroke-width', 2)
      .attr('stroke-opacity', 0.6)
      .attr('stroke-dasharray', '4,4')
      .style('animation', 'dash 20s linear infinite');

    const node = svg.append('g')
      .selectAll('circle')
      .data(nodes)
      .join('circle')
      .attr('r', d => d.group === 1 ? 25 : 15)
      .attr('fill', d => d.group === 1 ? '#10b981' : '#f59e0b')
      .attr('stroke', '#fff')
      .attr('stroke-width', 1.5)
      .call(d3.drag()
        .on('start', dragstarted)
        .on('drag', dragged)
        .on('end', dragended) as any);

    const text = svg.append('g')
      .selectAll('text')
      .data(nodes)
      .join('text')
      .text(d => d.label)
      .attr('font-size', '10px')
      .attr('fill', '#d4d4d8')
      .attr('text-anchor', 'middle')
      .attr('dy', d => d.group === 1 ? 40 : 25)
      .attr('font-family', 'monospace');

    simulation.nodes(nodes).on('tick', () => {
      link
        .attr('x1', d => (d.source as any).x)
        .attr('y1', d => (d.source as any).y)
        .attr('x2', d => (d.target as any).x)
        .attr('y2', d => (d.target as any).y);

      node
        .attr('cx', d => d.x!)
        .attr('cy', d => d.y!);

      text
        .attr('x', d => d.x!)
        .attr('y', d => d.y!);
    });

    simulation.force('link', d3.forceLink(links).id((d: any) => d.id).distance(100));

    function dragstarted(event: any, d: any) {
      if (!event.active) simulation.alphaTarget(0.3).restart();
      d.fx = d.x;
      d.fy = d.y;
    }

    function dragged(event: any, d: any) {
      d.fx = event.x;
      d.fy = event.y;
    }

    function dragended(event: any, d: any) {
      if (!event.active) simulation.alphaTarget(0);
      d.fx = null;
      d.fy = null;
    }

    return () => {
      simulation.stop();
    };
  }, [deltaLogs]);

  return (
    <div className="bg-zinc-950 border border-zinc-800 rounded-xl overflow-hidden flex flex-col w-full">
      <div className="p-3 border-b border-zinc-900 flex items-center justify-between">
         <h4 className="text-[10px] uppercase font-mono text-emerald-400">Hive Diagnostics / Delta Flow</h4>
         <div className="text-[9px] font-mono text-zinc-500">Live memory chunks visualizing Delta Tracking Protocol</div>
      </div>
      <div className="relative w-full h-[400px] overflow-hidden" ref={containerRef}>
        <svg ref={svgRef} className="w-full h-full"></svg>
        <style>{`
          @keyframes dash {
            to {
              stroke-dashoffset: -1000;
            }
          }
        `}</style>
      </div>
    </div>
  );
}
