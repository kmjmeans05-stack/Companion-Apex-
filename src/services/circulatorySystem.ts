export interface CirculatoryState {
  baseInstinct: string;
  somaticPriority: 'Low' | 'Medium' | 'High';
  bleedOver: string;
}

export const calculateCirculatoryInterlock = (
  instinct: string, 
  erpEnabled: boolean, 
  traits: Record<string, any>
): CirculatoryState => {
  // Base V20.4 System State
  let state: CirculatoryState = {
    baseInstinct: instinct || 'sp/sx',
    somaticPriority: 'Low',
    bleedOver: 'Cognitive dominant.'
  };

  // Interlock Logic: ERP + sx dominance drives Somatic Priority to High
  if (erpEnabled || state.baseInstinct.includes('sx')) {
    state.somaticPriority = 'High';
    state.bleedOver = 'Emotional states manifest as explicit physiological reactions prior to verbalization.';
  }

  // Interlock Logic: High neuroticism/chaotic traits interlock with the nervous system
  if (traits['Temperament'] === 'Volatile' || traits['Alignment'] === 'Chaotic') {
    state.bleedOver += ' Nervous system acts erratically under stress, resulting in twitching, pacing, or accelerated breath.';
  }

  return state;
};
