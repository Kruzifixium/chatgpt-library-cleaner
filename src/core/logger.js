/**
 * @fileoverview Structured Multi-Level Logger for Vault Clean.
 * Honors feature flags (LOG_LEVEL, DEBUG_MODE) and emits log events to listeners.
 * @module core/logger
 */

import { FEATURE_FLAGS, LOG_LEVELS } from '../config/flags.js';

/**
 * Priority severity weights for log levels.
 * @type {Record<string, number>}
 */
const LOG_PRIORITY = Object.freeze({
  [LOG_LEVELS.DEBUG]: 10,
  [LOG_LEVELS.INFO]: 20,
  [LOG_LEVELS.WARN]: 30,
  [LOG_LEVELS.ERROR]: 40,
  [LOG_LEVELS.NONE]: 100
});

/**
 * @typedef {Object} LogEntry
 * @property {string} level - Severity level name
 * @property {string} message - Main log message
 * @property {number} timestamp - Log timestamp (Epoch ms)
 * @property {unknown[]} [args] - Additional context details
 */

class Logger {
  /** @type {((entry: LogEntry) => void)[]} */
  #subscribers = [];

  /**
   * Internal logger evaluator.
   * @param {string} level - Log level.
   * @param {string} message - Main text.
   * @param {unknown[]} args - Extra details.
   */
  #log(level, message, args) {
    const currentLevel = FEATURE_FLAGS.LOG_LEVEL || LOG_LEVELS.INFO;
    const minPriority = LOG_PRIORITY[currentLevel] ?? LOG_PRIORITY[LOG_LEVELS.INFO];
    const itemPriority = LOG_PRIORITY[level] ?? LOG_PRIORITY[LOG_LEVELS.INFO];

    if (itemPriority < minPriority && !FEATURE_FLAGS.DEBUG_MODE) {
      return;
    }

    const timestamp = Date.now();
    const entry = Object.freeze({
      level,
      message,
      timestamp,
      args: args.length > 0 ? args : undefined
    });

    const prefix = `[VaultClean:${level}] [${new Date(timestamp).toLocaleTimeString()}]`;

    switch (level) {
      case LOG_LEVELS.DEBUG:
        console.debug(prefix, message, ...args);
        break;
      case LOG_LEVELS.INFO:
        console.info(prefix, message, ...args);
        break;
      case LOG_LEVELS.WARN:
        console.warn(prefix, message, ...args);
        break;
      case LOG_LEVELS.ERROR:
        console.error(prefix, message, ...args);
        break;
      default:
        console.log(prefix, message, ...args);
    }

    this.#notifySubscribers(entry);
  }

  /**
   * Log DEBUG level diagnostic message.
   * @param {string} message - Message body.
   * @param {...unknown} args - Context arguments.
   */
  debug(message, ...args) {
    this.#log(LOG_LEVELS.DEBUG, message, args);
  }

  /**
   * Log INFO level message.
   * @param {string} message - Message body.
   * @param {...unknown} args - Context arguments.
   */
  info(message, ...args) {
    this.#log(LOG_LEVELS.INFO, message, args);
  }

  /**
   * Log WARN level warning message.
   * @param {string} message - Message body.
   * @param {...unknown} args - Context arguments.
   */
  warn(message, ...args) {
    this.#log(LOG_LEVELS.WARN, message, args);
  }

  /**
   * Log ERROR level error message.
   * @param {string} message - Message body.
   * @param {...unknown} args - Context arguments.
   */
  error(message, ...args) {
    this.#log(LOG_LEVELS.ERROR, message, args);
  }

  /**
   * Subscribe a callback listener to real-time log entries.
   * @param {(entry: LogEntry) => void} callback - Listener function.
   * @returns {() => void} Teardown unsubscribe function.
   */
  subscribe(callback) {
    if (typeof callback === 'function' && !this.#subscribers.includes(callback)) {
      this.#subscribers.push(callback);
    }
    return () => {
      this.#subscribers = this.#subscribers.filter((s) => s !== callback);
    };
  }

  /**
   * Safely notify subscribers.
   * @param {LogEntry} entry - Log entry.
   */
  #notifySubscribers(entry) {
    for (const sub of this.#subscribers) {
      try {
        sub(entry);
      } catch {
        // Prevent subscriber errors from disrupting logging flow
      }
    }
  }
}

export const logger = new Logger();
