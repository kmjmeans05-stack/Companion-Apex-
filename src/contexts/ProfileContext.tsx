import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { get, set, del } from 'idb-keyval';
import { getRandomProfile } from '../utils/randomProfile';
import { useAuth } from '../AuthContext';
import { SchemaAuditService } from '../services/schemaAuditService';
import { PreCommitInvariantService, InvariantVerificationResult } from '../services/invariantVerifier';
import { migrateToApexHive204 } from '../services/schemaMigration';
import { useGeneratorStore } from '../store/generatorStore';
import { recordSetStateCall } from '../services/recursionMonitor';
import { emitLocalPersistenceComplete } from '../utils/telemetryBus';

interface ProfileContextType {
  profile: any;
  setProfile: (profile: any) => void;
  traits: any;
  setTraits: (traits: any) => void;
  profileHistory: any[];
  setProfileHistory: (history: any[]) => void;
  currentProfileIndex: number;
  setCurrentProfileIndex: (index: number) => void;
  handleSetProfile: (newProfile: any, isNewGeneration?: boolean, forceAccept?: boolean) => void;
  revertToRollbackSlot: (canonicalHashOrId: string) => boolean;
  traitInteractions: any;
  setTraitInteractions: (data: any) => void;
  archetypeCohesion: any;
  setArchetypeCohesion: (data: any) => void;
  isLoading: boolean;
  isVerifyingHive: boolean;
  lastInvariantReport: InvariantVerificationResult | null;
  randomizeTraitsAndProfile: () => void;
}

const ProfileContext = createContext<ProfileContextType | undefined>(undefined);

