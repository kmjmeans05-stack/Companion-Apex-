/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Sidebar } from './components/Sidebar';
import { Generator } from './components/Generator';
import { TokenMonitor } from './components/TokenMonitor';
import { BillingMonitor } from './components/BillingMonitor';
import { HiveDashboard } from './components/HiveDashboard';
import { Tooltip } from './components/Tooltip';
import { FloatingDeltaOverlay } from './components/FloatingDeltaOverlay';
import { EvolutionaryImpactToast } from './components/EvolutionaryImpactToast';
import { EntropyWarningToast } from './components/EntropyWarningToast';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';

import { ProfileProvider, useProfile } from './contexts/ProfileContext';
import { DeterministicUIProvider } from './contexts/DeterministicUIContext';
import { useGeneratorStore, mergeTraitGatingConfig } from './store/generatorStore';
import { SchemaAuditService } from './services/schemaAuditService';
import { RefreshCw, CheckCircle2, AlertTriangle, CloudOff, DatabaseZap, Cloud, Zap, Sigma, GitCompare, Activity, ShieldCheck, Archive } from 'lucide-react';

import { SomaticHysteresisSparkline } from './components/SomaticHysteresisSparkline';
import { FloatingQuickActionBar } from './components/FloatingQuickActionBar';
import { useSchemaVersionValidation } from './hooks/useSchemaVersionValidation';

// Lazy-loaded tabs & modals to prevent massive initial HTTP module bursts
const ProfileDisplay = lazy(() => import('./components/ProfileDisplay').then((m) => ({ default: m.ProfileDisplay })));
const Chatbot = lazy(() => import('./components/Chatbot').then((m) => ({ default: m.Chatbot })));
const Simulation = lazy(() => import('./components/Simulation').then((m) => ({ default: m.Simulation })));
const SavedProfiles = lazy(() => import('./components/SavedProfiles').then((m) => ({ default: m.SavedProfiles })));
const NumericRNG = lazy(() => import('./components/NumericRNG').then((m) => ({ default: m.NumericRNG })));
const TraitCentrifuge = lazy(() => import('./components/TraitCentrifuge').then((m) => ({ default: m.TraitCentrifuge })));
const ScenarioGenerator = lazy(() => import('./components/ScenarioGenerator').then((m) => ({ default: m.ScenarioGenerator })));
const UserGuide = lazy(() => import('./components/UserGuide').then((m) => ({ default: m.UserGuide })));
const ALFlowDashboard = lazy(() => import('./components/ALFlowDashboard').then((m) => ({ default: m.ALFlowDashboard })));
const SinoLockMatrixViewer = lazy(() => import('./components/SinoLockMatrixViewer').then((m) => ({ default: m.SinoLockMatrixViewer })));
const WorkspaceSyncTab = lazy(() => import('./components/WorkspaceSyncTab').then((m) => ({ default: m.WorkspaceSyncTab })));
const CommandPalette = lazy(() => import('./components/CommandPalette').then((m) => ({ default: m.CommandPalette })));
const ConflictResolutionOverlay = lazy(() => import('./components/ConflictResolutionOverlay').then((m) => ({ default: m.ConflictResolutionOverlay })));
const SettingsModal = lazy(() => import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal })));
const LogicFormulaManifestModal = lazy(() => import('./components/LogicFormulaManifestModal').then((m) => ({ default: m.LogicFormulaManifestModal })));
const SinoHysteresisTelemetryInspector = lazy(() => import('./components/SinoHysteresisTelemetryInspector').then((m) => ({ default: m.SinoHysteresisTelemetryInspector })));
const TraitEntropyArchiveModal = lazy(() => import('./components/TraitEntropyArchiveModal').then((m) => ({ default: m.TraitEntropyArchiveModal })));
import { SyncPipelineMatrix } from './services/syncPipelineMatrix';
import { smoothHysteresisScalar } from './utils/hysteresisSmoothing';
import { DeterministicSnapshotter } from './services/deterministicSnapshotter';
import { TraitEntropyArchivePipeline } from './services/traitEntropyArchivePipeline';
import { runLocalFirstArchitectureAudit, LocalFirstAuditReport } from './services/localFirstAuditService';
import { PreCommitInvariantService } from './services/invariantVerifier';
import {
  emitLocalPersistenceComplete,
  onLocalPersistenceComplete,
  onOpenHysteresisDrawer,
  emitEntropyRecalcTrigger,
  HysteresisDrawerOpenDetail,
} from './utils/telemetryBus';

