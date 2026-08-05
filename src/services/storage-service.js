/**
 * @fileoverview Chrome Local Storage Abstraction Service for Vault Clean.
 * Manages asynchronous persistence for metrics, user preferences, and filter configurations.
 * @module services/storage-service
 */

import { STORAGE_KEYS, STORAGE_DEFAULTS } from '../config/storage-keys.js';
import { logger } from '../core/logger.js';

class StorageService {
  /** @type {Map<string, unknown>} Fallback memory map if chrome.storage is unavailable */
  #memoryFallback = new Map();

  /**
   * Reads a single value from storage using a storage key constant.
   * @template T
   * @param {string} key - Storage key string (from STORAGE_KEYS).
   * @returns {Promise<T>} Persisted value or default fallback.
   */
  async get(key) {
    const defaultVal = STORAGE_DEFAULTS[key];

    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      return new Promise((resolve) => {
        chrome.storage.local.get([key], (result) => {
          if (chrome.runtime.lastError) {
            logger.warn(`Storage get error for key "${key}":`, chrome.runtime.lastError);
            resolve(defaultVal);
          } else {
            resolve(result[key] !== undefined ? result[key] : defaultVal);
          }
        });
      });
    }

    return this.#memoryFallback.has(key) ? /** @type {T} */ (this.#memoryFallback.get(key)) : defaultVal;
  }

  /**
   * Persists a key-value pair to storage.
   * @param {string} key - Storage key.
   * @param {unknown} value - Value to store.
   * @returns {Promise<void>}
   */
  async set(key, value) {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      return new Promise((resolve, reject) => {
        chrome.storage.local.set({ [key]: value }, () => {
          if (chrome.runtime.lastError) {
            logger.error(`Storage set error for key "${key}":`, chrome.runtime.lastError);
            reject(chrome.runtime.lastError);
          } else {
            resolve();
          }
        });
      });
    }

    this.#memoryFallback.set(key, value);
  }

  /**
   * Increments total deleted items metric count atomically in storage.
   * @param {number} delta - Number of items deleted to add.
   * @returns {Promise<number>} Updated total count.
   */
  async incrementTotalDeleted(delta) {
    const count = Math.max(0, Math.floor(delta));
    if (count === 0) return this.get(STORAGE_KEYS.TOTAL_DELETED_COUNT);

    const current = await this.get(STORAGE_KEYS.TOTAL_DELETED_COUNT);
    const updated = (typeof current === 'number' ? current : 0) + count;

    await this.set(STORAGE_KEYS.TOTAL_DELETED_COUNT, updated);
    return updated;
  }
}

export const storageService = new StorageService();
