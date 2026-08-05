/**
 * @fileoverview Safe DOM Manipulation and Element Construction Helpers for Vault Clean.
 * Guarantees XSS safety by avoiding innerHTML and utilizing native DOM APIs.
 * @module utils/dom-utils
 */

/**
 * Creates an HTMLElement programmatically with attributes, styles, and text content.
 * Prevents XSS vulnerabilities by restricting content assignment to text nodes and elements.
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tagName - HTML tag name to instantiate.
 * @param {Object} [options={}] - Node options.
 * @param {string} [options.id] - Element ID.
 * @param {string|string[]} [options.className] - CSS class(es) to assign.
 * @param {string} [options.textContent] - Safe text content to set.
 * @param {Record<string, string>} [options.attributes] - Key-value pair attributes.
 * @param {Record<string, string>} [options.styles] - Key-value pair CSS inline styles.
 * @param {(Node|string)[]} [options.children] - Child elements or text strings to append.
 * @returns {HTMLElementTagNameMap[K]} Newly created DOM element.
 */
export function createElement(tagName, options = {}) {
  const element = document.createElement(tagName);

  if (options.id) {
    element.id = options.id;
  }

  if (options.className) {
    if (Array.isArray(options.className)) {
      element.classList.add(...options.className.filter(Boolean));
    } else if (typeof options.className === 'string') {
      element.className = options.className.trim();
    }
  }

  if (typeof options.textContent === 'string') {
    element.textContent = options.textContent;
  }

  if (options.attributes && typeof options.attributes === 'object') {
    for (const [key, val] of Object.entries(options.attributes)) {
      if (val !== undefined && val !== null) {
        element.setAttribute(key, String(val));
      }
    }
  }

  if (options.styles && typeof options.styles === 'object') {
    for (const [prop, val] of Object.entries(options.styles)) {
      if (val !== undefined && val !== null) {
        element.style.setProperty(prop, String(val));
      }
    }
  }

  if (Array.isArray(options.children)) {
    for (const child of options.children) {
      if (child instanceof Node) {
        element.appendChild(child);
      } else if (typeof child === 'string') {
        element.appendChild(document.createTextNode(child));
      }
    }
  }

  return element;
}

/**
 * Safely removes all child nodes from a container element.
 * @param {Element|ShadowRoot} container - Container to clear.
 */
export function emptyContainer(container) {
  if (!container) return;
  while (container.firstChild) {
    container.removeChild(container.firstChild);
  }
}

/**
 * Determines whether a given DOM element is currently visible in the DOM layout.
 * @param {Element|null|undefined} element - Target element to inspect.
 * @returns {boolean} True if element exists, is connected, and has positive bounding rect.
 */
export function isElementVisible(element) {
  if (!element || !(element instanceof Element) || !element.isConnected) {
    return false;
  }

  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);

  return (
    rect.width > 0 &&
    rect.height > 0 &&
    style.visibility !== 'hidden' &&
    style.display !== 'none' &&
    style.opacity !== '0'
  );
}

/**
 * Safely adds an event listener to a target with automatic unbind handler cleanup.
 * @param {EventTarget} target - Target element or event dispatcher.
 * @param {string} type - Event type name (e.g. 'click').
 * @param {EventListenerOrEventListenerObject} listener - Callback listener.
 * @param {boolean|AddEventListenerOptions} [options] - Event listener options.
 * @returns {() => void} Teardown function that removes the attached event listener when invoked.
 */
export function addSafeEventListener(target, type, listener, options) {
  if (!target || typeof target.addEventListener !== 'function') {
    return () => {};
  }

  target.addEventListener(type, listener, options);

  return () => {
    try {
      target.removeEventListener(type, listener, options);
    } catch {
      // Ignore removal error if target already unmounted
    }
  };
}
