export interface MemoryNode {
  id: string;
  associationWeight: number;
  traitTriggers: string[];
  content: string;
}

export class InterlockingCirculatorySystem {
  private activeTraits: string[];
  private memoryPool: MemoryNode[];

  constructor(traits: string[], memoryPool: MemoryNode[]) {
    // Squeezebox compression would theoretically compress this pool in state,
    // but we expand it here for the Apex V20.3 logic routing.
    this.activeTraits = traits;
    this.memoryPool = memoryPool;
  }

  /**
   * Apex V20.3 Dynamic Memory Linking
   * Associates memories dynamically based on current active traits.
   */
  public getLinkedMemories(threshold: number = 0.5): MemoryNode[] {
    return this.memoryPool
      .map(memory => {
        // Calculate resonance between active traits and memory triggers
        const resonance = memory.traitTriggers.reduce((score, trigger) => {
          return this.activeTraits.includes(trigger) ? score + 0.25 : score;
        }, 0);

        return {
          ...memory,
          associationWeight: memory.associationWeight + resonance
        };
      })
      .filter(memory => memory.associationWeight >= threshold)
      .sort((a, b) => b.associationWeight - a.associationWeight); // Highest resonance first
  }

  /**
   * Apex V20.3 State Hysteresis Decay
   * Models recovery over time based on active stress vector to prevent abrupt state shifts.
   */
  public applyHysteresisDecay(currentState: { stress: number; entropy: number; arousal: number }, deltaTimeMs: number) {
    const BASELINE_STRESS = 20;
    const decayRate = 0.005; // Base temporal decay factor

    if (currentState.stress > BASELINE_STRESS) {
      const stressDelta = currentState.stress - BASELINE_STRESS;
      const decayedStress = currentState.stress - (stressDelta * decayRate * (deltaTimeMs / 1000));
      return {
        ...currentState,
        stress: Math.max(BASELINE_STRESS, decayedStress),
      };
    }
    
    return currentState;
  }

  /**
   * Compiles the dynamic memory into the prompt context payload.
   */
  public flushToPromptContext(): string {
    const activeMemories = this.getLinkedMemories();
    if (!activeMemories.length) return "";

    let contextPayload = "<dynamic_memory_links>\n";
    activeMemories.forEach(mem => {
      contextPayload += `- [Weight: ${mem.associationWeight.toFixed(2)}] ${mem.content}\n`;
    });
    contextPayload += "</dynamic_memory_links>";

    return contextPayload;
  }
}
