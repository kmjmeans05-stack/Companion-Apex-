#!/usr/bin/env node
/**
 * KinGen Case-Preserving Migration & Refactoring CLI
 *
 * Scans frontend components, Zustand stores, utilities, backend services, and metadata
 * to replace legacy "Kindroid" / "kinroid" branding and identifiers with "KinGen" / "kingen"
 * while preserving:
 *  1. Runtime localStorage / IndexedDB storage keys (`apex-*`, `apex_*`)
 *  2. Legacy card import compatibility fallbacks (`kindroid_partitions`, `kindroid_export`,
 *     `(?:KINGEN|KINDROID)\s+PROFILE\s+IMPORT:`)
 *  3. `metadata.json` immutable `"name"` identifier
 *
 * Usage:
 *   node scripts/refactor-kingen.mjs            # Dry-run report (no files modified)
 *   node scripts/refactor-kingen.mjs --dry-run  # Dry-run report
 *   node scripts/refactor-kingen.mjs --apply    # Write case-preserving replacements in-place
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const args = new Set(process.argv.slice(2));
const isApply = args.has('--apply');
const isCheck = args.has('--check');

const SCAN_TARGETS = ['src', 'server.ts', 'index.html', 'metadata.json', 'README.md'];
const ALLOWED_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.mjs', '.json', '.html', '.md']);
const IGNORED_DIRS = new Set(['node_modules', 'dist', '.git', '.aistudio', 'scripts']);

/**
 * Protects runtime localStorage/IndexedDB persistence keys and explicit legacy
 * import compatibility fallback lines from accidental rewriting.
 */
function isProtectedCompatibilityLine(relPath, line) {
  const normalizedPath = relPath.replace(/\\/g, '/');

  // Protect metadata.json immutable app "name" property
  if (normalizedPath === 'metadata.json' && /^\s*"name"\s*:/.test(line)) {
    return true;
  }

  // Protect runtime storage keys if any line defines localStorage / IndexedDB key literals
  if (/(?:localStorage|idb-keyval|STORAGE_KEY|name:\s*['"]apex-)/.test(line) && !/kindroid/i.test(line)) {
    return true;
  }

  // Protect explicit backwards-compatible card import parser lines
  if (
    normalizedPath === 'src/utils/kingenReverseCompiler.ts' &&
    (/kindroid_partitions/.test(line) || /\(\?:KINGEN\|KINDROID\)/.test(line))
  ) {
    return true;
  }

  if (
    normalizedPath === 'src/services/schemaMigration.ts' &&
    (/kindroid_export/.test(line) || /kindroid_partitions/.test(line))
  ) {
    return true;
  }

  if (
    normalizedPath === 'src/components/Generator.tsx' &&
    /['"]kindroid_partitions['"]\s+in\s+state/.test(line)
  ) {
    return true;
  }

  return false;
}

/**
 * Applies the strict case-preserving substitution matrix to a single line.
 */
function transformLineCasePreserving(line) {
  let count = 0;
  let out = line;

  const rules = [
    // Natural English plural forms (never emit awkward "kingens")
    {
      pattern: /\bcompanion\s+kindroids\b/gi,
      replace: () => {
        count += 1;
        return 'KinGen profiles';
      },
    },
    {
      pattern: /\b(?:Kindroids|Kinroids)\b/g,
      replace: () => {
        count += 1;
        return 'KinGen profiles';
      },
    },
    {
      pattern: /\b(?:kindroids|kinroids)\b/g,
      replace: () => {
        count += 1;
        return 'KinGen profiles';
      },
    },
    // Exact uppercase SCREAMING_SNAKE / header tokens
    {
      pattern: /KINDROID|KINROID/g,
      replace: () => {
        count += 1;
        return 'KINGEN';
      },
    },
    // Exact PascalCase / TitleCase tokens (including camelCase suffixes like fetchKindroidTips)
    {
      pattern: /Kindroid|Kinroid/g,
      replace: () => {
        count += 1;
        return 'KinGen';
      },
    },
    // Lowercase tokens (identifiers, filenames, variables like kindroidContext -> kingenContext)
    {
      pattern: /kindroid|kinroid/g,
      replace: () => {
        count += 1;
        return 'kingen';
      },
    },
    // Safety catch for mixed-case variants
    {
      pattern: /kin(?:d)?roid/gi,
      replace: (match) => {
        count += 1;
        if (match === match.toUpperCase()) return 'KINGEN';
        if (match[0] === match[0].toUpperCase()) return 'KinGen';
        return 'kingen';
      },
    },
  ];

  for (const rule of rules) {
    out = out.replace(rule.pattern, rule.replace);
  }

  return { line: out, replacements: count };
}

function collectFiles(targetPath, acc = []) {
  if (!fs.existsSync(targetPath)) return acc;
  const stat = fs.statSync(targetPath);
  if (stat.isFile()) {
    if (ALLOWED_EXTENSIONS.has(path.extname(targetPath))) {
      acc.push(targetPath);
    }
    return acc;
  }
  if (stat.isDirectory()) {
    for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      collectFiles(path.join(targetPath, entry.name), acc);
    }
  }
  return acc;
}

function main() {
  const files = [];
  for (const rel of SCAN_TARGETS) {
    collectFiles(path.join(ROOT_DIR, rel), files);
  }

  let totalFilesChanged = 0;
  let totalReplacements = 0;
  let protectedFallbacks = 0;
  const fileSummaries = [];

  for (const absPath of files) {
    const relPath = path.relative(ROOT_DIR, absPath).replace(/\\/g, '/');
    const rawContent = fs.readFileSync(absPath, 'utf8');
    const lines = rawContent.split('\n');

    let fileReplacements = 0;
    const updatedLines = lines.map((line) => {
      if (!/kin(?:d)?roid/i.test(line)) {
        return line;
      }
      if (isProtectedCompatibilityLine(relPath, line)) {
        protectedFallbacks += 1;
        return line;
      }
      const res = transformLineCasePreserving(line);
      fileReplacements += res.replacements;
      return res.line;
    });

    if (fileReplacements > 0) {
      totalFilesChanged += 1;
      totalReplacements += fileReplacements;
      fileSummaries.push({ file: relPath, replacements: fileReplacements });

      if (isApply) {
        fs.writeFileSync(absPath, updatedLines.join('\n'), 'utf8');
      }
    }
  }

  const modeBanner = isApply ? 'APPLY (IN-PLACE WRITE)' : 'DRY-RUN (READ-ONLY PREVIEW)';
  console.log(`[KinGen Migration Script] Mode: ${modeBanner}`);
  console.log(`[KinGen Migration Script] Scanned ${files.length} project files.`);
  console.log(
    `[KinGen Migration Script] Protected legacy import compatibility lines preserved: ${protectedFallbacks}`
  );

  if (fileSummaries.length === 0) {
    console.log('[KinGen Migration Script] Zero unintended Kindroid/kinroid occurrences remaining.');
  } else {
    for (const item of fileSummaries) {
      console.log(`  - ${item.file}: ${item.replacements} replacement(s)`);
    }
    console.log(
      `[KinGen Migration Script] Total: ${totalReplacements} replacement(s) across ${totalFilesChanged} file(s).`
    );
    if (isCheck) {
      process.exit(1);
    }
  }
}

main();
