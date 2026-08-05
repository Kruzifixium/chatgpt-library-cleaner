/**
 * @fileoverview Native Fetch API Wrapper with AbortController and Retry Logic for Vault Clean.
 * Executes REST calls to ChatGPT endpoints using intercepted volatile credentials.
 * @module services/api-client
 */

import { memoryStore } from './memory-store.js';
import { rateLimiter } from './rate-limiter.js';
import { DELAYS } from '../config/timings.js';
import { withTimeout } from '../utils/async-utils.js';
import { logger } from '../core/logger.js';

/**
 * @typedef {Object} ApiResponse
 * @property {boolean} ok - Whether request succeeded with 2xx HTTP status
 * @property {number} status - HTTP status code
 * @property {unknown} [data] - Parsed response payload
 * @property {string} [error] - Error message if request failed
 */

class ApiClient {
  /**
   * Internal HTTP fetch wrapper.
   * @param {string} url - Target REST API URL.
   * @param {RequestInit} [options={}] - Fetch configuration options.
   * @param {AbortSignal} [externalSignal] - User/Task cancel AbortSignal.
   * @returns {Promise<ApiResponse>} Formatted API response envelope.
   */
  async request(url, options = {}, externalSignal) {
    const token = memoryStore.getAuthToken();
    if (!token) {
      return { ok: false, status: 401, error: 'Unauthorized: No active Bearer token in memory.' };
    }

    await rateLimiter.throttle(externalSignal);

    const headers = new Headers(options.headers || {});
    headers.set('Authorization', `Bearer ${token}`);
    headers.set('Content-Type', 'application/json');

    const controller = new AbortController();

    const onAbort = () => controller.abort();
    if (externalSignal) {
      externalSignal.addEventListener('abort', onAbort, { once: true });
    }

    try {
      const fetchPromise = fetch(url, {
        ...options,
        headers,
        signal: controller.signal
      });

      const response = await withTimeout(
        fetchPromise,
        DELAYS.HTTP_REQUEST_TIMEOUT_MS,
        'Network fetch timed out.'
      );

      if (response.status === 429) {
        rateLimiter.registerRateLimitError();
        return { ok: false, status: 429, error: 'Rate limit exceeded (HTTP 429).' };
      }

      if (!response.ok) {
        return {
          ok: false,
          status: response.status,
          error: `HTTP Error ${response.status}: ${response.statusText}`
        };
      }

      rateLimiter.registerSuccess();

      let data = null;
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        data = await response.json();
      }

      return { ok: true, status: response.status, data };
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      const errorMsg = isAbort ? 'Request cancelled by user.' : (err instanceof Error ? err.message : String(err));
      
      logger.warn(`API Client request error to ${url}:`, errorMsg);
      return { ok: false, status: 0, error: errorMsg };
    } finally {
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onAbort);
      }
    }
  }
}

export const apiClient = new ApiClient();
