/**
 * @fileoverview Host Document Mutation Observer for Vault Clean.
 * Monitors dynamic element injections and layout shifts within the host DOM.
 * @module observers/dom-observer
 */

import { DELAYS } from '../config/timings.js';
import { queryWithFallbacks } from '../config/selectors.js';
import { isElementVisible } from '../utils/dom-utils.js';
import { FEATURE_FLAGS } from '../config/flags.js';
import { logger } from '../core/logger.js';
import { pollUntil } from '../utils/async-utils.js';

class DomObserver {
  /** @type {MutationObserver|null} Active mutation observer instance */
  #observer = null;

  /** @type {number|null} Debounce timer for mutation callbacks */
  #debounceTimer = null;

  /** @type {Set<Function>} Registered callback listeners for DOM changes */
  #listeners = new Set();

  /**
   * Starts observing the host document body for structural mutations.
   */
  startObserving() {
    if (this.#observer || typeof document === 'undefined') {
      return;
    }

    this.#observer = new MutationObserver((mutations) => this.#handleMutations(mutations));
    
    this.#observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: false // Focus only on structural DOM injection/removal
    });

    logger.debug('DomObserver started monitoring host document.');
  }

  /**
   * Stops observing mutations and clears active timers.
   */
  stopObserving() {
    if (this.#observer) {
      this.#observer.disconnect();
      this.#observer = null;
    }

    if (this.#debounceTimer !== null) {
      clearTimeout(this.#debounceTimer);
      this.#debounceTimer = null;
    }

    logger.debug('DomObserver stopped and disconnected.');
  }

  /**
   * Internal mutation handler with debouncing and optional verbose logging.
   * @param {MutationRecord[]} mutations - Array of recorded DOM mutations.
   */
  #handleMutations(mutations) {
    if (FEATURE_FLAGS.ENABLE_MUTATION_LOGGING) {
      logger.debug(`DomObserver detected ${mutations.length} mutations.`);
    }

    if (this.#debounceTimer !== null) {
      clearTimeout(this.#debounceTimer);
    }

    this.#debounceTimer = setTimeout(() => {
      this.#debounceTimer = null;
      this.#notifyListeners();
    }, DELAYS.DOM_MUTATION_DEBOUNCE_MS);
  }

  /**
   * Dispatches change notification to all registered listeners.
   */
  #notifyListeners() {
    for (const listener of this.#listeners) {
      try {
        listener();
      } catch (err) {
        logger.error('Error executing DomObserver listener callback:', err);
      }
    }
  }

  /**
   * Subscribes a callback to execute when debounced DOM mutations occur.
   * @param {Function} callback - Function to execute on DOM changes.
   * @returns {() => void} Teardown unsubscribe function.
   */
  onChange(callback) {
    if (typeof callback === 'function') {
      this.#listeners.add(callback);
    }
    return () => {
      this.#listeners.delete(callback);
    };
  }

  /**
   * Waits asynchronously until an element matching the provided selector array appears and is visible.
   * @param {readonly string[]} selectorFallbacks - Array of CSS selectors to try.
   * @param {number} [timeoutMs=DELAYS.DOM_POLL_TIMEOUT_MS] - Maximum wait time.
   * @returns {Promise<Element>} Resolves with the visible element or rejects if not found.
   */
  async waitForElement(selectorFallbacks, timeoutMs = DELAYS.DOM_POLL_TIMEOUT_MS) {
    return pollUntil(() => {
      const el = queryWithFallbacks(selectorFallbacks);
      return isElementVisible(el) ? el : null;
    }, DELAYS.DOM_POLL_INTERVAL_MS, timeoutMs);
  }

  /**
   * Cleans up observer, timers, and flushes all listeners.
   */
  destroy() {
    this.stopObserving();
    this.#listeners.clear();
    logger.debug('DomObserver destroyed.');
  }
}

export const domObserver = new DomObserver();
