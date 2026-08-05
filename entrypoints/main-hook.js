/**
 * @fileoverview MAIN World Network Request Interceptor for Vault Clean.
 * Injected into the page's MAIN execution world to intercept XHR/fetch and capture auth tokens
 * and full network request details for delete request calibration.
 * @module entrypoints/main-hook
 */

import { normalizeHeaders, AUTHORIZATION_HEADER_KEY } from '../src/utils/header-utils.js';
import { MESSAGE_ACTIONS, MESSAGE_DIRECTIONS } from '../src/core/message-types.js';

(function installNetworkHook() {
  // Prevent duplicate injections
  if (window.__VAULT_CLEAN_HOOKED__) return;
  window.__VAULT_CLEAN_HOOKED__ = true;

  // Active session nonce to receive from ISOLATED world
  let activeSessionNonce = null;

  // Network capture state
  let captureActive = false;

  // Intercept SPA route changes from the MAIN world and notify ISOLATED world
  const notifyRoute = () => {
    if (activeSessionNonce) {
      window.postMessage({
        direction: MESSAGE_DIRECTIONS.MAIN_TO_ISOLATED,
        action: MESSAGE_ACTIONS.HOST_ROUTE_CHANGED,
        nonce: activeSessionNonce,
        timestamp: Date.now(),
        payload: { pathname: window.location.pathname }
      }, 'https://chatgpt.com');
    }
  };

  const originalPushState = window.history.pushState;
  if (originalPushState) {
    window.history.pushState = function (...args) {
      const result = originalPushState.apply(this, args);
      notifyRoute();
      return result;
    };
  }

  const originalReplaceState = window.history.replaceState;
  if (originalReplaceState) {
    window.history.replaceState = function (...args) {
      const result = originalReplaceState.apply(this, args);
      notifyRoute();
      return result;
    };
  }
  
  window.addEventListener('popstate', notifyRoute);

  /**
   * Posts a message to the ISOLATED world.
   * @param {string} action - Message action type
   * @param {Object} payload - Message payload
   */
  function postToIsolated(action, payload) {
    if (!activeSessionNonce) return;
    window.postMessage({
      direction: MESSAGE_DIRECTIONS.MAIN_TO_ISOLATED,
      action,
      nonce: activeSessionNonce,
      timestamp: Date.now(),
      payload
    }, 'https://chatgpt.com');
  }

  /**
   * Emits a captured network request to the ISOLATED world if capture is active.
   * @param {Object} record - Request/response metadata.
   */
  function emitRequest(record) {
    if (!captureActive) return;
    postToIsolated(MESSAGE_ACTIONS.NETWORK_REQUEST_CAPTURED, record);
  }

  /**
   * Converts a request body to a text string.
   * @param {*} body - The fetch body.
   * @returns {Promise<string>}
   */
  async function bodyToText(body) {
    if (body == null) return '';
    if (typeof body === 'string') return body;
    try {
      if (body instanceof URLSearchParams) return body.toString();
      if (body instanceof Blob) return await body.text();
      if (body instanceof ArrayBuffer) return new TextDecoder().decode(body);
      if (ArrayBuffer.isView(body)) return new TextDecoder().decode(body.buffer);
    } catch { /* fall through */ }
    try { return String(body); } catch { return ''; }
  }

  /**
   * Serializes headers to an array of [name, value] pairs.
   * @param {*} value - Headers input.
   * @returns {Array<[string, string]>}
   */
  function serializeHeaders(value) {
    try {
      return [...new Headers(value || undefined).entries()];
    } catch {
      return [];
    }
  }

  // Listen for initialization handshake and capture commands from ISOLATED world
  window.addEventListener('message', (event) => {
    if (event.origin !== 'https://chatgpt.com') return;

    const data = event.data;
    if (!data || typeof data !== 'object') return;

    // Handle bridge handshake
    if (
      data.direction === MESSAGE_DIRECTIONS.ISOLATED_TO_MAIN &&
      data.action === MESSAGE_ACTIONS.BRIDGE_PING
    ) {
      activeSessionNonce = data.nonce;
      
      // Acknowledge the ping
      window.postMessage({
        direction: MESSAGE_DIRECTIONS.MAIN_TO_ISOLATED,
        action: MESSAGE_ACTIONS.BRIDGE_PONG,
        nonce: activeSessionNonce,
        timestamp: Date.now(),
        payload: {}
      }, 'https://chatgpt.com');

      // Sync initial route state
      notifyRoute();
    }

    // Handle capture start command
    if (
      data.direction === MESSAGE_DIRECTIONS.ISOLATED_TO_MAIN &&
      data.action === MESSAGE_ACTIONS.CAPTURE_START
    ) {
      captureActive = true;
      postToIsolated(MESSAGE_ACTIONS.CAPTURE_READY, {});
    }

    // Handle capture stop command
    if (
      data.direction === MESSAGE_DIRECTIONS.ISOLATED_TO_MAIN &&
      data.action === MESSAGE_ACTIONS.CAPTURE_STOP
    ) {
      captureActive = false;
    }
  });

  // Monkey-patch window.fetch to intercept full requests and auth headers
  const originalFetch = window.fetch;
  if (originalFetch) {
    window.fetch = function vaultCleanFetch(input, init) {
      let requestClone = null;
      try {
        if (input instanceof Request) requestClone = input.clone();
      } catch { requestClone = null; }

      const url = typeof input === 'string' ? input : input?.url || '';
      const method = String(init?.method || input?.method || 'GET').toUpperCase();
      const headers = serializeHeaders(init?.headers || input?.headers || undefined);

      let bodyPromise;
      if (init && Object.prototype.hasOwnProperty.call(init, 'body')) {
        bodyPromise = bodyToText(init.body);
      } else if (requestClone && !['GET', 'HEAD'].includes(method)) {
        bodyPromise = requestClone.text().catch(() => '');
      } else {
        bodyPromise = Promise.resolve('');
      }

      // Emit auth headers if present
      try {
        if (init && init.headers && activeSessionNonce) {
          const normalized = normalizeHeaders(init.headers);
          if (normalized[AUTHORIZATION_HEADER_KEY]) {
            postToIsolated(MESSAGE_ACTIONS.AUTH_HEADERS_CAPTURED, { headers: normalized });
          }
        }
      } catch { /* ignore auth interception errors */ }

      const startedAt = Date.now();
      const responsePromise = originalFetch.apply(this, arguments);

      Promise.resolve(responsePromise).then(
        async (response) => {
          emitRequest({
            transport: 'fetch',
            url,
            method,
            headers,
            body: await bodyPromise,
            startedAt,
            endedAt: Date.now(),
            status: response.status,
            ok: response.ok
          });
        },
        async (error) => {
          emitRequest({
            transport: 'fetch',
            url,
            method,
            headers,
            body: await bodyPromise,
            startedAt,
            endedAt: Date.now(),
            status: 0,
            ok: false,
            error: String(error)
          });
        }
      );

      return responsePromise;
    };
  }

  // Monkey-patch XMLHttpRequest to intercept XHR requests
  const XHR = window.XMLHttpRequest;
  if (XHR) {
    const originalOpen = XHR.prototype.open;
    const originalSend = XHR.prototype.send;
    const originalSetRequestHeader = XHR.prototype.setRequestHeader;

    XHR.prototype.open = function vaultCleanOpen(method, url, ...rest) {
      this.__vcMethod = String(method || 'GET').toUpperCase();
      this.__vcUrl = String(url || '');
      this.__vcHeaders = [];
      return originalOpen.call(this, method, url, ...rest);
    };

    XHR.prototype.setRequestHeader = function vaultCleanSetHeader(name, value) {
      this.__vcHeaders ||= [];
      this.__vcHeaders.push([String(name), String(value)]);
      return originalSetRequestHeader.call(this, name, value);
    };

    XHR.prototype.send = function vaultCleanSend(body) {
      const startedAt = Date.now();

      this.addEventListener('loadend', () => {
        emitRequest({
          transport: 'xhr',
          url: this.__vcUrl || '',
          method: this.__vcMethod || 'GET',
          headers: this.__vcHeaders || [],
          body: typeof body === 'string' ? body : '',
          startedAt,
          endedAt: Date.now(),
          status: this.status,
          ok: this.status >= 200 && this.status < 300
        });
      }, { once: true });

      return originalSend.call(this, body);
    };
  }
})();
