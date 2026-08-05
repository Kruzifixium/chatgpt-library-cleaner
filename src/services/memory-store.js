/**
 * @fileoverview Volatile Credential Memory Store for Vault Clean.
 * Holds intercepted auth tokens strictly in RAM with automatic TTL expiration.
 * @module services/memory-store
 */

import { DELAYS } from '../config/timings.js';
import { extractBearerToken, isValidAuthToken } from '../utils/header-utils.js';
import { eventBus, SYSTEM_EVENTS } from '../core/event-bus.js';
import { stateStore } from '../core/state-store.js';
import { logger } from '../core/logger.js';

class MemoryStore {
  /** @type {string|null} Volatile Bearer token */
  #authToken = null;

  /** @type {number} Timestamp (ms) when stored token expires */
  #expiresAt = 0;

  /** @type {Record<string, string>} Raw normalized headers */
  #headers = {};

  /**
   * Caches authorization headers and extracts Bearer token in RAM.
   * @param {Record<string, string>} normalizedHeaders - Lowercase header key map.
   */
  setAuthHeaders(normalizedHeaders) {
    if (!normalizedHeaders || typeof normalizedHeaders !== 'object') {
      return;
    }

    const rawAuth = normalizedHeaders['authorization'];
    const extractedToken = extractBearerToken(rawAuth);

    if (extractedToken && isValidAuthToken(extractedToken)) {
      this.#authToken = extractedToken;
      this.#headers = { ...normalizedHeaders };
      this.#expiresAt = Date.now() + DELAYS.AUTH_HEADER_TTL_MS;

      stateStore.setState({ isAuthenticated: true });
      eventBus.emit(SYSTEM_EVENTS.AUTH_STATUS_CHANGED, { isAuthenticated: true });
      logger.info('Captured valid Bearer authorization token into volatile MemoryStore.');
    }
  }

  /**
   * Retrieves active Bearer token if valid and non-expired.
   * @returns {string|null} Active Bearer token string or null if absent/expired.
   */
  getAuthToken() {
    if (!this.#authToken) {
      return null;
    }

    if (Date.now() > this.#expiresAt) {
      logger.warn('Volatile authorization token TTL expired. Purging credentials.');
      this.clear();
      return null;
    }

    return this.#authToken;
  }

  /**
   * Retrieves cloned snapshot of captured headers if valid.
   * @returns {Record<string, string>} Header copy.
   */
  getHeaders() {
    if (!this.getAuthToken()) {
      return {};
    }
    return { ...this.#headers };
  }

  /**
   * Purges cached credentials from volatile RAM memory.
   */
  clear() {
    this.#authToken = null;
    this.#expiresAt = 0;
    this.#headers = {};

    stateStore.setState({ isAuthenticated: false });
    eventBus.emit(SYSTEM_EVENTS.AUTH_STATUS_CHANGED, { isAuthenticated: false });
    logger.debug('MemoryStore credentials purged.');
  }
}

export const memoryStore = new MemoryStore();
