/**
 * @fileoverview Cryptographic and Random Token Utilities for Vault Clean.
 * Provides secure single-use nonce generation and UUID token helpers for inter-world message verification.
 * @module utils/crypto-utils
 */

/**
 * Generates a cryptographically secure Version 4 UUID string.
 * Uses native Web Crypto API (`crypto.randomUUID`) with fallback to `crypto.getRandomValues`.
 * @returns {string} Standard V4 UUID string.
 */
export function generateUUID() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    
    // Per RFC 4122 section 4.4
    bytes[6] = (bytes[6] & 0x0f) | 0x40; // Version 4
    bytes[8] = (bytes[8] & 0x3f) | 0x80; // Variant 10xx

    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  throw new Error('[VaultClean:CryptoUtils] Web Crypto API is unavailable in current runtime environment.');
}

/**
 * Generates a single-use random session signature token of specified byte length.
 * @param {number} [length=16] - Length of random byte buffer to generate (must be > 0).
 * @returns {string} Hex-encoded random token string.
 */
export function generateNonce(length = 16) {
  const byteLength = Math.max(1, Math.floor(length));
  const bytes = new Uint8Array(byteLength);
  
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    throw new Error('[VaultClean:CryptoUtils] Secure random number generator unavailable.');
  }

  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Validates whether a given string adheres to standard UUID v4 format.
 * @param {unknown} value - Value to validate.
 * @returns {boolean} True if valid UUID v4 format, false otherwise.
 */
export function isValidUUID(value) {
  if (typeof value !== 'string') {
    return false;
  }
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(value);
}
