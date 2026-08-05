/**
 * @fileoverview Message Payload Envelopes, Actions, and Schemas for Vault Clean.
 * Centralizes cross-world message action types, direction constants, and validation helpers.
 * @module core/message-types
 */

/**
 * Inter-world execution directions.
 * @enum {string}
 * @readonly
 */
export const MESSAGE_DIRECTIONS = Object.freeze({
  /** Message sent from MAIN execution world to ISOLATED content script */
  MAIN_TO_ISOLATED: 'VC_MAIN_TO_ISOLATED',
  /** Message sent from ISOLATED content script to MAIN execution world */
  ISOLATED_TO_MAIN: 'VC_ISOLATED_TO_MAIN'
});

/**
 * Message action identifier types.
 * @enum {string}
 * @readonly
 */
export const MESSAGE_ACTIONS = Object.freeze({
  /** Emitted by MAIN world when authorization headers are intercepted */
  AUTH_HEADERS_CAPTURED: 'AUTH_HEADERS_CAPTURED',
  /** Handshake ping to verify bridge connectivity */
  BRIDGE_PING: 'BRIDGE_PING',
  /** Handshake pong response */
  BRIDGE_PONG: 'BRIDGE_PONG',
  /** Execution error notification across bridge */
  BRIDGE_ERROR: 'BRIDGE_ERROR',
  /** Emitted by MAIN world when SPA history route changes */
  HOST_ROUTE_CHANGED: 'HOST_ROUTE_CHANGED',
  /** Command from ISOLATED to MAIN to start capturing network requests */
  CAPTURE_START: 'CAPTURE_START',
  /** Command from ISOLATED to MAIN to stop capturing network requests */
  CAPTURE_STOP: 'CAPTURE_STOP',
  /** MAIN world confirms capture is ready */
  CAPTURE_READY: 'CAPTURE_READY',
  /** MAIN world emits captured network request data */
  NETWORK_REQUEST_CAPTURED: 'NETWORK_REQUEST_CAPTURED'
});

/**
 * @typedef {Object} MessageEnvelope
 * @property {string} direction - Execution direction (from MESSAGE_DIRECTIONS)
 * @property {string} action - Action type identifier (from MESSAGE_ACTIONS)
 * @property {string} nonce - Unique session token generated via crypto-utils
 * @property {number} timestamp - Creation timestamp (Epoch ms)
 * @property {Record<string, unknown>} payload - Action payload data
 */

/**
 * Creates a frozen, validated inter-world message envelope.
 * @param {keyof typeof MESSAGE_DIRECTIONS} direction - Message direction.
 * @param {keyof typeof MESSAGE_ACTIONS} action - Action name.
 * @param {string} nonce - Session validation token.
 * @param {Record<string, unknown>} [payload={}] - Payload object.
 * @returns {Readonly<MessageEnvelope>} Immutable message envelope.
 */
export function createMessageEnvelope(direction, action, nonce, payload = {}) {
  if (!direction || !Object.values(MESSAGE_DIRECTIONS).includes(direction)) {
    throw new Error(`[VaultClean:MessageTypes] Invalid message direction: ${direction}`);
  }
  if (!action || !Object.values(MESSAGE_ACTIONS).includes(action)) {
    throw new Error(`[VaultClean:MessageTypes] Invalid message action: ${action}`);
  }
  if (typeof nonce !== 'string' || !nonce.trim()) {
    throw new Error('[VaultClean:MessageTypes] Nonce token is required for message envelope creation.');
  }

  return Object.freeze({
    direction,
    action,
    nonce: nonce.trim(),
    timestamp: Date.now(),
    payload: Object.freeze({ ...payload })
  });
}

/**
 * Validates if an incoming object conforms to the mandatory MessageEnvelope schema.
 * @param {unknown} data - Raw message data to inspect.
 * @returns {boolean} True if data is a valid MessageEnvelope, false otherwise.
 */
export function isValidMessageEnvelope(data) {
  if (!data || typeof data !== 'object') {
    return false;
  }

  const envelope = /** @type {Record<string, unknown>} */ (data);

  return (
    typeof envelope.direction === 'string' &&
    Object.values(MESSAGE_DIRECTIONS).includes(envelope.direction) &&
    typeof envelope.action === 'string' &&
    Object.values(MESSAGE_ACTIONS).includes(envelope.action) &&
    typeof envelope.nonce === 'string' &&
    envelope.nonce.trim().length > 0 &&
    typeof envelope.timestamp === 'number' &&
    typeof envelope.payload === 'object' &&
    envelope.payload !== null
  );
}
