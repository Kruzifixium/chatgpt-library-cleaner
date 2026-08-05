/**
 * @fileoverview UI Constants, CSS Namespaces, and Theme Maps for Vault Clean.
 * Centralizes host DOM container IDs, closed Shadow DOM configuration, z-index layers, and theme attributes.
 * @module config/ui-constants
 */

/**
 * Custom HTML element IDs and tag identifiers for the host DOM overlay.
 * @enum {string}
 * @readonly
 */
export const UI_ELEMENT_IDS = Object.freeze({
  /** Root host container injected into host document body */
  HOST_CONTAINER: 'vault-clean-root',
  /** ID of the closed Shadow DOM wrapper container */
  SHADOW_WRAPPER: 'vault-clean-shadow-wrapper',
  /** ID for injected custom CSS stylesheet within Shadow DOM */
  STYLE_ELEMENT: 'vault-clean-theme-styles'
});

/**
 * CSS class namespaces used within the Shadow DOM to avoid collisions.
 * @enum {string}
 * @readonly
 */
export const UI_CLASSES = Object.freeze({
  OVERLAY_PANEL: 'vc-overlay-panel',
  PANEL_HEADER: 'vc-panel-header',
  PANEL_BODY: 'vc-panel-body',
  STATUS_CARD: 'vc-status-card',
  PROGRESS_BAR: 'vc-progress-bar',
  PROGRESS_FILL: 'vc-progress-fill',
  LOG_VIEWER: 'vc-log-viewer',
  LOG_ENTRY: 'vc-log-entry',
  MODAL_OVERLAY: 'vc-modal-overlay',
  MODAL_DIALOG: 'vc-modal-dialog',
  BTN_PRIMARY: 'vc-btn-primary',
  BTN_DANGER: 'vc-btn-danger',
  BTN_SECONDARY: 'vc-btn-secondary',
  IS_VISIBLE: 'vc-is-visible',
  IS_DRAGGING: 'vc-is-dragging',
  IS_DISABLED: 'vc-is-disabled'
});

/**
 * Supported visual interface themes.
 * @enum {string}
 * @readonly
 */
export const UI_THEMES = Object.freeze({
  DARK: 'dark',
  LIGHT: 'light',
  SYSTEM: 'system'
});

/**
 * Z-index hierarchy map for Shadow DOM UI components to guarantee placement above host overlays.
 * @enum {number}
 * @readonly
 */
export const UI_Z_INDEX = Object.freeze({
  /** Base root overlay z-index layer */
  ROOT_OVERLAY: 2147483640,
  /** Floating control panel z-index layer */
  FLOATING_PANEL: 2147483645,
  /** Modal confirmation dialog z-index layer */
  CONFIRMATION_MODAL: 2147483647
});

/**
 * Default dimensions and positioning boundaries for floating UI panel.
 * @enum {number}
 * @readonly
 */
export const UI_LAYOUT = Object.freeze({
  PANEL_WIDTH_PX: 380,
  PANEL_MIN_HEIGHT_PX: 240,
  PANEL_MAX_HEIGHT_PX: 600,
  DEFAULT_OFFSET_TOP_PX: 20,
  DEFAULT_OFFSET_RIGHT_PX: 20
});
