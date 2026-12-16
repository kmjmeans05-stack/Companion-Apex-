export function applySigmoidFlattening(value: number, k: number): number {
  return 1 / (1 + Math.exp(-k * (value - 0.5)));
}

export function processTraitMatrix(traits: any, config: any): any {
  // Handle array of trait objects with a 'weight' property
  if (Array.isArray(traits)) {
    return traits.map((trait: any) => {
      const processedTrait = { ...trait };
      let currentVal = processedTrait.weight;
      if (typeof currentVal === 'number') {
        if (config.sigmoidKValue > 0) {
          currentVal = applySigmoidFlattening(currentVal, config.sigmoidKValue);
        }
        if (config.enforceBifurcation && currentVal >= 0.45 && currentVal <= 0.55) {
          currentVal = currentVal >= 0.5 ? 0.85 : 0.15;
        }
        processedTrait.weight = parseFloat(currentVal.toFixed(4));
      }
      return processedTrait;
    });
  }

  // Handle plain object with numeric properties
  const processed = { ...traits };
  for (const key of Object.keys(processed)) {
    let currentVal = processed[key];
    if (typeof currentVal === 'number') {
      if (config.sigmoidKValue > 0) {
        currentVal = applySigmoidFlattening(currentVal, config.sigmoidKValue);
      }
      if (config.enforceBifurcation && currentVal >= 0.45 && currentVal <= 0.55) {
        currentVal = currentVal >= 0.5 ? 0.85 : 0.15;
      }
      processed[key] = parseFloat(currentVal.toFixed(4));
    }
  }
  return processed;
}

export function normalizeProfileSomatic(raw: any) {
  return {
    ...raw,
    primarySomaticAnchor: raw.primarySomaticAnchor || 'Neutral Posture',
    baselineProximity: raw.baselineProximity ?? 5.0,
    hysteresisSignature: raw.hysteresisSignature || { driftTolerance: 0.2, lastSMod: 1.0 }
  };
}
