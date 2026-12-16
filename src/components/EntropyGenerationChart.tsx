import React, { useRef, useEffect } from 'react';
import * as d3 from 'd3';
import { useGeneratorStore } from '../store/generatorStore';

export const EntropyGenerationChart: React.FC = () => {
  const svgRef = useRef<SVGSVGElement>(null);
  const { generationHistory, options } = useGeneratorStore();

  useEffect(() => {
    if (!svgRef.current || generationHistory.length === 0) return;

    const width = 300;
    const height = 80;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    // nodes representing generations
    const nodes = generationHistory.map((gen, i) => {
      // Use true stored historical entropy at the point of compilation
      const entropy = gen.entropy ?? options.entropy ?? 60; 
      return {
        id: gen.id,
        val: entropy,
        radius: 4 + Math.random() * 3, // slightly vary radius
        timeIndex: i
      };
    });

    const links: any[] = [];
    for (let i = 0; i < nodes.length - 1; i++) {
        links.push({
            source: nodes[i].id,
            target: nodes[i + 1].id,
            strength: 1
        });
    }

    const simulation = d3.forceSimulation(nodes as any)
      .force("link", d3.forceLink(links).id((d: any) => d.id).distance(20))
      .force("charge", d3.forceManyBody().strength(-10))
      // Lay them out horizontally
      .force("x", d3.forceX((d: any) => (d.timeIndex / Math.max(1, nodes.length - 1)) * (width - 40) + 20).strength(1))
      .force("y", d3.forceY((d: any) => height/2 + (Math.sin(d.timeIndex) * 15)).strength(0.5));

    const g = svg.append("g");

    const link = g.append("g")
      .selectAll("line")
      .data(links)
      .join("line")
      .attr("stroke", "#f59e0b")
      .attr("stroke-dasharray", "2,2")
      .attr("stroke-width", 1.5)
      .style("opacity", 0.6);

    const node = g.append("g")
      .selectAll("circle")
      .data(nodes)
      .join("circle")
      .attr("r", d => d.radius)
      .attr("fill", d => d.val > 70 ? '#ef4444' : d.val > 40 ? '#f59e0b' : '#10b981')
      .attr("stroke", "#18181b")
      .attr("stroke-width", 1);

    simulation.on("tick", () => {
      link
        .attr("x1", (d: any) => d.source.x)
        .attr("y1", (d: any) => d.source.y)
        .attr("x2", (d: any) => d.target.x)
        .attr("y2", (d: any) => d.target.y);
      node
        .attr("cx", (d: any) => d.x)
        .attr("cy", (d: any) => d.y);
    });

    return () => {
      simulation.stop();
    };

  }, [generationHistory]);

  if (generationHistory.length === 0) {
    return (
        <div className="flex items-center justify-center h-full text-zinc-500 font-mono text-[9px] border border-dashed border-zinc-800 rounded bg-zinc-950/50">
            Awaiting generation cycles...
        </div>
    );
  }

  return (
    <div className="w-full h-full relative" title="Generation Frequency vs Entropy Drift (Force Layout)">
      <svg ref={svgRef} width="100%" height="100%" viewBox="0 0 300 80" preserveAspectRatio="xMidYMid meet" className="opacity-80" />
    </div>
  );
};
