// Default configuration for Image Zoom Extension
// This file is shared between content.js and options.js

const SETTINGS_VERSION = 2;

const DEFAULT_SETTINGS = {
  // Zoom behavior
  zoomStep: 0.1,        // 10% zoom per scroll tick (0.05-0.3)
  minScale: 0.5,        // Minimum 50% of original size (0.1-1.0)
  maxScale: 5.0,        // Maximum 500% of original size (2.0-10.0)
  
  // Animation
  transitionDuration: 100,  // Smooth transition in ms (0-500)
  
  // Visual effects
  enableDropShadow: true,
  enableContrastBoost: true,
  enableSaturationBoost: true,
  enableHoverOutline: true,
  
  // Interaction
  enableDoubleClickReset: true,
  enablePanDrag: true,
  enableDoubleClickZoom: false,  // Double-click to start zooming (new feature)
  enableMarchingAnts: true,  // Show animated outline when zoom mode is active
  enableBlinkAtOriginal: true,  // Blink border when returning to original size
  marchingAntsColor: '#3b82f6',  // Border color (hex)
  marchingAntsStyle: 'dashed',  // Border style: 'dashed', 'dotted', 'solid'
  marchingAntsWidth: 3,  // Border width in pixels (1-10)
  
  // Activation
  activationMode: 'modifier',  // Options: 'modifier' (key + scroll), 'leftClick', 'rightClick', 'both' (key + scroll or right-click)
  activationKey: 'Control',  // Key used with 'modifier': 'Control', 'Alt', 'Shift', 'Meta'
  settingsVersion: SETTINGS_VERSION
};

// Upgrade settings stored by older versions. Before v1.3.0 the default was
// 'both' (key + right-click), which swallowed the browser context menu on
// images; treat that old default as 'modifier' so right-clicking saves images.
function migrateSettings(stored) {
  if (!stored || typeof stored !== 'object') {
    return { settings: {}, changed: false };
  }
  if (stored.settingsVersion === SETTINGS_VERSION) {
    return { settings: stored, changed: false };
  }

  const settings = { ...stored };
  if (settings.activationMode === 'both') {
    settings.activationMode = 'modifier';
  }
  settings.settingsVersion = SETTINGS_VERSION;
  return { settings, changed: true };
}

// Export for Node-based checks; browsers read the globals above.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = DEFAULT_SETTINGS;
}
