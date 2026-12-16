/**
 * Apex V20.4 Cross-Tab Reconciliation Daemon
 * Uses BroadcastChannel with localStorage fallback to synchronize profile mutations
 * and resolve concurrent editing divergences across multiple browser tabs.
 */

export interface CrossTabMessage {
  id: string;
  tabId: string;
  type: 'TAB_PING' | 'STATE_MUTATION' | 'MUTATION_BROADCAST' | 'CONFLICT_DETECTED' | 'HEARTBEAT';
  timestamp: number;
  payload: {
    traits?: any;
    profile?: any;
    activeTab?: string;
    version?: string;
    checksum?: string;
  };
}

export type CrossTabCallback = (msg: CrossTabMessage) => void;

class CrossTabReconciliationService {
  private channel: BroadcastChannel | null = null;
  private tabId: string;
  private listeners: Set<CrossTabCallback> = new Set();
  private lastKnownChecksum: string = '';
  private lastRemoteTimestamp: number = 0;

  constructor() {
    this.tabId = `tab_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    this.init();
  }

  private init() {
    if (typeof window === 'undefined') return;

    if ('BroadcastChannel' in window) {
      try {
        this.channel = new BroadcastChannel('apex_v20_tab_sync');
        this.channel.onmessage = (event) => {
          this.handleIncoming(event.data);
        };
      } catch (e) {
        console.warn('[CrossTabSync] BroadcastChannel init error, falling back to localStorage:', e);
      }
    }

    // Fallback: window storage event
    window.addEventListener('storage', (e) => {
      if (e.key === 'apex_crosstab_event' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed && parsed.tabId !== this.tabId) {
            this.handleIncoming(parsed);
          }
        } catch (err) {
          // ignore corrupted payload
        }
      }
    });

    // Broadcast tab arrival
    this.broadcast('TAB_PING', {});
  }

  public getTabId(): string {
    return this.tabId;
  }

  public subscribe(callback: CrossTabCallback): () => void {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }

  public broadcast(type: CrossTabMessage['type'], payload: CrossTabMessage['payload']) {
    const message: CrossTabMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      tabId: this.tabId,
      type,
      timestamp: Date.now(),
      payload
    };

    if (this.channel) {
      try {
        this.channel.postMessage(message);
      } catch (err) {
        console.warn('[CrossTabSync] Channel post error:', err);
      }
    }

    // Write to localStorage for fallback and non-BroadcastChannel contexts
    try {
      localStorage.setItem('apex_crosstab_event', JSON.stringify(message));
    } catch (e) {
      // Storage quota or private mode fallback
    }
  }

  private handleIncoming(msg: CrossTabMessage) {
    if (!msg || msg.tabId === this.tabId) return;

    // Track remote timestamp
    if (msg.timestamp) {
      this.lastRemoteTimestamp = Math.max(this.lastRemoteTimestamp, msg.timestamp);
    }

    // Notify all listeners
    this.listeners.forEach((callback) => {
      try {
        callback(msg);
      } catch (err) {
        console.error('[CrossTabSync] Error in listener execution:', err);
      }
    });
  }

  /**
   * Reconcile two profile states using non-destructive 3-way field merge.
   */
  public reconcileStates(local: any, remote: any): { merged: any; hasConflicts: boolean; conflictFields: string[] } {
    if (!local) return { merged: remote, hasConflicts: false, conflictFields: [] };
    if (!remote) return { merged: local, hasConflicts: false, conflictFields: [] };

    const merged = { ...local };
    const conflictFields: string[] = [];

    for (const key of Object.keys(remote)) {
      if (key === 'id' || key === 'timestamp') continue;

      const localVal = local[key];
      const remoteVal = remote[key];

      if (localVal === undefined || localVal === null) {
        merged[key] = remoteVal;
      } else if (JSON.stringify(localVal) !== JSON.stringify(remoteVal)) {
        conflictFields.push(key);
        // Non-destructive merge: prefer defined arrays or longer strings if string
        if (typeof localVal === 'string' && typeof remoteVal === 'string') {
          merged[key] = remoteVal.length > localVal.length ? remoteVal : localVal;
        } else if (Array.isArray(localVal) && Array.isArray(remoteVal)) {
          // Merge unique entries
          const set = new Set([...localVal, ...remoteVal]);
          merged[key] = Array.from(set);
        } else if (typeof localVal === 'object' && typeof remoteVal === 'object') {
          merged[key] = { ...localVal, ...remoteVal };
        } else {
          merged[key] = remoteVal;
        }
      }
    }

    return {
      merged,
      hasConflicts: conflictFields.length > 0,
      conflictFields
    };
  }
}

export const crossTabSync = new CrossTabReconciliationService();
