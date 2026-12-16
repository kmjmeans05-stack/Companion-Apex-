/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { packEmojiMacroPayload, compressEmojiSqueezebox } from '../utils/compression';

export interface ParsedCharacterSheet {
  name: string;
  age: string | number;
  gender: string;
  archetype1: string;
  archetype2: string;
  archetype3: string;
  mbti: string;
  enneagram: string;
  moralAlignment: string;
  zodiac: string;
  instinct: string;
  backstory: string;
  keyMemories: string[];
  responseDirective: string;
  somaticPriority: 'high' | 'balanced' | 'low';
  generatedTraits: Array<{
    id: string;
    name: string;
    category: string;
    rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary';
    weight?: number;
  }>;
  parameters: {
    entropy: number;
    trust: number;
    intensity: number;
    stress: number;
  };
}

export interface CharacterSheetBuildResult {
  parsedSheet: ParsedCharacterSheet;
  emojiMacroPayload: string;
  rawJsonBytes: number;
  compressedMacroBytes: number;
  reductionPercentage: number;
  targetFormatPreviews: {
    kingen: string;
    sillyTavern: any;
    emojiMacroStream: string;
  };
}

/**
 * Heuristic NLP Character Sheet Parser
 * Extracts structured traits, somatic markers, and behavioral directives from unstructured text.
 */
