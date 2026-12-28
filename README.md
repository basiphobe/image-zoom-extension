# Image Zoom Browser Extension

A simple, modern browser extension that opens any image in a fullscreen, pan-and-zoom view. Hold Ctrl and scroll over an image.

## Features

- 🔍 Zoom any image on any webpage
- 🖥️ Fullscreen zoom view that is not clipped by the page's original image frame
- ⌨️ Configurable controls: hold **Ctrl/Alt/Shift/Meta** + **Mouse Wheel**, **left-click** an image, or **right-click** an image
- 🎯 Intelligent zoom centered on mouse cursor position
- 🖱️ Click and drag to pan around zoomed images
- 🎯 Smooth zoom transitions with adjustable speed
- 🔄 Double-click to reset zoom
- ✨ Enhanced image quality with configurable visual effects
- 🎨 Customizable marching ants border indicator
- 🖼️ Optional double-click activation (no key holding required)
- ⚙️ Full settings page with comprehensive customization
- 🌐 Works on Firefox and Chromium-based browsers, including sites that paint controls over their images (X/Twitter, etc.)
- ⚡ Lightweight and fast

## Installation (Development)

### Firefox

1. Open Firefox and navigate to `about:debugging`
2. Click "This Firefox" in the left sidebar
3. Click "Load Temporary Add-on"
4. Navigate to the extension folder and select the `manifest.json` file
5. The extension is now active!

**Note:** Temporary extensions in Firefox are removed when you close the browser. For permanent installation during development, you can:
- Use Firefox Developer Edition or Nightly
- Navigate to `about:config` and set `xpinstall.signatures.required` to `false`

### Microsoft Edge

1. Open Edge and navigate to `edge://extensions/`
2. Enable "Developer mode" (toggle in the bottom-left corner)
3. Click "Load unpacked"
4. Select the extension folder
5. The extension is now active!

### Google Chrome

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" (toggle in the top-right corner)
3. Click "Load unpacked"
4. Select the extension folder
5. The extension is now active!

## How to Use

1. Navigate to any webpage with images
2. Hover your mouse over an image
3. Open the zoom view in one of these ways:
   - Hold **Ctrl** (or your configured activation key) and scroll (default), or
   - Enable **Double-Click to Start Zooming** and double-click the image, or
   - Switch **Activation** to **Left-click image** or a right-click mode in settings
4. The image opens in a fullscreen view, outside its original frame
5. Scroll to zoom:
   - **Scroll up** = Zoom in (centered on cursor position)
   - **Scroll down** = Zoom out (centered on cursor position)
6. Once zoomed in, **click and drag** the image to pan around
7. **Double-click** the image to reset it, and press **Esc**, click the **×** button, or click the backdrop to close the view
8. Right-click the zoomed image to open the browser menu and save or copy it

## Configuration

The extension now has a **Settings Page** accessible through your browser's extension menu. You can customize:

### Zoom Behavior
- **Zoom Step** (5%-30%): How much to zoom per scroll tick
- **Minimum Zoom Level** (10%-100%): Smallest size you can zoom out to
- **Maximum Zoom Level** (200%-1000%): Largest size you can zoom in to

### Animation
- **Transition Speed** (0-500ms): Duration of zoom animation (0 = instant)

### Visual Effects
- **Drop Shadow**: Add shadow effect to zoomed images
- **Contrast Boost**: Slightly enhance contrast for better clarity
- **Saturation Boost**: Slightly enhance color saturation
- **Hover Outline**: Show blue outline when hovering over zoomed images

### Interaction
- **Activation**: Choose **Hold key + scroll** (default), **Left-click image**, **Key + scroll or right-click image**, or **Right-click image**. The two right-click modes replace the browser menu on images with the zoom view; **Hold key + scroll** and **Left-click image** leave the menu available so images can be saved. Inside the zoom view, right-click always opens the browser menu.
- **Activation Key**: Choose which key to hold while scrolling (Ctrl, Alt, Shift, or Meta/Command); used with key activation
- **Pan/Drag**: Enable/disable click and drag to pan around zoomed images
- **Double-Click to Reset**: Enable/disable double-click to reset zoom
- **Double-Click to Start Zooming**: Enable/disable double-click to open the zoom view (scroll without holding keys)

### Marching Ants Indicator
- **Enable/Disable**: Show animated outline when an image is zoomed
- **Border Color**: Customize the indicator color with color picker
- **Border Style**: Choose from dashed, dotted, or solid border
- **Border Width**: Adjust thickness (1-10px)
- **Blink at Original Size**: Border blinks 3 times when returning to 100% zoom

All settings are saved automatically and apply immediately to all tabs!

## Files Structure

```
image-zoom-extension/
├── manifest.json          # Extension configuration
├── defaults.js            # Default settings configuration
├── content.js             # Main zoom functionality
├── styles.css             # Styling for zoomed images
├── options.html           # Settings page UI
├── options.js             # Settings page logic
├── options.css            # Settings page styling
├── LICENSE                # MIT License
├── PRIVACY.md             # Privacy policy
├── build.fish             # Build script for distribution packages
├── .gitignore             # Git ignore rules
├── icons/                 # Extension icons
│   ├── icon16.png
│   ├── icon16.svg
│   ├── icon48.png
│   ├── icon48.svg
│   ├── icon128.png
│   └── icon128.svg
├── screenshots/           # Store listing screenshots
│   ├── full_page.png
│   ├── normal.png
│   ├── zoom_in.png
│   ├── zoom_out.png
│   └── zoom_pan.png
└── README.md              # This file
```

## Technical Details

