import React, { useRef, useEffect } from 'react';
import * as d3 from 'd3';
import { Trait } from '../data/traits';

interface TraitGraphProps {
  traits: Trait[];
  traitAnalysis?: any;
}

interface GraphNode extends Trait {
  radius: number;
  x?: number;
  y?: number;
  fx?: number | null;
  fy?: number | null;
}

export const TraitGraph: React.FC<TraitGraphProps> = ({ traits, traitAnalysis }) => {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current || traits.length === 0) return;

    const width = 800;
    const height = 600;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const getRadius = (trait: Trait) => {
      const baseR = (() => {
        switch (trait.rarity) {
          case 'Legendary': return 15;
          case 'Epic': return 12;
          case 'Rare': return 9;
          default: return 6;
        }
      })();
      if (trait.finalWeight !== undefined) {
        return baseR * (0.5 + Math.min(trait.finalWeight, 2));
      }
      return baseR;
    };

    const getColor = (rarity: string) => {
      switch (rarity) {
        case 'Legendary': return '#fde047'; // yellow-300
        case 'Epic': return '#c084fc'; // purple-400
        case 'Rare': return '#60a5fa'; // blue-400
        default: return '#9ca3af'; // gray-400
      }
    };

    const nodes: GraphNode[] = traits.map(t => ({ ...t, radius: getRadius(t as Trait) }));
    const links: any[] = [];

    // Visualize structural mathematical clustering (Hamming distance)
    for (let i = 0; i < traits.length; i++) {
       for (let j = i + 1; j < traits.length; j++) {
         let distance = 0;
         const t1 = traits[i];
         const t2 = traits[j];
         if (t1.category !== t2.category) distance += 0.3;
         if (t1.rarity !== t2.rarity) distance += 0.2;
         const e1 = Object.keys(t1.archetype_affinities?.enneagram || {}).join();
         const e2 = Object.keys(t2.archetype_affinities?.enneagram || {}).join();
         if (e1 !== e2) distance += 0.25;
         const m1 = Object.keys(t1.archetype_affinities?.mbti || {}).join();
         const m2 = Object.keys(t2.archetype_affinities?.mbti || {}).join();
         if (m1 !== m2) distance += 0.25;

         if (distance < 0.5) {
            links.push({
               source: t1.id,
               target: t2.id,
               type: 'cluster',
               strength: 1 - distance
            });
         }
       }
    }

    // Create links based on prerequisites and mutual exclusions
    traits.forEach(t => {
      if (t.prerequisites) {
        t.prerequisites.forEach(p => {
          if (traits.find(x => x.id === p)) {
            links.push({ source: t.id, target: p, type: 'prereq', desc: 'Prerequisite' });
          }
        });
      }
      if (t.mutuallyExclusive) {
        t.mutuallyExclusive.forEach(m => {
          if (traits.find(x => x.id === m)) {
            links.push({ source: t.id, target: m, type: 'exclusive', desc: 'Mutually Exclusive' });
          }
        });
      }
    });

    if (traitAnalysis) {
      traitAnalysis.synergies?.forEach((s: any) => {
        const t1 = traits.find((x: any) => x.name === s.trait1);
        const t2 = traits.find((x: any) => x.name === s.trait2);
        if (t1 && t2) {
          links.push({ source: t1.id, target: t2.id, type: 'synergy', desc: s.description });
        }
      });
      traitAnalysis.conflicts?.forEach((c: any) => {
        const t1 = traits.find((x: any) => x.name === c.trait1);
        const t2 = traits.find((x: any) => x.name === c.trait2);
        if (t1 && t2) {
          if (!links.some(l => l.type === 'exclusive' && ((l.source === t1.id && l.target === t2.id) || (l.source === t2.id && l.target === t1.id)))) {
            links.push({ source: t1.id, target: t2.id, type: 'conflict', desc: c.description });
          }
        }
      });
    }

    const simulation = d3.forceSimulation(nodes as any)
      .force("link", d3.forceLink(links).id((d: any) => d.id).distance(120))
      .force("charge", d3.forceManyBody().strength(-400))
      .force("center", d3.forceCenter(width / 2, height / 2));

    const g = svg.append("g");

    const defs = svg.append("defs");
    ['prereq', 'synergy', 'exclusive', 'conflict', 'cluster'].forEach(type => {
      defs.append("marker")
        .attr("id", `arrow-${type}`)
        .attr("viewBox", "0 -5 10 10")
        .attr("refX", 25)
        .attr("refY", 0)
        .attr("markerWidth", 6)
        .attr("markerHeight", 6)
        .attr("orient", "auto")
        .append("path")
        .attr("fill", type === 'synergy' ? '#10b981' : (type === 'exclusive' || type === 'conflict') ? '#ef4444' : type === 'cluster' ? '#a855f7' : '#3b82f6')
        .attr("d", "M0,-5L10,0L0,5");
    });

    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 4])
      .on("zoom", (event) => {
        g.attr("transform", event.transform);
      });

    svg.call(zoom);

    // Visible lines
    const link = g.append("g")
      .selectAll("line.visible")
      .data(links)
      .join("line")
      .attr("class", "visible")
      .attr("stroke", d => {
        if (d.type === 'exclusive' || d.type === 'conflict') return "#ef4444";
        if (d.type === 'synergy') return "#10b981"; // green
        if (d.type === 'cluster') return "#a855f7"; // purple for Mathematical Clustering
        return "#3b82f6"; // prereq
      })
      .attr("stroke-dasharray", d => {
        if (d.type === 'prereq') return "5,5";
        if (d.type === 'synergy') return "2,2";
        if (d.type === 'conflict') return "4,4";
        if (d.type === 'cluster') return "2,4";
        return "none";
      })
      .attr("stroke-width", d => (d.type === 'synergy' || d.type === 'conflict') ? 1.5 : d.type === 'cluster' ? (d.strength * 4) : 2)
      .attr("marker-end", d => (d.type === 'cluster') ? "" : `url(#arrow-${d.type})`)
      .style("opacity", d => d.type === 'cluster' ? d.strength * 0.8 : 0.6);

    // Invisible thick lines for easier tooltips
    const linkHitbox = g.append("g")
      .selectAll("line.hitbox")
      .data(links)
      .join("line")
      .attr("class", "hitbox")
      .attr("stroke", "transparent")
      .attr("stroke-width", 15)
      .style("cursor", "pointer");

    const dragstarted = (event: any) => {
      if (!event.active) simulation.alphaTarget(0.3).restart();
      event.subject.fx = event.subject.x;
      event.subject.fy = event.subject.y;
    };

    const dragged = (event: any) => {
      event.subject.fx = event.x;
      event.subject.fy = event.y;
    };

    const dragended = (event: any) => {
      if (!event.active) simulation.alphaTarget(0);
      event.subject.fx = null;
      event.subject.fy = null;
    };

    const node = g.append("g")
      .selectAll("circle")
      .data(nodes)
      .join("circle")
      .attr("r", d => d.radius)
      .attr("fill", d => getColor(d.rarity))
      .attr("stroke", "#1f2937")
      .attr("stroke-width", 2)
      .style("cursor", "pointer")
      .on("mouseover", (event, d: any) => {
        d3.select(event.currentTarget).attr("stroke", "#3b82f6").attr("stroke-width", 4);
        link.style("stroke-opacity", (l: any) => (l.source.id === d.id || l.target.id === d.id) ? 1 : 0.1);
      })
      .on("mouseout", () => {
        link.style("stroke-opacity", 0.6);
      })
      .call(d3.drag<SVGCircleElement, any>()
        .on("start", dragstarted)
        .on("drag", dragged)
        .on("end", dragended));

    const label = g.append("g")
      .selectAll("text")
      .data(nodes)
      .join("text")
      .text(d => d.name)
      .attr("font-size", 10)
      .attr("fill", "white")
      .attr("dx", 15)
      .attr("dy", 4)
      .style("pointer-events", "none");

    const tooltip = d3.select("body").append("div")
      .attr("class", "absolute hidden p-2 bg-zinc-900 border border-zinc-700 rounded text-xs text-white shadow-xl z-50 pointer-events-none");

    node.on("mousemove", (event, d: any) => {
      tooltip
        .style("left", (event.pageX + 10) + "px")
        .style("top", (event.pageY - 10) + "px")
        .classed("hidden", false)
        .html(`<div class="font-bold text-blue-400">${d.name}</div>
        <div class="text-zinc-400 italic mb-1">${d.rarity} | ${d.category}</div>
        <div class="max-w-xs mb-1">${d.description}</div> 
        ${d.weight ? `<div class="text-[10px] text-emerald-400 font-mono mb-1">Weight: ${d.weight}</div>` : ''}
        ${d.prerequisites ? `<div class="mt-1 text-blue-300">Requires: ${d.prerequisites.join(', ')}</div>` : ''} 
        ${d.mutuallyExclusive ? `<div class="mt-1 text-red-300">Excludes: ${d.mutuallyExclusive.join(', ')}</div>` : ''}`);
        }).on("mouseleave", (event) => {
      d3.select(event.currentTarget).attr("stroke", "#1f2937").attr("stroke-width", 2);
      tooltip.classed("hidden", true);
    });

    linkHitbox.on("mousemove", (event, d: any) => {
      tooltip
        .style("left", (event.pageX + 10) + "px")
        .style("top", (event.pageY - 10) + "px")
        .classed("hidden", false)
        .html(`<div class="font-bold ${d.type === 'synergy' ? 'text-emerald-400' : d.type === 'conflict' || d.type === 'exclusive' ? 'text-red-400' : 'text-blue-400'}">
        ${d.source.name} &harr; ${d.target.name}
        </div>
        <div class="text-zinc-300 mt-1 max-w-xs">${d.desc || d.type}</div>`);
      link.filter(l => l === d).attr("stroke-width", 4).style("opacity", 1);
    }).on("mouseleave", (event, d) => {
      tooltip.classed("hidden", true);
      link.filter(l => l === d)
        .attr("stroke-width", (l: any) => (l.type === 'synergy' || l.type === 'conflict') ? 1.5 : 2)
        .style("opacity", 0.6);
    });

    simulation.on("tick", () => {
      link
        .attr("x1", d => d.source.x)
        .attr("y1", d => d.source.y)
        .attr("x2", d => d.target.x)
        .attr("y2", d => d.target.y);

      linkHitbox
        .attr("x1", d => d.source.x)
        .attr("y1", d => d.source.y)
        .attr("x2", d => d.target.x)
        .attr("y2", d => d.target.y);

      node
        .attr("cx", d => d.x)
        .attr("cy", d => d.y);

      label
        .attr("x", d => d.x)
        .attr("y", d => d.y);
    });

    return () => {
      simulation.stop();
      d3.select("body").selectAll(".absolute.hidden.p-2.bg-zinc-900").remove();
    };
  }, [traits, traitAnalysis]);

  const bins = Array.from({ length: 10 }, () => 0);
  traits.forEach(t => {
    if (t.finalWeight !== undefined) {
      const binIndex = Math.min(9, Math.floor(t.finalWeight * 10));
      bins[binIndex]++;
    }
  });
  const maxBin = Math.max(1, ...bins);

  return (
    <div className="mt-8 p-6 bg-zinc-950 rounded-xl border border-zinc-800 overflow-x-auto selection:bg-emerald-500/30">
      <h2 className="text-xl font-bold text-zinc-100 mb-4 tracking-tight">Systematic Trait Interdependencies</h2>
      <div className="relative w-full overflow-hidden border border-zinc-800/50 bg-black rounded-lg">
        <svg ref={svgRef} width={800} height={600} className="w-full min-h-[400px]" />
      </div>

      {traits.some(t => t.finalWeight !== undefined) && (
        <div className="mt-6 border-t border-zinc-800/80 pt-6">
          <h3 className="text-sm font-semibold text-zinc-300 mb-4 tracking-tight">Sigmoid Weight Distribution (W_final_prime)</h3>
          <div className="flex items-end h-32 gap-1 border-b border-l border-zinc-800 p-2">
            {bins.map((count, i) => (
              <div key={i} className="flex-1 flex flex-col items-center justify-end group relative">
                <div
                  className="w-full bg-emerald-500/60 hover:bg-emerald-400 transition-all rounded-t"
                  style={{ height: `${(count / maxBin) * 100}%`, minHeight: count > 0 ? '4px' : '0' }}
                ></div>
                <div className="text-[10px] uppercase font-mono text-zinc-500 mt-2">
                  {(i * 0.1).toFixed(1)}
                </div>
                <div className="absolute hidden group-hover:block bottom-full mb-2 bg-black text-zinc-100 text-[10px] p-2 rounded border border-zinc-800 z-10 whitespace-nowrap shadow-xl font-mono">
                  {count} traits ({(i * 0.1).toFixed(1)} - {((i + 1) * 0.1).toFixed(1)})
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
