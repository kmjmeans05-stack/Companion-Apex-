export function evaluateEntropy(currentProfile: any, proposedProfile: any): { safe: boolean; entropyDelta: number } {
  const currentEntropy =
    currentProfile?.entropyMetrics?.entropyNorm ??
    currentProfile?.kineticBiomarkers?.entropyNorm ??
    0.5;
  const proposedEntropy =
    proposedProfile?.entropyMetrics?.entropyNorm ??
    proposedProfile?.kineticBiomarkers?.entropyNorm ??
    0.5;

  const entropyDelta = Number((proposedEntropy - currentEntropy).toFixed(4));

  // If the proposed entropy is excessively high (e.g., > 0.85) and it is a positive increase,
  // we consider it unsafe.
  const isSafe = !(proposedEntropy > 0.85 && entropyDelta > 0);

  return {
    safe: isSafe,
    entropyDelta
  };
}
