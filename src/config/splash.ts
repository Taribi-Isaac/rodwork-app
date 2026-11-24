/**
 * Splash presentation mode (PO Decision 1C / Decision 2A).
 *
 * M10 enables photo splash by default (female artisan). Native BootSplash
 * remains deep-blue + logo as a cold-start safety net; the JS PhotoSplash
 * overlay shows artisan-splash.jpg and falls back to blue+logo if the image
 * fails to load — never blocks the build or app start.
 *
 * Override: SPLASH_MODE=blue to skip the photo overlay.
 */
export type SplashMode = 'photo' | 'blue';

export const SPLASH_MODE: SplashMode =
  process.env.SPLASH_MODE === 'blue' ? 'blue' : 'photo';
