/**
 * @fileoverview Asynchronous Flow Control and Timing Utilities for Vault Clean.
 * Provides promise delays, jittered exponential backoff calculators, timeouts, and element pollers.
 * @module utils/async-utils
 */

import { DELAYS, TASK_LIMITS } from '../config/timings.js';

/**
 * Halts execution for specified duration in milliseconds via Promise.
 * @param {number} ms - Delay in milliseconds (must be non-negative).
 * @param {AbortSignal} [signal] - Optional AbortSignal to cancel sleeping delay early.
 * @returns {Promise<void>} Resolves when duration passes or rejects if aborted.
 */
export function sleep(ms, signal) {
  const duration = Math.max(0, Number(ms) || 0);

  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      return reject(new DOMException('Sleep aborted by user request.', 'AbortError'));
    }

    let timer = null;

    const onAbort = () => {
      if (timer !== null) clearTimeout(timer);
      reject(new DOMException('Sleep aborted by user request.', 'AbortError'));
    };

    timer = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, duration);

    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

/**
 * Calculates exponential backoff delay with randomized jitter to prevent API stampedes.
 * @param {number} attemptCount - Zero-indexed current retry attempt number.
 * @param {number} [baseDelay=DELAYS.INITIAL_BACKOFF_DELAY_MS] - Base delay in ms.
 * @param {number} [maxDelay=DELAYS.MAX_BACKOFF_DELAY_MS] - Maximum cap delay in ms.
 * @param {number} [multiplier=TASK_LIMITS.BACKOFF_MULTIPLIER] - Growth factor.
 * @param {number} [jitter=TASK_LIMITS.JITTER_FACTOR] - Random jitter percentage [0..1].
 * @returns {number} Calculated backoff delay in milliseconds.
 */
export function calculateBackoffDelay(
  attemptCount,
  baseDelay = DELAYS.INITIAL_BACKOFF_DELAY_MS,
  maxDelay = DELAYS.MAX_BACKOFF_DELAY_MS,
  multiplier = TASK_LIMITS.BACKOFF_MULTIPLIER,
  jitter = TASK_LIMITS.JITTER_FACTOR
) {
  const safeAttempt = Math.max(0, Math.floor(attemptCount));
  const rawBackoff = baseDelay * Math.pow(multiplier, safeAttempt);
  const cappedBackoff = Math.min(rawBackoff, maxDelay);

  // Apply symmetric random jitter: delay * (1 ± jitter)
  const jitterRange = cappedBackoff * Math.min(1, Math.max(0, jitter));
  const randomOffset = (Math.random() * 2 - 1) * jitterRange;

  return Math.max(baseDelay, Math.floor(cappedBackoff + randomOffset));
}

/**
 * Wraps a promise execution with a mandatory timeout threshold.
 * @template T
 * @param {Promise<T>} promise - Target promise to execute.
 * @param {number} timeoutMs - Timeout limit in milliseconds.
 * @param {string} [timeoutMessage='Operation timed out.'] - Custom error message.
 * @returns {Promise<T>} Promise resolving with original payload or rejecting on timeout.
 */
export function withTimeout(promise, timeoutMs, timeoutMessage = 'Operation timed out.') {
  const duration = Math.max(0, Number(timeoutMs) || 0);

  return new Promise((resolve, reject) => {
    let timer = null;

    timer = setTimeout(() => {
      timer = null;
      reject(new Error(`[VaultClean:AsyncUtils] ${timeoutMessage}`));
    }, duration);

    promise
      .then((res) => {
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
        resolve(res);
      })
      .catch((err) => {
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
        reject(err);
      });
  });
}

/**
 * Repeatedly polls a predicate function until it returns a truthy value or times out.
 * @template T
 * @param {() => T | null | undefined | false} predicate - Condition checker function.
 * @param {number} [intervalMs=DELAYS.DOM_POLL_INTERVAL_MS] - Polling frequency.
 * @param {number} [timeoutMs=DELAYS.DOM_POLL_TIMEOUT_MS] - Total max wait time.
 * @returns {Promise<T>} Evaluated result once predicate returns truthy value.
 */
export async function pollUntil(
  predicate,
  intervalMs = DELAYS.DOM_POLL_INTERVAL_MS,
  timeoutMs = DELAYS.DOM_POLL_TIMEOUT_MS
) {
  const startTime = Date.now();

  while (Date.now() - startTime < timeoutMs) {
    const result = predicate();
    if (result) {
      return result;
    }
    await sleep(intervalMs);
  }

  throw new Error('[VaultClean:AsyncUtils] Condition polling timed out without returning result.');
}
