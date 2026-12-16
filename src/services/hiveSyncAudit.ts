import { get, set } from 'idb-keyval';

export interface SyncAuditLog {
  id: string;
  timestamp: string;
  status: 'SUCCESS' | 'REJECTED' | 'CONFLICT';
  entropySpike: number;
  deltaSize: number;
  resolutionPath?: 'LOCAL' | 'REMOTE' | 'MERGED';
}

const AUDIT_STORE_KEY = 'apex-hive-sync-audit-logs';

class HiveSyncAuditService {
  private static auditLogs: SyncAuditLog[] | null = null;

  private static async init(): Promise<void> {
    if (this.auditLogs === null) {
      const stored = await get(AUDIT_STORE_KEY);
      if (stored) {
        this.auditLogs = stored as SyncAuditLog[];
      } else {
        // Generate mock data representing hysteresis impact on initial load if no data exists
        this.auditLogs = Array.from({ length: 10 }).map((_, i) => ({
          id: crypto.randomUUID(),
          timestamp: new Date(Date.now() - i * 60000 * 15).toISOString(), // 15 mins apart
          status: i % 3 === 0 ? (i % 6 === 0 ? 'REJECTED' : 'CONFLICT') : 'SUCCESS',
          entropySpike: Math.random() * 40 + (i % 3 === 0 ? 40 : 10), // Spikes on conflict/rejected
          deltaSize: Math.floor(Math.random() * 20) + 1,
          resolutionPath: i % 3 === 0 ? (i % 6 === 0 ? 'LOCAL' : 'MERGED') : undefined,
        }));
        await set(AUDIT_STORE_KEY, this.auditLogs);
      }
    }
  }

  static async recordSyncEvent(event: Omit<SyncAuditLog, 'id' | 'timestamp'>) {
    await this.init();
    const log: SyncAuditLog = {
      ...event,
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString()
    };
    this.auditLogs = [log, ...(this.auditLogs || [])].slice(0, 100); // keep up to 100
    await set(AUDIT_STORE_KEY, this.auditLogs);
    return log;
  }

  static async getRecentAudits(): Promise<SyncAuditLog[]> {
    await this.init();
    return (this.auditLogs || []).slice(0, 10);
  }

  static async getEntropyCorrelation() {
    await this.init();
    const audits = this.auditLogs || [];
    const successful = audits.filter(a => a.status === 'SUCCESS');
    const conflicts = audits.filter(a => a.status !== 'SUCCESS');
    
    const avgEntropySuccess = successful.reduce((sum, a) => sum + a.entropySpike, 0) / (successful.length || 1);
    const avgEntropyConflict = conflicts.reduce((sum, a) => sum + a.entropySpike, 0) / (conflicts.length || 1);

    return {
      avgEntropySuccess,
      avgEntropyConflict,
      hysteresisEffective: avgEntropyConflict > avgEntropySuccess * 1.5
    };
  }
}

export { HiveSyncAuditService };
