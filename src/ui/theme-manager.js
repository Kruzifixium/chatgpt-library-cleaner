/**
 * @fileoverview Theme Synchronization Manager for Vault Clean.
 * Syncs user preferences and system host themes to the Shadow Root CSS variables.
 * @module ui/theme-manager
 */

import { UI_THEMES } from '../config/ui-constants.js';
import { stateStore } from '../core/state-store.js';
import { addSafeEventListener } from '../utils/dom-utils.js';

class ThemeManager {
  /** @type {ShadowRoot|null} */
  #shadowRoot = null;
  /** @type {(() => void)[]} */
  #cleanupTasks = [];
  /** @type {MediaQueryList|null} */
  #systemMediaMatch = null;

  /**
   * Initializes theme manager and attaches it to the shadow root.
   * @param {ShadowRoot} shadowRoot 
   */
  initialize(shadowRoot) {
    this.#shadowRoot = shadowRoot;
    this.#applyTheme(stateStore.getState().theme);

    if (typeof window !== 'undefined' && window.matchMedia) {
      this.#systemMediaMatch = window.matchMedia('(prefers-color-scheme: dark)');
      this.#cleanupTasks.push(
        addSafeEventListener(this.#systemMediaMatch, 'change', () => this.#reevaluateTheme())
      );
    }
  }

  /**
   * Destroys theme manager listeners.
   */
  destroy() {
    this.#cleanupTasks.forEach((task) => task());
    this.#cleanupTasks = [];
    this.#shadowRoot = null;
    this.#systemMediaMatch = null;
  }

  /**
   * Re-evaluates current active theme state.
   */
  #reevaluateTheme() {
    this.#applyTheme(stateStore.getState().theme);
  }

  /**
   * Applies the resolved theme by setting a data attribute on the shadow root's host element.
   * @param {string} themePref 
   */
  #applyTheme(themePref) {
    if (!this.#shadowRoot || !this.#shadowRoot.host) return;

    let resolvedTheme = themePref;

    if (themePref === UI_THEMES.SYSTEM && this.#systemMediaMatch) {
      resolvedTheme = this.#systemMediaMatch.matches ? UI_THEMES.DARK : UI_THEMES.LIGHT;
    }

    // Set a data-theme attribute on the host element for CSS selection
    /** @type {HTMLElement} */ (this.#shadowRoot.host).setAttribute('data-theme', resolvedTheme);
  }
}

export const themeManager = new ThemeManager();
