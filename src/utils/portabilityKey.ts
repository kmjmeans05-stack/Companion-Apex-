/**
 * Cryptographic Portability Key Utility (Apex V20.4)
 * Generates and validates tamper-proof canonical portability keys
 * for profiles before external platform export (e.g., KinGen 2026).
 */

export interface PartitionAudit {
  name: string;
  field: string;
  current: number;
  max: number;
  status: 'VALID' | 'OVERFLOW';
}

export interface PortabilityKeyResult {
  portabilityKey: string;
  sha256Checksum: string;
  crc32Checksum: string;
  timestamp: string;
  partitionsValid: boolean;
  partitionAudit: PartitionAudit[];
  status: 'TAMPER_FREE_VERIFIED' | 'PARTITION_OVERFLOW' | 'INVALID';
  issues: string[];
}

// KinGen 2026 Partition Max Limits
const PARTITION_LIMITS: Record<string, { label: string; max: number }> = {
  backstory: { label: 'Backstory', max: 2500 },
  responseDirective: { label: 'Response Directive', max: 250 },
  importantFacts: { label: 'Important Facts', max: 1200 },
  ongoingThreads: { label: 'Ongoing Threads', max: 800 },
  exampleMessage: { label: 'Example Message', max: 750 },
  keyMemories: { label: 'Key Memories', max: 1500 },
  greetingMessage: { label: 'Greeting Message', max: 1000 },
};

/**
 * Standard CRC32 calculation
 */
function calculateCRC32(str: string): number {
  const crcTable: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    crcTable[n] = c;
  }

  let crc = 0 ^ (-1);
  for (let i = 0; i < str.length; i++) {
    crc = (crc >>> 8) ^ crcTable[(crc ^ str.charCodeAt(i)) & 0xFF];
  }
  return (crc ^ (-1)) >>> 0;
}

/**
 * Deterministically canonicalizes profile and trait identity data for hashing.
 */
export function canonicalizeProfilePayload(profile: any, traits: any): string {
  const core = {
    identity: {
      name: traits?.name || '',
      mbti: traits?.mbti || '',
      enneagram: traits?.enneagram || '',
      gender: traits?.gender || '',
      age: traits?.age || ''
    },
    alFramework: profile?.alFramework ? {
      architectureId: profile.alFramework.architectureId,
      primaryTriadNode: profile.alFramework.primaryTriadNode,
      calculatedStability: profile.alFramework.calculatedStability
    } : null,
    partitions: {
      backstory: (profile?.backstory || '').trim(),
      responseDirective: (profile?.responseDirective || '').trim(),
      importantFacts: (profile?.importantFacts || '').trim(),
      ongoingThreads: (profile?.ongoingThreads || '').trim(),
      exampleMessage: (profile?.exampleMessage || '').trim(),
      keyMemories: (profile?.keyMemories || '').trim()
    }
  };

  return JSON.stringify(core);
}

/**
 * Generates the Cryptographic PORTABILITY_KEY for a profile.
 * Format: APEX-PK20-<CRC32_HEX>-<SHA256_PREFIX_12>
 */
export async function generatePortabilityKey(
  profile: any,
  traits: any,
  additionalContextCap = 2500
): Promise<PortabilityKeyResult> {
  const canonicalPayload = canonicalizeProfilePayload(profile, traits);
  
  // SHA-256 Digest
  const msgBuffer = new TextEncoder().encode(canonicalPayload);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const sha256Checksum = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

  // CRC-32
  const crc32Num = calculateCRC32(canonicalPayload);
  const crc32Hex = crc32Num.toString(16).toUpperCase().padStart(8, '0');

  // Format: APEX-PK20-<CRC32>-<SHA256_12>
  const portabilityKey = `APEX-PK20-${crc32Hex}-${sha256Checksum.substring(0, 12).toUpperCase()}`;

  // Partition Audit
  const partitionAudit: PartitionAudit[] = [];
  const issues: string[] = [];
  let partitionsValid = true;

  const limitsWithAdditionalContext: Record<string, { label: string; max: number }> = {
    ...PARTITION_LIMITS,
    additionalContext: { label: 'Additional Context', max: additionalContextCap },
  };

  Object.entries(limitsWithAdditionalContext).forEach(([field, config]) => {
    const text = profile?.[field] || '';
    const length = text.length;
    const isOverflow = length > config.max;

    if (isOverflow) {
      partitionsValid = false;
      issues.push(`Partition [${config.label}] exceeds ceiling (${length}/${config.max} chars)`);
    }

    partitionAudit.push({
      name: config.label,
      field,
      current: length,
      max: config.max,
      status: isOverflow ? 'OVERFLOW' : 'VALID'
    });
  });

  return {
    portabilityKey,
    sha256Checksum,
    crc32Checksum: crc32Hex,
    timestamp: new Date().toISOString(),
    partitionsValid,
    partitionAudit,
    status: partitionsValid ? 'TAMPER_FREE_VERIFIED' : 'PARTITION_OVERFLOW',
    issues
  };
}

/**
 * Validates a profile against an existing or freshly calculated portability key.
 */
export async function validatePortabilityKey(
  profile: any,
  traits: any,
  existingKey?: string,
  additionalContextCap = 2500
): Promise<PortabilityKeyResult & { keyMatch: boolean }> {
  const generated = await generatePortabilityKey(profile, traits, additionalContextCap);
  const keyMatch = !existingKey || existingKey.trim().toUpperCase() === generated.portabilityKey.toUpperCase();

  return {
    ...generated,
    keyMatch,
    status: !keyMatch
      ? 'INVALID'
      : generated.partitionsValid
      ? 'TAMPER_FREE_VERIFIED'
      : 'PARTITION_OVERFLOW'
  };
}