export const ProfileProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [profile, setProfileState] = useState<any>(null);
  const [traits, setTraits] = useState<any>(() =>
    getRandomProfile(useGeneratorStore.getState().options, undefined, useGeneratorStore.getState().rngOptions)
  );
  const [profileHistory, setProfileHistory] = useState<any[]>([]);
  const [currentProfileIndex, setCurrentProfileIndex] = useState<number>(0);
  const [traitInteractions, setTraitInteractions] = useState<any>(null);
  const [archetypeCohesion, setArchetypeCohesion] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isVerifyingHive, setIsVerifyingHive] = useState(true);
  const [lastInvariantReport, setLastInvariantReport] = useState<InvariantVerificationResult | null>(null);
  const lastPersistedProfileHash = useRef<string | null>(null);
  
  const { user, firebaseKey } = useAuth();

  useEffect(() => {
    const loadState = async () => {
      try {
        let loadedFromFirebase = false;

        // Only query Firebase Firestore if user explicitly opted into Firebase Cloud Sync
        const isCloudSyncOptedIn = Boolean(useGeneratorStore.getState().options.enableFirebaseSync);
        if (user && isCloudSyncOptedIn) {
          try {
            const { readUserVaultDocument, testConnection } = await import('../firebase');
            await testConnection();
            const firebaseProfile = await Promise.race([
              readUserVaultDocument('profile'),
              new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
            ]);

            if (firebaseProfile) {
              const migration = migrateToApexHive204(firebaseProfile);
              const invariant = PreCommitInvariantService.verify(null, migration.migratedProfile, { autoHealDrift: true });
              setProfileState(invariant.sanitizedProfile);
              setLastInvariantReport(invariant);
              lastPersistedProfileHash.current = invariant.canonicalHash;
              loadedFromFirebase = true;
              if (invariant.wasAutoHealed || (migration.wasMigrated && migration.sourceFormat !== 'hive_20_4')) {
                useGeneratorStore.getState().appendImmutableEvolutionLog({
                  driftPercentage: invariant.driftPercentage,
                  divergentKeys:
                    invariant.divergentKeys.length > 0
                      ? invariant.divergentKeys
                      : migration.mappedFields,
                  canonicalHash: invariant.canonicalHash,
                  summary: `Opt-In Cloud hydration normalized (${migration.sourceFormat}:${migration.originalVersion} -> Hive ${migration.targetVersion})`,
                });
              }
              useGeneratorStore.getState().pushRollbackSlot({
                canonicalHash: invariant.canonicalHash,
                timestamp: Date.now(),
                label: `Hydrated (Opt-In Cloud): ${invariant.sanitizedProfile?.name || 'Profile'}`,
                invariantReport: {
                  sRaw: invariant.sRaw,
                  sSmooth: invariant.sSmooth,
                  sMod: invariant.sMod,
                  triadNode: invariant.triadNode,
                  sinoLock: invariant.sinoLock,
                  entropyDelta: invariant.entropyDelta,
                  proposedEntropy: invariant.proposedEntropy,
                  driftPercentage: invariant.driftPercentage,
                },
                snapshot: invariant.sanitizedProfile,
              });
              await set('apex_profile', invariant.sanitizedProfile);
            }
          } catch (e) {
            console.error('Failed to load profile from opt-in Firestore vault:', e);
          }
        }

        const lastSaved = await get('apex_last_saved');
        const now = Date.now();
        const needsReset = !lastSaved || (now - lastSaved > 24 * 60 * 60 * 1000);

        if (needsReset) {
          const storeState = useGeneratorStore.getState();
          const newRandomTraits = getRandomProfile(storeState.options, undefined, storeState.rngOptions);
          setTraits(newRandomTraits);
          await set('apex_last_saved', now);
        } else {
          const savedTraits = await get('apex_traits');
          if (savedTraits) {
            // Expand IDs back to full trait objects via TraitRegistry hydration
            if (savedTraits.generatedTraits && Array.isArray(savedTraits.generatedTraits)) {
              if (typeof savedTraits.generatedTraits[0] === 'string') {
                const { TRAIT_POOL } = await import('../data/traits');
                const hydratedTraits = savedTraits.generatedTraits
                  .map((id: string) => {
                    const match = TRAIT_POOL.find((t: any) => t.id === id);
                    if (!match) console.warn(`[Hydration Warning] Trait ID not found in TRAIT_POOL: ${id}. Purging from state.`);
                    return match;
                  })
                  .filter(Boolean);
                
                savedTraits.generatedTraits = hydratedTraits;
                setTraits(savedTraits);
              } else {
                setTraits(savedTraits);
              }
            } else {
              setTraits(savedTraits);
            }
          }
        }

        if (!loadedFromFirebase) {
          const savedProfile = await get('apex_profile');
          if (savedProfile) {
            const migration = migrateToApexHive204(savedProfile);
            const invariant = PreCommitInvariantService.verify(null, migration.migratedProfile, { autoHealDrift: true });
            setProfileState(invariant.sanitizedProfile);
            setLastInvariantReport(invariant);
            lastPersistedProfileHash.current = invariant.canonicalHash;
            if (invariant.wasAutoHealed || (migration.wasMigrated && migration.sourceFormat !== 'hive_20_4')) {
              useGeneratorStore.getState().appendImmutableEvolutionLog({
                driftPercentage: invariant.driftPercentage,
                divergentKeys:
                  invariant.divergentKeys.length > 0
                    ? invariant.divergentKeys
                    : migration.mappedFields,
                canonicalHash: invariant.canonicalHash,
                summary: `Local hydration normalized (${migration.sourceFormat}:${migration.originalVersion} -> Hive ${migration.targetVersion})`,
              });
            }
            useGeneratorStore.getState().pushRollbackSlot({
              canonicalHash: invariant.canonicalHash,
              timestamp: Date.now(),
              label: `Hydrated (Local): ${invariant.sanitizedProfile?.name || 'Profile'}`,
              invariantReport: {
                sRaw: invariant.sRaw,
                sSmooth: invariant.sSmooth,
                sMod: invariant.sMod,
                triadNode: invariant.triadNode,
                sinoLock: invariant.sinoLock,
                entropyDelta: invariant.entropyDelta,
                proposedEntropy: invariant.proposedEntropy,
                driftPercentage: invariant.driftPercentage,
              },
              snapshot: invariant.sanitizedProfile,
            });
          }
        }

        // Verify traitGateManifest against APEX_HIVE_INDEX
        const traitGateManifest = useGeneratorStore.getState().traitGateManifest;
        const manifestAudit = SchemaAuditService.validateTraitGateManifest(traitGateManifest);
        if (!manifestAudit.isValid) {
          console.warn('[ProfileContext] traitGateManifest invalid. Auto-healing before initialization.', manifestAudit.errors);
          useGeneratorStore.setState({ traitGateManifest: manifestAudit.sanitizedManifest });
        }

        const savedHistory = await get('apex_profile_history');
        if (savedHistory) setProfileHistory(savedHistory);

        const savedIndex = await get('apex_profile_index');
        if (savedIndex !== undefined) setCurrentProfileIndex(savedIndex);

        const savedInteractions = await get('apex_trait_interactions');
        if (savedInteractions) setTraitInteractions(savedInteractions);

        const savedCohesion = await get('apex_archetype_cohesion');
        if (savedCohesion) setArchetypeCohesion(savedCohesion);
      } catch (e) {
        console.error("Failed to load state from IndexedDB:", e);
      } finally {
        // Two stage init -> end
        setIsVerifyingHive(false);
        setIsLoading(false);
      }
    };
    loadState();
  }, [user]);

  const updateLastSaved = async () => {
    try {
      await set('apex_last_saved', Date.now());
    } catch (e) {
      console.error("Failed to set last saved:", e);
    }
  };

  useEffect(() => {
    if (!isLoading) {
      if (profile) {
        const invariant = PreCommitInvariantService.verify(profile, profile, { autoHealDrift: false });
        if (lastPersistedProfileHash.current !== invariant.canonicalHash) {
          lastPersistedProfileHash.current = invariant.canonicalHash;
          setLastInvariantReport(invariant);
          set('apex_profile', invariant.sanitizedProfile)
            .then(() => {
              emitLocalPersistenceComplete({
                key: 'apex_profile',
                source: 'ProfileContext',
                byteEstimate: JSON.stringify(invariant.sanitizedProfile || {}).length,
              });
            })
            .catch(console.error);
          updateLastSaved();
        }
      } else {
        lastPersistedProfileHash.current = null;
        setLastInvariantReport(null);
        del('apex_profile').catch(console.error);
      }
    }
  }, [profile, isLoading]);

  useEffect(() => {
    if (!isLoading) {
      set('apex_profile_history', profileHistory).catch(console.error);
      if (profileHistory.length > 0) updateLastSaved();
    }
  }, [profileHistory, isLoading]);

  useEffect(() => {
    if (!isLoading) {
      set('apex_profile_index', currentProfileIndex).catch(console.error);
    }
  }, [currentProfileIndex, isLoading]);

  useEffect(() => {
    if (!isLoading) {
      if (traits && traits.generatedTraits) {
         const compressedTraits = {
           ...traits,
           generatedTraits: traits.generatedTraits.map((t: any) => t.id || t)
         };
         set('apex_traits', compressedTraits)
           .then(() => {
             emitLocalPersistenceComplete({
               key: 'apex_traits',
               source: 'ProfileContext',
               byteEstimate: JSON.stringify(compressedTraits).length,
             });
           })
           .catch(console.error);
      } else {
         set('apex_traits', traits)
           .then(() => {
             emitLocalPersistenceComplete({
               key: 'apex_traits',
               source: 'ProfileContext',
             });
           })
           .catch(console.error);
      }
      updateLastSaved();
    }
  }, [traits, isLoading]);

  useEffect(() => {
    if (!isLoading) {
      set('apex_trait_interactions', traitInteractions).catch(console.error);
    }
  }, [traitInteractions, isLoading]);

  useEffect(() => {
    if (!isLoading) {
      set('apex_archetype_cohesion', archetypeCohesion).catch(console.error);
    }
  }, [archetypeCohesion, isLoading]);

  const handleSetProfile = (newProfile: any, isNewGeneration = false, forceAccept = false) => {
    recordSetStateCall('ProfileContext');
    if (!newProfile) {
      setProfileState(null);
      setLastInvariantReport(null);
      updateLastSaved();
      return;
    }

    const invariant = PreCommitInvariantService.verify(profile, newProfile, {
      autoHealDrift: false
    });

    if (!forceAccept && !invariant.isSafe) {
      window.dispatchEvent(
        new CustomEvent('apex:high-entropy-warning', {
          detail: {
            newProfile: invariant.sanitizedProfile,
            isNewGeneration,
            entropyDelta: invariant.entropyDelta,
            proposedEntropy: invariant.proposedEntropy,
            sSmooth: invariant.sSmooth,
            triadNode: invariant.triadNode
          }
        })
      );
      return;
    }

    const resolvedProfile = {
      ...invariant.sanitizedProfile,
      invariants: {
        sRaw: invariant.sRaw,
        sSmooth: invariant.sSmooth,
        sMod: invariant.sMod,
        triadNode: invariant.triadNode,
        sinoLock: invariant.sinoLock,
        driftPercentage: invariant.driftPercentage,
        canonicalHash: invariant.canonicalHash
      }
    };

    // Automated Recovery Snapshot Trigger:
    // Persist recovery snapshot automatically when |entropyDelta| > 0.20 or triadNode === 'GUT'
    if (Math.abs(invariant.entropyDelta) > 0.20 || invariant.triadNode === 'GUT') {
      SchemaAuditService.generateRecoverySnapshot(
        {
          triggerReason:
            Math.abs(invariant.entropyDelta) > 0.20 ? 'ENTROPY_DELTA_EXCEEDED_0.20' : 'GUT_BULKHEAD_ENGAGED',
          entropyDelta: invariant.entropyDelta,
          triadNode: invariant.triadNode,
          sSmooth: invariant.sSmooth,
          canonicalHash: invariant.canonicalHash,
          profile: resolvedProfile,
        },
        Date.now()
      ).catch((err) => console.warn('[ProfileContext] Recovery snapshot failed:', err));
    }

    // Push into bounded 10-slot SyncPipelineMatrix Time-Machine Ring Buffer
    useGeneratorStore.getState().pushRollbackSlot({
      canonicalHash: invariant.canonicalHash,
      timestamp: Date.now(),
      label: isNewGeneration
        ? `Synthesized: ${resolvedProfile.name || traits?.name || 'Profile'}`
        : `Committed: ${resolvedProfile.name || traits?.name || 'Profile'}`,
      invariantReport: {
        sRaw: invariant.sRaw,
        sSmooth: invariant.sSmooth,
        sMod: invariant.sMod,
        triadNode: invariant.triadNode,
        sinoLock: invariant.sinoLock,
        entropyDelta: invariant.entropyDelta,
        proposedEntropy: invariant.proposedEntropy,
        driftPercentage: invariant.driftPercentage,
      },
      snapshot: resolvedProfile,
    });

    setLastInvariantReport(invariant);
    setProfileState(resolvedProfile);
    if (isNewGeneration) {
      setProfileHistory(prev => {
        const timestampedProfile = { ...resolvedProfile, generatedAt: new Date().toISOString() };
        const newHistory = [timestampedProfile, ...prev].slice(0, 50);
        return newHistory;
      });
      setCurrentProfileIndex(0);
    }
    updateLastSaved();
  };

  const revertToRollbackSlot = (canonicalHashOrId: string): boolean => {
    const slots = useGeneratorStore.getState().rollbackRingBuffer || [];
    const match = slots.find(
      (s) => s.id === canonicalHashOrId || s.canonicalHash === canonicalHashOrId
    );
    if (!match || !match.snapshot) return false;
    handleSetProfile(match.snapshot, false, true);
    useGeneratorStore.getState().addSyncHistory({
      type: 'TIME_MACHINE_ROLLBACK',
      status: 'SUCCESS',
      impacts: [
        {
          field: 'Canonical Profile Hash',
          before: lastInvariantReport?.canonicalHash || 'current',
          after: match.canonicalHash,
          evolutionaryImplication: `Reverted to S_smooth=${match.invariantReport.sSmooth} [${match.invariantReport.triadNode}]`,
        },
      ],
    });
    return true;
  };

  const randomizeTraitsAndProfile = () => {
    recordSetStateCall('ProfileContext');
    const storeState = useGeneratorStore.getState();
    const newTraits = getRandomProfile(storeState.options, undefined, storeState.rngOptions);
    setTraits(newTraits);
    updateLastSaved();
  };

  return (
    <ProfileContext.Provider
      value={{
        profile,
        setProfile: handleSetProfile,
        traits,
        setTraits,
        profileHistory,
        setProfileHistory,
        currentProfileIndex,
        setCurrentProfileIndex,
        handleSetProfile,
        revertToRollbackSlot,
        traitInteractions,
        setTraitInteractions,
        archetypeCohesion,
        setArchetypeCohesion,
        isLoading,
        isVerifyingHive,
        lastInvariantReport,
        randomizeTraitsAndProfile,
      }}
    >
      {children}
    </ProfileContext.Provider>
  );
};

export const useProfile = () => {
  const context = useContext(ProfileContext);
  if (context === undefined) {
    throw new Error('useProfile must be used within a ProfileProvider');
  }
  return context;
};
