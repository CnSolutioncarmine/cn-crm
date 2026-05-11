/**
 * Haptic Feedback Utility
 * Provides vibration feedback for touch interactions on supported devices
 */

export const hapticFeedback = {
  /**
   * Light haptic feedback - for subtle confirmations
   */
  light: () => {
    if ('vibrate' in navigator) {
      navigator.vibrate(10);
    }
  },

  /**
   * Medium haptic feedback - for standard actions
   */
  medium: () => {
    if ('vibrate' in navigator) {
      navigator.vibrate(25);
    }
  },

  /**
   * Heavy haptic feedback - for important actions
   */
  heavy: () => {
    if ('vibrate' in navigator) {
      navigator.vibrate(50);
    }
  },

  /**
   * Success pattern - double vibration
   */
  success: () => {
    if ('vibrate' in navigator) {
      navigator.vibrate([15, 50, 15]);
    }
  },

  /**
   * Error pattern - long vibration
   */
  error: () => {
    if ('vibrate' in navigator) {
      navigator.vibrate(100);
    }
  },
};
