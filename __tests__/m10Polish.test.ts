/**
 * @format
 */

import {SPLASH_MODE} from '../src/config/splash';
import {
  initialForCategoryLabel,
  tintForCategoryKey,
} from '../src/data/fallbackCategories';
import {tokens} from '../src/theme/tokens';

test('SPLASH_MODE defaults to photo (Decision 2A)', () => {
  expect(SPLASH_MODE === 'photo' || SPLASH_MODE === 'blue').toBe(true);
  // Default build path is photo unless SPLASH_MODE=blue is set.
  if (process.env.SPLASH_MODE !== 'blue') {
    expect(SPLASH_MODE).toBe('photo');
  }
});

test('category initials and tints are defined', () => {
  expect(initialForCategoryLabel('Electrician')).toBe('E');
  expect(initialForCategoryLabel('')).toBe('?');
  expect(tintForCategoryKey('electrician')).toBe('#000066');
});

test('theme exposes soft and elevated card shadows', () => {
  expect(tokens.shadow.soft.elevation).toBeGreaterThan(0);
  expect(tokens.shadow.elevated.elevation).toBeGreaterThan(
    tokens.shadow.soft.elevation,
  );
  expect(tokens.gradients.primaryButton.solid).toBe('#000066');
});
