import promptRegistry from '../data/promptRegistry.json';

// Prompt Compression Utility
export function compressApexContext(fullContext: string, maxBudget: number, currentEstimatedTokens: number): string {
  if (currentEstimatedTokens <= maxBudget) {
    return fullContext;
  }

  console.log(`[S_MOD_DECAY_ROUTING] Triggers context compression. Current: ${currentEstimatedTokens}, Budget: ${maxBudget}`);

  let compressed = fullContext;

  // 1. Strip redundant historical logs
  compressed = compressed.replace(/### WORLD STATE HISTORY[^]*?###/g, '### WORLD STATE HISTORY\n[TRUNCATED_DUE_TO_BUDGET]\n###');
  
  // 2. Compress narrative filler
  compressed = compressed.replace(/The user stated previously that they experienced.*?\. /gi, '[REDACTED_FILLER] ');
  
  // 3. Flatten repetitive trait descriptions
  compressed = compressed.replace(/([A-Z][a-z]+ is characterized by[^]*?)(?=\n[A-Z]|$)/g, (match, p1) => {
    return p1.substring(0, 100) + '...[COMPRESSED]';
  });

  return compressed;
}

export const apexPromptTemplate = promptRegistry.apexPromptTemplate;
