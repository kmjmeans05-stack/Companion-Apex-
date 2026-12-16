/**
 * Localized Syntax Validator & Component Isolation Protocol Inspector
 * Pure, synchronous regex-schema validator that audits incoming prompt structures,
 * conditional rules, and generative payloads before mechanical execution.
 */

import { SchemaAuditService } from './schemaAuditService';
import { canonicalStringify } from './invariantVerifier';

export interface SyntaxValidationReport {
  isValid: boolean;
  errors: string[];
  sanitized: string;
  matchedOperators: string[];
}

export interface IsolationPayloadDigest {
  digestCrc32: string;
  fieldCount: number;
  totalChars: number;
  containsExecutableBlocks: boolean;
  detectedBlocks: string[];
  previewFields: Array<{ key: string; length: number; snippet: string }>;
}

const FORBIDDEN_INJECTION_PATTERNS: Array<{ regex: RegExp; reason: string }> = [
  { regex: /<\s*script\b/i, reason: 'Executable <script> tag injection rejected.' },
  { regex: /javascript\s*:/i, reason: 'Inline javascript: protocol URI rejected.' },
  { regex: /\bon(?:error|load|click|mouseover)\s*=/i, reason: 'Inline DOM event handler attribute rejected.' },
  { regex: /\beval\s*\(/i, reason: 'Dynamic eval() invocation rejected by mechanical parameters.' },
  { regex: /\bFunction\s*\(/, reason: 'Dynamic Function() constructor rejected.' },
  { regex: /[\x00-\x08\x0B\x0C\x0E-\x1F]/, reason: 'Non-printable binary control characters rejected.' },
];

const MECHANICAL_OPERATOR_REGEX = /(?:>>|->|>=|<=|==|!=|\bIF\b|\bTHEN\b|![A-Za-z_]+|\[[A-Z0-9_:|=. -]+\])/g;
const CONDITIONAL_LINE_REGEX = /^(?:IF\s+.+\s+THEN\s+.+|![A-Za-z0-9_[\]🔴🟢⚡]+\s*(?:>|<|>=|<=|==)\s*[-0-9.]+\s*>>\s*.+)$/i;

function checkBalancedDelimiters(input: string): string | null {
  const stack: string[] = [];
  const pairs: Record<string, string> = { ']': '[', '}': '{', ')': '(' };
  let inQuotes = false;
  let quoteChar = '';

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const prev = i > 0 ? input[i - 1] : '';
    if ((ch === '"' || ch === "'") && prev !== '\\') {
      if (!inQuotes) {
        inQuotes = true;
        quoteChar = ch;
      } else if (quoteChar === ch) {
        inQuotes = false;
        quoteChar = '';
      }
      continue;
    }
    if (inQuotes) continue;

    if (ch === '[' || ch === '{' || ch === '(') {
      stack.push(ch);
    } else if (ch === ']' || ch === '}' || ch === ')') {
      const expected = pairs[ch];
      const top = stack.pop();
      if (top !== expected) {
        return `Unbalanced structural delimiter '${ch}' at position ${i + 1}.`;
      }
    }
  }

  if (stack.length > 0) {
    return `Unclosed structural delimiter '${stack[stack.length - 1]}' detected.`;
  }
  return null;
}

export class SyntaxValidator {
  /**
   * Validates incoming user/architect prompt structures or custom rule blocks
   * against strict mechanical regex parameters before processing.
   */
  static validatePromptStructure(
    rawInput: string,
    mode: 'prompt' | 'rules' | 'conditional' = 'prompt',
    maxChars = 12000
  ): SyntaxValidationReport {
    const errors: string[] = [];
    const input = typeof rawInput === 'string' ? rawInput : '';

    if (mode === 'prompt' && input.trim().length === 0) {
      return {
        isValid: false,
        errors: ['Empty prompt payload rejected.'],
        sanitized: '',
        matchedOperators: [],
      };
    }

    if (input.length > maxChars) {
      errors.push(`Input length (${input.length} chars) exceeds mechanical ceiling (${maxChars} chars).`);
    }

    for (const rule of FORBIDDEN_INJECTION_PATTERNS) {
      if (rule.regex.test(input)) {
        errors.push(rule.reason);
      }
    }

    if (mode === 'rules' || mode === 'conditional') {
      const delimiterErr = checkBalancedDelimiters(input);
      if (delimiterErr) {
        errors.push(delimiterErr);
      }
    } else {
      // For conversational/simulation prompts, enforce balanced explicit [COMMAND: ...] or [LOGIC: ...] macros if used
      const macroMatches = input.match(/\[[A-Z_]+:[^\]]*$/gm);
      if (macroMatches && macroMatches.length > 0) {
        errors.push('Malformed unclosed [MACRO:...] directive bracket in prompt.');
      }
    }

    if (mode === 'conditional' && input.trim().length > 0) {
      const lines = input
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      for (const line of lines) {
        if (!CONDITIONAL_LINE_REGEX.test(line)) {
          errors.push(
            `Line violates conditional grammar ("IF <cond> THEN <action>" or "!Trigger > N >> Action"): "${line.slice(0, 48)}"`
          );
          break;
        }
      }
    }

    const matchedOperators = Array.from(new Set(input.match(MECHANICAL_OPERATOR_REGEX) || []));
    const sanitized = input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').trim();

    return {
      isValid: errors.length === 0,
      errors,
      sanitized,
      matchedOperators,
    };
  }

  /**
   * Component Isolation Protocol:
   * Inspects generative AI responses (profile JSON or fenced code/JSON blocks)
   * and builds an explicit human-auditable serialization summary before state commitment.
   */
  static inspectPayloadForIsolation(payload: any): IsolationPayloadDigest {
    if (!payload || typeof payload !== 'object') {
      const str = typeof payload === 'string' ? payload : String(payload ?? '');
      const fencedMatches = str.match(/```(?:json|tsx|ts|javascript|js)?[\s\S]*?```/gi) || [];
      return {
        digestCrc32: SchemaAuditService.generateCRC32(str).toString(16).toUpperCase().padStart(8, '0'),
        fieldCount: 0,
        totalChars: str.length,
        containsExecutableBlocks: fencedMatches.length > 0,
        detectedBlocks: fencedMatches.map((m) => m.slice(0, 120)),
        previewFields: [{ key: 'rawText', length: str.length, snippet: str.slice(0, 140) }],
      };
    }

    const canonical = canonicalStringify(payload);
    const digestCrc32 = SchemaAuditService.generateCRC32(canonical).toString(16).toUpperCase().padStart(8, '0');
    const keys = Object.keys(payload);
    let totalChars = 0;
    const detectedBlocks: string[] = [];
    const previewFields: Array<{ key: string; length: number; snippet: string }> = [];

    for (const key of keys) {
      const val = payload[key];
      const serialized = typeof val === 'string' ? val : JSON.stringify(val ?? '');
      totalChars += serialized.length;
      if (/\[(?:ONTOLOGY|LOGIC|CLOSED_LOOP|ENCODED_)/i.test(serialized) || /```/.test(serialized)) {
        detectedBlocks.push(key);
      }
      if (typeof val === 'string' && val.length > 0) {
        previewFields.push({
          key,
          length: val.length,
          snippet: val.slice(0, 120).replace(/\s+/g, ' '),
        });
      }
    }

    return {
      digestCrc32,
      fieldCount: keys.length,
      totalChars,
      containsExecutableBlocks: detectedBlocks.length > 0,
      detectedBlocks,
      previewFields: previewFields.slice(0, 6),
    };
  }

  /**
   * Extracts a candidate profile JSON block from a generative chat message if present,
   * so it can be held in the Component Isolation Protocol serialization gate.
   */
  static extractIsolatedJsonBlock(markdownText: string): Record<string, any> | null {
    if (!markdownText || typeof markdownText !== 'string') return null;
    const match = markdownText.match(/```json\s*([\s\S]*?)```/i);
    if (!match || !match[1]) return null;
    try {
      const parsed = JSON.parse(match[1].trim());
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  }
}
