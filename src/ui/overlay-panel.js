/**
 * @fileoverview Main Floating Dragable UI Panel for Vault Clean.
 * Constructs the primary window interface and orchestrates drag interactions.
 * @module ui/overlay-panel
 */

import { UI_CLASSES, UI_LAYOUT, UI_Z_INDEX } from '../config/ui-constants.js';
import { createElement, addSafeEventListener, emptyContainer } from '../utils/dom-utils.js';
import { eventBus, SYSTEM_EVENTS } from '../core/event-bus.js';
import { stateStore, EXECUTION_STATES } from '../core/state-store.js';
import { deletionEngine } from '../services/deletion-engine.js';
import { statusCard } from './status-card.js';
import { logViewer } from './log-viewer.js';

class OverlayPanel {
  /** @type {HTMLElement|null} Main panel container */
  #panelElement = null;
  /** @type {(() => void)[]} Teardown functions for event listeners */
  #cleanupTasks = [];

  // Drag state variables
  #isDragging = false;
  #initialX = 0;
  #initialY = 0;
  #xOffset = 0;
  #yOffset = 0;

  /**
   * Constructs and mounts the panel into the provided Shadow Root.
   * @param {ShadowRoot} shadowRoot - The host Shadow DOM.
   */
  mount(shadowRoot) {
    if (this.#panelElement) return;

    this.#panelElement = createElement('div', {
      className: UI_CLASSES.OVERLAY_PANEL,
      styles: {
        width: `${UI_LAYOUT.PANEL_WIDTH_PX}px`,
        top: `${UI_LAYOUT.DEFAULT_OFFSET_TOP_PX}px`,
        right: `${UI_LAYOUT.DEFAULT_OFFSET_RIGHT_PX}px`,
        zIndex: String(UI_Z_INDEX.FLOATING_PANEL),
        position: 'absolute',
        pointerEvents: 'auto',
        transform: `translate3d(0px, 0px, 0px)`
      }
    });

    const header = this.#buildHeader();
    const body = this.#buildBody();
    const footer = this.#buildFooter();

    this.#panelElement.appendChild(header);
    this.#panelElement.appendChild(body);
    this.#panelElement.appendChild(footer);

    shadowRoot.appendChild(this.#panelElement);

    // Subscribe to state changes to update button states
    this.#cleanupTasks.push(
      eventBus.on(SYSTEM_EVENTS.STATE_CHANGED, () => this.#updateActionButtons())
    );

    this.#updateActionButtons();
  }

  /**
   * Destroys panel elements and cleans up listeners.
   */
  unmount() {
    this.#cleanupTasks.forEach((task) => task());
    this.#cleanupTasks = [];

    statusCard.unmount();
    logViewer.unmount();

    if (this.#panelElement && this.#panelElement.parentNode) {
      emptyContainer(this.#panelElement);
      this.#panelElement.parentNode.removeChild(this.#panelElement);
    }
    this.#panelElement = null;
    
    // Reset drag state
    this.#isDragging = false;
    this.#xOffset = 0;
    this.#yOffset = 0;
  }

  #buildHeader() {
    const header = createElement('div', {
      className: UI_CLASSES.PANEL_HEADER,
      textContent: 'Vault Clean ⚡',
      styles: { cursor: 'grab' }
    });

    this.#cleanupTasks.push(addSafeEventListener(header, 'mousedown', (e) => this.#dragStart(e)));
    this.#cleanupTasks.push(addSafeEventListener(window, 'mouseup', () => this.#dragEnd()));
    this.#cleanupTasks.push(addSafeEventListener(window, 'mousemove', (e) => this.#drag(e)));

    return header;
  }

  #buildBody() {
    const body = createElement('div', { className: UI_CLASSES.PANEL_BODY });
    
    // Mount child components into body
    statusCard.mount(body);
    logViewer.mount(body);
    
