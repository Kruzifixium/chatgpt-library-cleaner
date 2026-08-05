/**
 * @fileoverview Lifecycle and SPA Route Orchestration Manager for Vault Clean.
 * Manages mount/unmount dynamics, route transition detection, and component teardown.
 * @module core/lifecycle-manager
 */

import { ROUTE_PATTERNS } from '../config/selectors.js';
import { stateStore } from './state-store.js';
import { eventBus, SYSTEM_EVENTS } from './event-bus.js';
import { logger } from './logger.js';

class LifecycleManager {
  /** @type {boolean} */
  #isInitialized = false;

  /** @type {(() => void)[]} */
  #mountHandlers = [];

  /** @type {(() => void)[]} */
  #unmountHandlers = [];

  /**
   * Initializes the LifecycleManager and sets up route monitoring listeners.
   */
  initialize() {
    if (this.#isInitialized) {
      return;
    }

    this.#isInitialized = true;
    this.#evaluateCurrentRoute();

    logger.debug('LifecycleManager initialized.');
  }

  /**
   * Evaluates the current window location pathname and mounts/unmounts components accordingly.
   */
  #evaluateCurrentRoute() {
    const currentPath = window.location.pathname;
    stateStore.setState({ activeRoute: currentPath });

    const isLibraryPage = ROUTE_PATTERNS.LIBRARY_PAGE.test(currentPath);
    const currentState = stateStore.getState();

    if (isLibraryPage && !currentState.isMounted) {
      this.mount();
    } else if (!isLibraryPage && currentState.isMounted) {
      this.unmount();
    }
  }

  /**
   * Triggers mount handlers when navigating onto a supported library route.
   */
  mount() {
    const state = stateStore.getState();
    if (state.isMounted) {
      return;
    }

    logger.info('Mounting Vault Clean overlay on library route.');
    stateStore.setState({ isMounted: true });

    for (const handler of this.#mountHandlers) {
      try {
        handler();
      } catch (err) {
        logger.error('Error executing lifecycle mount handler:', err);
      }
    }

    eventBus.emit(SYSTEM_EVENTS.UI_MOUNT_CHANGED, { isMounted: true });
  }

  /**
   * Triggers unmount handlers when navigating away from library route.
   */
  unmount() {
    const state = stateStore.getState();
    if (!state.isMounted) {
      return;
    }

    logger.info('Unmounting Vault Clean overlay from non-library route.');
    stateStore.setState({ isMounted: false });

    for (const handler of this.#unmountHandlers) {
      try {
        handler();
      } catch (err) {
        logger.error('Error executing lifecycle unmount handler:', err);
      }
    }

    eventBus.emit(SYSTEM_EVENTS.UI_MOUNT_CHANGED, { isMounted: false });
  }

  /**
   * Handles SPA route change events broadcast by route observer.
   * @param {string} newPathname - New route path string.
   */
  handleRouteChange(newPathname) {
    logger.debug(`SPA Route transition detected: ${newPathname}`);
    this.#evaluateCurrentRoute();
    eventBus.emit(SYSTEM_EVENTS.ROUTE_CHANGED, { newPathname });
  }

  /**
   * Registers a callback handler to execute during UI mounting.
   * @param {() => void} handler - Mount function.
   */
  onMount(handler) {
    if (typeof handler === 'function' && !this.#mountHandlers.includes(handler)) {
      this.#mountHandlers.push(handler);
    }
  }

  /**
   * Registers a callback handler to execute during UI unmounting.
   * @param {() => void} handler - Unmount function.
   */
  onUnmount(handler) {
    if (typeof handler === 'function' && !this.#unmountHandlers.includes(handler)) {
      this.#unmountHandlers.push(handler);
    }
  }

  /**
   * Cleans up lifecycle manager state and handlers.
   */
  destroy() {
    this.unmount();
    this.#mountHandlers = [];
    this.#unmountHandlers = [];
    this.#isInitialized = false;
    logger.debug('LifecycleManager destroyed.');
  }
}

export const lifecycleManager = new LifecycleManager();
