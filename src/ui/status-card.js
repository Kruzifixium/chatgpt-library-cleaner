/**
 * @fileoverview Real-time Status and Metrics Visualizer for Vault Clean.
 * Displays progress bars, execution states, and auth status.
 * @module ui/status-card
 */

import { UI_CLASSES } from '../config/ui-constants.js';
import { createElement, emptyContainer } from '../utils/dom-utils.js';
import { eventBus, SYSTEM_EVENTS } from '../core/event-bus.js';
import { stateStore } from '../core/state-store.js';

class StatusCard {
  /** @type {HTMLElement|null} */
  #container = null;
  
  /** @type {HTMLElement|null} */
  #progressFill = null;
  
  /** @type {HTMLElement|null} */
  #statusText = null;
  
  /** @type {HTMLElement|null} */
  #metricsText = null;

  /** @type {(() => void)[]} */
  #cleanupTasks = [];

  /**
   * Mounts the status card inside the provided parent element.
   * @param {Element} parent - Parent container.
   */
  mount(parent) {
    if (this.#container) return;

    this.#container = createElement('div', { className: UI_CLASSES.STATUS_CARD });

    this.#statusText = createElement('div', {
      textContent: 'Status: Waiting for Auth...',
      styles: { fontWeight: 'bold', marginBottom: '8px' }
    });

    const progressBarContainer = createElement('div', {
      className: UI_CLASSES.PROGRESS_BAR
    });

    this.#progressFill = createElement('div', {
      className: UI_CLASSES.PROGRESS_FILL,
      styles: { width: '0%', height: '100%' }
    });

    progressBarContainer.appendChild(this.#progressFill);

    this.#metricsText = createElement('div', {
      textContent: 'Deleted: 0 | Current Batch: 0/0',
      styles: { fontSize: '12px', marginTop: '8px', color: 'var(--vc-text-secondary)' }
    });

    this.#container.appendChild(this.#statusText);
    this.#container.appendChild(progressBarContainer);
    this.#container.appendChild(this.#metricsText);

    parent.appendChild(this.#container);

    this.#subscribeToEvents();
    this.#updateDisplay(); // Initial render
  }

  /**
   * Unmounts and cleans up status card.
   */
  unmount() {
    this.#cleanupTasks.forEach((task) => task());
    this.#cleanupTasks = [];

    if (this.#container && this.#container.parentNode) {
      emptyContainer(this.#container);
      this.#container.parentNode.removeChild(this.#container);
    }

    this.#container = null;
    this.#progressFill = null;
    this.#statusText = null;
    this.#metricsText = null;
  }

  #subscribeToEvents() {
    this.#cleanupTasks.push(
      eventBus.on(SYSTEM_EVENTS.STATE_CHANGED, () => this.#updateDisplay()),
      eventBus.on(SYSTEM_EVENTS.TASK_PROGRESS, () => this.#updateDisplay())
    );
  }

  #updateDisplay() {
    if (!this.#statusText || !this.#progressFill || !this.#metricsText) return;

    const state = stateStore.getState();

    // 1. Update Auth Status
    if (!state.isAuthenticated) {
      this.#statusText.textContent = 'Status: Waiting for Token...';
      this.#statusText.style.color = '#eab308'; // Warning yellow
      return;
    }

    // 2. Update Execution Status
    this.#statusText.textContent = `Status: ${state.executionState}`;
    
    switch (state.executionState) {
      case 'RUNNING':
        this.#statusText.style.color = '#3b82f6'; // Blue
        break;
      case 'PAUSED':
        this.#statusText.style.color = '#eab308'; // Yellow
        break;
      case 'ERROR':
        this.#statusText.style.color = '#ef4444'; // Red
        break;
      case 'COMPLETED':
        this.#statusText.style.color = '#22c55e'; // Green
        break;
      default:
        this.#statusText.style.color = 'var(--vc-text-primary)';
    }

    // 3. Update Progress Bar
    const total = state.currentBatchTotal || 1; // Prevent division by zero
    const processed = state.currentBatchProcessed || 0;
    const percentage = Math.min(100, Math.floor((processed / total) * 100));
    this.#progressFill.style.width = `${percentage}%`;

    // 4. Update Metrics Text
    this.#metricsText.textContent = `Deleted All-Time: ${state.totalDeletedCount} | Batch: ${processed}/${state.currentBatchTotal}`;
  }
}

export const statusCard = new StatusCard();
