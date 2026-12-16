import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { get, set, del } from 'idb-keyval';
import { getRandomFemaleProfile } from '../utils/randomProfile';
import { useAuth } from '../AuthContext';
import { SchemaAuditService } from '../services/schemaAuditService';
import { PreCommitInvariantService, InvariantVerificationResult } from '../services/invariantVerifier';
import { migrateToApexHive204 } from '../services/schemaMigration';
import { useGeneratorStore } from '../store/generatorStore';
import { recordSetStateCall } from '../services/recursionMonitor';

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
  const [traits, setTraits] = useState<any>(getRandomFemaleProfile());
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

        // Optionally load from Firebase if user is authenticated
        if (user) {
          const path = `users/${user.id}/data/profile`;
          try {
            const { db, handleFirestoreError, OperationType } = await import('../firebase');
            try {
              const { doc, getDoc } = await import('firebase/firestore');
              const docRef = doc(db, 'users', String(user.id), 'data', 'profile');
              
              // Race getDoc against a 2.5 second timeout so it doesn't hang if Firestore is unreachable
              const docSnap = await Promise.race([
                getDoc(docRef),
                new Promise<never>((_, reject) => 
                  setTimeout(() => reject(new Error('Firestore getDoc timeout - falling back to offline')), 2500)
                )
              ]);
              
              if (docSnap.exists()) {
                const firebaseProfile = docSnap.data();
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
                      summary: `Cloud hydration normalized (${migration.sourceFormat}:${migration.originalVersion} -> Hive ${migration.targetVersion})`,
                    });
                  }
                  useGeneratorStore.getState().pushRollbackSlot({
                    canonicalHash: invariant.canonicalHash,
                    timestamp: Date.now(),
                    label: `Hydrated (Cloud): ${invariant.sanitizedProfile?.name || 'Profile'}`,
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
                  await set('apex_profile', invariant.sanitizedProfile); // Sync back down to local
                }
              }
            } catch (firestoreError: any) {
              const errMsg = firestoreError instanceof Error ? firestoreError.message : String(firestoreError);
              if (errMsg.includes('offline') || errMsg.includes('unavailable') || errMsg.includes('Failed to get document')) {
                console.warn("[ProfileContext] Firestore is currently offline or unreachable. Falling back to local offline cache.", errMsg);
              } else {
                handleFirestoreError(firestoreError, OperationType.GET, path);
              }
            }
          } catch (e) {
            console.error("Failed to load profile from Firestore:", e);
          }
        }

        const lastSaved = await get('apex_last_saved');
        const now = Date.now();
        const needsReset = !lastSaved || (now - lastSaved > 24 * 60 * 60 * 1000);

        if (needsReset) {
          const newRandomTraits = getRandomFemaleProfile();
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
          set('apex_profile', invariant.sanitizedProfile).catch(console.error);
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
         set('apex_traits', compressedTraits).catch(console.error);
      } else {
         set('apex_traits', traits).catch(console.error);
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
    const newTraits = getRandomFemaleProfile();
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
