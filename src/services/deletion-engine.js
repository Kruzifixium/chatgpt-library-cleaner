/**
 * @fileoverview Deletion Workflow Orchestrator Engine for Vault Clean.
 * Implements DOM-based library file token scanning, network request calibration,
 * and high-concurrency parallel delete request replay.
 * Based on the proven Library Cleaner reference extension approach.
 * @module services/deletion-engine
 */

import { storageService } from './storage-service.js';
import { stateStore, EXECUTION_STATES } from '../core/state-store.js';
import { eventBus, SYSTEM_EVENTS } from '../core/event-bus.js';
import { secureBridge } from '../core/secure-bridge.js';
import { MESSAGE_ACTIONS, MESSAGE_DIRECTIONS } from '../core/message-types.js';
import { TASK_LIMITS, DELAYS } from '../config/timings.js';
import { isElementVisible } from '../utils/dom-utils.js';
import { sleep, pollUntil } from '../utils/async-utils.js';
import { STORAGE_KEYS } from '../config/storage-keys.js';
import { logger } from '../core/logger.js';

/** @type {string} Storage key for calibrated delete template */
const TEMPLATE_KEY = 'vault_clean_delete_template_v1';

class DeletionEngine {
  /** @type {boolean} Whether a deletion cycle is currently running */
  #cycleRunning = false;

  /** @type {boolean} Whether a stop has been requested */
  #stopping = false;

  /** @type {Set<AbortController>} Active in-flight request controllers */
  #activeControllers = new Set();

  /** @type {number} Timestamp when network capture started */
  #captureStartedAt = 0;

  /** @type {Array<Object>} Buffer of captured network requests */
  #capturedRequests = [];

  /** @type {number} Cycles completed with no items deleted */
  #noProgressCycles = 0;

  /** @type {number} Total deleted this run */
  #runDeleted = 0;

  /** @type {number} Cycle count */
  #cyclesCompleted = 0;

  /** @type {number|null} Run start timestamp */
  #startedAt = null;

  constructor() {
    // Listen for network request captures from MAIN world
    secureBridge.onMessage((envelope) => {
      if (envelope.action === MESSAGE_ACTIONS.NETWORK_REQUEST_CAPTURED) {
        const payload = /** @type {Object} */ (envelope.payload);
        if (payload) {
          this.#capturedRequests.push(payload);
          // Keep buffer bounded
          if (this.#capturedRequests.length > 300) {
            this.#capturedRequests.splice(0, this.#capturedRequests.length - 300);
          }
        }
      }
    });
  }

  // ─── DOM Scanning ───────────────────────────────────────────────

