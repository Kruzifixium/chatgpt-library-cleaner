/**
 * @fileoverview Deletion Workflow Orchestrator Engine for Vault Clean.
 * High-level service facade coordinating target fetching, strategy execution, metrics, and progress.
 * @module services/deletion-engine
 */

import { apiClient } from './api-client.js';
import { buildConversationsListUrl } from '../config/endpoints.js';
import { strategyFactory } from './strategy-factory.js';
import { taskRunner } from './task-runner.js';
import { storageService } from './storage-service.js';
import { stateStore } from '../core/state-store.js';
import { logger } from '../core/logger.js';

class DeletionEngine {
  /**
   * Fetches conversation list targets from ChatGPT backend API.
   * @param {number} [limit=50] - Number of items to retrieve.
   * @returns {Promise<string[]>} Array of conversation UUID strings.
   */
  async fetchTargetIds(limit = 50) {
    const url = buildConversationsListUrl(0, limit);
    const response = await apiClient.request(url, { method: 'GET' });

    if (!response.ok || !response.data) {
      logger.error('Failed to fetch library target items:', response.error);
      return [];
    }

    const payload = /** @type {{ items?: Array<{ id: string }> }} */ (response.data);
    if (Array.isArray(payload.items)) {
      return payload.items.map((item) => item.id).filter(Boolean);
    }

    return [];
  }

  /**
   * Starts a complete cleaning workflow execution.
   * @param {number} [limit=50] - Maximum target count to process.
   * @returns {Promise<void>}
   */
  async startCleaning(limit = 50) {
    logger.info('Starting Vault Clean deletion pipeline...');

    const targets = await this.fetchTargetIds(limit);
    if (targets.length === 0) {
      logger.info('No target items found to clean.');
      return;
    }

    logger.info(`Fetched ${targets.length} targets for deletion.`);
    const strategy = strategyFactory.resolveStrategy();

    const results = await taskRunner.runBatch(targets, (id, signal) =>
      strategy.deleteItem(id, signal)
    );

    if (results.successful.length > 0) {
      const newTotal = await storageService.incrementTotalDeleted(results.successful.length);
      stateStore.setState({ totalDeletedCount: newTotal });
      logger.info(`Successfully deleted ${results.successful.length} items. Updated total: ${newTotal}`);
    }
  }

  /** Pauses active cleaning process */
  pauseCleaning() {
    taskRunner.pause();
  }

  /** Resumes paused cleaning process */
  resumeCleaning() {
    taskRunner.resume();
  }

  /** Cancels active cleaning process */
  cancelCleaning() {
    taskRunner.cancel();
  }
}

export const deletionEngine = new DeletionEngine();
