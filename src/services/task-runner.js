/**
 * @fileoverview Concurrent Queue Task Runner for Vault Clean.
 * Manages item deletion queues, batch concurrency, pause/resume, and abort cancellation.
 * @module services/task-runner
 */

import { TASK_LIMITS } from '../config/timings.js';
import { stateStore, EXECUTION_STATES } from '../core/state-store.js';
import { eventBus, SYSTEM_EVENTS } from '../core/event-bus.js';
import { logger } from '../core/logger.js';

class TaskRunner {
  /** @type {AbortController|null} Active batch controller */
  #abortController = null;

  /** @type {boolean} State flag for paused status */
  #isPaused = false;

  /**
   * Runs batch item deletion tasks concurrently.
   * @param {string[]} itemIds - Array of item UUID identifiers to process.
   * @param {(id: string, signal: AbortSignal) => Promise<boolean>} executor - Strategy function.
   * @returns {Promise<{ successful: string[], failed: string[] }>} Results map.
   */
  async runBatch(itemIds, executor) {
    if (!Array.isArray(itemIds) || itemIds.length === 0) {
      return { successful: [], failed: [] };
    }

    this.#abortController = new AbortController();
    this.#isPaused = false;

    stateStore.setState({
      executionState: EXECUTION_STATES.RUNNING,
      currentBatchProcessed: 0,
      currentBatchTotal: itemIds.length
    });

    const successful = [];
    const failed = [];
    const queue = [...itemIds];
    const signal = this.#abortController.signal;

    const worker = async () => {
      while (queue.length > 0 && !signal.aborted) {
        if (this.#isPaused) {
          await new Promise((res) => setTimeout(res, 200));
          continue;
        }

        const id = queue.shift();
        if (!id) break;

        let success = false;
        for (let attempt = 0; attempt < TASK_LIMITS.MAX_RETRIES_PER_TASK; attempt++) {
          if (signal.aborted) break;
          try {
            success = await executor(id, signal);
            if (success) break;
          } catch (err) {
            logger.warn(`Task execution attempt ${attempt + 1} failed for item ${id}:`, err);
          }
        }

        if (success) {
          successful.push(id);
        } else {
          failed.push(id);
        }

        const currentState = stateStore.getState();
        const processed = currentState.currentBatchProcessed + 1;
        stateStore.setState({ currentBatchProcessed: processed });

        eventBus.emit(SYSTEM_EVENTS.TASK_PROGRESS, {
          processed,
          total: itemIds.length,
          successfulCount: successful.length,
          failedCount: failed.length
        });
      }
    };

    const workerPromises = Array.from(
      { length: Math.min(itemIds.length, TASK_LIMITS.MAX_CONCURRENT_DELETIONS) },
      () => worker()
    );

    await Promise.all(workerPromises);

    const finalState = signal.aborted ? EXECUTION_STATES.CANCELLED : EXECUTION_STATES.COMPLETED;
    stateStore.setState({ executionState: finalState });

    eventBus.emit(SYSTEM_EVENTS.TASK_COMPLETED, {
      finalState,
      successful,
      failed
    });

    this.#abortController = null;
    return { successful, failed };
  }

  /** Pauses batch execution */
  pause() {
    if (stateStore.getState().executionState === EXECUTION_STATES.RUNNING) {
      this.#isPaused = true;
      stateStore.setState({ executionState: EXECUTION_STATES.PAUSED });
      logger.info('TaskRunner execution paused.');
    }
  }

  /** Resumes batch execution */
  resume() {
    if (this.#isPaused) {
      this.#isPaused = false;
      stateStore.setState({ executionState: EXECUTION_STATES.RUNNING });
      logger.info('TaskRunner execution resumed.');
    }
  }

  /** Cancels active batch execution */
  cancel() {
    if (this.#abortController) {
      this.#abortController.abort();
      this.#isPaused = false;
      logger.info('TaskRunner batch operation cancelled.');
    }
  }
}

export const taskRunner = new TaskRunner();
