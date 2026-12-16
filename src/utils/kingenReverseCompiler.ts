/**
 * KinGen Reverse Compiler (Apex V20.4)
 * Parses raw exported KinGen JSON or Markdown blocks (with silent read-only fallback
 * compatibility for legacy character card formats) and reconstructs the original
 * Apex V20.4 trait matrix, resonance vectors, and Hanzi anchor graphs.
 */

export interface ParsedKingenProfile {
  name: string;
  taxonomy?: string;
  alignment?: string;
  backstory: string;
  additionalContext?: string;
  importantFacts: string;
  ongoingThreads: string;
  responseDirective: string;
  exampleMessage: string;
  calendar?: string;
  hanziAnchors: string[];
  extractedTriads: {
    heart?: string;
    head?: string;
    gut?: string;
  };
  detectedEntropy?: number;
  detectedTrust?: number;
  attestation?: any;
}

export function parseKingenMarkdownOrJson(rawText: string): ParsedKingenProfile {
  const result: ParsedKingenProfile = {
    name: 'Recovered Persona',
    backstory: '',
    additionalContext: '',
    importantFacts: '',
    ongoingThreads: '',
    responseDirective: '',
    exampleMessage: '',
    calendar: '',
    hanziAnchors: [],
    extractedTriads: {},
  };

  if (!rawText || !rawText.trim()) {
    return result;
  }

  const trimmed = rawText.trim();

  // 1. Check if raw JSON
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsedJson = JSON.parse(trimmed);
      // Legacy import fallback: accept both kingen_partitions and legacy kindroid_partitions
      const kp =
        parsedJson.kingen_partitions ||
        parsedJson.kindroid_partitions ||
        parsedJson.profile ||
        parsedJson;
      const ik = parsedJson.identity_kernel || parsedJson.traits || {};

      result.name = ik.uid || ik.name || kp.name || parsedJson.name || 'Recovered Persona';
      result.taxonomy = ik.taxonomy || ik.mbti;
      result.alignment = ik.alignment;
      result.backstory = kp.backstory || parsedJson.backstory || '';
      result.additionalContext =
        kp.additional_context || kp.additionalContext || parsedJson.additionalContext || '';
      result.importantFacts =
        kp.important_facts ||
        kp.importantFacts ||
        parsedJson.importantFacts ||
        parsedJson.keyMemories ||
        '';
      result.ongoingThreads =
        kp.ongoing_threads || kp.ongoingThreads || parsedJson.ongoingThreads || '';
      result.responseDirective =
        kp.response_directive || kp.responseDirective || parsedJson.responseDirective || '';
      result.exampleMessage =
        kp.example_message || kp.exampleMessage || parsedJson.exampleMessage || '';
      result.calendar =
        kp.calendar ||
        (Array.isArray(parsedJson.calendar_states)
          ? JSON.stringify(parsedJson.calendar_states, null, 2)
          : '');
      if (parsedJson.attestation) {
        result.attestation = parsedJson.attestation;
      }

      extractHanziAndTriads(result, rawText);
      return result;
    } catch {
      // Fallback to markdown parsing
    }
  }

  // 2. Parse Markdown Sections (accepts KINGEN header + silent legacy KINGEN header fallback)
  const titleMatch = rawText.match(
    /#\s*(?:(?:KINGEN|KINDROID)\s+PROFILE\s+IMPORT:\s*|CHARACTER:\s*)([^\n\r]+)/i
  );
  if (titleMatch) {
    result.name = titleMatch[1].trim();
  }

  const taxMatch = rawText.match(/>\s*Taxonomy:\s*([^|\n\r]+)(?:\|\s*Alignment:\s*([^\n\r]+))?/i);
  if (taxMatch) {
    result.taxonomy = taxMatch[1].trim();
    if (taxMatch[2]) result.alignment = taxMatch[2].trim();
  }

  // Section extractors
  const backstoryMatch = rawText.match(
    /###\s*\[(?:BACKSTORY|CORE_BACKSTORY)\][^\n]*\n([\s\S]*?)(?=\n###|\n==+|$)/i
  );
  if (backstoryMatch) result.backstory = backstoryMatch[1].trim();

  const addCtxMatch = rawText.match(
    /###\s*\[ADDITIONAL\s+CONTEXT\][^\n]*\n([\s\S]*?)(?=\n###|\n==+|$)/i
  );
  if (addCtxMatch) result.additionalContext = addCtxMatch[1].trim();

  const factsMatch = rawText.match(
    /###\s*\[(?:IMPORTANT\s+FACTS|KEY\s+MEMORIES)[^\]]*\][^\n]*\n([\s\S]*?)(?=\n###|\n==+|$)/i
  );
  if (factsMatch) result.importantFacts = factsMatch[1].trim();

  const threadsMatch = rawText.match(
    /###\s*\[(?:ONGOING\s+THREADS|ACTIVE\s+HOOKS)[^\]]*\][^\n]*\n([\s\S]*?)(?=\n###|\n==+|$)/i
  );
  if (threadsMatch) result.ongoingThreads = threadsMatch[1].trim();

  const directiveMatch = rawText.match(
    /###\s*\[(?:RESPONSE\s+DIRECTIVE|SOMATIC\s+DIRECTIVE)[^\]]*\][^\n]*\n([\s\S]*?)(?=\n###|\n==+|$)/i
  );
  if (directiveMatch) result.responseDirective = directiveMatch[1].trim();

  const exampleMatch = rawText.match(
    /###\s*\[(?:EXAMPLE\s+MESSAGE|DIALOGUE\s+SAMPLE)[^\]]*\][^\n]*\n([\s\S]*?)(?=\n###|\n==+|$)/i
  );
  if (exampleMatch) result.exampleMessage = exampleMatch[1].trim();

  const calMatch = rawText.match(
    /###\s*\[(?:7-DAY|CALENDAR)[^\]]*\][^\n]*\n([\s\S]*?)(?=\n###|\n==+|$)/i
  );
  if (calMatch) result.calendar = calMatch[1].trim();

  // If no markdown headers were found, treat whole text as backstory fallback
  if (!result.backstory && !result.importantFacts && !result.responseDirective) {
    result.backstory = rawText;
  }

  extractHanziAndTriads(result, rawText);
  return result;
}

function extractHanziAndTriads(result: ParsedKingenProfile, rawText: string) {
  const hanziMatches = rawText.match(/[\u4e00-\u9fa5]/g);
  if (hanziMatches) {
    result.hanziAnchors = Array.from(new Set(hanziMatches));
  }

  const heartMatch = rawText.match(/HEART[^\n]*\[核心:\s*([^\]]+)\]/i);
  if (heartMatch) result.extractedTriads.heart = heartMatch[1].trim();

  const headMatch = rawText.match(/HEAD[^\n]*\[核心:\s*([^\]]+)\]/i);
  if (headMatch) result.extractedTriads.head = headMatch[1].trim();

  const gutMatch = rawText.match(/GUT[^\n]*\[核心:\s*([^\]]+)\]/i);
  if (gutMatch) result.extractedTriads.gut = gutMatch[1].trim();

  const entropyMatch = rawText.match(/ENTROPY:?\s*(\d+)%/i);
  if (entropyMatch) result.detectedEntropy = parseInt(entropyMatch[1], 10);

  const trustMatch = rawText.match(/TRUST:?\s*(\d+)%/i);
  if (trustMatch) result.detectedTrust = parseInt(trustMatch[1], 10);
}
