import { useEffect, useState } from 'react';

type BoundaryEvent = {
  timestamp: string;
  type: string;
  chunkId: string;
  impact: string;
};

type DeltaData = {
  beforeState: string;
  changeDescription: string;
  afterState: string;
  evolutionaryImplication: string;
};

// Simple global event hub
const bus = new EventTarget();

export function broadcastDeltaEvent(delta: DeltaData, boundaryEvent?: BoundaryEvent) {
  const event = new CustomEvent('apexDeltaUpdate', {
    detail: { delta, boundaryEvent, timestamp: Date.now() }
  });
  bus.dispatchEvent(event);
}

export function useDeltaEventBus() {
  const [logs, setLogs] = useState<Array<{ delta: DeltaData; boundaryEvent?: BoundaryEvent; timestamp: number }>>([]);

  useEffect(() => {
    const handleDelta = (e: Event) => {
      const customEvent = e as CustomEvent;
      setLogs((prev) => [customEvent.detail, ...prev].slice(0, 100)); // KEEP LAST 100
    };

    bus.addEventListener('apexDeltaUpdate', handleDelta);
    return () => bus.removeEventListener('apexDeltaUpdate', handleDelta);
  }, []);

  const clearDeltaLogs = () => setLogs([]);

  return { deltaLogs: logs, clearDeltaLogs };
}