function AppContent() {
  const [activeTab, setActiveTab] = useState('generator');
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [showSyncConflict, setShowSyncConflict] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isFormulaManifestOpen, setIsFormulaManifestOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const [isTelemetryDrawerOpen, setIsTelemetryDrawerOpen] = useState(false);
  const [drawerHighlightState, setDrawerHighlightState] = useState<HysteresisDrawerOpenDetail | null>(null);
  const [idbPersistPulseSeq, setIdbPersistPulseSeq] = useState(0);
  const [isTraitEntropyArchiveOpen, setIsTraitEntropyArchiveOpen] = useState(false);
  const [localFirstAudit, setLocalFirstAudit] = useState<LocalFirstAuditReport | null>(null);
  const [remoteProfileState, setRemoteProfileState] = useState<any>(null);
  const [localProfileState, setLocalProfileState] = useState<any>(null);
  const [hysteresisLevel, setHysteresisLevel] = useState(0);
  const [hysteresisHistory, setHysteresisHistory] = useState<number[]>(Array(20).fill(0));
  const [hysteresisForecast, setHysteresisForecast] = useState(0);
  const [isWorkspaceExpanded, setIsWorkspaceExpanded] = useState(false);
  const [entropyRecalcSeq, setEntropyRecalcSeq] = useState(0);
  const { profile, setProfile, traits, setTraits, profileHistory, setProfileHistory, currentProfileIndex, setCurrentProfileIndex, handleSetProfile, isLoading, isVerifyingHive } = useProfile();
  const { options, rngOptions, syncStatus, setSyncStatus, addSyncHistory, apiStats, schemaVersion, traitGateManifest, ensureDailyQuestsCurrent } = useGeneratorStore();
  const lastSyncedProfileRef = useRef<any>(null);
  const [lastSyncTimestamp, setLastSyncTimestamp] = useState<Date | null>(null);
  const [sessionDataVolume, setSessionDataVolume] = useState<number>(0);
  const [schemaDriftError, setSchemaDriftError] = useState<string | null>(null);
  const APEX_HIVE_INDEX = '20.4';
  const lastHiveAuditKeyRef = useRef<string>('');
  const lastHysteresisEditMsRef = useRef<number>(0);
  const hysteresisSlowEmaRef = useRef<number>(0);

  useEffect(() => {
    ensureDailyQuestsCurrent();
    DeterministicSnapshotter.ensureSessionEpochInitialized().catch(() => {});
  }, [ensureDailyQuestsCurrent]);

  useEffect(() => {
    runLocalFirstArchitectureAudit().then(setLocalFirstAudit).catch(() => {});
    if (options.enableFirebaseSync) {
      import('./firebase').then(({ testConnection }) => {
        testConnection().catch(() => {});
      });
    }
  }, [options.isLocalMode, options.enableFirebaseSync]);

  useEffect(() => {
    const unsubPersist = onLocalPersistenceComplete((detail) => {
      setIdbPersistPulseSeq((prev) => prev + 1);
      setLastSyncTimestamp(new Date(detail.timestamp));
      if (detail.byteEstimate > 0) {
        setSessionDataVolume((prev) => prev + detail.byteEstimate);
      }
    });
    const unsubDrawer = onOpenHysteresisDrawer((detail) => {
      setDrawerHighlightState(detail);
      setIsTelemetryDrawerOpen(true);
    });
    return () => {
      unsubPersist();
      unsubDrawer();
    };
  }, []);

  // Debounced deterministic snapshot & somatic entropy log persistence across offline sessions
  useEffect(() => {
    if (!profile) return;
    const timer = setTimeout(() => {
      const thermo = PreCommitInvariantService.computeThermodynamicStability(profile, 1);
      DeterministicSnapshotter.captureSnapshot({
        profile,
        traits,
        entropy: options.entropy ?? 60,
        trust: options.trust ?? 50,
        hysteresisLevel,
      }).catch(() => {});
      TraitEntropyArchivePipeline.appendSomaticEntropyLog({
        entropy: options.entropy ?? 60,
        trust: options.trust ?? 50,
        hysteresisLevel,
        sRaw: profile?.invariants?.sRaw ?? thermo.sRaw,
        sSmooth: profile?.invariants?.sSmooth ?? thermo.sSmooth,
        sMod: profile?.invariants?.sMod ?? thermo.sMod,
        triadNode: String(profile?.invariants?.triadNode ?? thermo.triadNode),
        sinoLock: String(profile?.invariants?.sinoLock ?? thermo.sinoLock),
        eventSource: 'WORKSPACE_MUTATION',
      }).catch(() => {});
    }, 1200);
    return () => clearTimeout(timer);
  }, [profile, traits, options.entropy, options.trust, hysteresisLevel]);

  // Deep schema validation against Apex_Hive_Index with 15% auto-evolution threshold
  useSchemaVersionValidation(profile, handleSetProfile);

  const triggerManualConflictCheck = async () => {
    try {
      const conflict = await SyncPipelineMatrix.getConflictState();
      setLocalProfileState(conflict.localProfile || profile || {});
      setRemoteProfileState(conflict.remoteProfile || profile || {});
      setShowSyncConflict(true);
    } catch (e) {
      console.error('Failed to inspect conflict state:', e);
      setLocalProfileState(profile || {});
      setRemoteProfileState(profile || {});
      setShowSyncConflict(true);
    }
  };

  const mergedTraitGating = mergeTraitGatingConfig(rngOptions?.traitGating);
  const liveRootThermo = PreCommitInvariantService.computeThermodynamicStability(profile, Math.max(1, entropyRecalcSeq + 1));

  const handleQuickRecalculateEntropy = () => {
    const nextStep = entropyRecalcSeq + 1;
    const thermo = PreCommitInvariantService.computeThermodynamicStability(profile, nextStep);
    const derivedStress = Math.min(
      100,
      Math.max(
        5,
        Math.round((1 - thermo.sSmooth) * 75 + thermo.entropyNorm * 35)
      )
    );
    const maxStep = Math.max(4, Math.round(14 * (0.5 + mergedTraitGating.somaticDriftTolerance)));
    const smoothed = smoothHysteresisScalar(
      hysteresisLevel,
      derivedStress,
      hysteresisSlowEmaRef.current,
      {
        maxRise: maxStep,
        maxDrop: Math.round(maxStep * 1.25),
        min: 0,
        max: 100,
      }
    );
    hysteresisSlowEmaRef.current = smoothed.nextEmaSlow;
    setHysteresisLevel(smoothed.value);
    setHysteresisHistory((prev) => {
      const nextHist = [...prev.slice(-31), smoothed.value];
      const windowSlice = nextHist.slice(-5);
      const sma = windowSlice.reduce((a, b) => a + b, 0) / Math.max(1, windowSlice.length);
      setHysteresisForecast(Math.min(100, Math.max(0, Math.round(sma))));
      return nextHist;
    });
    setEntropyRecalcSeq(nextStep);
    TraitEntropyArchivePipeline.appendSomaticEntropyLog({
      entropy: options.entropy ?? 60,
      trust: options.trust ?? 50,
      hysteresisLevel: smoothed.value,
      sRaw: thermo.sRaw,
      sSmooth: thermo.sSmooth,
      sMod: thermo.sMod,
      triadNode: thermo.triadNode,
      sinoLock: thermo.sinoLock,
      eventSource: 'FLOATING_QUICK_RECALC',
    }).catch(() => {});
    emitEntropyRecalcTrigger('floating_toolbar');
  };

  useEffect(() => {
    // Guard against self-triggering recursion when validateHive heals manifest/schemaVersion
    const auditKey = `${schemaVersion}|${traitGateManifest?.version}|${traitGateManifest?.strictness}|${traitGateManifest?.somaticPriority}`;
    if (lastHiveAuditKeyRef.current === auditKey) return;
    lastHiveAuditKeyRef.current = auditKey;

    const initApexState = async () => {
      try {
        const hasMandatoryKeys = options && options.selectedSystemIds !== undefined && schemaVersion;
        if (!hasMandatoryKeys) {
          console.error("[initApexState] Missing mandatory keys. Triggering deep reset to prevent runtime crashes.");
          await deepReset();
          return false;
        }
        return true;
      } catch (e) {
        console.error("[initApexState] Health check exception:", e);
        await deepReset();
        return false;
      }
    };

    const validateHive = async () => {
      const isHealthy = await initApexState();
      if (!isHealthy) return;

      let isDrift = false;
      const validHiveVersions = ['20.4', '20.3', '3.0', 'hybrid'];
      if (!validHiveVersions.includes(schemaVersion)) {
        console.warn(`[Apex Engine] Schema drift detected! Migrating from ${schemaVersion} to ${APEX_HIVE_INDEX}.`);
        isDrift = true;
      }

      const manifestAudit = SchemaAuditService.validateTraitGateManifest(traitGateManifest);
      if (!manifestAudit.isValid) {
        console.warn(`[Apex Engine] TraitGateManifest invalid. Auto-healing.`, manifestAudit.errors);
        lastHiveAuditKeyRef.current = `${APEX_HIVE_INDEX}|${manifestAudit.sanitizedManifest.version}|${manifestAudit.sanitizedManifest.strictness}|${manifestAudit.sanitizedManifest.somaticPriority}`;
        useGeneratorStore.setState({ traitGateManifest: manifestAudit.sanitizedManifest });
        isDrift = true;
      }

      if (isDrift) {
        useGeneratorStore.setState({ schemaVersion: APEX_HIVE_INDEX });
        setSchemaDriftError("Version mismatch detected. State has been auto-healed to Apex Hive Index 20.4 to prevent corruption.");

        const { broadcastDeltaEvent } = await import('./hooks/useDeltaEventBus');
        broadcastDeltaEvent({
          beforeState: schemaVersion || 'unknown',
          afterState: APEX_HIVE_INDEX,
          changeDescription: 'Schema Drift Recovery',
          evolutionaryImplication: 'Core structure migrated to latest Index due to hydration mismatch'
        });
      }
    };
    validateHive();
  }, [schemaVersion, traitGateManifest, options]);

  const deepReset = async () => {
      console.log("Executing Graceful Degradation: Deep Reset");
      
      const { getDefaultSystemIds, getDefaultSystemConfigs } = await import('./data/apexSystemsRegistry');
      const currentOptions = { 
        ...options,
        selectedSystemIds: options.selectedSystemIds || getDefaultSystemIds(),
        systemConfigs: options.systemConfigs || getDefaultSystemConfigs()
      }; // Preserve user settings but ensure mandatory keys exist
      
      useGeneratorStore.getState().resetApexState();
      useGeneratorStore.setState({ options: currentOptions, schemaVersion: APEX_HIVE_INDEX });
      
      try {
        const { del } = await import('idb-keyval');
        await del('apex_profile');
        setProfile(null);
        setSchemaDriftError(null);
      } catch(e) {
         console.error("Failed to clear local DB during deep reset", e);
      }
  };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setIsCommandPaletteOpen((open) => !open);
      }
    };
    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, []);

  useEffect(() => {
    if (profile && !lastSyncedProfileRef.current) {
      lastSyncedProfileRef.current = { ...profile };
    }
  }, [profile]);

  useEffect(() => {
    if (profile && lastSyncedProfileRef.current) {
      import('./services/deepDiffService').then(({ performDeepDiffAsync }) => {
        performDeepDiffAsync(profile, lastSyncedProfileRef.current).then((delta) => {
          const nowMs = Date.now();
          const elapsedMs =
            lastHysteresisEditMsRef.current > 0
              ? nowMs - lastHysteresisEditMsRef.current
              : 10000;
          lastHysteresisEditMsRef.current = nowMs;

          if (delta) {
            const deltaKeys = Object.keys(delta);
            const deltaLength = deltaKeys.length;
            const deltaVolumeString = JSON.stringify(delta).length;
            const cadenceScale = elapsedMs < 4500 ? Math.max(0.5, elapsedMs / 4500) : 1.0;

            // Compute continuous raw target [0, 100] and apply slew-rate hysteresis smoothing
            // so rapid or multi-field edits never spike instantaneously to 100%.
            const rawTarget =
              deltaLength > 50 || deltaVolumeString > 6000
                ? 95
                : Math.min(92, deltaLength * 11 + Math.min(35, deltaVolumeString / 160));

            setHysteresisLevel((prevLevel) => {
              const step = smoothHysteresisScalar(
                prevLevel,
                rawTarget,
                hysteresisSlowEmaRef.current,
                {
                  maxRise: 22 * cadenceScale,
                  maxDrop: 14,
                  alphaFast: 0.42,
                  alphaSlow: 0.24,
                  min: 0,
                  max: 100,
                }
              );
              hysteresisSlowEmaRef.current = step.nextEmaSlow;
              const smoothed = Number(step.value.toFixed(1));
              setHysteresisHistory((prev) => [...prev, smoothed].slice(-20));
              if (smoothed > 72) {
                SyncPipelineMatrix.logHighHysteresis(deltaKeys);
              }
              return smoothed;
            });
          } else {
            setHysteresisLevel((prevLevel) => {
              const step = smoothHysteresisScalar(
                prevLevel,
                0,
                hysteresisSlowEmaRef.current,
                {
                  maxRise: 22,
                  maxDrop: 18,
                  alphaFast: 0.5,
                  alphaSlow: 0.28,
                  min: 0,
                  max: 100,
                }
              );
              hysteresisSlowEmaRef.current = step.nextEmaSlow;
              const cooled = Number(step.value.toFixed(1));
              setHysteresisHistory((prev) => [...prev, cooled].slice(-20));
              return cooled;
            });
          }
        });
      });
    }
  }, [profile]);

  useEffect(() => {
    if (hysteresisHistory.length >= 4) {
      const recent = hysteresisHistory.slice(-4, -1);
      const current = hysteresisHistory[hysteresisHistory.length - 1];
      const sma = recent.reduce((sum, val) => sum + val, 0) / recent.length;
      const momentum = current - sma;
      setHysteresisForecast(Math.max(0, Math.min(100, current + (momentum > 0 ? momentum : 0))));
    }
  }, [hysteresisHistory]);

  const triggerForceSync = async () => {
    setSyncStatus('Pending');
    const currentProfile = profile || {};
    try {
      lastSyncedProfileRef.current = { ...currentProfile };
      const { set: idbSet } = await import('idb-keyval');
      await idbSet('apex_profile', currentProfile);
      await idbSet('apex_last_saved', Date.now());
      emitLocalPersistenceComplete({
        key: 'apex_profile',
        source: 'ForceSync',
        byteEstimate: JSON.stringify(currentProfile).length,
      });

      if (options.enableFirebaseSync) {
        const { auth, writeUserVaultDocument } = await import('./firebase');
        if (auth.currentUser) {
          await writeUserVaultDocument('profile', 'profile', {
            ...currentProfile,
            entropy: options.entropy ?? 60,
            trust: options.trust ?? 50,
            stress: hysteresisLevel,
          });
        }
      }

      setLastSyncTimestamp(new Date());
      setSyncStatus('Synced');
      addSyncHistory({ type: 'FORCE_MERGE', status: 'SUCCESS' });
    } catch (e) {
      console.error('Force sync failed:', e);
      addSyncHistory({ type: 'FORCE_MERGE', status: 'PENDING' });
    }
  };

  const lastSnapshotTimeRef = useRef<number>(0);
  const writeQueueLockRef = useRef<boolean>(false);
  const syncTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const smallDeltaCountRef = useRef<number>(0);
  const lastSyncTriggerTimeRef = useRef<number>(Date.now());
  const latestProfileRef = useRef(profile);

  useEffect(() => {
    latestProfileRef.current = profile;
  }, [profile]);

  // Auto-Sync Controller with batched periodic sync + 15-second debounce window
  useEffect(() => {
    if (!options.isAutoSyncActive) return;

    const interval = setInterval(async () => {
      if (writeQueueLockRef.current) return;
      writeQueueLockRef.current = true;

      try {
        const currentProfile = latestProfileRef.current || {};
        const lastProfile = lastSyncedProfileRef.current || {};

        if (currentProfile === lastProfile) {
          writeQueueLockRef.current = false;
          return;
        }

        const { performDeepDiffAsync } = await import('./services/deepDiffService');
        const { SyncPipelineMatrix } = await import('./services/syncPipelineMatrix');

        SyncPipelineMatrix.logState('Generator Component -> useProfile Context', { currentProfile });

        const deltaTemp = await performDeepDiffAsync(currentProfile, lastProfile);
        SyncPipelineMatrix.logState('deepDiffService Evaluation', { delta: deltaTemp });

        if (!deltaTemp && lastSyncedProfileRef.current !== null) {
          writeQueueLockRef.current = false;
          return;
        }

        const delta = deltaTemp || {};
        const deltaKeys = Object.keys(delta);
        const now = Date.now();

        if (deltaKeys.length <= 5 && now - lastSyncTriggerTimeRef.current < 15000) {
          smallDeltaCountRef.current += 1;
          if (smallDeltaCountRef.current > 1) {
            writeQueueLockRef.current = false;
            return;
          }
        } else {
          smallDeltaCountRef.current = 0;
        }

        lastSyncTriggerTimeRef.current = now;

        if (deltaKeys.length > 5) {
          if (now - lastSnapshotTimeRef.current > 120000) {
            const { SchemaAuditService } = await import('./services/schemaAuditService');
            SchemaAuditService.generateRecoverySnapshot(currentProfile);
            lastSnapshotTimeRef.current = now;
          }

          if (options.enableFirebaseSync) {
            const { auth, readUserVaultDocument } = await import('./firebase');
            if (auth.currentUser) {
              try {
                const remoteData = await Promise.race([
                  readUserVaultDocument('profile'),
                  new Promise<null>((_, reject) =>
                    setTimeout(() => reject(new Error('readUserVaultDocument timeout')), 2500)
                  ),
                ]);
                if (remoteData) {
                  const lastVersion = lastSyncedProfileRef.current?._version ?? 0;
                  if (remoteData._version && remoteData._version > lastVersion) {
                    setRemoteProfileState(remoteData);
                    setLocalProfileState(currentProfile);
                    setShowSyncConflict(true);
                    setSyncStatus('Disconnected');
                    writeQueueLockRef.current = false;
                    return;
                  }
                }
              } catch (e) {
                console.warn('Skipped remote collision check:', e);
              }
            }
          }
        }

        setSyncStatus('Pending');

        const fieldsSynced =
          Object.keys(delta).length > 0 ? Object.keys(delta).slice(0, 3) : ['entropy', 'trust', 'stress'];
        const impacts = fieldsSynced.map((field) => {
          const beforeVal: string | number =
            lastProfile[field] !== undefined ? String(lastProfile[field]).substring(0, 20) : 'None';
          const afterVal: string | number =
            currentProfile[field] !== undefined ? String(currentProfile[field]).substring(0, 20) : 'None';

          return { field, before: beforeVal, after: afterVal };
        });

        if (currentProfile) {
          try {
            const { set: idbSet, get: idbGet } = await import('idb-keyval');
            const existingProfile = (await idbGet('apex_profile')) || {};
            const currentVersion =
              lastSyncedProfileRef.current?._version ??
              existingProfile?._version ??
              currentProfile?._version ??
              0;
            const newVersion = currentVersion + 1;
            const mergedProfile = { ...existingProfile, ...delta, _version: newVersion };
            await idbSet('apex_profile', mergedProfile);
            await idbSet('apex_last_saved', Date.now());
            emitLocalPersistenceComplete({
              key: 'apex_profile',
              source: 'AutoSync',
              byteEstimate: JSON.stringify(delta).length,
            });

            lastSyncedProfileRef.current = { ...mergedProfile };

            if (options.enableFirebaseSync) {
              const { auth, writeUserVaultDocument } = await import('./firebase');
              const opTimestamp = Date.now();
              if (auth.currentUser) {
                const uid = auth.currentUser.uid;
                const profilePath = `users/${uid}/data/profile`;
                try {
                  if (typeof navigator !== 'undefined' && !navigator.onLine) {
                    await SyncPipelineMatrix.enqueueMutation({
                      type: 'PROFILE_DELTA',
                      path: profilePath,
                      payload: mergedProfile,
                      timestamp: opTimestamp,
                    });
                    setSyncStatus('Pending');
                  } else {
                    const storeState = useGeneratorStore.getState();
                    const { SchemaAuditService } = await import('./services/schemaAuditService');
                    const audit = SchemaAuditService.auditAndSanitize(storeState);
                    if (!audit.isValid) {
                      storeState.setOptions(audit.sanitizedState.options);
                      storeState.setRngOptions(audit.sanitizedState.rngOptions);
                    }

                    SchemaAuditService.simulateHysteresisImpact(lastProfile, mergedProfile);
                    await writeUserVaultDocument('profile', 'profile', {
                      ...mergedProfile,
                      entropy: options.entropy ?? 60,
                      trust: options.trust ?? 50,
                    });
                    SyncPipelineMatrix.flushRetryQueue().catch(() => {});
                  }
                } catch (firestoreError: any) {
                  await SyncPipelineMatrix.enqueueMutation({
                    type: 'PROFILE_DELTA',
                    path: profilePath,
                    payload: mergedProfile,
                    timestamp: opTimestamp,
                  });
                  console.error('Opt-in Firestore auto-sync failed:', firestoreError);
                }
              }
            }
          } catch (e) {
            console.error('Auto Sync save failed:', e);
          }
        }

        addSyncHistory({
          type: 'DELTA_BATCH_SYNC',
          status: 'SUCCESS',
          impacts,
        });

        setLastSyncTimestamp(new Date());
        setSessionDataVolume((prev) => prev + JSON.stringify(delta).length);
        setSyncStatus('Synced');
      } finally {
        writeQueueLockRef.current = false;
      }
    }, 15000);

    return () => clearInterval(interval);
  }, [
    options.isAutoSyncActive,
    options.isLocalMode,
    options.enableFirebaseSync,
    options.entropy,
    options.trust,
    setSyncStatus,
    addSyncHistory,
  ]);

  if (isVerifyingHive) {
    return (
      <div className="flex h-screen bg-zinc-950 items-center justify-center text-amber-500">
        <div className="flex flex-col items-center gap-4 max-w-md p-6">
          <DatabaseZap size={32} className={schemaDriftError ? '' : 'animate-bounce'} />
          <p className="font-mono text-sm tracking-widest uppercase">{schemaDriftError ? 'Schema Drift Detected' : 'Verifying Hive Integrity...'}</p>
          {schemaDriftError && (
             <div className="mt-4 p-4 border border-red-500/30 bg-red-500/10 rounded text-center">
                 <p className="text-red-400 font-mono text-xs mb-4">{schemaDriftError}</p>
                 <button onClick={deepReset} className="px-4 py-2 bg-red-600/20 text-red-400 border border-red-500 hover:bg-red-600 hover:text-white transition-colors text-xs font-mono rounded">
                     Perform Deep Reset
                 </button>
             </div>
          )}
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex h-screen bg-zinc-950 items-center justify-center text-emerald-500">
        <div className="animate-pulse flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="font-mono text-sm">Loading Apex State...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-100 font-sans selection:bg-emerald-500/30">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} hysteresisLevel={hysteresisLevel} />
      
      <main className="flex-1 relative overflow-hidden flex flex-col bg-zinc-950">
        {hysteresisForecast > 70 && (
          <div className="bg-rose-500/10 border-b border-rose-500/30 px-4 py-2 flex items-center justify-between shrink-0 z-40">
            <div className="flex items-center gap-2">
              <AlertTriangle size={14} className="text-rose-400 animate-pulse" />
              <span className="text-xs font-mono text-rose-400 font-bold uppercase tracking-widest">Warning: Somatic Stress Divergence Imminent</span>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-[10px] font-mono text-zinc-400">Mitigation: Slow down edits, or trigger a manual Force Sync to clear buffers.</span>
              <button onClick={triggerForceSync} className="px-2 py-1 bg-rose-500/20 text-rose-300 text-[10px] font-mono rounded border border-rose-500/50 hover:bg-rose-500 hover:text-white transition-colors">
                FORCE SYNC
              </button>
            </div>
          </div>
        )}
        
        {/* Global Apex Top Header with Complete 12-Node Registry & Live Telemetry */}
        <header className="min-h-14 py-2 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur-md flex flex-wrap items-center justify-between gap-3 px-6 shrink-0 z-30">
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="text-[11px] font-mono text-zinc-500 tracking-wider whitespace-nowrap">System Node:</span>
            <span className="text-xs font-mono font-bold text-emerald-300 bg-zinc-900 border border-zinc-800 px-2.5 py-1 rounded whitespace-nowrap">
              {activeTab === 'generator' && 'GEN_FORGE_V20'}
              {activeTab === 'sino-locks' && 'SINO_LOCK_MATRIX'}
              {activeTab === 'al-matrix' && 'AL_FLOW_COMPILER'}
              {activeTab === 'numeric-rng' && 'NUMERIC_RNG_MATRIX'}
              {activeTab === 'scenarios' && 'SCENARIO_ENGINE'}
              {activeTab === 'centrifuge' && 'TRAIT_CENTRIFUGE'}
              {activeTab === 'profile' && 'COMPILE_VIEWER'}
              {activeTab === 'simulation' && 'BIOTRONIC_SIM'}
              {activeTab === 'saved' && 'MEM_HIVE_ARCHIVE'}
              {activeTab === 'workspace-sync' && 'WORKSPACE_BRIDGE'}
              {activeTab === 'user-guide' && 'ARCHITECT_REFERENCE'}
              {activeTab === 'chatbot' && 'LLM_ARCHITECT'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Explicit Local-First Architecture Diagnostic Badge & Tooltip */}
            <Tooltip content={
              <div className="flex flex-col gap-1.5 text-left font-mono min-w-[250px]">
                <div className="font-bold text-emerald-400 border-b border-zinc-700 pb-1 flex items-center gap-1.5">
                  <ShieldCheck size={13} /> LOCAL-FIRST ARCHITECTURE
                </div>
                <p className="text-[11px] text-zinc-300 font-sans leading-snug">
                  All profile states, trait matrices, and entropy snapshots reside locally in browser storage (IndexedDB + localStorage) with zero cloud telemetry and zero Google Drive syncing.
                </p>
                <div className="pt-1 border-t border-zinc-800 space-y-1 text-[10px] tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Primary Vault:</span>
                    <span className="text-emerald-300">
                      IndexedDB ({localFirstAudit?.indexedDbKeyCount ?? 0} keys)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Google Drive Sync:</span>
                    <span className="text-emerald-300">Disabled (0 Scopes)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Synthesis Engine:</span>
                    <span className="text-zinc-200">
                      {options.isLocalMode ? '100% Offline Deterministic' : 'Server-Proxied Hybrid'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Opt-In Firebase Sync:</span>
                    <span className={options.enableFirebaseSync ? 'text-cyan-300' : 'text-zinc-400'}>
                      {options.enableFirebaseSync ? 'Enabled (User Opt-In)' : 'Off (Air-Gapped)'}
                    </span>
                  </div>
                </div>
              </div>
            }>
              <button
                type="button"
                onClick={() => setIsSettingsModalOpen(true)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-900 border border-emerald-500/35 text-[11px] font-mono transition-colors hover:bg-zinc-800 cursor-pointer text-emerald-300 whitespace-nowrap shrink-0"
              >
                <ShieldCheck size={12} className="text-emerald-400" />
                <span>
                  {options.enableFirebaseSync ? 'LOCAL-FIRST + FIREBASE' : 'LOCAL-FIRST ARCHITECTURE'}
                </span>
              </button>
            </Tooltip>

            <button
              type="button"
              onClick={() => setIsTraitEntropyArchiveOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-900 border border-zinc-800 text-[11px] font-mono transition-colors hover:border-cyan-500/40 hover:bg-zinc-800 cursor-pointer text-cyan-300 whitespace-nowrap shrink-0"
              title="Export or encrypt standalone Trait Matrix & Somatic Entropy JSON Archive"
            >
              <Archive size={12} className="text-cyan-400" />
              JSON ARCHIVE
            </button>

            <button
              onClick={() => setIsFormulaManifestOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-900 border border-zinc-800 text-[11px] font-mono transition-colors hover:border-emerald-500/40 hover:bg-zinc-800 cursor-pointer text-emerald-400 whitespace-nowrap shrink-0"
              title="View Apex V20.4 Math Logic Manifest"
            >
              <Sigma size={12} className="text-emerald-400" />
              FORMULAS
            </button>

            <button
              onClick={triggerManualConflictCheck}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-900 border border-zinc-800 text-[11px] font-mono transition-colors hover:border-amber-500/40 hover:bg-zinc-800 cursor-pointer text-zinc-300 whitespace-nowrap shrink-0"
              title="Open Manual JSON Diff & Conflict Resolution Matrix"
            >
              <GitCompare size={12} className="text-amber-400" />
              DIFF MATRIX
            </button>

            <motion.button
              type="button"
              whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 460, damping: 28 }}
              onClick={() => setIsTelemetryDrawerOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-900 border border-zinc-800 text-[11px] font-mono transition-colors hover:border-cyan-500/40 hover:bg-zinc-800 cursor-pointer text-cyan-300 whitespace-nowrap shrink-0"
              title="Open Sino-Lock & Hysteresis Somatic Decay Diagnostic Drawer"
            >
              <span className="relative inline-flex h-2 w-2 items-center justify-center">
                {!prefersReducedMotion && (
                  <motion.span
                    animate={{ scale: [0.9, 1.9, 0.9], opacity: [0.75, 0.05, 0.75] }}
                    transition={{
                      duration: hysteresisLevel > 70 ? 0.9 : hysteresisLevel > 40 ? 1.4 : 2.3,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    className={`absolute inset-0 rounded-full ${
                      hysteresisLevel > 70
                        ? 'bg-rose-400'
                        : hysteresisLevel > 40
                          ? 'bg-amber-400'
                          : 'bg-cyan-400'
                    }`}
                  />
                )}
                <span
                  className={`relative inline-block h-1.5 w-1.5 rounded-full ${
                    hysteresisLevel > 70
                      ? 'bg-rose-400'
                      : hysteresisLevel > 40
                        ? 'bg-amber-400'
                        : 'bg-cyan-400'
                  }`}
                />
              </span>
              DECAY DRAWER
            </motion.button>
            
            <Tooltip content={
              <div className="flex flex-col gap-1.5 text-left font-mono min-w-[200px] tabular-nums">
                <div className="flex items-center justify-between border-b border-zinc-700 pb-1">
                  <span className="font-bold text-emerald-400 text-xs flex items-center gap-1">
                    <Activity size={12} /> SOMATIC HYSTERESIS
                  </span>
                  <span className="text-[10px] text-zinc-400 font-bold">{Math.round(hysteresisLevel)}%</span>
                </div>
                <div className="text-[11px] text-zinc-300 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Current Drift:</span>
                    <span className={hysteresisLevel > 70 ? 'text-rose-400 font-bold' : hysteresisLevel > 40 ? 'text-amber-400 font-bold' : 'text-emerald-400'}>
                      {hysteresisLevel > 70 ? 'High Divergence' : hysteresisLevel > 40 ? 'Moderate Drift' : 'Equilibrium'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">SMA Forecast (T+1):</span>
                    <span className={hysteresisForecast > 70 ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}>
                      {Math.round(hysteresisForecast)}% {hysteresisForecast > 70 && hysteresisLevel <= 70 ? '(WARNING)' : ''}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Turn Recovery Tax:</span>
                    <span className="text-zinc-200">0.08 × 0.85 (Friction)</span>
                  </div>
                </div>
                <div className="pt-1 border-t border-zinc-800">
                  <span className="text-[10px] text-zinc-400 block mb-1">Last 5 Turns Trend:</span>
                  <div className="flex items-center gap-2 mb-2 text-[10px] font-bold">
                    {(() => {
                      const last5 = hysteresisHistory.slice(-5);
                      if (last5.length < 2) return <span className="text-zinc-300">Stable</span>;
                      const start = last5[0];
                      const end = last5[last5.length - 1];
                      if (end > start + 10) return <span className="text-rose-400">Escalating</span>;
                      if (end < start - 10) return <span className="text-emerald-400">Recovering</span>;
                      return <span className="text-zinc-300">Stable</span>;
                    })()}
                  </div>
                  <div className="grid grid-cols-3 gap-1 text-[10px] text-center">
                    {hysteresisHistory.slice(-3).map((val, idx) => (
                      <div key={idx} className="p-1 bg-black/40 rounded border border-zinc-800">
                        <span className="text-zinc-500 block text-[8px]">T-{3 - idx}</span>
                        <span className={`font-bold ${val > 70 ? 'text-rose-400' : val > 40 ? 'text-amber-400' : 'text-emerald-400'}`}>
                          {Math.round(val)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            }>
              <motion.button
                type="button"
                whileHover={prefersReducedMotion ? undefined : { scale: 1.02 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                transition={{ type: 'spring', stiffness: 440, damping: 26 }}
                onClick={() => setIsTelemetryDrawerOpen(true)}
                className="flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-400 rounded px-1"
                title="Click to inspect Sino-Lock & Hysteresis Somatic Stress Decay Drawer"
              >
                <svg width="60" height="20" className="opacity-85">
                  <polyline
                    points={hysteresisHistory.map((val, i) => `${i * 3},${20 - (val / 100) * 20}`).join(' ')}
                    fill="none"
                    stroke={hysteresisLevel > 70 ? '#ef4444' : hysteresisLevel > 40 ? '#f59e0b' : '#10b981'}
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                </svg>
                {hysteresisLevel > 40 && (
                  <motion.div
                    initial={prefersReducedMotion ? false : { scale: 0.9, opacity: 0 }}
                    animate={
                      prefersReducedMotion
                        ? { scale: 1, opacity: 1 }
                        : hysteresisLevel > 70
                          ? { scale: [1, 1.07, 1], opacity: 1 }
                          : { scale: 1, opacity: 1 }
                    }
                    transition={
                      hysteresisLevel > 70 && !prefersReducedMotion
                        ? { type: 'spring', stiffness: 360, damping: 16, repeat: Infinity, repeatDelay: 0.8 }
                        : { type: 'spring', stiffness: 420, damping: 28 }
                    }
                    className={`px-2 py-0.5 flex items-center gap-1 rounded text-[10px] font-mono font-bold tabular-nums ${
                      hysteresisLevel > 70
                        ? 'bg-red-500/20 text-red-400 border border-red-500/50'
                        : 'bg-amber-500/20 text-amber-400 border border-amber-500/50'
                    }`}
                  >
                    <AlertTriangle size={10} /> {Math.round(hysteresisLevel)}%
                  </motion.div>
                )}
                {hysteresisForecast > 70 && hysteresisLevel <= 70 && (
                  <motion.div
                    initial={prefersReducedMotion ? false : { scale: 0.9, opacity: 0 }}
                    animate={prefersReducedMotion ? { opacity: 1 } : { scale: [1, 1.06, 1], opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 380, damping: 20, repeat: Infinity, repeatDelay: 1.0 }}
                    className="px-2 py-0.5 flex items-center gap-1 rounded text-[10px] font-mono font-bold tabular-nums bg-rose-500/20 text-rose-400 border border-rose-500/50"
                  >
                    <Activity size={10} /> PREDICTED: {Math.round(hysteresisForecast)}%
                  </motion.div>
                )}
              </motion.button>
            </Tooltip>
            <HiveDashboard />
            <BillingMonitor />
            <TokenMonitor />
            {options.isAutoSyncActive && options.enableFirebaseSync && (
              <span className="hidden xl:flex text-[10px] font-mono text-cyan-400/90 items-center gap-1 whitespace-nowrap">
                <RefreshCw size={10} className="animate-spin text-cyan-400" />
                CLOUD-SYNC
              </span>
            )}

            <Tooltip content={<div className="text-center font-mono space-y-1 tabular-nums"><div>Local IndexedDB Sync: <span className="text-emerald-300">Active ({idbPersistPulseSeq} commits)</span></div><div>Last Checkpoint: <span className="text-zinc-300">{lastSyncTimestamp ? lastSyncTimestamp.toLocaleTimeString() : 'Ready'}</span></div><div>Session Vol: <span className="text-zinc-300">{(sessionDataVolume / 1024).toFixed(2)} KB</span></div></div>}>
              <motion.div
                key={`idb-vault-badge-${idbPersistPulseSeq}`}
                initial={
                  prefersReducedMotion || idbPersistPulseSeq === 0
                    ? false
                    : { scale: 1.09, opacity: 0.92 }
                }
                animate={{ scale: 1, opacity: 1 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0.1 }
                    : { type: 'spring', stiffness: 460, damping: 20, mass: 0.75 }
                }
                className={`flex items-center gap-2 px-3 py-1 rounded-md border font-mono text-[10px] font-bold transition-colors cursor-help whitespace-nowrap tabular-nums ${
                  !options.enableFirebaseSync
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : syncStatus === 'Pending'
                      ? 'bg-amber-500/15 border-amber-500/35 text-amber-400'
                      : 'bg-cyan-500/10 border-cyan-500/25 text-cyan-300'
                }`}
              >
                {!options.enableFirebaseSync ? (
                  <>
                    <motion.span
                      key={`idb-icon-${idbPersistPulseSeq}`}
                      initial={
                        prefersReducedMotion || idbPersistPulseSeq === 0
                          ? false
                          : { scale: 1.32, rotate: -10 }
                      }
                      animate={{ scale: 1, rotate: 0 }}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0.1 }
                          : { type: 'spring', stiffness: 500, damping: 18 }
                      }
                      className="inline-flex items-center"
                    >
                      <CheckCircle2 size={12} className="text-emerald-400" />
                    </motion.span>
                    <span>INDEXEDDB VAULT</span>
                  </>
                ) : syncStatus === 'Pending' ? (
                  <>
                    <RefreshCw size={12} className="animate-spin text-amber-500" />
                    <span>SYNC PENDING...</span>
                  </>
                ) : (
                  <>
                    <Cloud size={12} className="text-cyan-400" />
                    <span>FIREBASE SYNCED</span>
                  </>
                )}
              </motion.div>
            </Tooltip>
          </div>
        </header>

        {/* Embedded Real-Time D3 SVG Somatic Hysteresis & Stress-Spike Sparkline */}
        <SomaticHysteresisSparkline
          history={hysteresisHistory}
          currentLevel={hysteresisLevel}
          forecastLevel={hysteresisForecast}
          elevatedThreshold={mergedTraitGating.thermodynamics?.elevatedStressThreshold ?? 40}
          criticalThreshold={mergedTraitGating.thermodynamics?.criticalStressThreshold ?? 70}
          recoveryLambda={mergedTraitGating.thermodynamics?.recoveryDecayLambda ?? 0.035}
          activeSinoLock={liveRootThermo.sinoLock}
          activeTriadNode={liveRootThermo.triadNode}
          recalcSeq={entropyRecalcSeq}
          onInspectDrawer={() => {
            setDrawerHighlightState({
              highlightSinoDependencies: true,
              sinoLock: liveRootThermo.sinoLock,
              triadNode: liveRootThermo.triadNode,
              source: 'D3 Root Sparkline',
            });
            setIsTelemetryDrawerOpen(true);
          }}
        />

        <motion.div
          layout
          transition={
            prefersReducedMotion
              ? { duration: 0.1 }
              : { type: 'spring', stiffness: 360, damping: 32 }
          }
          className="flex-1 relative"
        >
          <Suspense
            fallback={
              <div className="absolute inset-0 flex items-center justify-center bg-zinc-950/80 text-xs font-mono text-emerald-400">
                Loading workspace module...
              </div>
            }
          >
          <AnimatePresence mode="wait">
            {activeTab === 'generator' && (
              <motion.div
                key="generator"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.2 }}
                className={`absolute inset-0 overflow-y-auto transition-all ${
                  isWorkspaceExpanded ? 'p-4 sm:p-5' : 'p-8'
                }`}
              >
                <Generator
                  profile={profile}
                  setProfile={(p) => handleSetProfile(p, true)}
                  setActiveTab={setActiveTab}
                  traits={traits}
                  setTraits={setTraits}
                  isWorkspaceExpanded={isWorkspaceExpanded}
                  onToggleWorkspaceExpanded={() => setIsWorkspaceExpanded((prev) => !prev)}
                />
              </motion.div>
            )}
          
          {activeTab === 'profile' && (
            <motion.div
              key="profile"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 p-8 overflow-y-auto"
            >
              <ProfileDisplay 
                profile={profile} 
                traits={traits} 
                setProfile={(p) => handleSetProfile(p, false)} 
                history={profileHistory}
                setHistory={setProfileHistory}
                currentIndex={currentProfileIndex}
                setCurrentIndex={setCurrentProfileIndex}
              />
            </motion.div>
          )}

          {activeTab === 'simulation' && (
            <motion.div
              key="simulation"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 p-8 overflow-y-auto"
            >
              <Simulation profile={profile} traits={traits} />
            </motion.div>
          )}

          {activeTab === 'saved' && (
            <motion.div
              key="saved"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 p-8 overflow-y-auto"
            >
              <SavedProfiles 
                setProfile={(p) => handleSetProfile(p, false)} 
                setTraits={setTraits} 
                setActiveTab={setActiveTab}
                setHistory={setProfileHistory}
                setCurrentIndex={setCurrentProfileIndex}
              />
            </motion.div>
          )}
          
          {activeTab === 'chatbot' && (
            <motion.div
              key="chatbot"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 p-8 overflow-y-auto"
            >
              <Chatbot />
            </motion.div>
          )}

          {activeTab === 'sino-locks' && (
            <motion.div
              key="sino-locks"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 overflow-y-auto"
            >
              <SinoLockMatrixViewer />
            </motion.div>
          )}

          {activeTab === 'workspace-sync' && (
            <motion.div
              key="workspace-sync"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 overflow-y-auto"
            >
              <WorkspaceSyncTab />
            </motion.div>
          )}

          {activeTab === 'al-matrix' && (
            <motion.div
              key="al-matrix"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 p-8 overflow-y-auto"
            >
              <div className="max-w-6xl mx-auto space-y-6">
                <div>
                  <h2 className="text-xl font-bold font-mono text-emerald-400">Apex-Logic (A-L) Real-Time Flow Visualizer</h2>
                  <p className="text-xs font-mono text-zinc-400">Live inspection of cognitive Triad bulkheads, Hanzi vector branches, and mathematical stability telemetry.</p>
                </div>
                <ALFlowDashboard 
                  traits={traits} 
                  options={options} 
                  activeALFramework={profile?.alFramework} 
                  isGenerating={isLoading} 
                />
              </div>
            </motion.div>
          )}

          {activeTab === 'numeric-rng' && (
            <motion.div
              key="numeric-rng"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 p-8 overflow-y-auto"
            >
              <NumericRNG />
            </motion.div>
          )}

          {activeTab === 'centrifuge' && (
            <motion.div
              key="centrifuge"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 p-8 overflow-y-auto"
            >
              <TraitCentrifuge onNavigateTab={setActiveTab} />
            </motion.div>
          )}

          {activeTab === 'scenarios' && (
            <motion.div
              key="scenarios"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 p-8 overflow-y-auto"
            >
              <ScenarioGenerator onNavigateTab={setActiveTab} />
            </motion.div>
          )}

          {activeTab === 'user-guide' && (
            <motion.div
              key="user-guide"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 p-8 overflow-y-auto"
            >
              <UserGuide onNavigateTab={setActiveTab} />
            </motion.div>
          )}
        </AnimatePresence>
        
        {isSettingsModalOpen && (
          <SettingsModal 
            isOpen={isSettingsModalOpen} 
            onClose={() => setIsSettingsModalOpen(false)} 
          />
        )}
        
        {isFormulaManifestOpen && (
          <LogicFormulaManifestModal
            isOpen={isFormulaManifestOpen}
            onClose={() => setIsFormulaManifestOpen(false)}
          />
        )}

        {isTelemetryDrawerOpen && (
          <SinoHysteresisTelemetryInspector
            mode="drawer"
            isOpen={isTelemetryDrawerOpen}
            onClose={() => {
              setIsTelemetryDrawerOpen(false);
              setDrawerHighlightState(null);
            }}
            onNavigateTab={setActiveTab}
            highlightSinoDependencies={Boolean(drawerHighlightState?.highlightSinoDependencies)}
            focusedSinoLock={drawerHighlightState?.sinoLock || null}
            highlightSourceLabel={drawerHighlightState?.source || null}
          />
        )}

        {isTraitEntropyArchiveOpen && (
          <TraitEntropyArchiveModal
            isOpen={isTraitEntropyArchiveOpen}
            onClose={() => setIsTraitEntropyArchiveOpen(false)}
            hysteresisLevel={hysteresisLevel}
          />
        )}
        
        {isCommandPaletteOpen && (
          <CommandPalette 
            isOpen={isCommandPaletteOpen}
            onClose={() => setIsCommandPaletteOpen(false)}
            onNavigate={(tab) => setActiveTab(tab)}
            onForceSync={triggerForceSync}
          />
        )}
        <FloatingDeltaOverlay />
        <EvolutionaryImpactToast />
        <EntropyWarningToast />
        
        {showSyncConflict && remoteProfileState && localProfileState && (
          <ConflictResolutionOverlay 
            localState={localProfileState}
            remoteState={remoteProfileState}
            onResolve={async (mergedState) => {
              const baseVersion = Math.max(localProfileState?._version || 0, remoteProfileState?._version || 0);
              
              const deepMergedState = {
                ...remoteProfileState,
                ...localProfileState,
                ...mergedState,
                _version: baseVersion + 1,
                kineticBiomarkers: mergedState.kineticBiomarkers || localProfileState.kineticBiomarkers || remoteProfileState.kineticBiomarkers,
                interlockingState: mergedState.interlockingState || localProfileState.interlockingState || remoteProfileState.interlockingState,
              };

              setProfile(deepMergedState);
              setShowSyncConflict(false);
              setSyncStatus('Pending');
              
              try {
                const { set: idbSet } = await import('idb-keyval');
                await idbSet('apex_profile', deepMergedState);
                emitLocalPersistenceComplete({
                  key: 'apex_profile',
                  source: 'ConflictResolution',
                  byteEstimate: JSON.stringify(deepMergedState).length,
                });
                lastSyncedProfileRef.current = { ...deepMergedState };

                if (options.enableFirebaseSync) {
                  const { auth, writeUserVaultDocument } = await import('./firebase');
                  if (auth.currentUser) {
                    await writeUserVaultDocument('profile', 'profile', {
                      ...deepMergedState,
                      entropy: options.entropy ?? 60,
                      trust: options.trust ?? 50,
                      stress: hysteresisLevel,
                    });
                  }
                }
                setSyncStatus('Synced');
              } catch (e) {
                console.error("Merged state sync failed:", e);
                setSyncStatus('Disconnected');
              }
            }}
            onCancel={() => {
              setShowSyncConflict(false);
              setSyncStatus('Disconnected');
            }}
          />
        )}
        {/* Sticky Bottom-Right Floating Quick-Action Toolbar */}
        <FloatingQuickActionBar
          onRecalculateEntropy={handleQuickRecalculateEntropy}
          onToggleHysteresisMonitor={() => setIsTelemetryDrawerOpen((prev) => !prev)}
          isHysteresisOpen={isTelemetryDrawerOpen}
          isWorkspaceExpanded={isWorkspaceExpanded}
          onToggleWorkspaceExpanded={() => setIsWorkspaceExpanded((prev) => !prev)}
          hysteresisLevel={hysteresisLevel}
          criticalThreshold={mergedTraitGating.thermodynamics?.criticalStressThreshold ?? 70}
        />
          </Suspense>
        </motion.div>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <DeterministicUIProvider>
      <ProfileProvider>
        <AppContent />
      </ProfileProvider>
    </DeterministicUIProvider>
  );
}

