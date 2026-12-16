import { generateRandomEnneagram, getRandomElement, MBTI_TYPES } from '../src/utils/rng';

describe('RNG Logic', () => {
  test('getRandomElement returns an element from the array', () => {
    const arr = [1, 2, 3];
    const result = getRandomElement(arr);
    expect(arr).toContain(result);
  });

  test('generateRandomEnneagram returns a valid tritype string', () => {
    const result = generateRandomEnneagram();
    // Format: 4w5-8w7-2w1
    expect(result).toMatch(/^\dw\d-\dw\d-\dw\d$/);
  });

  test('MBTI_TYPES contains 16 types', () => {
    expect(MBTI_TYPES).toHaveLength(16);
  });
});