- **Manifest Version:** 3 (latest standard)
- **Permissions:** Storage (for saving user preferences)
- **Browser Support:** Firefox 142+, Edge, Chrome, and other Chromium-based browsers
- **Fullscreen Zoom View:** Renders the image in a fixed overlay attached to the document root, so page containers, `overflow: hidden`, transforms, and scroll locking cannot clip it
- **Overlay-Aware Image Detection:** Uses `elementsFromPoint` and container inspection, so images remain zoomable when links, scrims, badges, or gradients are painted on top of them (the X/Twitter media layout)
- **Image Quality Enhancements:**
  - High-quality bicubic interpolation for smooth scaling
  - Dynamic rendering mode based on zoom level
  - Configurable contrast and saturation boost for improved perceived sharpness
  - Hardware-accelerated rendering for smooth performance
- **Settings Storage:** Uses `browser.storage.sync` on Firefox and `chrome.storage.sync` on Chromium for cross-device synchronization

## Building

To create a distribution package:

```bash
./build.fish
```

This creates `dist/image-zoom-v1.2.1.zip` ready for installation or submission to browser extension stores.

## Privacy

This extension:
- Does NOT collect any data
- Does NOT communicate with external servers
- Runs entirely locally in your browser
- Only uses storage permission to save your preferences locally/sync across devices

See [PRIVACY.md](PRIVACY.md) for complete privacy policy.

## License

MIT License - See [LICENSE](LICENSE) file for details.

Free and open source. Use, modify, and distribute as needed.

## Troubleshooting

**Issue:** Extension doesn't work on some websites
- Some websites may have Content Security Policy (CSP) restrictions
- Images covered by site UI are supported; if one still does not respond, try the other activation mode in settings

**Issue:** Zoom feels too slow/fast
- Open the extension settings and adjust the **Zoom Step** slider

**Issue:** Want to use a different key instead of Ctrl
- Open the extension settings and change the **Activation Key** to Alt, Shift, or Meta

**Issue:** Want to use the right mouse button instead of a key
- Set **Activation** to **Right-click image**; right-click an image to open it, then scroll to zoom
- To use right-click alongside key + scroll, choose **Key + scroll or right-click image**
- These modes replace the browser context menu on images; press Esc, click the ×, or click the backdrop to close

**Issue:** Right-click shows the browser context menu instead of opening the zoom view
- That is expected in the default **Hold key + scroll** mode, so images can still be saved from the page
- Choose **Key + scroll or right-click image** or **Right-click image** to make right-click open the zoom view

**Issue:** Can I save the image while the zoom view is open?
- Yes. Right-click the zoomed image to open the browser context menu and choose **Save image as…** or **Copy image**
- The previous behavior that closed the view and swallowed the menu on right-click has been fixed

**Issue:** Don't want to hold a key while zooming
- Enable **Double-Click to Start Zooming** in settings - double-click an image to open the zoom view, then just scroll

**Issue:** Visual effects are too much/not enough
- Open settings and toggle individual visual effects (drop shadow, contrast, saturation, outline)

**Issue:** Image keeps moving after right-clicking or when a dialog appears
- This has been fixed in the latest version - drag state is properly reset on context menu and focus loss

**Issue:** Image position changes after double-click reset
- This has been fixed - images now return to their exact original position and state when reset

## Contributing

Contributions are welcome! Feel free to submit issues or pull requests.

## Changelog

### v1.3.1 (2026-12-28)
- **FIXED:** Set Firefox minimum version to 142, the first version supporting `browser_specific_settings.gecko.data_collection_permissions` on Firefox for Android

### v1.3.0 (2026-12-28)
- **FIXED:** Right-click inside the zoom view now opens the browser context menu instead of closing the view and swallowing the menu, so zoomed images can be saved
- **CHANGED:** Default activation is now **Hold key + scroll**; right-clicking images keeps the browser menu. Previously saved settings using the old **Key + right-click** default are migrated to **Hold key + scroll**; choosing a right-click mode explicitly keeps it enabled
- **NEW:** **Left-click image** activation mode (opt-in; blocks link clicks on images)
- **CHANGED:** Closing the zoom view by clicking the backdrop happens on click, so it no longer reopens the view in left-click mode

### v1.2.1 (2026-10-31)
- **FIXED:** Right-click now opens the zoom view by default, alongside Ctrl+scroll
- **NEW:** **Key + right-click** activation mode, now the default
- **FIXED:** Options page uses `chrome.storage` on Chromium browsers in addition to `browser.storage` on Firefox

### v1.2.0 (2026-10-31)
- **NEW:** Fullscreen zoom view - images are no longer confined to their original embedded frame
- **NEW:** Right-click activation mode (settings -> Interaction -> Activation)
- **FIXED:** Images on X/Twitter now zoom; image detection looks through links, scrims, and other elements painted over the image
- **FIXED:** Extension now uses `chrome.storage` on Chromium browsers in addition to `browser.storage` on Firefox
- Zooming, panning, resets, and visual effects now operate on the overlay image
- Press Esc, right-click, or click the backdrop to close the zoom view

### v1.1.0 (2026-01-10)
- **NEW:** Full settings/options page with comprehensive customization
- **NEW:** Configurable zoom step, min/max zoom levels
- **NEW:** Configurable activation key (Ctrl, Alt, Shift, Meta)
- **NEW:** Double-click to start zooming feature (no key holding required!)
- **NEW:** Marching ants border indicator when zoomed
  - Customizable color, style, and width
  - Optional blink effect when returning to original size
- **NEW:** Toggle visual effects individually (shadow, contrast, saturation, outline)
- **NEW:** Toggle interaction features (pan/drag, double-click reset)
- **NEW:** Adjustable transition speed
- Settings sync across devices via browser.storage.sync
- All settings apply immediately without page reload

### v1.0.0 (Previous)
- Initial release with basic zoom functionality
