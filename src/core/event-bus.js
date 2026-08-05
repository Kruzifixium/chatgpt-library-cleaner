/**
 * @fileoverview Decoupled In-Memory Event Bus for Vault Clean.
 * Implements a publish-subscribe pattern for application-wide event dispatching.
 * @module core/event-bus
 */

/**
 * Standard system event names.
 * @enum {string}
 * @readonly
 */
export const SYSTEM_EVENTS = Object.freeze({
  /** Emitted when application state updates */
  STATE_CHANGED: 'state:changed',
  /** Emitted on SPA route navigation */
  ROUTE_CHANGED: 'route:changed',
  /** Emitted when authorization token status changes */
  AUTH_STATUS_CHANGED: 'auth:status_changed',
  /** Emitted during deletion task progress */
  TASK_PROGRESS: 'task:progress',
  /** Emitted when deletion process completes or halts */
  TASK_COMPLETED: 'task:completed',
  /** Emitted when UI overlay mount/unmount occurs */
  UI_MOUNT_CHANGED: 'ui:mount_changed'
});

class EventBus {
  /** @type {Map<string, Set<Function>>} */
  #listeners = new Map();

  /**
   * Subscribes a listener function to a specific event.
   * @param {string} eventName - Name of the event to listen for.
   * @param {Function} callback - Callback function to invoke on event broadcast.
   * @returns {() => void} Unsubscribe cleanup function.
   */
  on(eventName, callback) {
    if (typeof eventName !== 'string' || !eventName.trim()) {
      throw new Error('[VaultClean:EventBus] Event name must be a non-empty string.');
    }
    if (typeof callback !== 'function') {
      throw new Error('[VaultClean:EventBus] Listener callback must be a function.');
    }

    const name = eventName.trim();
    if (!this.#listeners.has(name)) {
      this.#listeners.set(name, new Set());
    }

    const set = this.#listeners.get(name);
    set.add(callback);

    return () => {
      this.off(name, callback);
    };
  }

  /**
   * Unsubscribes a listener callback from an event.
   * @param {string} eventName - Event name.
   * @param {Function} callback - Callback function to remove.
   */
  off(eventName, callback) {
    if (typeof eventName !== 'string' || !this.#listeners.has(eventName)) {
      return;
    }
    const set = this.#listeners.get(eventName);
    set.delete(callback);
    if (set.size === 0) {
      this.#listeners.delete(eventName);
    }
  }

  /**
   * Publishes an event to all subscribed listeners asynchronously.
   * @param {string} eventName - Name of the event to broadcast.
   * @param {unknown} [payload] - Optional event payload object.
   */
  emit(eventName, payload) {
    if (typeof eventName !== 'string' || !this.#listeners.has(eventName)) {
      return;
    }

    const set = this.#listeners.get(eventName);
    for (const listener of set) {
      try {
        listener(payload);
      } catch (err) {
        console.error(`[VaultClean:EventBus] Exception in listener for event "${eventName}":`, err);
      }
    }
  }

  /**
   * Removes all event listeners across all topics.
   */
  clearAll() {
    this.#listeners.clear();
  }
}

export const eventBus = new EventBus();
