/**
 * @fileoverview Centralized Reactive State Store for Vault Clean.
 * Manages runtime state, validates state mutations, and emits update notifications via EventBus.
 * @module core/state-store
 */

import { eventBus, SYSTEM_EVENTS } from './event-bus.js';
import { STORAGE_DEFAULTS } from '../config/storage-keys.js';

/**
 * Execution operational states for task runner.
 * @enum {string}
 * @readonly
 */
export const EXECUTION_STATES = Object.freeze({
  IDLE: 'IDLE',
  RUNNING: 'RUNNING',
  PAUSED: 'PAUSED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
  ERROR: 'ERROR'
});

/**
 * @typedef {Object} ApplicationState
 * @property {boolean} isMounted - Whether UI overlay is currently attached to host DOM
 * @property {boolean} isAuthenticated - Whether a valid auth token is cached
 * @property {keyof typeof EXECUTION_STATES} executionState - Current task execution state
 * @property {number} totalDeletedCount - Cumulative count of items deleted
 * @property {number} currentBatchProcessed - Processed item count in active batch
 * @property {number} currentBatchTotal - Total item count in active batch
 * @property {string} activeRoute - Current window.location pathname
 * @property {'dark'|'light'|'system'} theme - Active UI visual theme
 */

class StateStore {
  /** @type {ApplicationState} */
  #state;

  constructor() {
    this.#state = {
      isMounted: false,
      isAuthenticated: false,
      executionState: EXECUTION_STATES.IDLE,
      totalDeletedCount: STORAGE_DEFAULTS.vault_clean_total_deleted_count ?? 0,
      currentBatchProcessed: 0,
      currentBatchTotal: 0,
      activeRoute: typeof window !== 'undefined' ? window.location.pathname : '',
      theme: STORAGE_DEFAULTS.vault_clean_ui_theme ?? 'dark'
    };
  }

  /**
   * Returns a frozen snapshot of the current state.
   * @returns {Readonly<ApplicationState>} Immutable state snapshot.
   */
  getState() {
    return Object.freeze({ ...this.#state });
  }

  /**
   * Updates state properties defensively and notifies listeners on change.
   * @param {Partial<ApplicationState>} partialState - Key-value state changes to merge.
   */
  setState(partialState) {
    if (!partialState || typeof partialState !== 'object') {
      return;
    }

    let hasChanged = false;
    const previousState = { ...this.#state };

    for (const [key, value] of Object.entries(partialState)) {
      if (key in this.#state && this.#state[key] !== value) {
        // Enforce strict state validations
        if (key === 'executionState' && !Object.values(EXECUTION_STATES).includes(value)) {
          console.warn(`[VaultClean:StateStore] Invalid execution state ignored: ${value}`);
          continue;
        }

        this.#state[key] = value;
        hasChanged = true;
      }
    }

    if (hasChanged) {
      const newState = Object.freeze({ ...this.#state });
      eventBus.emit(SYSTEM_EVENTS.STATE_CHANGED, {
        previousState,
        newState
      });
    }
  }

  /**
   * Resets active batch execution counters to zero.
   */
  resetBatchProgress() {
    this.setState({
      currentBatchProcessed: 0,
      currentBatchTotal: 0,
      executionState: EXECUTION_STATES.IDLE
    });
  }
}

export const stateStore = new StateStore();
