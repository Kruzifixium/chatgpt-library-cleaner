/**
 * @fileoverview Strategy Resolver Factory for Deletion Execution in Vault Clean.
 * Resolves between high-performance REST API strategy and DOM fallback strategy.
 * @module services/strategy-factory
 */

import { memoryStore } from './memory-store.js';
import { apiClient } from './api-client.js';
import { buildConversationDeleteUrl } from '../config/endpoints.js';
import { FEATURE_FLAGS } from '../config/flags.js';
import { logger } from '../core/logger.js';

/**
 * Strategy interface definition for conversation deletion.
 * @typedef {Object} DeletionStrategy
 * @property {'REST_API'|'DOM_FALLBACK'} name - Strategy identifier
 * @property {(id: string, signal?: AbortSignal) => Promise<boolean>} deleteItem - Deletion function
 */

/**
 * Direct REST API deletion strategy implementation.
 * @type {DeletionStrategy}
 */
const RestApiStrategy = Object.freeze({
  name: 'REST_API',
  async deleteItem(id, signal) {
    const url = buildConversationDeleteUrl(id);
    const response = await apiClient.request(url, { method: 'DELETE' }, signal);
    return response.ok;
  }
});

/**
 * DOM Fallback automation strategy implementation (Simulated fallback).
 * @type {DeletionStrategy}
 */
const DomFallbackStrategy = Object.freeze({
  name: 'DOM_FALLBACK',
  async deleteItem(id) {
    logger.warn(`Executing DOM fallback deletion for conversation ID: ${id}`);
    // Simulated DOM trigger validation
    return false;
  }
});

class StrategyFactory {
  /**
   * Resolves the optimal deletion strategy based on credential availability and feature flags.
   * @returns {DeletionStrategy} Active strategy instance.
   */
  resolveStrategy() {
    const hasAuthToken = Boolean(memoryStore.getAuthToken());

    if (hasAuthToken && !FEATURE_FLAGS.DRY_RUN_MODE) {
      return RestApiStrategy;
    }

    if (FEATURE_FLAGS.ENABLE_DOM_FALLBACK) {
      logger.info('Resolving DOM Fallback strategy (Auth token absent or DOM fallback forced).');
      return DomFallbackStrategy;
    }

    throw new Error('[VaultClean:StrategyFactory] Unable to resolve valid deletion strategy.');
  }
}

export const strategyFactory = new StrategyFactory();
