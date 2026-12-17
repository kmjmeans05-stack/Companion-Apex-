import {
  airGappedCompanionGenerator,
  verifySeedDeterminism,
  UNIVERSAL_SKELETON_REGISTRY,
} from '../src/services/universalGeneratorFramework';
import {
  createCryptographicAttestation,
  verifyCryptographicAttestation,
  attachMarkdownAttestationSeal,
  verifyMarkdownAttestationSeal,
} from '../src/services/cryptoAttestationService';
import {
  computeStructuralFieldDiffs,
  DeterministicSnapshotter,
  DeterministicSnapshotNode,
} from '../src/services/deterministicSnapshotter';
import { TraitEntropyArchivePipeline } from '../src/services/traitEntropyArchivePipeline';

describe('Universal Base Generator, Cryptographic Attestation & Deterministic Snapshotter', () => {
  test('AirGappedCompanionGenerator produces bit-exact deterministic outputs for identical seeds', async () => {
    const proof = await verifySeedDeterminism({
      seed: 'APEX-UNIT-SEED-77',
      algorithm: 'sfc32',
      distribution: 'gaussian',
      skeletonId: UNIVERSAL_SKELETON_REGISTRY[0].id,
      entropy: 62,
      trust: 54,
      intensity: 6,
      minTraits: 5,
      maxTraits: 7,
    });
    expect(proof.deterministic).toBe(true);
    expect(proof.hashA).toBe(proof.hashB);

    const out = await airGappedCompanionGenerator.generate({
      seed: 'APEX-UNIT-SEED-77',
      algorithm: 'sfc32',
      distribution: 'pareto',
      skeletonId: 'airgapped-high-friction-sentinel',
      entropy: 78,
      trust: 30,
      intensity: 7,
    });
    expect(out.thermodynamics.triadNode).toBe('GUT');
    expect(out.thermodynamics.frictionCoefficient).toBeGreaterThanOrEqual(0.85);
    expect(out.attestation.algorithm).toBe('SHA-256');
    expect(out.attestation.payloadSha256).toHaveLength(64);
  });

  test('SHA-256 Markdown and JSON cryptographic attestation verifies clean payloads and catches tampering', async () => {
    const sampleJson = {
      name: 'Kestrel Vance',
      triadNode: 'HEAD',
      traits: ['t_analytical', 't_cautious'],
    };
    const jsonSeal = await createCryptographicAttestation(sampleJson, 'json', false);
    const verifiedClean = await verifyCryptographicAttestation(sampleJson, jsonSeal, 'json');
    expect(verifiedClean.verified).toBe(true);

    const verifiedTampered = await verifyCryptographicAttestation(
      { ...sampleJson, triadNode: 'HEART' },
      jsonSeal,
      'json'
    );
    expect(verifiedTampered.verified).toBe(false);

    const sampleMd = '### [BACKSTORY]\nSovereign operational analyst.\n\n### [RESPONSE DIRECTIVE]\nLead with 2 anatomical tells.';
    const { attestedMarkdown } = await attachMarkdownAttestationSeal(sampleMd, false);
    const mdVerifyOk = await verifyMarkdownAttestationSeal(attestedMarkdown);
    expect(mdVerifyOk.report.verified).toBe(true);

    const tamperedMd = attestedMarkdown.replace('Sovereign', 'Compliant');
    const mdVerifyTampered = await verifyMarkdownAttestationSeal(tamperedMd);
    expect(mdVerifyTampered.report.verified).toBe(false);
  });

  test('DeterministicSnapshotter computes structural field diffs and tracks offline session reset crossings', () => {
    const diffs = computeStructuralFieldDiffs(
      { name: 'Linnea', backstory: 'Initial baseline', unchanged: 'ok' },
      { name: 'Linnea', backstory: 'Updated somatic baseline', addedKey: 'new', unchanged: 'ok' }
    );
    expect(diffs.map((d) => d.key).sort()).toEqual(['addedKey', 'backstory']);

    const olderNode: DeterministicSnapshotNode = {
      id: 'SNAP_1',
      parentId: null,
      sessionEpoch: 1,
      timestamp: '2026-12-17T01:00:00.000Z',
      epochMs: 1000,
      label: 'Session 1',
      sha256Hash: 'a'.repeat(64),
      entropyMetrics: {
        entropy: 45,
        trust: 60,
        hysteresisLevel: 10,
        sRaw: 0.65,
        sSmooth: 0.76,
        sMod: 0.76,
        triadNode: 'HEART',
        sinoLock: '融/Róng',
        traitCount: 5,
      },
      entropyDeltaFromParent: 0,
      sSmoothDeltaFromParent: 0,
      diffsFromParent: [],
      profileSnapshot: { backstory: 'Baseline A' },
      traitsSnapshot: {},
    };

    const newerNode: DeterministicSnapshotNode = {
      ...olderNode,
      id: 'SNAP_2',
      parentId: 'SNAP_1',
      sessionEpoch: 3,
      entropyMetrics: {
        ...olderNode.entropyMetrics,
        entropy: 72,
        sSmooth: 0.31,
        triadNode: 'GUT',
        sinoLock: '守/Shǒu',
      },
      profileSnapshot: { backstory: 'Dysregulated perimeter stance' },
    };

    const report = DeterministicSnapshotter.compareSnapshots(olderNode, newerNode);
    expect(report.crossedOfflineSessionReset).toBe(true);
    expect(report.sessionDelta).toBe(2);
    expect(report.entropyDelta).toBe(27);
    expect(report.sSmoothDelta).toBeCloseTo(-0.45, 4);
    expect(report.fieldDiffs).toHaveLength(1);
  });

  test('TraitEntropyArchivePipeline exports and verifies standalone KINGEN_TRAIT_SOMATIC_ENTROPY_ARCHIVE_V1 JSON archive', async () => {
    const synth = await airGappedCompanionGenerator.generate({
      seed: 'ARCHIVE-ROUNDTRIP-SEED',
      algorithm: 'mulberry32',
      distribution: 'uniform',
      skeletonId: 'airgapped-clinical-analyst',
      entropy: 55,
      trust: 50,
      intensity: 5,
    });

    const archive = await TraitEntropyArchivePipeline.buildStandaloneArchive({
      profile: synth.profile,
      traits: synth.traits,
      hysteresisLevel: 14.5,
      includeProfilePartitions: true,
    });

    expect(archive.archiveSchema).toBe('KINGEN_TRAIT_SOMATIC_ENTROPY_ARCHIVE_V1');
    expect(archive.cryptographicAttestation?.payloadSha256).toHaveLength(64);

    const serialized = await TraitEntropyArchivePipeline.serializeArchiveForExport(archive);
    expect(serialized.isEncrypted).toBe(false);

    const verified = await TraitEntropyArchivePipeline.parseAndVerifyImportedArchive(serialized.jsonText);
    expect(verified.attestationVerified).toBe(true);
    expect(verified.archive.profileIdentity.name).toBe(synth.traits.name);
    expect(verified.archive.traitMatrix.activeTraits.length).toBeGreaterThanOrEqual(4);

    if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
      const {
        generateHighEntropyPassphrase,
        deriveWebCryptoKeyFingerprint,
      } = await import('../src/services/cryptoAttestationService');

      const passphrase = generateHighEntropyPassphrase(4, 6);
      expect(passphrase.split('-')).toHaveLength(4);

      const fp1 = await deriveWebCryptoKeyFingerprint(passphrase, false);
      const fp2 = await deriveWebCryptoKeyFingerprint(passphrase, false);
      expect(fp1.fingerprintHex).toHaveLength(64);
      expect(fp1.fingerprintHex).toBe(fp2.fingerprintHex);

      const encryptedExport = await TraitEntropyArchivePipeline.serializeArchiveForExport(archive, {
        enabled: true,
        secretOrJwk: passphrase,
        useRawJwk: false,
        hint: 'Unit test vault passphrase',
      });
      expect(encryptedExport.isEncrypted).toBe(true);

      const decryptedVerified = await TraitEntropyArchivePipeline.parseAndVerifyImportedArchive(
        encryptedExport.jsonText,
        passphrase
      );
      expect(decryptedVerified.wasEncrypted).toBe(true);
      expect(decryptedVerified.attestationVerified).toBe(true);
      expect(decryptedVerified.archive.profileIdentity.name).toBe(synth.traits.name);
    }
  });
});
