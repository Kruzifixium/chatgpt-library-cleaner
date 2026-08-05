/**
 * @fileoverview Feature Flags and Runtime Debug Configuration for Vault Clean.
 * Centralizes operational toggles, logging levels, and execution strategy flags.
 * @module config/flags
 */

/**
 * Supported structured logging levels.
 * @enum {string}
 * @readonly
 */
export const LOG_LEVELS = Object.freeze({
  DEBUG: 'DEBUG',
  INFO: 'INFO',
  WARN: 'WARN',
  ERROR: 'ERROR',
  NONE: 'NONE'
});

/**
 * @typedef {Object} FeatureFlagsConfig
 * @property {boolean} DEBUG_MODE - Global flag to enable console output and extended diagnostic traces
 * @property {keyof typeof LOG_LEVELS} LOG_LEVEL - Minimum logging severity threshold to emit
 * @property {boolean} DRY_RUN_MODE - When enabled, simulates API calls without executing real destructive deletions
 * @property {boolean} ENABLE_DOM_FALLBACK - Allows falling back to DOM UI simulation if REST API fails
 * @property {boolean} ENABLE_MUTATION_LOGGING - Enables verbose logging for internal DOM observers
 * @property {boolean} STRICT_ORIGIN_CHECK - Enforces strict chatgpt.com domain and token verification on message bus
 */

/**
 * Immutable feature flags and configuration toggles.
 * @type {Readonly<FeatureFlagsConfig>}
 */
export const FEATURE_FLAGS = Object.freeze({
  DEBUG_MODE: false,
  LOG_LEVEL: LOG_LEVELS.INFO,
  DRY_RUN_MODE: false,
  ENABLE_DOM_FALLBACK: true,
  ENABLE_MUTATION_LOGGING: false,
  STRICT_ORIGIN_CHECK: true
});
