/**
 * @fileoverview Centralized Storage Keys Configuration for Vault Clean.
 * Defines immutable keys and default schema definitions for chrome.storage.local persistence.
 * @module config/storage-keys
 */

/**
 * Storage namespace prefix used to prevent collisions in chrome.storage.local.
 * @type {string}
 */
export const STORAGE_NAMESPACE = 'vault_clean_';

/**
 * Storage key constants for chrome.storage.local operations.
 * @enum {string}
 * @readonly
 */
export const STORAGE_KEYS = Object.freeze({
  /** Cumulative count of successfully deleted items across sessions */
  TOTAL_DELETED_COUNT: `${STORAGE_NAMESPACE}total_deleted_count`,

  /** User interface theme preference ('dark' | 'light' | 'system') */
  UI_THEME: `${STORAGE_NAMESPACE}ui_theme`,

  /** Last active batch action selection / filter settings */
  ACTIVE_FILTER_CONFIG: `${STORAGE_NAMESPACE}active_filter_config`,

  /** Timestamp of the last performed cleanup operation (Epoch ms) */
  LAST_CLEANUP_TIMESTAMP: `${STORAGE_NAMESPACE}last_cleanup_timestamp`
});

/**
 * @typedef {Object} FilterConfig
 * @property {string} selectedType - Category or item type filter ('all' | 'chat' | 'gpts')
 * @property {string} dateRange - Time boundary filter ('all_time' | '7d' | '30d')
 */

/**
 * @typedef {Object} StorageDefaultsMap
 * @property {number} [vault_clean_total_deleted_count] - Default total deleted items count (0)
 * @property {'dark' | 'light' | 'system'} [vault_clean_ui_theme] - Default theme ('dark')
 * @property {FilterConfig} [vault_clean_active_filter_config] - Default filter preferences
 * @property {number} [vault_clean_last_cleanup_timestamp] - Default timestamp (0)
 */

/**
 * Default fallback values associated with each storage key.
 * Used during store initialization when persisted data is absent or corrupted.
 * @type {Readonly<StorageDefaultsMap>}
 */
export const STORAGE_DEFAULTS = Object.freeze({
  [STORAGE_KEYS.TOTAL_DELETED_COUNT]: 0,
  [STORAGE_KEYS.UI_THEME]: 'dark',
  [STORAGE_KEYS.ACTIVE_FILTER_CONFIG]: Object.freeze({
    selectedType: 'all',
    dateRange: 'all_time'
  }),
  [STORAGE_KEYS.LAST_CLEANUP_TIMESTAMP]: 0
});
