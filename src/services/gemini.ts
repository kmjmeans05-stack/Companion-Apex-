const isBrowser = typeof window !== 'undefined';

async function callProxy(functionName: string, args: any[]) {
  const startTime = Date.now();
  let response: Response;
  try {
    response = await fetch(`/api/gemini/${functionName}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(args)
    });
  } catch (netErr: any) {
    throw new Error(`Network connection to /api/gemini/${functionName} failed: ${netErr.message}`);
  }
  
  let responseText = '';
  try {
    responseText = await response.text();
    const latency = Date.now() - startTime;
    const estimatedTokens = Math.round((JSON.stringify(args).length + (responseText ? responseText.length : 0)) / 4);
    
    if (isBrowser) {
      import('../store/generatorStore').then(({ useGeneratorStore }) => {
        useGeneratorStore.getState().updateApiStats(latency, estimatedTokens);
      }).catch(() => {});
    }

    if (!response.ok) {
      let cleanMessage = `Request to ${functionName} failed with status ${response.status}.`;
      try {
        const errorBody = JSON.parse(responseText);
        if (errorBody && errorBody.error) {
          cleanMessage = errorBody.error;
        }
      } catch (jsonErr) {
        if (responseText.includes('<!doctype') || responseText.includes('<html')) {
          cleanMessage = `Server returned an HTML error page (Status ${response.status}). Please verify that the endpoint is reachable.`;
        } else if (responseText) {
          cleanMessage = responseText.substring(0, 120);
        }
      }
      throw new Error(cleanMessage);
    }

    // Response is OK
    if (!responseText || !responseText.trim()) {
      return null;
    }

    return JSON.parse(responseText);
  } catch (e: any) {
    if (e.message && !e.message.startsWith('Failed to parse response')) {
      throw e;
    }
    throw new Error(`Failed to parse response from ${functionName} (Status ${response.status}): ${e.message}`);
  }
}

/**
 * Route handler to dispatch calls to the server-side proxy when running in the browser.
 * This ensures that sensitive Tier 3 API keys remain secure on the server.
 */
async function route(functionName: string, args: any[]) {
  if (isBrowser) {
    return callProxy(functionName, args);
  } else {
    const geminiLogic = await import('./geminiLogic.js');
    return (geminiLogic as any)[functionName](...args);
  }
}

export const generateRandomTraits = (...args: any[]) => route('generateRandomTraits', args);

export const fetchKingenTips = async (...args: any[]) => {
  if (isBrowser) {
    const { LocalCacheService } = await import('./localCacheService');
    const [useGoogleSearch, , traitsToSynthesize] = args;
    if (!useGoogleSearch && !traitsToSynthesize) {
      return LocalCacheService.getOrCompute('system_instruction', { type: 'kingen_tips' }, () => route('fetchKingenTips', args), 400);
    }
  }
  return route('fetchKingenTips', args);
};

export const generateSqueezeboxPreview = (...args: any[]) => route('generateSqueezeboxPreview', args);
export const executeAPEXGeneration = (...args: any[]) => route('executeAPEXGeneration', args);
export const enhanceProfile = (...args: any[]) => route('enhanceProfile', args);

export const analyzeTraits = async (...args: any[]) => {
  if (isBrowser) {
    const { LocalCacheService } = await import('./localCacheService');
    return LocalCacheService.getOrCompute('trait_interaction', { fn: 'analyzeTraits', payload: args }, () => route('analyzeTraits', args), 350);
  }
  return route('analyzeTraits', args);
};

export const analyzeTraitInteractions = async (...args: any[]) => {
  if (isBrowser) {
    const { LocalCacheService } = await import('./localCacheService');
    return LocalCacheService.getOrCompute('trait_interaction', { fn: 'analyzeTraitInteractions', payload: args }, () => route('analyzeTraitInteractions', args), 500);
  }
  return route('analyzeTraitInteractions', args);
};

export const analyzeResonance = async (...args: any[]) => {
  if (isBrowser) {
    const { LocalCacheService } = await import('./localCacheService');
    return LocalCacheService.getOrCompute('resonance', { fn: 'analyzeResonance', payload: args }, () => route('analyzeResonance', args), 300);
  }
  return route('analyzeResonance', args);
};

export const chatWithBot = (...args: any[]) => route('chatWithBot', args);
export const simulateCharacterResponse = (...args: any[]) => route('simulateCharacterResponse', args);
export const generateScenario = (...args: any[]) => route('generateScenario', args);

export const analyzeArchetypeCohesion = async (...args: any[]) => {
  if (isBrowser) {
    const { LocalCacheService } = await import('./localCacheService');
    return LocalCacheService.getOrCompute('cohesion', { fn: 'analyzeArchetypeCohesion', payload: args }, () => route('analyzeArchetypeCohesion', args), 350);
  }
  return route('analyzeArchetypeCohesion', args);
};

export async function testConnectivity(apiKey?: string) { return route('testConnectivity', [apiKey]); }
