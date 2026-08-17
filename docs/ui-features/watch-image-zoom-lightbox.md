# Watch Image Zoom & Lightbox

Implements [Issue #80](https://github.com/FaysalAhmed/allchrono/issues/80): adds full-screen lightbox with zoom and a hover magnifier to the watch detail page.

## Problem

The watch detail page only displayed `photos[0]` as a static image with no zoom capability. Buyers need to inspect high-resolution watch photos closely (dial details, bracelet condition, serial engravings) before committing to a five-figure escrow purchase.

## Solution

Two complementary features layered together:

### 1. Hover Magnifier (ImageMagnifier)

A CSS-based circular magnifier lens that appears on mouse hover over the main image:

- **Lens size**: 150px diameter, gold border (`#C5A059`)
- **Zoom level**: 2.5x (configurable via `zoomLevel` prop)
- **Behavior**: Lens follows cursor within the image container, shows a zoomed-in crop of the hovered region
- **Exit**: Lens disappears on `mouseLeave`
- **Accessibility**: Container uses `cursor-zoom-in` cursor, image is `draggable=false`

### 2. Full-Screen Lightbox (WatchImageGallery)

Uses `yet-another-react-lightbox` (v3.32, ~16KB gzipped):

- **Zoom plugin**: Max 3x zoom, pinch and scroll-wheel support
- **Thumbnails plugin**: Bottom strip, 80x80 thumbnails, gold border on active slide
- **Keyboard navigation**: Arrow keys cycle through photos when lightbox is closed
- **Labels**: Accessible button labels for zoom in/out, close, next/previous

### 3. Thumbnail Strip

Horizontal scrollable row of 64x64 thumbnails below the main image:

- Active thumbnail highlighted with gold border + ring
- Inactive thumbnails at 60% opacity, full on hover
- Click to switch main image

## Component Architecture

```
WatchDetailPage (Server Component)
  └── WatchImageGallery ('use client')
        ├── ImageMagnifier (main image + hover lens)
        ├── Thumbnail Strip (switch active photo)
        ├── Photo Count Indicator ("2 / 5")
        ├── "Click to enlarge" hint
        └── Lightbox (full-screen with zoom + thumbnails)
```

### Key Props

```typescript
// WatchImageGallery
interface WatchImageGalleryProps {
  photos: string[];     // Array of image URLs
  brand: string;        // e.g. "Rolex"
  model: string;        // e.g. "Submariner"
  passport?: boolean;   // Show AUTHENTICATED PASSPORT badge
}

// ImageMagnifier
interface ImageMagnifierProps {
  src: string;          // Image URL
  alt: string;          // Alt text
  className?: string;   // Container class
  zoomLevel?: number;   // Default 2.5
  lensSize?: number;    // Default 150px
}
```

## Files Modified

| File | Change |
|------|--------|
| `frontend/src/components/ImageMagnifier.tsx` | **New** — hover magnifier component |
| `frontend/src/components/ImageMagnifier.spec.tsx` | **New** — 6 unit tests |
| `frontend/src/components/WatchImageGallery.tsx` | **New** — gallery + lightbox orchestrator |
| `frontend/src/components/WatchImageGallery.spec.tsx` | **New** — 15 unit tests |
| `frontend/src/app/watches/[id]/page.tsx` | Replaced `WatchImage` block with `WatchImageGallery` |
| `frontend/src/app/globals.css` | Added magnifier lens, lightbox theme, scrollbar styles |
| `frontend/package.json` | Added `yet-another-react-lightbox` dependency |

## Test Coverage

21 new tests across 2 spec files:

- **ImageMagnifier** (6): renders image, hides lens initially, shows/hides on enter/leave, cursor style, non-draggable
- **WatchImageGallery** (15): placeholder for empty photos, alt text, photo count, thumbnail strip render/click, lightbox open/close, keyboard navigation, passport badge, active thumbnail styling, click-to-enlarge hint

## Design Decisions

1. **Library-based lightbox** over custom implementation — `yet-another-react-lightbox` is well-maintained, tree-shakeable, and provides zoom/thumbnails out of the box
2. **Custom magnifier** over library — the CSS-based approach avoids a second dependency and gives full control over the Chrono24-style lens appearance
3. **`<img>` over `next/image`** in magnifier — the zoom lens uses `backgroundImage` with calculated `backgroundSize`, which requires direct `<img>` for the magnifier overlay. The main image area still uses `<img>` for simplicity since the lightbox handles full-resolution viewing
4. **Keyboard navigation outside lightbox** — arrow keys cycle thumbnails without opening the lightbox, enabling quick browsing

## Accessibility

- All images have descriptive alt text including photo index
- Thumbnail buttons have `aria-label` ("View photo 2")
- Lightbox has labeled controls (Zoom in, Zoom out, Close, Next, Previous)
- Gallery main image area is keyboard-focusable (`tabIndex={0}`, Enter/Space opens lightbox)
