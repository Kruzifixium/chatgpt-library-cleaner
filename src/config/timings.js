/**
 * @fileoverview Timing, Backoff, and Debounce Configurations for Vault Clean.
 * Centralizes delay values, retry thresholds, rates, polling rates, and animation durations.
 * @module config/timings
 */

/**
 * Baseline delay timings (in milliseconds) for asynchronous flow control.
 * @enum {number}
 * @readonly
 */
export const DELAYS = Object.freeze({
  /** Minimum delay between consecutive REST API batch calls */
  MIN_API_REQUEST_DELAY_MS: 300,
  /** Maximum default delay under standard operation */
  MAX_API_REQUEST_DELAY_MS: 800,
  /** Initial delay used when starting exponential backoff */
  INITIAL_BACKOFF_DELAY_MS: 1000,
  /** Maximum cap for exponential backoff delay */
  MAX_BACKOFF_DELAY_MS: 32000,
  /** Time-To-Live (TTL) for intercepted authorization headers in volatile memory */
  AUTH_HEADER_TTL_MS: 1800000, // 30 minutes
  /** Debounce delay for route change & history mutation observers */
  ROUTE_DEBOUNCE_MS: 150,
  /** Debounce delay for DOM layout/mutation observers */
  DOM_MUTATION_DEBOUNCE_MS: 100,
  /** Timeout before aborting an individual HTTP request */
  HTTP_REQUEST_TIMEOUT_MS: 15000,
  /** Delay before retrying failed DOM query operations */
  DOM_POLL_INTERVAL_MS: 200,
  /** Maximum total waiting time for DOM elements to appear */
  DOM_POLL_TIMEOUT_MS: 5000,
  /** Delay between scroll steps during library scanning */
  SCROLL_STEP_DELAY_MS: 80,
  /** Short pause for DOM to settle after scrolling */
  SCROLL_SETTLE_DELAY_MS: 250,
  /** Delay before starting a cycle after page load */
  CYCLE_START_DELAY_MS: 750,
  /** Delay before page reload after a cycle */
  RELOAD_DELAY_MS: 1000,
  /** Timeout for waiting on the delete confirmation dialog */
  DELETE_CONFIRM_TIMEOUT_MS: 120000,
  /** Timeout for calibration network capture */
  CALIBRATION_CAPTURE_TIMEOUT_MS: 30000
});

/**
 * Retry limits and concurrency constraints for task processing.
 * @enum {number}
 * @readonly
 */
export const TASK_LIMITS = Object.freeze({
  /** Maximum retry attempts allowed per individual deletion request */
  MAX_RETRIES_PER_TASK: 6,
  /** Maximum batch size of concurrent deletion promises allowed in flight */
  MAX_CONCURRENT_DELETIONS: 30,
  /** Exponential backoff multiplier factor */
  BACKOFF_MULTIPLIER: 2.0,
  /** Random jitter factor applied to backoff delays to prevent synchronized retries */
  JITTER_FACTOR: 0.25,
  /** Maximum cycles with no progress before auto-stopping */
  MAX_NO_PROGRESS_CYCLES: 3,
  /** Stable rounds threshold before concluding a scroll scan */
  SCAN_STABLE_ROUNDS: 6
});

/**
 * UI animation and toast display durations (in milliseconds).
 * @enum {number}
 * @readonly
 */
export const ANIMATION_TIMINGS = Object.freeze({
  /** Duration of standard modal fade transitions */
  MODAL_TRANSITION_MS: 200,
  /** Duration of toast notification popups */
  TOAST_DISPLAY_MS: 4000,
  /** Smooth scrolling animation duration */
  SMOOTH_SCROLL_MS: 300
});
