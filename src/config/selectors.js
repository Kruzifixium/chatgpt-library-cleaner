/**
 * @fileoverview Host DOM Selectors and Fallback Resolution Maps for Vault Clean.
 * Centralizes DOM queries, attribute targets, and layered fallback selectors for ChatGPT UI.
 * @module config/selectors
 */

/**
 * Primary and fallback DOM selector arrays for ChatGPT web application host elements.
 * Arranged in priority order (primary first, followed by structural fallbacks).
 * @readonly
 */
export const HOST_SELECTORS = Object.freeze({
  /** Target main content container for the library page */
  LIBRARY_CONTAINER: Object.freeze([
    'main div.flex-1.overflow-auto',
    'main',
    '#app main',
    '[role="main"]'
  ]),

  /** Sidebar item navigation links / list entries */
  SIDEBAR_ITEMS: Object.freeze([
    'nav a[href^="/c/"]',
    'nav div[role="aria-label"] a',
    'nav ul li a'
  ]),

  /** Individual conversation item rows or cards in library view */
  LIBRARY_ITEMS: Object.freeze([
    'div[data-testid^="history-item"]',
    'table tbody tr',
    'div.group.relative[role="row"]',
    'main div.flex.flex-col div.border-b'
  ]),

  /** Context menu or ellipsis action trigger buttons on conversation rows */
  ITEM_ACTION_MENU_BTN: Object.freeze([
    'button[aria-label="More options"]',
    'button[id^="radix-"]',
    'button.aria-expanded-false',
    'button[aria-haspopup="menu"]'
  ]),

  /** Delete confirmation modal overlay trigger / confirm button */
  DELETE_CONFIRM_BTN: Object.freeze([
    'div[role="dialog"] button.btn-danger',
    'div[role="dialog"] button[aria-label="Delete"]',
    'div[role="dialog"] button:has(div:contains("Delete"))'
  ]),

  /** Current user profile button / user menu container in sidebar */
  USER_PROFILE_MENU: Object.freeze([
    'button[data-testid="profile-button"]',
    'nav button img[alt="User"]',
    'nav button.aria-haspopup-menu'
  ])
});

/**
 * Specific DOM attribute names used to locate or trace host conversation IDs.
 * @enum {string}
 * @readonly
 */
export const TARGET_ATTRIBUTES = Object.freeze({
  /** Data attribute holding item UUID on host table/row element */
  CONVERSATION_ID: 'data-conversation-id',
  /** Alternative data test identifier attribute */
  TEST_ID: 'data-testid',
  /** Anchor href attribute containing conversation route URL */
  HREF: 'href'
});

/**
 * Route pattern regexes and matching helpers for route verification.
 * @readonly
 */
export const ROUTE_PATTERNS = Object.freeze({
  /** Matches library routes (e.g. /library or /gpts/library) */
  LIBRARY_PAGE: /\/(gpts\/)?library(\/)?$/i,
  /** Matches specific chat routes (e.g. /c/uuid-1234) */
  CHAT_PAGE: /\/c\/([a-f0-9-]{36})/i
});

/**
 * Helper utility to query the first matching DOM element using layered fallback selectors.
 * @param {readonly string[]} selectorArray - Array of CSS selectors ordered by priority.
 * @param {ParentNode} [root=document] - Optional parent node to scope the query.
 * @returns {Element|null} The first matching Element or null if none found.
 */
export function queryWithFallbacks(selectorArray, root = document) {
  if (!Array.isArray(selectorArray)) {
    return null;
  }
  for (const selector of selectorArray) {
    try {
      const element = root.querySelector(selector);
      if (element) {
        return element;
      }
    } catch {
      // Ignore invalid or unsupported CSS selectors and proceed to next fallback
    }
  }
  return null;
}
