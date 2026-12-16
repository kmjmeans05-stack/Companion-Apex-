export function validateSomaticTraitMapping(profile: any): any {
  if (!profile || !profile.alFramework) return profile;

  const activeNode = profile.alFramework.primaryTriadNode || 'HEART';
  const generatedTraits = profile.generatedTraits || [];

  // If there are generated traits, ensure at least one trait reflects the Active Node's somatic reality.
  if (generatedTraits.length > 0) {
    const hasMappedTrait = generatedTraits.some((trait: any) => {
      const desc = (trait.description || '').toLowerCase();
      const pheno = (trait.phenotype || '').toLowerCase();
      
      if (activeNode === 'HEART') {
        return desc.includes('warm') || desc.includes('touch') || desc.includes('open') || pheno.includes('warm');
      } else if (activeNode === 'HEAD') {
        return desc.includes('analy') || desc.includes('detach') || desc.includes('scan') || pheno.includes('detach');
      } else if (activeNode === 'GUT') {
        return desc.includes('rigid') || desc.includes('lock') || desc.includes('withdraw') || pheno.includes('rigid');
      }
      return false;
    });

    if (!hasMappedTrait) {
      console.warn(`[ApexSomaticValidation] Active Node (${activeNode}) is not consistently mapped to any generated traits. Injecting somatic alignment trait.`);
      
      let alignmentTrait = {
        name: 'Somatic Alignment: HEART',
        category: 'Somatic',
        description: 'Naturally gravitates towards warmth, steady respiration, and open physical availability.',
        phenotype: 'Warm Relational Flow',
        baseAdvantage: 0.8
      };

      if (activeNode === 'HEAD') {
        alignmentTrait = {
          name: 'Somatic Alignment: HEAD',
          category: 'Somatic',
          description: 'Defaults to clinical detachment, environmental scanning, and isometric tension when processing.',
          phenotype: 'Analytical Detachment',
          baseAdvantage: 0.8
        };
      } else if (activeNode === 'GUT') {
        alignmentTrait = {
          name: 'Somatic Alignment: GUT',
          category: 'Somatic',
          description: 'Prone to postural lockdown, withdrawal, and rigid somatic boundaries under pressure.',
          phenotype: 'Rigid Sentry Lockdown',
          baseAdvantage: 0.8
        };
      }

      profile.generatedTraits.push(alignmentTrait);
    }
  }

  return profile;
}
