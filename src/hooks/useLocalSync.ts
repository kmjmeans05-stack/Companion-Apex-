import { useEffect } from 'react';
import { set, get } from 'idb-keyval';
import { verifyIndexedDBIntegrity } from '../services/apexLocalEngine';

export function useLocalSync(isLocalMode: boolean, savedProfiles: any[], setSavedProfiles: (update: any[] | ((prev: any[]) => any[])) => void) {
  // On mount or when mode activates, attempt to load from IndexedDB
  useEffect(() => {
    let mounted = true;
    if (isLocalMode) {
      // Run Integrity Check
      verifyIndexedDBIntegrity().then(flags => {
        if (flags.length > 0) {
          console.warn(`[LOCAL_SYNC] Found ${flags.length} corrupted or incomplete saved profiles. They may lack V20 formulas.`);
        }
      });

      get('apex_offline_saved_profiles').then((profiles) => {
        if (mounted && profiles && Array.isArray(profiles) && profiles.length > 0) {
          // Merge with current state or just load if state is empty, to be safe we'll prepend new unique ones
          setSavedProfiles(prev => {
            const existingIds = new Set(prev.map(p => p.id));
            const newProfiles = profiles.filter(p => !existingIds.has(p.id));
            return [...newProfiles, ...prev];
          });
        }
      }).catch(console.error);
    }
    return () => { mounted = false; };
  }, [isLocalMode]); // Intentionally not including setSavedProfiles to avoid loops

  // When savedProfiles changes and we are in local mode, sync to IndexedDB
  useEffect(() => {
    if (isLocalMode && savedProfiles && savedProfiles.length > 0) {
      set('apex_offline_saved_profiles', savedProfiles).catch(console.error);
    }
  }, [isLocalMode, savedProfiles]);
}
