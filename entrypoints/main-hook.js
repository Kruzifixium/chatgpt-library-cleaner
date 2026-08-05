/**
 * @fileoverview MAIN World Network Request Interceptor for Vault Clean.
 * Injected into the page's MAIN execution world to intercept XHR/fetch and capture auth tokens.
 * Communicates with the ISOLATED world via secure window.postMessage.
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

  // Listen for initialization handshake from ISOLATED world
  window.addEventListener('message', (event) => {
    if (event.origin !== 'https://chatgpt.com') return;

    const data = event.data;
    if (
      data &&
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
  });

  // Monkey-patch window.fetch to intercept headers
  const originalFetch = window.fetch;
  if (originalFetch) {
    window.fetch = async function (...args) {
      try {
        const [resource, config] = args;
        
        // If config contains headers, parse and extract
        if (config && config.headers && activeSessionNonce) {
          const headers = normalizeHeaders(config.headers);
          if (headers[AUTHORIZATION_HEADER_KEY]) {
            window.postMessage({
              direction: MESSAGE_DIRECTIONS.MAIN_TO_ISOLATED,
              action: MESSAGE_ACTIONS.AUTH_HEADERS_CAPTURED,
              nonce: activeSessionNonce,
              timestamp: Date.now(),
              payload: { headers }
            }, 'https://chatgpt.com');
          }
        }
      } catch (e) {
        // Ignore interception errors to not break host app
      }
      
      return originalFetch.apply(this, args);
    };
  }
})();
