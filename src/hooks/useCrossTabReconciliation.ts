import { useEffect, useState, useCallback } from 'react';
import { crossTabSync, CrossTabMessage } from '../services/crossTabReconciliation';
import { useProfile } from '../contexts/ProfileContext';

export interface CrossTabAlert {
  id: string;
  sourceTab: string;
  timestamp: string;
  fields: string[];
  resolved: boolean;
}

export function useCrossTabReconciliation() {
  const { profile, setProfile, traits, setTraits } = useProfile();
  const [activePeers, setActivePeers] = useState<number>(1);
  const [alerts, setAlerts] = useState<CrossTabAlert[]>([]);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState<boolean>(true);

  // Broadcast state updates when profile or traits change locally
  const broadcastLocalChange = useCallback((updatedTraits?: any, updatedProfile?: any) => {
    crossTabSync.broadcast('STATE_MUTATION', {
      traits: updatedTraits || traits,
      profile: updatedProfile || profile,
      version: '20.4'
    });
  }, [traits, profile]);

  useEffect(() => {
    const unsubscribe = crossTabSync.subscribe((msg: CrossTabMessage) => {
      if (msg.type === 'TAB_PING') {
        setActivePeers(prev => prev + 1);
        // Reply with ping
        crossTabSync.broadcast('HEARTBEAT', {});
      } else if (msg.type === 'HEARTBEAT') {
        setActivePeers(prev => Math.max(prev, 2));
      } else if (msg.type === 'STATE_MUTATION' && autoSyncEnabled) {
        if (msg.payload.traits) {
          const { merged, hasConflicts, conflictFields } = crossTabSync.reconcileStates(traits, msg.payload.traits);
          if (hasConflicts) {
            setAlerts(prev => [
              {
                id: `alert_${Date.now()}`,
                sourceTab: msg.tabId.slice(-5),
                timestamp: new Date(msg.timestamp).toLocaleTimeString(),
                fields: conflictFields,
                resolved: true
              },
              ...prev
            ].slice(0, 10));
          }
          setTraits(merged);
        }

        if (msg.payload.profile) {
          const { merged } = crossTabSync.reconcileStates(profile, msg.payload.profile);
          setProfile(merged);
        }
      }
    });

    return () => {
      unsubscribe();
    };
  }, [traits, profile, setTraits, setProfile, autoSyncEnabled]);

  return {
    tabId: crossTabSync.getTabId(),
    activePeers,
    alerts,
    autoSyncEnabled,
    setAutoSyncEnabled,
    broadcastLocalChange,
    dismissAlert: (id: string) => setAlerts(prev => prev.filter(a => a.id !== id))
  };
}
