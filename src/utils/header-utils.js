/**
 * @fileoverview HTTP Header Normalization and Credential Extraction Helpers for Vault Clean.
 * Centralizes header parsing, Bearer token extraction, and authorization header sanitization.
 * @module utils/header-utils
 */

/**
 * Header key constant for HTTP Authorization.
 * @type {string}
 */
export const AUTHORIZATION_HEADER_KEY = 'authorization';

/**
 * Normalizes HTTP headers from various input formats (Headers instance, Array of pairs, or Object)
 * into a unified lowercase-key record object.
 * @param {Headers|Record<string, string>|[string, string][]|null|undefined} rawHeaders - Input headers.
 * @returns {Record<string, string>} Normalized object mapping lowercase header names to values.
 */
export function normalizeHeaders(rawHeaders) {
  const normalized = {};

  if (!rawHeaders) {
    return normalized;
  }

  if (typeof Headers !== 'undefined' && rawHeaders instanceof Headers) {
    rawHeaders.forEach((value, key) => {
      normalized[key.toLowerCase()] = value;
    });
    return normalized;
  }

  if (Array.isArray(rawHeaders)) {
    for (const item of rawHeaders) {
      if (Array.isArray(item) && item.length >= 2) {
        const [key, val] = item;
        if (typeof key === 'string' && typeof val === 'string') {
          normalized[key.toLowerCase()] = val;
        }
      } else if (item && typeof item === 'object' && 'name' in item && 'value' in item) {
        const name = String(item.name);
        const value = String(item.value);
        normalized[name.toLowerCase()] = value;
      }
    }
    return normalized;
  }

  if (typeof rawHeaders === 'object') {
    for (const [key, val] of Object.entries(rawHeaders)) {
      if (typeof key === 'string' && typeof val === 'string') {
        normalized[key.toLowerCase()] = val;
      }
    }
  }

  return normalized;
}

/**
 * Extracts raw Bearer token string from an Authorization header value.
 * @param {string|null|undefined} authHeaderValue - Raw 'Bearer <token>' string value.
 * @returns {string|null} Extracted JWT/Bearer token string or null if absent/invalid.
 */
export function extractBearerToken(authHeaderValue) {
  if (typeof authHeaderValue !== 'string') {
    return null;
  }

  const trimmed = authHeaderValue.trim();
  if (!trimmed) {
    return null;
  }

  const match = /^Bearer\s+(.+)$/i.exec(trimmed);
  if (match && match[1]) {
    return match[1].trim();
  }

  return null;
}

/**
 * Validates whether an authorization token string satisfies baseline structural requirements.
 * Checks for minimum length and valid character set without throwing exceptions.
 * @param {unknown} token - Token string to validate.
 * @returns {boolean} True if token appears structurally valid, false otherwise.
 */
export function isValidAuthToken(token) {
  if (typeof token !== 'string') {
    return false;
  }

  const trimmed = token.trim();
  // Valid JWT tokens typically consist of three base64url encoded parts separated by dots,
  // or a custom bearer token string of significant length (> 20 chars).
  return trimmed.length >= 20 && !/\s/.test(trimmed);
}
