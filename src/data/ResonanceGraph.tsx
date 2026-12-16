import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Trait } from '../data/traits';
import { analyzeResonance } from '../services/gemini';
import { useGeneratorStore } from '../store/generatorStore';
import { Loader2 } from 'lucide-react';

interface ResonanceGraphProps {
  traits: Trait[];
  journalString?: string;
}

interface Node extends d3.SimulationNodeDatum {
  id: string;
  group: 'trait' | 'memory';
  label: string;
  radius: number;
}

interface Link extends d3.SimulationLinkDatum<Node> {
  source: string | Node;
  target: string | Node;
  value: number;
  type: 'synergy' | 'conflict';
}

export const ResonanceGraph: React.FC<ResonanceGraphProps> = ({ traits, journalString }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [graphData, setGraphData] = useState<{ nodes: Node[], links: Link[] } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const options = useGeneratorStore(state => state.options);

  useEffect(() => {
    const fetchResonance = async () => {
      if (!traits || traits.length === 0 || !journalString) return;
      
      setIsLoading(true);
      setError(null);
      try {
        let result;
        if (options.isLocalMode) {
          const { analyzeResonanceLocal } = await import('../services/apexLocalEngine');
          await new Promise(resolve => setTimeout(resolve, 300));
          result = analyzeResonanceLocal(traits, journalString);
        } else {
          result = await analyzeResonance(traits, journalString);
        }
        
        // Add radius to nodes
        const nodesWithRadius = result.nodes.map((n: any) => ({
          ...n,
          radius: n.group === 'trait' ? 20 : 15
        }));
        
        setGraphData({
          nodes: nodesWithRadius,
          links: result.links
        });
      } catch (err: any) {
        console.error("Failed to fetch resonance data:", err);
        setError(err.message || "Failed to analyze resonance.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchResonance();
  }, [traits, journalString]);

  useEffect(() => {
    if (!svgRef.current || !graphData || graphData.nodes.length === 0) return;

    const width = 600;
    const height = 400;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    // Deep copy nodes and links to avoid mutating state directly, and filter out invalid links
    const nodeIds = new Set(graphData.nodes.map(n => n.id));
    const nodes = graphData.nodes.map(d => ({ ...d }));
    const links = graphData.links
      .filter((l: any) => {
        const sourceId = typeof l.source === 'object' ? (l.source as any).id : l.source;
        const targetId = typeof l.target === 'object' ? (l.target as any).id : l.target;
        return nodeIds.has(sourceId) && nodeIds.has(targetId);
      })
      .map(d => ({ ...d }));

    const simulation = d3.forceSimulation<Node>(nodes)
      .force('link', d3.forceLink<Node, Link>(links).id(d => d.id).distance(100))
      .force('charge', d3.forceManyBody().strength(-200))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collide', d3.forceCollide().radius(d => (d as Node).radius + 5));

    const link = svg.append('g')
      .attr('stroke-opacity', 0.6)
      .selectAll('line')
      .data(links)
      .join('line')
      .attr('stroke-width', d => Math.sqrt(d.value))
      .attr('stroke', d => d.type === 'synergy' ? '#10b981' : '#ef4444'); // Green for synergy, Red for conflict

    const node = svg.append('g')
      .attr('stroke', '#18181b')
      .attr('stroke-width', 1.5)
      .selectAll('circle')
      .data(nodes)
      .join('circle')
      .attr('r', d => d.radius)
      .attr('fill', d => d.group === 'trait' ? '#3b82f6' : '#8b5cf6') // Blue for trait, Purple for memory
      .call(drag(simulation));

    node.append('title')
      .text(d => d.label);

    const labels = svg.append('g')
      .selectAll('text')
      .data(nodes)
      .join('text')
      .attr('dy', 4)
      .attr('dx', d => d.radius + 4)
      .text(d => d.label)
      .attr('font-size', '10px')
      .attr('fill', '#a1a1aa');

    simulation.on('tick', () => {
      link
        .attr('x1', d => (d.source as Node).x!)
        .attr('y1', d => (d.source as Node).y!)
        .attr('x2', d => (d.target as Node).x!)
        .attr('y2', d => (d.target as Node).y!);

      node
        .attr('cx', d => d.x!)
        .attr('cy', d => d.y!);
        
      labels
        .attr('x', d => d.x!)
        .attr('y', d => d.y!);
    });

    function drag(simulation: d3.Simulation<Node, undefined>) {
      function dragstarted(event: any) {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        event.subject.fx = event.subject.x;
        event.subject.fy = event.subject.y;
      }

      function dragged(event: any) {
        event.subject.fx = event.x;
        event.subject.fy = event.y;
      }

      function dragended(event: any) {
        if (!event.active) simulation.alphaTarget(0);
        event.subject.fx = null;
        event.subject.fy = null;
      }

      return d3.drag<SVGCircleElement, Node>()
        .on('start', dragstarted)
        .on('drag', dragged)
        .on('end', dragended);
    }

    return () => {
      simulation.stop();
    };
  }, [graphData]);

  if (traits.length === 0 || !journalString) {
    return null;
  }

  return (
    <div className="w-full overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900/50 text-zinc-100 shadow-sm mt-8">
      <div className="p-4 border-b border-zinc-800">
        <h3 className="text-lg font-semibold text-emerald-400">Character-Memory Resonance</h3>
        <p className="text-sm text-zinc-400">
          Force-directed graph showing synergies (green) and conflicts (red) between core traits and active memories.
        </p>
      </div>
      <div className="p-4 flex justify-center overflow-x-auto bg-zinc-950 min-h-[400px] items-center">
        {isLoading ? (
          <div className="flex flex-col items-center gap-3 text-zinc-500">
            <Loader2 className="animate-spin" size={24} />
            <span className="text-sm">Analyzing resonance patterns...</span>
          </div>
        ) : error ? (
          <div className="text-red-400 text-sm">{error}</div>
        ) : graphData ? (
          <svg ref={svgRef} width={600} height={400} className="max-w-full" />
        ) : null}
      </div>
    </div>
  );
};
