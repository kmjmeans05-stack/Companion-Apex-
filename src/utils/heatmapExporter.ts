import { triggerBlobDownload } from './fileDownloader';

export interface HeatmapExportMetadata {
  bpm: number;
  thresholdBpm: number;
  hysteresisStrain: number;
  hysteresisReserve: number;
  breakdownRisk: number;
  triadNode: string;
  statusLabel: string;
  lookaheadTurns: number;
  contourBandwidth: number;
  chatIntensityPct: number;
  exportedAt?: string;
}

function buildExportTimestamp(): string {
  return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
}

export function buildExportableHeatmapSvg(
  svgElement: SVGSVGElement,
  metadata: HeatmapExportMetadata
): { svgString: string; width: number; height: number } {
  const viewBoxAttr = svgElement.getAttribute('viewBox') || '0 0 760 320';
  const parts = viewBoxAttr.trim().split(/\s+/).map(Number);
  const baseWidth = parts[2] || 760;
  const baseHeight = parts[3] || 320;
  const footerHeight = 42;
  const exportWidth = baseWidth;
  const exportHeight = baseHeight + footerHeight;

  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  clone.setAttribute('viewBox', `0 0 ${exportWidth} ${exportHeight}`);
  clone.setAttribute('width', String(exportWidth));
  clone.setAttribute('height', String(exportHeight));

  // Inline explicit typography & neutral background so offline viewers render identically
  const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bgRect.setAttribute('x', '0');
  bgRect.setAttribute('y', '0');
  bgRect.setAttribute('width', String(exportWidth));
  bgRect.setAttribute('height', String(exportHeight));
  bgRect.setAttribute('fill', '#09090b');
  clone.insertBefore(bgRect, clone.firstChild);

  const footerDivider = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  footerDivider.setAttribute('x1', '16');
  footerDivider.setAttribute('x2', String(exportWidth - 16));
  footerDivider.setAttribute('y1', String(baseHeight + 2));
  footerDivider.setAttribute('y2', String(baseHeight + 2));
  footerDivider.setAttribute('stroke', '#27272a');
  footerDivider.setAttribute('stroke-width', '1');
  clone.appendChild(footerDivider);

  const stamp = metadata.exportedAt || new Date().toISOString().slice(0, 19).replace('T', ' ');
  const footerLine1 = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  footerLine1.setAttribute('x', '16');
  footerLine1.setAttribute('y', String(baseHeight + 19));
  footerLine1.setAttribute('fill', '#e4e4e7');
  footerLine1.setAttribute('font-size', '10');
  footerLine1.setAttribute('font-family', 'JetBrains Mono, ui-monospace, SFMono-Regular, monospace');
  footerLine1.textContent = `APEX BIOMETRIC RUN · STATUS: ${metadata.statusLabel} · TRIAD: ${metadata.triadNode} · RISK: ${metadata.breakdownRisk}% · HORIZON: +${metadata.lookaheadTurns}T (σ=${metadata.contourBandwidth})`;
  clone.appendChild(footerLine1);

  const footerLine2 = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  footerLine2.setAttribute('x', '16');
  footerLine2.setAttribute('y', String(baseHeight + 34));
  footerLine2.setAttribute('fill', '#a1a1aa');
  footerLine2.setAttribute('font-size', '9.5');
  footerLine2.setAttribute('font-family', 'JetBrains Mono, ui-monospace, SFMono-Regular, monospace');
  footerLine2.textContent = `PULSE: ${metadata.bpm} BPM (THRESH ${metadata.thresholdBpm}) · CHAT INTENSITY: ${metadata.chatIntensityPct}% · HYSTERESIS STRAIN: ${metadata.hysteresisStrain}% (RESERVE ${metadata.hysteresisReserve}%) · ${stamp} UTC`;
  clone.appendChild(footerLine2);

  const serializer = new XMLSerializer();
  const svgString = `<?xml version="1.0" encoding="UTF-8"?>\n${serializer.serializeToString(clone)}`;

  return { svgString, width: exportWidth, height: exportHeight };
}

export function exportStressHeatmapSvg(
  svgElement: SVGSVGElement,
  metadata: HeatmapExportMetadata
): string {
  const { svgString } = buildExportableHeatmapSvg(svgElement, metadata);
  const filename = `apex-stress-heatmap-${buildExportTimestamp()}.svg`;
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  triggerBlobDownload(blob, filename);
  return filename;
}

async function decodeSvgToImage(svgString: string): Promise<HTMLImageElement> {
  const dataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Data URI SVG decode failed'));
      image.src = dataUri;
    });
  } catch {
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);
    try {
      return await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Failed to decode serialized SVG for PNG export.'));
        image.src = svgUrl;
      });
    } finally {
      URL.revokeObjectURL(svgUrl);
    }
  }
}

export async function exportStressHeatmapPng(
  svgElement: SVGSVGElement,
  metadata: HeatmapExportMetadata,
  scaleFactor = 3
): Promise<string> {
  const { svgString, width, height } = buildExportableHeatmapSvg(svgElement, metadata);
  const img = await decodeSvgToImage(svgString);

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scaleFactor);
  canvas.height = Math.round(height * scaleFactor);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable for PNG rasterization.');
  }

  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const pngBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Canvas toBlob returned null.'));
      },
      'image/png',
      1.0
    );
  });

  const filename = `apex-stress-heatmap-${buildExportTimestamp()}.png`;
  triggerBlobDownload(pngBlob, filename);
  return filename;
}
