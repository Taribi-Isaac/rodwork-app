/**
 * Splash presentation mode (PO Decision 1C).
 *
 * Default remains 'blue' (BootSplash deep-blue + logo-icon) for reliable
 * cold-start. Photo mode uses src/assets/splash/artisan-splash.jpg once
 * you regenerate BootSplash assets and rebuild.
 *
 * To test photo splash on device:
 *   SPLASH_MODE=photo npx react-native-bootsplash generate …
 *   (see README) then rebuild. Revert to blue if rendering is unstable.
 */
export type SplashMode = 'photo' | 'blue';

export const SPLASH_MODE: SplashMode =
  process.env.SPLASH_MODE === 'photo' ? 'photo' : 'blue';
