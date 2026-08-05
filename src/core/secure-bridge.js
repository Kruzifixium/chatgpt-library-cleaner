/**
 * @fileoverview Authenticated Cross-World Secure Communication Bridge for Vault Clean.
 * Manages postMessage communication between MAIN and ISOLATED execution contexts.
 * @module core/secure-bridge
 */

import { generateNonce } from '../utils/crypto-utils.js';
import { MESSAGE_DIRECTIONS, MESSAGE_ACTIONS, createMessageEnvelope, isValidMessageEnvelope } from './message-types.js';
import { FEATURE_FLAGS } from '../config/flags.js';
import { logger } from './logger.js';

class SecureBridge {
  /** @type {string|null} */
  #sessionNonce = null;

  /** @type {((message: ReturnType<typeof createMessageEnvelope>) => void)[]} */
  #messageListeners = [];

  /** @type {((event: MessageEvent) => void)|null} */
  #boundWindowListener = null;

  /**
   * Initializes the secure bridge and registers nonces.
   * @param {string} [initialNonce] - Pre-shared session nonce token.
   */
  initialize(initialNonce) {
    if (initialNonce && typeof initialNonce === 'string') {
      this.#sessionNonce = initialNonce.trim();
    } else {
      this.#sessionNonce = generateNonce(16);
    }

    this.#attachWindowListener();
    logger.debug('SecureBridge initialized with active session nonce.');
  }

  /**
   * Retrieves current active session security nonce token.
   * @returns {string|null} Current session nonce or null if uninitialized.
   */
  getSessionNonce() {
    return this.#sessionNonce;
  }

  /**
   * Attaches window message listener for cross-world postMessage handling.
   */
  #attachWindowListener() {
    if (this.#boundWindowListener) {
      return;
    }

    this.#boundWindowListener = (event) => this.#handleWindowMessage(event);
    window.addEventListener('message', this.#boundWindowListener);
  }

  /**
   * Evaluates and processes incoming window message events.
   * @param {MessageEvent} event - Raw postMessage event.
   */
  #handleWindowMessage(event) {
    // 1. Enforce strict origin domain check if required by feature flags
    if (FEATURE_FLAGS.STRICT_ORIGIN_CHECK) {
      if (!event.origin.includes('chatgpt.com')) {
        return;
      }
    }

    // 2. Validate basic envelope structure
    if (!isValidMessageEnvelope(event.data)) {
      return;
    }

    const envelope = /** @type {ReturnType<typeof createMessageEnvelope>} */ (event.data);

    // 3. Verify session nonce match to prevent replay or untrusted injection
    if (this.#sessionNonce && envelope.nonce !== this.#sessionNonce) {
      logger.warn('SecureBridge rejected message with mismatched session nonce token.');
      return;
    }

    // 4. Dispatch valid messages to registered bridge subscribers
    for (const listener of this.#messageListeners) {
      try {
        listener(envelope);
      } catch (err) {
        logger.error('Error in SecureBridge message subscriber callback:', err);
      }
    }
  }

  /**
   * Sends an authenticated message envelope across the window postMessage boundary.
   * @param {keyof typeof MESSAGE_DIRECTIONS} direction - Direction constant.
   * @param {keyof typeof MESSAGE_ACTIONS} action - Action constant.
   * @param {Record<string, unknown>} [payload={}] - Payload object.
   */
  postMessage(direction, action, payload = {}) {
    if (!this.#sessionNonce) {
      throw new Error('[VaultClean:SecureBridge] Cannot postMessage before SecureBridge initialization.');
    }

    const envelope = createMessageEnvelope(direction, action, this.#sessionNonce, payload);
    window.postMessage(envelope, 'https://chatgpt.com');
  }

  /**
   * Registers a subscriber callback for validated incoming bridge messages.
   * @param {(message: ReturnType<typeof createMessageEnvelope>) => void} callback - Subscriber.
   * @returns {() => void} Teardown unbind function.
   */
  onMessage(callback) {
    if (typeof callback === 'function' && !this.#messageListeners.includes(callback)) {
      this.#messageListeners.push(callback);
    }
    return () => {
      this.#messageListeners = this.#messageListeners.filter((cb) => cb !== callback);
    };
  }

  /**
   * Destroys bridge listeners and clears session state.
   */
  destroy() {
    if (this.#boundWindowListener) {
      window.removeEventListener('message', this.#boundWindowListener);
      this.#boundWindowListener = null;
    }
    this.#messageListeners = [];
    this.#sessionNonce = null;
    logger.debug('SecureBridge destroyed and listeners detached.');
  }
}

export const secureBridge = new SecureBridge();
