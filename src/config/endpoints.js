/**
 * @fileoverview REST API Endpoint Templates and Query Generators for Vault Clean.
 * Centralizes ChatGPT backend API URL formats, path parameter builders, and default query parameters.
 * @module config/endpoints
 */

/**
 * Base origin domain for ChatGPT service API calls.
 * @type {string}
 */
export const API_BASE_ORIGIN = 'https://chatgpt.com';

/**
 * REST API path templates for ChatGPT backend services.
 * @enum {string}
 * @readonly
 */
export const API_ENDPOINTS = Object.freeze({
  /** Retrieve paginated list of items in user library / conversations */
  CONVERSATIONS_LIST: `${API_BASE_ORIGIN}/backend-api/conversations`,
  /** Endpoint for single conversation deletion (append `/{conversationId}`) */
  CONVERSATION_DELETE: `${API_BASE_ORIGIN}/backend-api/conversation`,
  /** Endpoint for clearing all user conversation history */
  CLEAR_ALL_CONVERSATIONS: `${API_BASE_ORIGIN}/backend-api/conversations/clear_all`,
  /** Endpoint for user custom GPTs list */
  GPTS_LIST: `${API_BASE_ORIGIN}/backend-api/gpts/library`
});

/**
 * Default pagination and query parameter values for REST API requests.
 * @enum {number|string}
 * @readonly
 */
export const API_DEFAULT_PARAMS = Object.freeze({
  DEFAULT_OFFSET: 0,
  DEFAULT_LIMIT: 50,
  DEFAULT_ORDER: 'updated'
});

/**
 * Constructs a fully qualified URL for fetching conversation lists.
 * @param {number} [offset=0] - Pagination offset start index.
 * @param {number} [limit=50] - Number of items to retrieve per page.
 * @param {string} [order='updated'] - Sort order key.
 * @returns {string} Fully formatted URL string with query parameters.
 */
export function buildConversationsListUrl(
  offset = API_DEFAULT_PARAMS.DEFAULT_OFFSET,
  limit = API_DEFAULT_PARAMS.DEFAULT_LIMIT,
  order = API_DEFAULT_PARAMS.DEFAULT_ORDER
) {
  const url = new URL(API_ENDPOINTS.CONVERSATIONS_LIST);
  url.searchParams.set('offset', String(offset));
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('order', String(order));
  return url.toString();
}

/**
 * Constructs a fully qualified REST endpoint URL for deleting a specific conversation.
 * @param {string} conversationId - The unique UUID identifier of the conversation to delete.
 * @returns {string} Target REST endpoint URL for deletion.
 * @throws {Error} If conversationId is missing or empty.
 */
export function buildConversationDeleteUrl(conversationId) {
  if (!conversationId || typeof conversationId !== 'string') {
    throw new Error('[VaultClean:Endpoints] Invalid conversationId provided for delete URL construction.');
  }
  return `${API_ENDPOINTS.CONVERSATION_DELETE}/${encodeURIComponent(conversationId)}`;
}
