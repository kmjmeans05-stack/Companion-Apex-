import { getRandomFemaleProfile, getRandomProfile } from '../src/utils/randomProfile';
import {
  autoRepairValidationBlockers,
  validateGeneratorProfileState,
} from '../src/utils/profileValidation';
import { TRAIT_POOL } from '../src/data/traits';
import { airGappedCompanionGenerator } from '../src/services/universalGeneratorFramework';

describe('Profile Validation, Auto-Repair & Multi-Gender RNG Parity', () => {
  const defaultOptions = { entropy: 60, trust: 50, intensity: 5 };
  const defaultRngOptions = {
    algorithm: 'sfc32',
    minAge: 21,
    maxAge: 36,
    minTraits: 5,
    maxTraits: 12,
    customWeightings: '',
    conditionalLogic: '',
    traitGating: {
      enforcePrerequisites: true,
      enforceExclusions: true,
    },
  };

  it('passes validation immediately for default getRandomProfile() and getRandomFemaleProfile() despite blank Additional Traits', () => {
    const initialFemale = getRandomFemaleProfile();
    const initialMale = getRandomProfile({ genderPreference: 'male' }, 'SEED-M1', defaultRngOptions);
    const initialNB = getRandomProfile({ genderPreference: 'non-binary' }, 'SEED-NB1', defaultRngOptions);

    expect(initialFemale.traits).toBe('');
    expect(initialMale.gender).toBe('Male');
    expect(initialNB.gender).toBe('Non-Binary');

    for (const candidate of [initialFemale, initialMale, initialNB]) {
      const result = validateGeneratorProfileState({
        traits: candidate,
        options: defaultOptions,
        rngOptions: defaultRngOptions,
      });
      expect(result.isValid).toBe(true);
      expect(result.errors).toEqual({});
    }
  });

  it('generates Male, Female, and Non-Binary companions with identical stat structures and age bounds', () => {
    const male = getRandomProfile({ genderPreference: 'male', theme: 'modern' }, 'PARITY-1', {
      minAge: 28,
      maxAge: 32,
    });
    const female = getRandomProfile({ genderPreference: 'female', theme: 'modern' }, 'PARITY-1', {
      minAge: 28,
      maxAge: 32,
    });
    const nb = getRandomProfile({ genderPreference: 'non-binary', theme: 'modern' }, 'PARITY-1', {
      minAge: 28,
      maxAge: 32,
    });

    expect(male.gender).toBe('Male');
    expect(female.gender).toBe('Female');
    expect(nb.gender).toBe('Non-Binary');

    // All three share the exact same key schema and respect RNG age bounds identically
    expect(Object.keys(male).sort()).toEqual(Object.keys(female).sort());
    expect(Object.keys(nb).sort()).toEqual(Object.keys(female).sort());

    for (const p of [male, female, nb]) {
      const age = Number(p.age);
      expect(age).toBeGreaterThanOrEqual(28);
      expect(age).toBeLessThanOrEqual(32);
    }

    // Equal-opportunity "any" RNG pool spans all 3 genders across seeds
    const rolledGenders = new Set<string>();
    for (let i = 0; i < 40; i++) {
      rolledGenders.add(getRandomProfile({ genderPreference: 'any' }, `ANY-SEED-${i}`).gender);
    }
    expect(rolledGenders.has('Female')).toBe(true);
    expect(rolledGenders.has('Male')).toBe(true);
    expect(rolledGenders.has('Non-Binary')).toBe(true);
  });

  it('honors genderPreference in AirGappedCompanionGenerator', async () => {
    const maleOut = await airGappedCompanionGenerator.generate({
      seed: 'AG-MALE-1',
      algorithm: 'sfc32',
      distribution: 'uniform',
      skeletonId: 'airgapped-sovereign-core',
      entropy: 50,
      trust: 60,
      intensity: 5,
      genderPreference: 'male',
    });
    const nbOut = await airGappedCompanionGenerator.generate({
      seed: 'AG-NB-1',
      algorithm: 'sfc32',
      distribution: 'uniform',
      skeletonId: 'airgapped-sovereign-core',
      entropy: 50,
      trust: 60,
      intensity: 5,
      genderPreference: 'non-binary',
    });

    expect(maleOut.traits.gender).toBe('Male');
    expect(maleOut.profile.gender).toBe('Male');
    expect(maleOut.profile.backstory).toContain('Male');

    expect(nbOut.traits.gender).toBe('Non-Binary');
    expect(nbOut.profile.gender).toBe('Non-Binary');
    expect(nbOut.profile.backstory).toContain('Non-Binary');
  });

  it('does not block generation on blank optional fields or unknown metadata keys', () => {
    const result = validateGeneratorProfileState({
      traits: {
        name: 'Marcus',
        gender: 'Male',
        role: 'Architect',
        hobbies: '',
        dislikes: '',
        quirks: '',
        traits: '',
        hyper_specific_emojis: '',
        hiddenMetaKey: '',
        unusedFlag: false,
      },
      options: defaultOptions,
      rngOptions: defaultRngOptions,
    });

    expect(result.isValid).toBe(true);
    expect(result.errors).toEqual({});
  });

  it('accepts single Enneagram types, full tritypes, and 3-stack instincts', () => {
    const singleResult = validateGeneratorProfileState({
      traits: {
        name: 'Elena',
        role: 'Analyst',
        age: '29',
        mbti: 'INTJ',
        enneagram: '5w4',
        instinct: 'sp/sx/so',
      },
      options: defaultOptions,
      rngOptions: defaultRngOptions,
    });
    expect(singleResult.isValid).toBe(true);

    const tritypeResult = validateGeneratorProfileState({
      traits: {
        name: 'Julian',
        gender: 'Male',
        role: 'Analyst',
        enneagram: '4w5 - 8w7 - 2w1',
        instinct: 'sx/sp',
      },
      options: defaultOptions,
      rngOptions: defaultRngOptions,
    });
    expect(tritypeResult.isValid).toBe(true);
  });

  it('respects custom trait gating enforcePrerequisites toggle', () => {
    const traitWithPrereq = TRAIT_POOL.find((t) => t.prerequisites && t.prerequisites.length > 0);
    if (!traitWithPrereq) return;

    const strictResult = validateGeneratorProfileState({
      traits: {
        name: 'Rowan',
        gender: 'Non-Binary',
        role: 'Analyst',
        generatedTraits: [traitWithPrereq],
      },
      options: defaultOptions,
      rngOptions: {
        ...defaultRngOptions,
        traitGating: { enforcePrerequisites: true, enforceExclusions: true },
      },
    });
    expect(strictResult.isValid).toBe(false);

    const relaxedResult = validateGeneratorProfileState({
      traits: {
        name: 'Rowan',
        gender: 'Non-Binary',
        role: 'Analyst',
        generatedTraits: [traitWithPrereq],
      },
      options: defaultOptions,
      rngOptions: {
        ...defaultRngOptions,
        traitGating: { enforcePrerequisites: false, enforceExclusions: true },
      },
    });
    expect(relaxedResult.isValid).toBe(true);
  });

  it('autoRepairValidationBlockers repairs missing identity, invalid ranges, and trait prerequisite gaps', () => {
    const traitWithPrereq = TRAIT_POOL.find((t) => t.prerequisites && t.prerequisites.length > 0);
    const brokenInput = {
      traits: {
        name: '',
        role: '',
        age: '12',
        mbti: 'XXXX',
        generatedTraits: traitWithPrereq ? [traitWithPrereq] : [],
      },
      options: { entropy: 140, trust: -10, intensity: 25 },
      rngOptions: {
        ...defaultRngOptions,
        minAge: 50,
        maxAge: 20,
        customWeightings: '{not json',
      },
    };

    const repaired = autoRepairValidationBlockers(brokenInput);
    const recheck = validateGeneratorProfileState({
      traits: repaired.traits,
      options: repaired.options,
      rngOptions: repaired.rngOptions,
    });

    expect(recheck.isValid).toBe(true);
    expect(repaired.repairedFields.length).toBeGreaterThan(0);
  });
});
