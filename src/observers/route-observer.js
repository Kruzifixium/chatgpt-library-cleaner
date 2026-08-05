/**
 * @fileoverview SPA Route Mutation Observer for Vault Clean.
 * Listens to secure bridge events for route changes from the MAIN world.
 * @module observers/route-observer
 */

import { lifecycleManager } from '../core/lifecycle-manager.js';
import { DELAYS } from '../config/timings.js';
import { logger } from '../core/logger.js';
import { secureBridge } from '../core/secure-bridge.js';
import { MESSAGE_ACTIONS } from '../core/message-types.js';

class RouteObserver {
  /** @type {boolean} Flag indicating if observer is currently active */
  #isObserving = false;

  /** @type {(() => void)|null} Cleanup function for bridge listener */
  #bridgeUnsubscribe = null;

  /** @type {number|null} Debounce timer reference */
  #debounceTimer = null;

  /**
   * Starts observing route changes by subscribing to secure bridge events.
   */
  startObserving() {
    if (this.#isObserving) {
      return;
    }

    this.#isObserving = true;

    this.#bridgeUnsubscribe = secureBridge.onMessage((envelope) => {
      if (envelope.action === MESSAGE_ACTIONS.HOST_ROUTE_CHANGED) {
        const payload = /** @type {{ pathname?: string }} */ (envelope.payload);
        this.#handleRouteMutated(payload?.pathname || window.location.pathname);
      }
    });

    logger.debug('RouteObserver started listening to MAIN world route events.');
  }

  /**
   * Stops observing route changes and detaches listeners.
   */
  stopObserving() {
    if (!this.#isObserving) {
      return;
    }

    this.#isObserving = false;

    if (this.#bridgeUnsubscribe) {
      this.#bridgeUnsubscribe();
      this.#bridgeUnsubscribe = null;
    }

    if (this.#debounceTimer !== null) {
      clearTimeout(this.#debounceTimer);
      this.#debounceTimer = null;
    }

    logger.debug('RouteObserver stopped and listeners detached.');
  }

  /**
   * Handles detected route mutations with debouncing to prevent event storms.
   * @param {string} pathname 
   */
  #handleRouteMutated(pathname) {
    if (this.#debounceTimer !== null) {
      clearTimeout(this.#debounceTimer);
    }

    this.#debounceTimer = setTimeout(() => {
      this.#debounceTimer = null;
      if (this.#isObserving) {
        lifecycleManager.handleRouteChange(pathname);
      }
    }, DELAYS.ROUTE_DEBOUNCE_MS);
  }
}

export const routeObserver = new RouteObserver();
