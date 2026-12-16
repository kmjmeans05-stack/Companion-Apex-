import { useEffect, useRef } from 'react';
import { useGeneratorStore } from '../store/generatorStore';
import { useProfile } from '../contexts/ProfileContext';

/**
 * Hysteresis Stability Monitor
 * Observes the communication bridge between Delta Visualizer and trait synthesis.
 * Reports any drift in the somatic entropy vector directly to the console for real-time debugging.
 */
export function useHysteresisMonitor(entropy: number, traits: any) {
  const previousEntropy = useRef(entropy);
  const addXp = useGeneratorStore(s => s.addXp);
  const { traitInteractions } = useProfile();

  useEffect(() => {
    const drift = Math.abs(entropy - previousEntropy.current);
    if (drift > 5) {
      console.warn(`[Hysteresis Stability Monitor] Drift detected in somatic entropy vector: Delta ${drift.toFixed(2)}`);
      
      // Wire internal conflict metrics into the XP pipeline
      if (traitInteractions?.conflicts?.length > 0) {
        addXp(traitInteractions.conflicts.length * 2);
        console.log(`[Hysteresis Stability Monitor] Awarded ${traitInteractions.conflicts.length * 2} XP from active trait friction.`);
      }

      if (traits?.generatedTraits) {
        console.log(`[Hysteresis Stability Monitor] Active Trait Net Node Count: ${traits.generatedTraits.length}`);
      }
    }
    previousEntropy.current = entropy;
  }, [entropy, traits, traitInteractions, addXp]);
}
