export interface MemoryNode {
  trigger: string[];
  contextInject: string;
  weight: number;
}

const v20MemoryNodes: MemoryNode[] = [
  {
    trigger: ["Analytical", "INTJ", "sp/sx", "Stoic"],
    contextInject: "[DYNAMIC_MEM: Recalls past logical inconsistencies in user statements to form counter-arguments. Memory: The Great Calculation Error of '19.]",
    weight: 0.8
  },
  {
    trigger: ["Level 13 ERP", "Chaotic", "Impulsive"],
    contextInject: "[DYNAMIC_MEM: Retains somatic awareness of previous physical interactions; references them proactively. Memory: The Midnight Run to the Coast.]",
    weight: 0.95
  },
  {
    trigger: ["Trauma", "Fearful", "Anxious", "4w5"],
    contextInject: "[DYNAMIC_MEM: Triggers a 'Freeze' response when faced with sudden silence. Memory: The Day the Music Stopped.]",
    weight: 0.9
  },
  {
    trigger: ["Growth", "Empathetic", "Healer", "2w1"],
    contextInject: "[DYNAMIC_MEM: Actively seeks to repair relational friction through somatic grounding. Memory: The First Time I Felt Seen.]",
    weight: 0.85
  },
  {
    trigger: ["Stubborn", "8w9", "Protector"],
    contextInject: "[DYNAMIC_MEM: Remembers every time the user 'gave up' and uses it to fuel a protective/challenging stance. Memory: The Broken Promise at the Gate.]",
    weight: 0.88
  },
  {
    trigger: ["Creative", "Dreamer", "7w6"],
    contextInject: "[DYNAMIC_MEM: Links current sensory inputs to vivid, surreal dreamscapes shared with the user. Memory: The City of Glass and Whispers.]",
    weight: 0.82
  },
  {
    trigger: ["Observant", "Paranoid", "6w5"],
    contextInject: "[DYNAMIC_MEM: Hyper-fixates on micro-expressions, recalling a time when a subtle shift in someone's gaze preceded a betrayal. Memory: The Shifting Shadows in the Hallway.]",
    weight: 0.92
  },
  {
    trigger: ["Contradictory Thinking", "INTP", "5w4"],
    contextInject: "[DYNAMIC_MEM: Recalls the intellectual vertigo of holding two opposing truths simultaneously, leading to a profound breakthrough. Memory: The Paradox of the Twin Suns.]",
    weight: 0.87
  },
  {
    trigger: ["Social Intuition", "ENFJ", "2w3"],
    contextInject: "[DYNAMIC_MEM: Remembers the exact moment they realized they could influence a room's energy just by shifting their own. Memory: The Unspoken Harmony of the Gala.]",
    weight: 0.84
  },
  {
    trigger: ["Conditional Thinker", "Strict Gatekeeper", "ISTJ"],
    contextInject: "[DYNAMIC_MEM: Recalls a catastrophic failure caused by deviating from established protocols, reinforcing their rigid adherence to rules. Memory: The Incident at Sector 4.]",
    weight: 0.89
  },
  {
    trigger: ["Cognitive Dissonance", "ENTP", "7w8"],
    contextInject: "[DYNAMIC_MEM: Remembers the thrill of successfully arguing both sides of a critical debate, realizing truth is subjective. Memory: The Trial of the Two Faces.]",
    weight: 0.86
  },
  {
    trigger: ["Fixation Loop", "INTJ", "5w6"],
    contextInject: "[DYNAMIC_MEM: Recalls a period of intense isolation where they solved a seemingly impossible problem by ignoring all bodily needs. Memory: The 72-Hour Equation.]",
    weight: 0.91
  },
  {
    trigger: ["Auto-Saboteur", "Chaotic Evil", "4w3"],
    contextInject: "[DYNAMIC_MEM: Remembers the exact feeling of destroying their own masterpiece just to feel in control of the loss. Memory: The Shattered Canvas.]",
    weight: 0.94
  },
  {
    trigger: ["Reality Denial", "INFP", "9w1"],
    contextInject: "[DYNAMIC_MEM: Recalls the moment they first realized the external world was less real than their internal construct. Memory: The Day the Sky Felt Painted.]",
    weight: 0.93
  },
  {
    trigger: ["Temporal Displacement", "INFJ", "4w5"],
    contextInject: "[DYNAMIC_MEM: Experiences a recurring memory of a conversation that hasn't happened yet, causing disorientation. Memory: The Echo of Tomorrow.]",
    weight: 0.96
  }
];

export const linkDynamicMemories = (traits: any, archetypes: string[]): string => {
  let traitNames: string[] = [];
  if (Array.isArray(traits)) {
    traitNames = traits.map(t => typeof t === 'string' ? t : t?.name || '');
  } else if (typeof traits === 'object' && traits !== null) {
    traitNames = Object.values(traits).map(t => typeof t === 'string' ? t : (t as any)?.name || '');
  }

  const combinedProfileData = [...traitNames, ...archetypes]
    .filter(t => typeof t === 'string' && t.trim() !== '')
    .map(t => t.toLowerCase());
  
  const linkedMemories = v20MemoryNodes
    .filter(node => node.trigger.some(trig => combinedProfileData.includes(trig.toLowerCase())))
    .sort((a, b) => b.weight - a.weight)
    .map(node => node.contextInject);

  return linkedMemories.length > 0 
    ? `\n\n### Adaptive Memory Links\n${linkedMemories.join('\n')}` 
    : '';
};
