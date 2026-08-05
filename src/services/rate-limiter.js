/**
 * @fileoverview Sliding-Window Rate Limiter and Adaptive Throttle Service for Vault Clean.
 * Prevents HTTP 429 rate limit errors by spacing requests and calculating backoff penalties.
 * Resolves concurrent race conditions.
 * @module services/rate-limiter
 */

import { DELAYS } from '../config/timings.js';
import { calculateBackoffDelay, sleep } from '../utils/async-utils.js';
import { logger } from '../core/logger.js';

class RateLimiter {
  /** @type {number} Target execution time for the next allowed request */
  #nextAvailableTime = 0;

  /** @type {number} Active penalty delay modifier */
  #penaltyDelayMs = 0;

  /** @type {number} Consecutive 429 error count */
  #consecutiveRateLimits = 0;

  /**
   * Throttles execution until minimum request inter-arrival time is satisfied.
   * Defends against concurrent request stampedes by calculating future target times synchronously.
   * @param {AbortSignal} [signal] - Optional abort signal.
   * @returns {Promise<void>}
   */
  async throttle(signal) {
    const now = Date.now();
    const minDelay = DELAYS.MIN_API_REQUEST_DELAY_MS + this.#penaltyDelayMs;
    
    // Synchronously calculate target time for THIS specific request
    const targetTime = Math.max(now, this.#nextAvailableTime);
    
    // Immediately reserve the next slot for any subsequent concurrent requests
    this.#nextAvailableTime = targetTime + minDelay;

    const waitTime = targetTime - now;

    if (waitTime > 0) {
      await sleep(waitTime, signal);
    }
  }

  /**
   * Registers an HTTP 429 Rate Limit error event and increases adaptive penalty delay.
   */
  registerRateLimitError() {
    this.#consecutiveRateLimits++;
    this.#penaltyDelayMs = calculateBackoffDelay(
      this.#consecutiveRateLimits,
      DELAYS.INITIAL_BACKOFF_DELAY_MS,
      DELAYS.MAX_BACKOFF_DELAY_MS
    );

    // Apply the penalty immediately to the next available slot
    this.#nextAvailableTime += this.#penaltyDelayMs;

    logger.warn(
      `Rate limit penalty enforced (Level ${this.#consecutiveRateLimits}). Delay increased by ${this.#penaltyDelayMs}ms.`
    );
  }

  /**
   * Resets rate limit penalty back to baseline after successful request.
   */
  registerSuccess() {
    if (this.#consecutiveRateLimits > 0) {
      this.#consecutiveRateLimits = 0;
      this.#penaltyDelayMs = 0;
      logger.debug('Rate limiter penalty reset to baseline following successful request.');
    }
  }
}

export const rateLimiter = new RateLimiter();