  /**
   * Extracts a library file token from a checkbox bridge button's data-testid.
   * @param {Element|null} bridge - The button element.
   * @returns {string} The token string or empty string.
   */
  #extractToken(bridge) {
    const testID = bridge?.getAttribute('data-testid') || '';
    const prefix = 'artifact-checkbox-bridge-';
    return testID.startsWith(prefix) ? testID.slice(prefix.length) : '';
  }

  /**
   * Gets all visible library file tokens from the DOM.
   * @returns {string[]} Array of token strings.
   */
  #getVisibleTokens() {
    return [
      ...document.querySelectorAll(
        'button[data-testid^="artifact-checkbox-bridge-libfile_"]'
      )
    ]
      .map(btn => this.#extractToken(btn))
      .filter(Boolean);
  }

  /**
   * Gets all visible library table rows.
   * @returns {Element[]}
   */
  #getRows() {
    return [
      ...document.querySelectorAll(
        '[data-page-table-row-item="true"] [data-page-table-selectable-row="true"]'
      )
    ].filter(isElementVisible);
  }

  /**
   * Gets the scroll root element.
   * @returns {Element}
   */
  #getScrollRoot() {
    return (
      document.querySelector('[data-scroll-root]') ||
      document.scrollingElement ||
      document.documentElement
    );
  }

  /**
   * Checks if we are on the exact /library page.
   * @returns {boolean}
   */
  #isLibraryPage() {
    return (
      location.origin === 'https://chatgpt.com' &&
      location.pathname === '/library'
    );
  }

  /**
   * Normalizes text content for matching.
   * @param {Element|null} element
   * @returns {string}
   */
  #normalizedText(element) {
    return (element?.textContent || '').replace(/\s+/g, ' ').trim();
  }

  /**
   * Describes an element with its text, aria-label, title, and data-testid.
   * @param {Element|null} element
   * @returns {string}
   */
  #describe(element) {
    return [
      this.#normalizedText(element),
      element?.getAttribute?.('aria-label') || '',
      element?.getAttribute?.('title') || '',
      element?.getAttribute?.('data-testid') || ''
    ]
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Switches the library view to "All" files tab.
   */
  async #switchToAll() {
    const controls = document.querySelector(
      '[data-testid="artifacts-surface-top-controls"]'
    );
    if (!controls) return;

    const allButton = [...controls.querySelectorAll('button')].find(
      btn => isElementVisible(btn) && this.#normalizedText(btn) === 'All'
    );

    if (allButton && allButton.getAttribute('aria-current') !== 'page') {
      this.#emitStatus('Switching to All files...');
      allButton.click();
      await sleep(500);
    }
  }

  /**
   * Scans the currently loaded library chunk by scrolling and collecting tokens.
   * @returns {Promise<string[]>} Array of discovered file tokens.
   */
  async #scanCurrentChunk() {
    const root = this.#getScrollRoot();
    const tokens = new Set();
    let stableRounds = 0;
    let previousCount = -1;
    let previousHeight = -1;

    root.scrollTop = 0;
    await sleep(DELAYS.SCROLL_SETTLE_DELAY_MS);

    while (!this.#stopping && this.#isLibraryPage()) {
      for (const token of this.#getVisibleTokens()) {
        tokens.add(token);
      }

      this.#emitStatus(`Scanning the loaded chunk... ${tokens.size} found`);

      const maximumTop = Math.max(0, root.scrollHeight - root.clientHeight);
      const atBottom = root.scrollTop >= maximumTop - 5;

      if (atBottom) {
        await sleep(DELAYS.SCROLL_SETTLE_DELAY_MS);

        for (const token of this.#getVisibleTokens()) {
          tokens.add(token);
        }

        const unchanged =
          tokens.size === previousCount && root.scrollHeight === previousHeight;

        stableRounds = unchanged ? stableRounds + 1 : 0;
        previousCount = tokens.size;
        previousHeight = root.scrollHeight;

        if (stableRounds >= TASK_LIMITS.SCAN_STABLE_ROUNDS) {
          break;
        }

        root.scrollTop = maximumTop;
      } else {
        root.scrollTop = Math.min(
          maximumTop,
          root.scrollTop + Math.max(500, root.clientHeight * 0.9)
        );
      }

      await sleep(DELAYS.SCROLL_STEP_DELAY_MS);
    }

    root.scrollTop = 0;
    await sleep(DELAYS.SCROLL_SETTLE_DELAY_MS);

    return [...tokens];
  }

  // ─── Network Capture & Calibration ──────────────────────────────

  /**
   * Starts capturing network requests by signaling the MAIN world.
   */
  #startCapture() {
    this.#capturedRequests = [];
    this.#captureStartedAt = Date.now();
    secureBridge.postMessage(
      MESSAGE_DIRECTIONS.ISOLATED_TO_MAIN,
      MESSAGE_ACTIONS.CAPTURE_START,
      {}
    );
  }

  /**
   * Stops capturing network requests.
   */
  #stopCapture() {
    secureBridge.postMessage(
      MESSAGE_DIRECTIONS.ISOLATED_TO_MAIN,
      MESSAGE_ACTIONS.CAPTURE_STOP,
      {}
    );
  }

  /**
   * Finds the best matching delete request from captured network traffic.
   * @param {string} sourceFull - Full token (e.g. "libfile_abc123")
   * @param {string} sourceRaw - Raw token without prefix (e.g. "abc123")
   * @returns {Object|null} Best matching captured request or null.
   */
  #chooseCapturedDeleteRequest(sourceFull, sourceRaw) {
    const candidates = this.#capturedRequests.filter(request => {
      if (request.startedAt < this.#captureStartedAt - 250) return false;
      if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return false;

      const combined = `${request.url}\n${request.body}`;
      return combined.includes(sourceFull) || combined.includes(sourceRaw);
    });

    if (candidates.length === 0) return null;

    const scored = candidates
      .map(request => {
        const combined = `${request.url}\n${request.body}`;
        let score = 0;

        if (combined.includes(sourceFull)) score += 120;
        if (combined.includes(sourceRaw)) score += 80;
        if (request.method === 'DELETE') score += 80;
        if (/delete|trash|recall/i.test(request.url)) score += 50;
        if (/library|file|artifact/i.test(request.url)) score += 25;
        if (request.ok) score += 15;
        if (/telemetry|analytics|track|event|log/i.test(request.url)) score -= 200;

        return { request, score };
      })
      .sort((a, b) => b.score - a.score);

    return scored[0]?.score > 0 ? scored[0].request : null;
  }

  /**
   * Finds a visible delete button (not inside the panel or row actions).
   * @returns {Element|null}
   */
  #findDeleteButton() {
    const candidates = [...document.querySelectorAll('button')].filter(button => {
      if (!isElementVisible(button)) return false;
      if (button.closest('#vault-clean-host')) return false;
      if (button.closest('[data-page-table-row-actions]')) return false;
      if (button.matches('[data-testid="confirm-delete-recall-file-button"]')) return false;
      return /(^|\s)(delete|trash|remove)(\s|$)/i.test(this.#describe(button));
    });

    candidates.sort((first, second) => {
      const firstExact = /^delete(?:\s*\(\d+\))?$/i.test(this.#normalizedText(first)) ? 1 : 0;
      const secondExact = /^delete(?:\s*\(\d+\))?$/i.test(this.#normalizedText(second)) ? 1 : 0;
      return secondExact - firstExact;
    });

    return candidates[0] || null;
  }

  /**
   * Calibrates the delete request by performing one real deletion through the UI
   * and capturing the network request that ChatGPT makes.
   * @returns {Promise<Object>} Template data with { template, sourceFull, sourceRaw }.
   */
  async #calibrateDeleteRequest() {
    const rows = this.#getRows();
    const row = rows[0];
    if (!row) throw new Error('No visible file is available for calibration.');

    const bridge = row.querySelector(
      'button[data-testid^="artifact-checkbox-bridge-libfile_"]'
    );
    const sourceFull = this.#extractToken(bridge);
    if (!bridge || !sourceFull) throw new Error('Could not read the calibration file ID.');

    const sourceRaw = sourceFull.replace(/^libfile_/, '');

    this.#emitStatus('Learning the current delete request...');
    this.#startCapture();

    // Click the checkbox to select the file
    bridge.click();

    // Wait for selection
    await pollUntil(
      () => row.getAttribute('aria-selected') === 'true',
      50,
      5000
    );

    // Wait for and click the Delete button
    const deleteButton = await pollUntil(
      () => this.#findDeleteButton(),
      50,
      8000
    );
    deleteButton.click();

    // Wait for confirmation dialog
    await pollUntil(
      () => document.querySelector('[data-testid="confirm-delete-recall-file-button"]'),
      50,
      15000
    );

    // Wait for the confirm button to become enabled
    const enabledButton = await pollUntil(() => {
      const btn = document.querySelector(
        '[data-testid="confirm-delete-recall-file-button"]'
      );
      if (!btn) return null;

      const disabled =
        btn.disabled ||
        btn.hasAttribute('disabled') ||
        btn.getAttribute('aria-disabled') === 'true' ||
        btn.hasAttribute('data-visually-disabled');

      return disabled ? null : btn;
    }, 50, DELAYS.DELETE_CONFIRM_TIMEOUT_MS);

    // Reset capture timestamp and click confirm
    this.#captureStartedAt = Date.now();
    enabledButton.click();

    // Wait for the captured delete request
    const template = await pollUntil(
      () => this.#chooseCapturedDeleteRequest(sourceFull, sourceRaw),
      50,
      DELAYS.CALIBRATION_CAPTURE_TIMEOUT_MS
    );

    this.#stopCapture();

    const templateData = {
      template: {
        url: template.url,
        method: template.method,
        headers: template.headers,
        body: template.body
      },
      sourceFull,
      sourceRaw
    };

    await storageService.set(TEMPLATE_KEY, templateData);

    // Wait for dialog to close
    try {
      await pollUntil(
        () => !document.querySelector('[data-testid="confirm-delete-recall-file-button"]'),
        50,
        DELAYS.DELETE_CONFIRM_TIMEOUT_MS
      );
    } catch { /* dialog may have already closed */ }

    return templateData;
  }

  // ─── Request Replay ─────────────────────────────────────────────

  /**
   * Replaces all occurrences of source tokens with target tokens in a string.
   * @param {string} value - Input string.
   * @param {string} sourceFull - Source full token (e.g. "libfile_abc").
   * @param {string} sourceRaw - Source raw token (e.g. "abc").
   * @param {string} targetFull - Target full token.
   * @returns {string}
   */
  #replaceEverywhere(value, sourceFull, sourceRaw, targetFull) {
    if (typeof value !== 'string') return value;
    const targetRaw = targetFull.replace(/^libfile_/, '');
    return value.split(sourceFull).join(targetFull).split(sourceRaw).join(targetRaw);
  }

  /**
   * Builds a replay fetch request from a saved template, substituting the target token.
   * @param {Object} savedTemplate - Template data from calibration.
   * @param {string} targetFull - Target file token to delete.
   * @returns {{ url: string, init: RequestInit }}
   */
  #buildReplayRequest(savedTemplate, targetFull) {
    const { template, sourceFull, sourceRaw } = savedTemplate;

    const blockedHeaders = new Set([
      'accept-encoding', 'connection', 'content-length', 'cookie',
      'host', 'origin', 'referer', 'sec-fetch-dest', 'sec-fetch-mode',
      'sec-fetch-site', 'user-agent'
    ]);

    const headers = new Headers();
    for (const [name, value] of template.headers || []) {
      if (!blockedHeaders.has(String(name).toLowerCase())) {
        try { headers.set(name, value); } catch { /* browser-controlled header */ }
      }
    }

    const url = this.#replaceEverywhere(template.url, sourceFull, sourceRaw, targetFull);
    const body = this.#replaceEverywhere(template.body || '', sourceFull, sourceRaw, targetFull);

    const init = {
      method: template.method,
      headers,
      credentials: 'include',
      cache: 'no-store'
    };

    if (!['GET', 'HEAD'].includes(template.method) && body !== '') {
      init.body = body;
    }

    return { url, init };
  }

  /**
   * Calculates retry delay with exponential backoff and optional Retry-After header.
   * @param {number} attempt - Current attempt number.
   * @param {Response} [response] - HTTP response for Retry-After header.
   * @returns {number} Delay in ms.
   */
  #retryDelay(attempt, response) {
    const retryAfter = Number(response?.headers?.get?.('retry-after'));
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(30000, retryAfter * 1000);
    }
    return Math.min(20000, 350 * (2 ** attempt) + Math.floor(Math.random() * 300));
  }

  /**
   * Deletes a single token by replaying the calibrated request.
   * @param {string} token - File token to delete.
   * @param {Object} savedTemplate - Calibrated template.
   * @returns {Promise<{ complete: boolean, deleted: boolean }>}
   */
  async #deleteToken(token, savedTemplate) {
    for (let attempt = 0; attempt <= TASK_LIMITS.MAX_RETRIES_PER_TASK; attempt++) {
      if (this.#stopping || !this.#isLibraryPage()) {
        throw new Error('Stopped.');
      }

      const { url, init } = this.#buildReplayRequest(savedTemplate, token);

      const controller = new AbortController();
      this.#activeControllers.add(controller);
      init.signal = controller.signal;

      let response;
      try {
        response = await fetch(url, init);
      } catch (error) {
        this.#activeControllers.delete(controller);
        if (attempt >= TASK_LIMITS.MAX_RETRIES_PER_TASK) throw error;
        await sleep(this.#retryDelay(attempt));
        continue;
      }

      this.#activeControllers.delete(controller);

      if (response.ok) {
        return { complete: true, deleted: true };
      }

      if (response.status === 404 || response.status === 409) {
        return { complete: true, deleted: false };
      }

      if (response.status === 429 || response.status >= 500) {
        if (attempt >= TASK_LIMITS.MAX_RETRIES_PER_TASK) {
          throw new Error(`Request failed with ${response.status}.`);
        }
        await sleep(this.#retryDelay(attempt, response));
        continue;
      }

      if (response.status === 401 || response.status === 403) {
        const error = new Error(`Saved request expired (${response.status}).`);
        error.expiredTemplate = true;
        throw error;
      }

      let details = '';
      try { details = (await response.text()).slice(0, 180); } catch { details = ''; }
      throw new Error(`Delete failed (${response.status})${details ? `: ${details}` : ''}`);
    }

    return { complete: false, deleted: false };
  }

  /**
   * Runs a concurrent worker pool to delete multiple tokens in parallel.
   * @param {string[]} tokens - Array of tokens to delete.
   * @param {Object} savedTemplate - Calibrated template.
   * @returns {Promise<{ deleted: number, completed: number, failed: number, expiredTemplate: boolean }>}
   */
  async #runWorkerPool(tokens, savedTemplate) {
    let nextIndex = 0;
    let deleted = 0;
    let completed = 0;
    let failed = 0;
    let expiredTemplate = false;
    const totalDeleted = (await storageService.get(STORAGE_KEYS.TOTAL_DELETED_COUNT)) || 0;

    const worker = async () => {
      while (!this.#stopping && this.#isLibraryPage()) {
        const index = nextIndex++;
        if (index >= tokens.length) return;

        const token = tokens[index];
        try {
          const result = await this.#deleteToken(token, savedTemplate);
          if (result.complete) completed++;
          if (result.deleted) deleted++;
        } catch (error) {
          failed++;
          if (error?.expiredTemplate) expiredTemplate = true;
          logger.warn(`Failed to delete token: ${token}`, error);
        }

        this.#emitStatus(
          `Current chunk: ${completed + failed}/${tokens.length} processed. ` +
          `${totalDeleted + deleted} deleted in total.`
        );
      }
    };

    const workerCount = Math.min(TASK_LIMITS.MAX_CONCURRENT_DELETIONS, tokens.length);
    await Promise.all(Array.from({ length: workerCount }, () => worker()));

    return { deleted, completed, failed, expiredTemplate };
  }

  // ─── Lifecycle ──────────────────────────────────────────────────

  /**
   * Waits for the library content to be loaded and visible.
   * @returns {Promise<boolean>}
   */
  async #waitForLibraryContent() {
    await pollUntil(
      () =>
        this.#isLibraryPage() &&
        document.querySelector('[data-testid="artifacts-surface-library-toolbar-controls"]'),
      50,
      30000
    );

    for (let attempt = 0; attempt < 20; attempt++) {
      if (this.#getVisibleTokens().length > 0) return true;
      this.#emitStatus(`Waiting for Library files... ${attempt + 1}/20`);
      await sleep(500);
    }

    return this.#getVisibleTokens().length > 0;
  }

  /**
   * Emits a status update via the event bus.
   * @param {string} message - Status message.
   * @param {'normal'|'success'|'error'} [type='normal'] - Status type.
   */
  #emitStatus(message, type = 'normal') {
    eventBus.emit(SYSTEM_EVENTS.TASK_PROGRESS, {
      statusMessage: message,
      statusType: type,
      runDeleted: this.#runDeleted,
      cyclesCompleted: this.#cyclesCompleted,
      startedAt: this.#startedAt
    });
    logger.info(`[Status] ${message}`);
  }

  /**
   * Runs a single deletion cycle: scan → calibrate → parallel delete → reload.
   * @returns {Promise<void>}
   */
  async #runOneCycle() {
    if (this.#cycleRunning || !this.#isLibraryPage()) return;

    this.#cycleRunning = true;
    this.#stopping = false;

    stateStore.setState({ executionState: EXECUTION_STATES.RUNNING });

    try {
      await this.#waitForLibraryContent();
      await this.#switchToAll();

      const tokens = await this.#scanCurrentChunk();

      if (tokens.length === 0) {
        stateStore.setState({ executionState: EXECUTION_STATES.COMPLETED });
        const totalDeleted = (await storageService.get(STORAGE_KEYS.TOTAL_DELETED_COUNT)) || 0;
        this.#emitStatus(
          `Finished. ${totalDeleted.toLocaleString()} files deleted in total.`,
          'success'
        );
        this.#cycleRunning = false;
        return;
      }

      this.#emitStatus(`Found ${tokens.length} files in this chunk.`);

      // Load or calibrate the delete request template
      let savedTemplate = await storageService.get(TEMPLATE_KEY);
      let calibrationToken = null;
      let calibrationDeleted = 0;

      if (!savedTemplate) {
        savedTemplate = await this.#calibrateDeleteRequest();
        calibrationToken = savedTemplate.sourceFull;
        calibrationDeleted = 1;

        const newTotal = await storageService.incrementTotalDeleted(1);
        this.#runDeleted++;
        stateStore.setState({ totalDeletedCount: newTotal });
      }

      // Filter out the calibration token if we just used it
      const remainingTokens = calibrationToken
        ? tokens.filter(t => t !== calibrationToken)
        : tokens;

      let results = { deleted: 0, completed: 0, failed: 0, expiredTemplate: false };

      if (remainingTokens.length > 0) {
        this.#emitStatus(
          `Starting ${Math.min(TASK_LIMITS.MAX_CONCURRENT_DELETIONS, remainingTokens.length)} parallel deletion workers...`
        );
        results = await this.#runWorkerPool(remainingTokens, savedTemplate);
      }

      // Clear expired template
      if (results.expiredTemplate) {
        await storageService.set(TEMPLATE_KEY, null);
      }

      const cycleDeleted = calibrationDeleted + results.deleted;
      const madeProgress = cycleDeleted > 0 || results.completed > 0;
      this.#noProgressCycles = madeProgress ? 0 : this.#noProgressCycles + 1;

      // Update persistent metrics
      if (results.deleted > 0) {
        const newTotal = await storageService.incrementTotalDeleted(results.deleted);
        this.#runDeleted += results.deleted;
        stateStore.setState({ totalDeletedCount: newTotal });
      }
      this.#cyclesCompleted++;

      // Check if we should stop due to no progress
      if (this.#noProgressCycles >= TASK_LIMITS.MAX_NO_PROGRESS_CYCLES) {
        stateStore.setState({ executionState: EXECUTION_STATES.COMPLETED });
        this.#emitStatus(
          `Stopped after ${TASK_LIMITS.MAX_NO_PROGRESS_CYCLES} cycles without progress. ` +
          'Reload the Library and press Start again.',
          'error'
        );
        this.#cycleRunning = false;
        return;
      }

      const totalDeleted = (await storageService.get(STORAGE_KEYS.TOTAL_DELETED_COUNT)) || 0;
      this.#emitStatus(
        `Deleted ${cycleDeleted.toLocaleString()} in this cycle. ` +
        `${totalDeleted.toLocaleString()} deleted in total. Reloading...`,
        results.failed ? 'error' : 'success'
      );

      this.#cycleRunning = false;
      await sleep(DELAYS.RELOAD_DELAY_MS);

      if (!this.#stopping && this.#isLibraryPage()) {
        location.reload();
      }
    } catch (error) {
      this.#cycleRunning = false;

      const message = error instanceof Error ? error.message : String(error);

      if (!this.#stopping && this.#isLibraryPage()) {
        this.#emitStatus(`Cycle error: ${message} Reloading and retrying...`, 'error');
        await storageService.set(TEMPLATE_KEY, null);
        await sleep(1500);
        location.reload();
      } else {
        this.#emitStatus(`Stopped: ${message}`, 'error');
        stateStore.setState({ executionState: EXECUTION_STATES.CANCELLED });
      }

      logger.error('[DeletionEngine] Cycle error:', error);
    }
  }

  // ─── Public API ─────────────────────────────────────────────────

  /**
   * Starts the deletion process with user confirmation.
   * @returns {Promise<void>}
   */
  async startCleaning() {
    if (this.#cycleRunning || !this.#isLibraryPage()) return;

    const confirmation = prompt(
      'This will continuously delete every ChatGPT Library file.\n\n' +
      'It will reload the Library after each loaded chunk and continue automatically.\n\n' +
      'Type DELETE ALL to begin:'
    );

    if (confirmation !== 'DELETE ALL') {
      this.#emitStatus('Cancelled. Nothing was changed.');
      return;
    }

    this.#stopping = false;
    this.#runDeleted = 0;
    this.#cyclesCompleted = 0;
    this.#noProgressCycles = 0;
    this.#startedAt = Date.now();

    // Clear any stale template
    await storageService.set(TEMPLATE_KEY, null);

    this.#emitStatus('Starting...');
    this.#runOneCycle();
  }

  /**
   * Resumes an active deletion (e.g. after page reload).
   */
  resumeAfterReload() {
    if (this.#cycleRunning || !this.#isLibraryPage()) return;

    const totalDeleted = stateStore.getState().totalDeletedCount;
    this.#emitStatus(`Resuming automatically. ${totalDeleted.toLocaleString()} deleted so far...`);

    setTimeout(() => this.#runOneCycle(), DELAYS.CYCLE_START_DELAY_MS);
  }

  /** Pauses active cleaning process */
  pauseCleaning() {
    // The current approach uses page reloads between cycles,
    // so pause is implemented as a stop that can be resumed
    this.cancelCleaning();
  }

  /** Resumes paused cleaning process */
  resumeCleaning() {
    this.#stopping = false;
    this.#runOneCycle();
  }

  /** Cancels and stops active cleaning process */
  cancelCleaning() {
    this.#stopping = true;

    for (const controller of this.#activeControllers) {
      try { controller.abort(); } catch { /* ignore */ }
    }
    this.#activeControllers.clear();
    this.#stopCapture();

    stateStore.setState({ executionState: EXECUTION_STATES.CANCELLED });

    if (this.#isLibraryPage()) {
      const totalDeleted = stateStore.getState().totalDeletedCount;
      this.#emitStatus(
        `Stopped. ${totalDeleted.toLocaleString()} files deleted in total.`,
        'error'
      );
    }

    this.#cycleRunning = false;
  }

  /**
   * Returns whether a cycle is currently running.
   * @returns {boolean}
   */
  get isRunning() {
    return this.#cycleRunning;
  }
}

export const deletionEngine = new DeletionEngine();
