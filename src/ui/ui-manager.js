/**
 * @fileoverview Main UI and Shadow DOM Orchestrator for Vault Clean.
 * Bootstraps the closed Shadow DOM, injects CSS, and orchestrates component lifecycles.
 * @module ui/ui-manager
 */

import { UI_ELEMENT_IDS, UI_Z_INDEX } from '../config/ui-constants.js';
import { lifecycleManager } from '../core/lifecycle-manager.js';
import { createElement, emptyContainer } from '../utils/dom-utils.js';
import { overlayPanel } from './overlay-panel.js';
import { themeManager } from './theme-manager.js';
import { logger } from '../core/logger.js';

class UIManager {
  /** @type {HTMLElement|null} Host wrapper element in document body */
  #hostContainer = null;

  /** @type {ShadowRoot|null} Closed shadow root instance */
  #shadowRoot = null;

  /**
   * Initializes the UI Manager and registers lifecycle hooks.
   */
  initialize() {
    lifecycleManager.onMount(() => this.#mountUi());
    lifecycleManager.onUnmount(() => this.#unmountUi());
    logger.debug('UIManager initialized and subscribed to lifecycle hooks.');
  }

  /**
   * Retrieves the active closed Shadow Root instance.
   * @returns {ShadowRoot|null}
   */
  getShadowRoot() {
    return this.#shadowRoot;
  }

  /**
   * Mounts the UI overlay into the host document body.
   */
  #mountUi() {
    if (this.#hostContainer && document.getElementById(UI_ELEMENT_IDS.HOST_CONTAINER)) {
      return; // Already mounted
    }

    // Create host container with maximum z-index isolate
    this.#hostContainer = createElement('div', {
      id: UI_ELEMENT_IDS.HOST_CONTAINER,
      styles: {
        position: 'fixed',
        top: '0',
        left: '0',
        width: '100%',
        height: '100%',
        zIndex: String(UI_Z_INDEX.ROOT_OVERLAY),
        pointerEvents: 'none' // Let clicks pass through empty space
      }
    });

    // Attach closed Shadow DOM to prevent host CSS bleed and external JS inspection
    this.#shadowRoot = this.#hostContainer.attachShadow({ mode: 'closed' });

    // Inject styles and components
    this.#injectStyles();
    themeManager.initialize(this.#shadowRoot);
    overlayPanel.mount(this.#shadowRoot);

    document.body.appendChild(this.#hostContainer);
    logger.info('Vault Clean UI successfully mounted into Shadow DOM.');
  }

  /**
   * Unmounts the UI overlay and cleans up all child components.
   */
  #unmountUi() {
    if (!this.#hostContainer) {
      return;
    }

    overlayPanel.unmount();
    themeManager.destroy();

    if (this.#shadowRoot) {
      emptyContainer(this.#shadowRoot);
      this.#shadowRoot = null;
    }

    if (this.#hostContainer.parentNode) {
      this.#hostContainer.parentNode.removeChild(this.#hostContainer);
    }
    
    this.#hostContainer = null;
    logger.info('Vault Clean UI unmounted and removed from host DOM.');
  }

  /**
   * Fetches and injects compiled CSS into the Shadow Root.
   */
  #injectStyles() {
    if (!this.#shadowRoot) return;

    // In a real build pipeline, CSS text would be imported as a string.
    // For this module structure, we create a link element pointing to the extension CSS.
    // Ensure css/vault-clean.css and css/components.css are present in manifest web_accessible_resources.
    if (typeof chrome !== 'undefined' && chrome.runtime?.getURL) {
      const resetLink = createElement('link', {
        attributes: {
          rel: 'stylesheet',
          href: chrome.runtime.getURL('css/vault-clean.css')
        }
      });
      const componentLink = createElement('link', {
        attributes: {
          rel: 'stylesheet',
          href: chrome.runtime.getURL('css/components.css')
        }
      });

      this.#shadowRoot.appendChild(resetLink);
      this.#shadowRoot.appendChild(componentLink);
    } else {
      logger.warn('Chrome runtime getURL not available for stylesheet injection.');
    }
  }
}

export const uiManager = new UIManager();
