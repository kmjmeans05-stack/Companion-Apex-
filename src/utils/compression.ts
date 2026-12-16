import { compressToBase64, decompressFromBase64 } from 'lz-string';
import { generateSeedFromString } from './rng';

/**
 * Apex V20.4 Emoji Macro Dictionary
 * Bi-directional mappings for ultra-dense payload serialization
 */
export const EMOJI_MACRO_MAP: Record<string, string> = {
  // Core Profile Keys
  name: '🏷️',
  backstory: '📜',
  keyMemories: '🧠',
  responseDirective: '🔮',
  additionalContext: '📂',
  somaticPriority: '🫀',
  interlockingState: '⚙️',
  kineticBiomarkers: '⚡',
  alFramework: '📐',
  trojanState: '🦠',
  generatedTraits: '💎',
  _version: '🏷️v',
  _squeezebox: '📦✨',

  // Archetype & Trait Keys
  archetype1: '👑',
  archetype2: '🎭',
  archetype3: '🛡️',
  mbti: '🧩',
  enneagram: '⭕',
  zodiac: '♈',
  moralAlignment: '⚖️',
  instinct: '🐾',
  gender: '⚧️',
  age: '⏳',

  // Simulation & Hysteresis Keys
  entropy: '🥀',
  trust: '🤝',
  intensity: '🔥',
  stress: '💥',
  battery: '🔋',
  arousal: '💓',
  cohesionStability: '🌐',
  activeTriad: '🔺',
  activeLayer: '🍔',
  worldState: '🌍',
  proximity: '📏',
  kineticVariance: '🌊',
  stabilityScore: '⚓',
  entropyNorm: '📊'
};

export const REVERSE_EMOJI_MACRO_MAP: Record<string, string> = Object.entries(EMOJI_MACRO_MAP).reduce(
  (acc, [k, v]) => ({ ...acc, [v]: k }),
  {} as Record<string, string>
);

/**
 * Emoji Squeezebox Compression Middleware
 * Transforms profile JSON objects into an ultra-compact emoji-macro packed format before DB/Sync storage.
 */
export const compressEmojiSqueezebox = (profile: any): any => {
  if (!profile || typeof profile !== 'object') return profile;

  try {
    const squeezed: Record<string, any> = {
      '📦✨': true,
      '🏷️v': profile._version || 1,
      '⏳ts': Date.now()
    };

    for (const [key, value] of Object.entries(profile)) {
      if (key === '_version' || key === '📦✨' || key === '⏳ts') continue;
      
      const macroKey = EMOJI_MACRO_MAP[key] || `🔹${key}`;
      
      if (Array.isArray(value)) {
        squeezed[macroKey] = value.map(item => {
          if (typeof item === 'object' && item !== null) {
            return compressEmojiSqueezebox(item);
          }
          return item;
        });
      } else if (typeof value === 'object' && value !== null) {
        squeezed[macroKey] = compressEmojiSqueezebox(value);
      } else {
        squeezed[macroKey] = value;
      }
    }

    return squeezed;
  } catch (e) {
    console.warn("Emoji Squeezebox compression failed, returning original profile:", e);
    return profile;
  }
};

/**
 * Emoji Squeezebox Decompression Middleware
 * Restores emoji-macro packed payloads to full Apex profile objects seamlessly.
 */
export const decompressEmojiSqueezebox = (payload: any): any => {
  if (!payload || typeof payload !== 'object') return payload;

  // If not squeezed with the emoji pattern, return as-is
  if (!payload['📦✨']) return payload;

  try {
    const restored: Record<string, any> = {};

    for (const [macroKey, value] of Object.entries(payload)) {
      if (macroKey === '📦✨' || macroKey === '⏳ts') continue;

      let originalKey: string;
      if (macroKey === '🏷️v') {
        originalKey = '_version';
      } else if (macroKey.startsWith('🔹')) {
        originalKey = macroKey.slice(1);
      } else {
        originalKey = REVERSE_EMOJI_MACRO_MAP[macroKey] || macroKey;
      }

      if (Array.isArray(value)) {
        restored[originalKey] = value.map(item => {
          if (typeof item === 'object' && item !== null) {
            return decompressEmojiSqueezebox(item);
          }
          return item;
        });
      } else if (typeof value === 'object' && value !== null) {
        restored[originalKey] = decompressEmojiSqueezebox(value);
      } else {
        restored[originalKey] = value;
      }
    }

    return restored;
  } catch (e) {
    console.warn("Emoji Squeezebox decompression failed, returning payload:", e);
    return payload;
  }
};

/**
 * Serializes parsed character sheet structure into ultra-compact, emoji-macro compressed payload string
 * suitable for 3rd party frontends (KinGen, SillyTavern, Agnaistic, etc.)
 */
export const packEmojiMacroPayload = (characterData: any): string => {
  const squeezed = compressEmojiSqueezebox(characterData);
  const minifiedJson = JSON.stringify(squeezed);
  const base64Part = compressToBase64(minifiedJson);
  const checksum = generateSeedFromString(minifiedJson).toString(16);
  return `[APEX_EMOJI_MACRO_V20_4]:🗜️${checksum}::${base64Part}`;
};

/**
 * Unpacks an emoji-macro compressed payload back to structured character JSON
 */
export const unpackEmojiMacroPayload = (macroString: string): any => {
  if (!macroString || typeof macroString !== 'string') return null;
  const match = macroString.match(/\[APEX_EMOJI_MACRO_V20_4\]:🗜️([0-9a-f]+)::(.+)/);
  if (!match) {
    try {
      return JSON.parse(macroString);
    } catch {
      return null;
    }
  }

  const [, checksum, base64Part] = match;
  const decompressed = decompressFromBase64(base64Part);
  if (!decompressed) return null;

  const expectedChecksum = generateSeedFromString(decompressed).toString(16);
  if (checksum !== expectedChecksum) {
    console.warn("Macro checksum verification mismatch:", { checksum, expectedChecksum });
  }

  const parsed = JSON.parse(decompressed);
  return decompressEmojiSqueezebox(parsed);
};

export const encodeState = (obj: any): string => {
  // Generate a deterministic hash checksum of the JSON payload
  const payloadStr = JSON.stringify(obj);
  const hashSeed = generateSeedFromString(payloadStr);
  
  // Attach the checksum to the outbound state wrapper
  const wrappedState = {
    _checksum: hashSeed.toString(16),
    data: obj
  };
  return compressToBase64(JSON.stringify(wrappedState));
};

export const decodeState = (str: string): any => {
  if (!str) return null;
  
  let decompressed;
  // Try decompressing base64 first
  decompressed = decompressFromBase64(str);
  
  if (decompressed) {
    try {
      const parsed = JSON.parse(decompressed);
      
      // If it's a new wrapped state with a checksum validation layer
      if (parsed && parsed._checksum && parsed.data) {
        const payloadStr = JSON.stringify(parsed.data);
        const expectedChecksum = generateSeedFromString(payloadStr).toString(16);
        
        if (parsed._checksum !== expectedChecksum) {
          console.warn("⚠️ Compression Drift Detected: Checksum mismatch. The profile data may be corrupted or altered outside the Apex Forge.");
        }
        return parsed.data;
      }
      
      // Fallback for older unwrapped states
      return parsed;
    } catch (e) {
      console.warn("Failed to parse decompressed state:", e);
    }
  }
  
  // Fallback to plain JSON parse for backward compatibility
  try {
    return JSON.parse(str);
  } catch (e) {
    console.warn("Failed to parse state fallback:", e);
    return null;
  }
};

