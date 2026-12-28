// Image Zoom Extension - Content Script
// Opens an image in a fullscreen overlay that zooms and pans without being
// clipped by the page's layout. Detection works through overlay elements, so
// images covered by site UI (for example X/Twitter's media scrim) still zoom.

(function () {
  'use strict';

  const OVERLAY_ID = 'image-zoom-overlay';
  const HTML_OPEN_CLASS = 'image-zoom-overlay-open';
  const MIN_ZOOMABLE_PX = 40;

  const extension = globalThis.browser || globalThis.chrome || null;

  // Configuration - loaded from storage, defaults until then.
  let CONFIG = { ...DEFAULT_SETTINGS };

  const overlay = {
    root: null,
    image: null,
    scale: 1,
    panX: 0,
    panY: 0,
    dragging: false,
    pointerId: null,
    dragStartX: 0,
    dragStartY: 0,
    panStartX: 0,
    panStartY: 0,
    blinkTimer: null
  };

  // ---------- Settings ----------

  async function loadSettings() {
    try {
      if (extension && extension.storage && extension.storage.sync) {
        const result = await extension.storage.sync.get('settings');
        if (result && result.settings) {
          const { settings, changed } = migrateSettings(result.settings);
          CONFIG = { ...DEFAULT_SETTINGS, ...settings };
          if (changed) {
            await extension.storage.sync.set({ settings });
          }
        }
      }
    } catch (error) {
      console.error('Image Zoom: could not load settings', error);
    }
    updateStyleSheet();
    renderOverlay();
  }

  if (extension && extension.storage && extension.storage.onChanged) {
    extension.storage.onChanged.addListener((changes, area) => {
      if (area === 'sync' && changes.settings) {
        const { settings } = migrateSettings(changes.settings.newValue || {});
        CONFIG = { ...DEFAULT_SETTINGS, ...settings };
        updateStyleSheet();
        renderOverlay();
      }
    });
  }

  function updateStyleSheet() {
    let styleElement = document.getElementById('image-zoom-dynamic-styles');
    if (!styleElement) {
      styleElement = document.createElement('style');
      styleElement.id = 'image-zoom-dynamic-styles';
      (document.head || document.documentElement).appendChild(styleElement);
    }

    const filters = [];
    if (CONFIG.enableDropShadow) {
      filters.push('drop-shadow(0 4px 8px rgba(0, 0, 0, 0.3))');
    }
    if (CONFIG.enableContrastBoost) {
      filters.push('contrast(1.05)');
    }
    if (CONFIG.enableSaturationBoost) {
      filters.push('saturate(1.05)');
    }

    const filterCSS = filters.length > 0 ? filters.join(' ') : 'none';
    const hoverOutlineCSS = CONFIG.enableHoverOutline
      ? `#${OVERLAY_ID} .image-zoom-overlay-image:hover {
           outline: 2px solid rgba(59, 130, 246, 0.5);
           outline-offset: 2px;
         }`
      : '';

    styleElement.textContent = `
      #${OVERLAY_ID} .image-zoom-overlay-image {
        transition: transform ${CONFIG.transitionDuration}ms ease-out !important;
        filter: ${filterCSS} !important;
      }

      #${OVERLAY_ID} .image-zoom-overlay-image.image-zoom-dragging {
        transition: none !important;
      }

      ${hoverOutlineCSS}

      @keyframes image-zoom-marching-ants {
        0% { outline-offset: -${CONFIG.marchingAntsWidth}px; }
        100% { outline-offset: -${Math.max(1, CONFIG.marchingAntsWidth - 2)}px; }
      }

      @keyframes image-zoom-blink {
        0%, 100% { outline-width: 0; }
        50% { outline-width: ${CONFIG.marchingAntsWidth}px; }
      }

      #${OVERLAY_ID} .image-zoom-overlay-image.image-zoom-mode-active {
        outline: ${CONFIG.marchingAntsWidth}px ${CONFIG.marchingAntsStyle} ${CONFIG.marchingAntsColor} !important;
        outline-offset: -${CONFIG.marchingAntsWidth}px !important;
        animation: image-zoom-marching-ants 0.3s linear infinite alternate !important;
      }

      #${OVERLAY_ID} .image-zoom-overlay-image.image-zoom-blink {
        outline-style: ${CONFIG.marchingAntsStyle} !important;
        outline-color: ${CONFIG.marchingAntsColor} !important;
        outline-offset: -${CONFIG.marchingAntsWidth}px !important;
        animation: image-zoom-blink 0.25s ease-in-out 3 !important;
      }
    `;
  }

  // ---------- Activation ----------

  function isWheelActivationEnabled() {
    return CONFIG.activationMode !== 'rightClick' && CONFIG.activationMode !== 'leftClick';
  }

  function isRightClickActivationEnabled() {
    return CONFIG.activationMode === 'rightClick' || CONFIG.activationMode === 'both';
  }

  function isLeftClickActivationEnabled() {
    return CONFIG.activationMode === 'leftClick';
  }

  function isActivationKeyPressed(event) {
    switch (CONFIG.activationKey) {
      case 'Alt': return event.altKey;
      case 'Shift': return event.shiftKey;
      case 'Meta': return event.metaKey;
      case 'Control':
      default: return event.ctrlKey;
    }
  }

  function isZoomableImage(image) {
    if (!(image instanceof HTMLImageElement)) return false;
    if (overlay.root && overlay.root.contains(image)) return false;
    if (!(image.currentSrc || image.src)) return false;

    const rect = image.getBoundingClientRect();
    if (rect.width < MIN_ZOOMABLE_PX || rect.height < MIN_ZOOMABLE_PX) return false;
    if (rect.bottom <= 0 || rect.right <= 0) return false;
    if (rect.top >= window.innerHeight || rect.left >= window.innerWidth) return false;

    return true;
  }

  // Finds the image under the pointer even when another element (a link,
  // scrim, gradient, or badge) is painted on top of it.
  function findImageAtPoint(x, y) {
    const stack = document.elementsFromPoint(x, y);

    for (const element of stack) {
      if (element instanceof HTMLImageElement && isZoomableImage(element)) {
        return element;
      }
    }

    // Some sites give the <img> pointer-events: none, so it never appears in
    // elementsFromPoint. Inspect the nearest containers instead.
    let best = null;
    let bestArea = 0;

    for (const element of stack.slice(0, 8)) {
      if (!(element instanceof Element)) continue;
      if (element === document.documentElement || element === document.body) break;

      const images = element.querySelectorAll('img');
      for (const image of images) {
        if (!isZoomableImage(image)) continue;

        const rect = image.getBoundingClientRect();
        if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) continue;

        const area = rect.width * rect.height;
        if (area > bestArea) {
          best = image;
          bestArea = area;
        }
      }

      if (best) break;
    }

    return best;
  }

  function findImageFromEvent(event) {
    if (typeof event.composedPath === 'function') {
      for (const node of event.composedPath()) {
        if (node instanceof HTMLImageElement && isZoomableImage(node)) {
          return node;
        }
      }
    }

    if (Number.isFinite(event.clientX) && Number.isFinite(event.clientY)) {
      return findImageAtPoint(event.clientX, event.clientY);
    }

    return null;
  }

  // ---------- Overlay ----------

  function openOverlay(sourceImage, options = {}) {
    if (!(sourceImage instanceof HTMLImageElement)) return;

    const src = sourceImage.currentSrc || sourceImage.src;
    if (!src) return;

    if (overlay.root) closeOverlay();

    const root = document.createElement('div');
    root.id = OVERLAY_ID;
    root.className = 'image-zoom-overlay';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Image zoom');
    root.tabIndex = -1;

    const image = document.createElement('img');
    image.className = 'image-zoom-overlay-image';
    image.src = src;
    image.alt = sourceImage.alt || '';
    image.draggable = false;
    image.decoding = 'async';
    if (sourceImage.naturalWidth > 0) image.width = sourceImage.naturalWidth;
    if (sourceImage.naturalHeight > 0) image.height = sourceImage.naturalHeight;

    const hint = document.createElement('div');
    hint.className = 'image-zoom-overlay-hint';
    hint.textContent = 'Scroll to zoom · Drag to pan · Right-click for menu · Esc to close';

    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'image-zoom-overlay-close';
    closeButton.setAttribute('aria-label', 'Close image zoom');
    closeButton.textContent = '\u00d7';
    closeButton.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      closeOverlay();
    });

    overlay.root = root;
    overlay.image = image;
    overlay.scale = 1;
    overlay.panX = 0;
    overlay.panY = 0;

    root.addEventListener('wheel', handleOverlayWheel, { passive: false });
    root.addEventListener('pointerdown', handleOverlayPointerDown);
    root.addEventListener('pointermove', handleOverlayPointerMove);
    root.addEventListener('pointerup', handleOverlayPointerUp);
    root.addEventListener('pointercancel', handleOverlayPointerUp);
    root.addEventListener('click', handleOverlayClick);
    root.addEventListener('dblclick', handleOverlayDoubleClick);

    root.append(image, hint, closeButton);
    document.documentElement.appendChild(root);
    document.documentElement.classList.add(HTML_OPEN_CLASS);

    renderOverlay();
    root.focus({ preventScroll: true });

    if (options.zoomDelta) {
      // The overlay image is centered, so the first zoom is centered too.
      adjustOverlayZoom(options.zoomDelta, null, null);
    }
  }

  function closeOverlay() {
    if (!overlay.root) return;

    endDrag();

    if (overlay.blinkTimer) {
      clearTimeout(overlay.blinkTimer);
      overlay.blinkTimer = null;
    }

    overlay.root.remove();
    document.documentElement.classList.remove(HTML_OPEN_CLASS);

    overlay.root = null;
    overlay.image = null;
    overlay.scale = 1;
    overlay.panX = 0;
    overlay.panY = 0;
  }

  function adjustOverlayZoom(delta, clientX, clientY) {
    if (!overlay.image) return;

    const newScale = Math.max(CONFIG.minScale, Math.min(CONFIG.maxScale, overlay.scale + delta));
    if (Math.abs(newScale - overlay.scale) < 0.0001) return;

    const rect = overlay.image.getBoundingClientRect();
    const pivotX = Number.isFinite(clientX) ? clientX : window.innerWidth / 2;
    const pivotY = Number.isFinite(clientY) ? clientY : window.innerHeight / 2;

    if (rect.width > 0 && rect.height > 0) {
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const factor = newScale / overlay.scale;

      overlay.panX -= (pivotX - centerX) * (factor - 1);
      overlay.panY -= (pivotY - centerY) * (factor - 1);
    }

    overlay.scale = newScale;
    renderOverlay();
  }

  function resetOverlayZoom() {
    if (!overlay.image) return;

    const wasZoomed =
      Math.abs(overlay.scale - 1) > 0.0001 || overlay.panX !== 0 || overlay.panY !== 0;

    overlay.scale = 1;
    overlay.panX = 0;
    overlay.panY = 0;
    renderOverlay();

    if (wasZoomed && CONFIG.enableMarchingAnts && CONFIG.enableBlinkAtOriginal) {
      clearTimeout(overlay.blinkTimer);
      overlay.image.classList.add('image-zoom-blink');
      overlay.blinkTimer = setTimeout(() => {
        overlay.blinkTimer = null;
        if (overlay.image) overlay.image.classList.remove('image-zoom-blink');
      }, 900);
    }
  }

  function renderOverlay() {
    if (!overlay.image) return;

    const isZoomed =
      Math.abs(overlay.scale - 1) > 0.0001 || overlay.panX !== 0 || overlay.panY !== 0;

    overlay.image.style.transform =
      `translate(${overlay.panX}px, ${overlay.panY}px) scale(${overlay.scale})`;
    overlay.image.classList.toggle(
      'image-zoom-mode-active',
      isZoomed && CONFIG.enableMarchingAnts
    );
    overlay.image.style.cursor = overlay.scale > 1 ? 'grab' : 'zoom-in';
  }

  // ---------- Overlay interaction ----------

  function handleOverlayWheel(event) {
    event.preventDefault();
    event.stopPropagation();

    const delta = event.deltaY > 0 ? -CONFIG.zoomStep : CONFIG.zoomStep;
    adjustOverlayZoom(delta, event.clientX, event.clientY);
  }

  function handleOverlayPointerDown(event) {
    if (event.button !== 0) return;
    if (event.target !== overlay.image) return;
    if (!CONFIG.enablePanDrag || overlay.scale <= 1) return;

    // Do not preventDefault here: it would suppress the compatibility
    // mousedown/click/dblclick events used for double-click reset.
    overlay.dragging = true;
    overlay.pointerId = event.pointerId;
    overlay.dragStartX = event.clientX;
    overlay.dragStartY = event.clientY;
    overlay.panStartX = overlay.panX;
    overlay.panStartY = overlay.panY;
    overlay.image.classList.add('image-zoom-dragging');

    try {
      overlay.image.setPointerCapture(event.pointerId);
    } catch (error) {
      // Pointer capture is a convenience; dragging still works without it.
    }
  }

  function handleOverlayPointerMove(event) {
    if (!overlay.dragging || event.pointerId !== overlay.pointerId) return;

    event.preventDefault();

    overlay.panX = overlay.panStartX + (event.clientX - overlay.dragStartX);
    overlay.panY = overlay.panStartY + (event.clientY - overlay.dragStartY);
    renderOverlay();
  }

  function handleOverlayPointerUp(event) {
    if (!overlay.dragging) return;
    if (overlay.pointerId !== null && event.pointerId !== overlay.pointerId) return;
    endDrag();
  }

  function endDrag() {
    if (!overlay.dragging) return;

    overlay.dragging = false;

    if (overlay.image) {
      overlay.image.classList.remove('image-zoom-dragging');
    }

    if (overlay.image && overlay.pointerId !== null) {
      try {
        if (overlay.image.hasPointerCapture(overlay.pointerId)) {
          overlay.image.releasePointerCapture(overlay.pointerId);
        }
      } catch (error) {
        // Ignore a capture that was already released.
      }
    }

    overlay.pointerId = null;
  }

  function handleOverlayClick(event) {
    // Pressing the backdrop (not the image) closes the view. Closing on click
    // rather than pointerdown also keeps the page's click handler from seeing
    // the same click after the overlay is gone.
    if (event.target === overlay.root) {
      event.preventDefault();
      event.stopPropagation();
      closeOverlay();
    }
  }

  function handleOverlayDoubleClick(event) {
    if (event.target !== overlay.image || !CONFIG.enableDoubleClickReset) return;

    event.preventDefault();
    event.stopPropagation();
    resetOverlayZoom();
  }

  // ---------- Page interaction ----------

  function handlePageWheel(event) {
    if (overlay.root || !isWheelActivationEnabled()) return;
    if (!isActivationKeyPressed(event)) return;

    const image = findImageFromEvent(event);
    if (!image) return;

    // Suppress the browser's page zoom and the site's own scroll handler.
    event.preventDefault();
    event.stopPropagation();

    const zoomDelta = event.deltaY > 0 ? -CONFIG.zoomStep : CONFIG.zoomStep;
    openOverlay(image, { zoomDelta });
  }

  function handlePageContextMenu(event) {
    if (overlay.root || !isRightClickActivationEnabled()) return;

    const image = findImageFromEvent(event);
    if (!image) return;

    event.preventDefault();
    event.stopPropagation();
    openOverlay(image);
  }

  function handlePageDoubleClick(event) {
    if (overlay.root || !CONFIG.enableDoubleClickZoom) return;

    const image = findImageFromEvent(event);
    if (!image) return;

    event.preventDefault();
    event.stopPropagation();
    openOverlay(image);
  }

  function handlePageClick(event) {
    if (overlay.root || !isLeftClickActivationEnabled()) return;
    if (event.button !== 0) return;
    // Leave modifier clicks (open in new tab, download, etc.) to the browser.
    if (event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return;

    const image = findImageFromEvent(event);
    if (!image) return;

    event.preventDefault();
    event.stopPropagation();
    openOverlay(image);
  }

  function handleKeyDown(event) {
    if (!overlay.root) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeOverlay();
    }
  }

  // ---------- Bootstrap ----------

  // Capture phase so site handlers (including single-page apps such as X)
  // cannot consume the event before the extension sees it.
  document.addEventListener('wheel', handlePageWheel, { passive: false, capture: true });
  document.addEventListener('contextmenu', handlePageContextMenu, { capture: true });
  document.addEventListener('click', handlePageClick, { capture: true });
  document.addEventListener('dblclick', handlePageDoubleClick, { capture: true });
  document.addEventListener('keydown', handleKeyDown, { capture: true });

  updateStyleSheet();
  loadSettings();

  console.log('Image Zoom extension loaded');
})();