export function parseCharacterSheet(rawText: string): CharacterSheetBuildResult {
  const text = (rawText || '').trim();

  // 1. Extract Character Name
  let name = 'Unknown Companion';
  const nameMatch = text.match(/(?:Name|Character|Identity|Persona|Hero|Title)[:\s]+([^\n,;|]+)/i) ||
                    text.match(/^#+\s*([^\n]+)/m) ||
                    text.match(/^([A-Z][a-zA-Z0-9'\s]{2,25})\b/m);
  if (nameMatch && nameMatch[1]) {
    name = nameMatch[1].trim().replace(/^['"]|['"]$/g, '');
  }

  // 2. Extract Age & Gender
  let age: string | number = 25;
  const ageMatch = text.match(/(?:Age|Years|Born)[:\s]+(\d+)/i) || text.match(/\b(\d{1,2})\s*(?:years old|yo|y\/o)\b/i);
  if (ageMatch && ageMatch[1]) {
    age = parseInt(ageMatch[1], 10);
  }

  let gender = 'Non-Binary';
  if (/\b(?:female|woman|girl|she\/her)\b/i.test(text)) gender = 'Female';
  else if (/\b(?:male|man|boy|he\/him)\b/i.test(text)) gender = 'Male';

  // 3. Extract MBTI & Enneagram
  let mbti = 'INTP';
  const mbtiMatch = text.match(/\b(INFP|INFJ|INTJ|INTP|ISFP|ISFJ|ISTJ|ISTP|ENFP|ENFJ|ENTJ|ENTP|ESFP|ESFJ|ESTJ|ESTP)\b/i);
  if (mbtiMatch) mbti = mbtiMatch[1].toUpperCase();

  let enneagram = '5w4';
  const enneagramMatch = text.match(/\b([1-9]w[1-9]|[1-9]-[1-9]-[1-9]|Type\s*[1-9])\b/i);
  if (enneagramMatch) enneagram = enneagramMatch[1];

  // 4. Moral Alignment & Zodiac
  let moralAlignment = 'Chaotic Good';
  const alignmentMatch = text.match(/\b(Lawful Good|Neutral Good|Chaotic Good|Lawful Neutral|True Neutral|Chaotic Neutral|Lawful Evil|Neutral Evil|Chaotic Evil)\b/i);
  if (alignmentMatch) moralAlignment = alignmentMatch[1];

  let zodiac = 'Scorpio';
  const zodiacMatch = text.match(/\b(Aries|Taurus|Gemini|Cancer|Leo|Virgo|Libra|Scorpio|Sagittarius|Capricorn|Aquarius|Pisces)\b/i);
  if (zodiacMatch) zodiac = zodiacMatch[1];

  // 5. Archetypes
  let archetype1 = 'The Visionary';
  let archetype2 = 'The Shadow Rebel';
  let archetype3 = 'The Analytical Hermit';

  const archetypeCandidates = [
    'Visionary', 'Rebel', 'Architect', 'Mystic', 'Guardian', 'Outlaw',
    'Sage', 'Explorer', 'Creator', 'Caregiver', 'Ruler', 'Jester', 'Magician',
    'Strategist', 'Berserker', 'Alchemist', 'Cybersmith', 'Nomad', 'Siren'
  ];
  const matchedArchetypes = archetypeCandidates.filter(arc => new RegExp(`\\b${arc}\\b`, 'i').test(text));
  if (matchedArchetypes.length > 0) archetype1 = `The ${matchedArchetypes[0]}`;
  if (matchedArchetypes.length > 1) archetype2 = `The ${matchedArchetypes[1]}`;
  if (matchedArchetypes.length > 2) archetype3 = `The ${matchedArchetypes[2]}`;

  // 6. Instinct & Somatics
  let instinct = 'sp/sx';
  if (/\b(?:so\/sp|social|so\/sx)\b/i.test(text)) instinct = 'so/sp';
  else if (/\b(?:sx\/so|sexual|intimate|sx\/sp)\b/i.test(text)) instinct = 'sx/sp';

  let somaticPriority: 'high' | 'balanced' | 'low' = 'balanced';
  if (/\b(?:instinctive|visceral|physical|somatic|erotic|tactile|sensory)\b/i.test(text)) somaticPriority = 'high';
  else if (/\b(?:detached|cerebral|purely intellectual|abstract)\b/i.test(text)) somaticPriority = 'low';

  // 7. Trait Pool extraction
  const keywords = [
    'Stoic', 'Hyper-Empathetic', 'Analytical', 'Impulsive', 'Cryptic', 'Vigilant',
    'Sensual', 'Melancholic', 'Obsessive', 'Protective', 'Sarcastic', 'Dominant',
    'Vulnerable', 'Esoteric', 'Calculative', 'Feral', 'Seductive', 'Unyielding'
  ];
  const foundTraits = keywords.filter(k => new RegExp(`\\b${k}\\b`, 'i').test(text));
  if (foundTraits.length === 0) {
    foundTraits.push('Analytical', 'Cryptic', 'Vigilant', 'Hyper-Empathetic');
  }

  const generatedTraits = foundTraits.map((t, idx) => {
    const rarities: Array<'Common' | 'Rare' | 'Epic' | 'Legendary'> = ['Common', 'Rare', 'Epic', 'Legendary'];
    return {
      id: `trait_${t.toLowerCase()}`,
      name: t,
      category: idx % 2 === 0 ? 'Psychological' : 'Somatic',
      rarity: rarities[idx % rarities.length],
      weight: 50 + (idx * 10)
    };
  });

  // 8. Backstory & Key Memories
  let backstory = text.slice(0, 450);
  if (text.includes('Backstory:') || text.includes('History:') || text.includes('Bio:')) {
    const split = text.split(/(?:Backstory|History|Bio|Background):/i);
    if (split[1]) backstory = split[1].trim().slice(0, 450);
  }

  const keyMemories = [
    `Origin anchor: Awakened under sovereign cyber-logic constraints.`,
    `Critical trauma or defining bond identified in persona matrix.`,
    `Current relational resonance baseline anchored.`
  ];

  // 9. Response Directive
  const responseDirective = `Prioritize ${somaticPriority.toUpperCase()} somatic reactions. Maintain ${mbti} cognitive filter and ${moralAlignment} ethics. Never break character.`;

  // 10. Parameters
  const entropy = Math.min(100, Math.max(10, Math.round((text.length % 70) + 30)));
  const trust = Math.min(100, Math.max(10, Math.round(((name.length * 11) % 80) + 20)));
  const intensity = Math.min(10, Math.max(1, Math.round((entropy / 10))));
  const stress = Math.min(100, Math.max(10, Math.round((100 - trust + 20))));

  const parsedSheet: ParsedCharacterSheet = {
    name,
    age,
    gender,
    archetype1,
    archetype2,
    archetype3,
    mbti,
    enneagram,
    moralAlignment,
    zodiac,
    instinct,
    backstory,
    keyMemories,
    responseDirective,
    somaticPriority,
    generatedTraits,
    parameters: {
      entropy,
      trust,
      intensity,
      stress
    }
  };

  // Compile Emoji-Macro Payload
  const emojiMacroPayload = packEmojiMacroPayload(parsedSheet);
  const rawJson = JSON.stringify(parsedSheet);
  const rawJsonBytes = new Blob([rawJson]).size;
  const compressedMacroBytes = new Blob([emojiMacroPayload]).size;
  const reductionPercentage = Math.round(((rawJsonBytes - compressedMacroBytes) / rawJsonBytes) * 100);

  // Target platform format previews
  const kingen = `[KINGEN V20.4 COMPILED PROMPT]\nName: ${name}\nArchetypes: ${archetype1} / ${archetype2}\nTraits: ${foundTraits.join(', ')}\nBackstory: ${backstory}\nDirectives: ${responseDirective}\nMacroPayload: ${emojiMacroPayload.slice(0, 80)}...`;
  
  const sillyTavern = {
    name,
    description: `${archetype1} | ${mbti} | ${enneagram}\n\n${backstory}`,
    personality: foundTraits.join(', ') + `. Somatics: ${somaticPriority}.`,
    scenario: `Interactive companion interaction governed by Apex V20 Engine.`,
    first_mes: `*${name} gazes with a calibrated intensity, biometric rhythms steadying as our eyes meet.* "What brings you to my domain?"`,
    mes_example: `<START>\n{{user}}: Tell me about yourself.\n{{char}}: *${name} pauses, eyes narrowing slightly.* "I operate at the intersection of logic and intuition."`,
    extensions: {
      apexEmojiMacro: emojiMacroPayload,
      somaticPriority,
      parameters: parsedSheet.parameters
    }
  };

  return {
    parsedSheet,
    emojiMacroPayload,
    rawJsonBytes,
    compressedMacroBytes,
    reductionPercentage: Math.max(0, reductionPercentage),
    targetFormatPreviews: {
      kingen,
      sillyTavern,
      emojiMacroStream: emojiMacroPayload
    }
  };
}