    return body;
  }

  #buildFooter() {
    const footer = createElement('div', {
      styles: {
        display: 'flex',
        gap: '8px',
        padding: '12px',
        borderTop: '1px solid var(--vc-border-color)'
      }
    });

    this.startBtn = createElement('button', {
      className: UI_CLASSES.BTN_PRIMARY,
      textContent: 'Start Clean',
      styles: { flex: '1' }
    });

    this.pauseBtn = createElement('button', {
      className: UI_CLASSES.BTN_SECONDARY,
      textContent: 'Pause',
      styles: { display: 'none' }
    });

    this.cancelBtn = createElement('button', {
      className: UI_CLASSES.BTN_DANGER,
      textContent: 'Cancel',
      styles: { display: 'none' }
    });

    this.#cleanupTasks.push(
      addSafeEventListener(this.startBtn, 'click', () => {
        const state = stateStore.getState().executionState;
        if (state === EXECUTION_STATES.PAUSED) {
          deletionEngine.resumeCleaning();
        } else {
          deletionEngine.startCleaning(50); // Default batch limit
        }
      })
    );

    this.#cleanupTasks.push(
      addSafeEventListener(this.pauseBtn, 'click', () => deletionEngine.pauseCleaning())
    );

    this.#cleanupTasks.push(
      addSafeEventListener(this.cancelBtn, 'click', () => deletionEngine.cancelCleaning())
    );

    footer.appendChild(this.startBtn);
    footer.appendChild(this.pauseBtn);
    footer.appendChild(this.cancelBtn);

    return footer;
  }

  #updateActionButtons() {
    if (!this.startBtn || !this.pauseBtn || !this.cancelBtn) return;

    const { executionState, isAuthenticated } = stateStore.getState();

    if (!isAuthenticated) {
      this.startBtn.disabled = true;
      this.startBtn.textContent = 'Awaiting Auth...';
      return;
    }

    this.startBtn.disabled = false;

    switch (executionState) {
      case EXECUTION_STATES.RUNNING:
        this.startBtn.style.display = 'none';
        this.pauseBtn.style.display = 'block';
        this.cancelBtn.style.display = 'block';
        break;
      case EXECUTION_STATES.PAUSED:
        this.startBtn.style.display = 'block';
        this.startBtn.textContent = 'Resume';
        this.pauseBtn.style.display = 'none';
        this.cancelBtn.style.display = 'block';
        break;
      default:
        this.startBtn.style.display = 'block';
        this.startBtn.textContent = 'Start Clean';
        this.pauseBtn.style.display = 'none';
        this.cancelBtn.style.display = 'none';
        break;
    }
  }

  // --- Drag & Drop Implementation --- //
  
  #dragStart(e) {
    if (!this.#panelElement) return;
    
    // Ensure we are clicking on the header itself, not child buttons
    if (e.target.classList.contains(UI_CLASSES.PANEL_HEADER)) {
      this.#isDragging = true;
      this.#initialX = e.clientX - this.#xOffset;
      this.#initialY = e.clientY - this.#yOffset;
      this.#panelElement.style.cursor = 'grabbing';
      e.target.style.cursor = 'grabbing';
    }
  }

  #dragEnd() {
    if (!this.#isDragging || !this.#panelElement) return;
    this.#isDragging = false;
    
    const header = this.#panelElement.querySelector(`.${UI_CLASSES.PANEL_HEADER}`);
    if (header) {
      header.style.cursor = 'grab';
    }
  }

  #drag(e) {
    if (!this.#isDragging || !this.#panelElement) return;
    e.preventDefault();

    this.#xOffset = e.clientX - this.#initialX;
    this.#yOffset = e.clientY - this.#initialY;

    // Use transform for smooth dragging without reflows
    this.#panelElement.style.transform = `translate3d(${this.#xOffset}px, ${this.#yOffset}px, 0)`;
  }
}

export const overlayPanel = new OverlayPanel();
