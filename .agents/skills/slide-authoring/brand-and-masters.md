# Brand Kit & Slide Master System

SlideForge supports deck-wide corporate/editorial branding (`theme.brand`) and slide masters (`theme.master`) without breaking theme cohesion or creating decorative clutter.

## 1. Configuring Brand Kit (`theme.brand`)

Set on `createTheme`, `updateTheme`, or `applyTheme`:

```json
{
  "id": "modern-technology",
  "name": "Acme Brand",
  "accent": "#0F766E",
  "brand": {
    "organization": "Acme Research Labs",
    "primaryLogoSha256": "<64-char sha256 from import_asset>",
    "darkLogoSha256": "<optional light-on-dark variant sha256>",
    "logoPlacement": "top-right",
    "logoMaxHeight": 42,
    "secondaryAccent": "#D97706"
  }
}
```

- **Auto Light/Dark Logo Selection**: SlideForge chooses `darkLogoSha256` on dark surfaces (`dark-professional`, `cover`, `photo-full-bleed`) and `primaryLogoSha256` on light surfaces.
- **Collision-Safe Footer Offset**: When `logoPlacement` is `"bottom-right"` or `"bottom-left"`, SlideForge automatically shifts bottom footer elements cleanly inward so logos and slide numbers never collide.

## 2. Configuring Slide Master (`theme.master`)

```json
{
  "master": {
    "header": {
      "show": true,
      "label": "Q4 PRODUCT & ARCHITECTURE REVIEW",
      "style": "minimal",
      "showProgress": true
    },
    "footer": {
      "left": "Acme Research Labs",
      "center": "Confidential Draft",
      "showSlideNumber": true,
      "showTotalSlides": true
    },
    "suppressOn": ["cover", "divider", "statement", "photo"]
  }
}
```

- **Header styles**: `"theme"` (theme header band/chrome), `"minimal"` (crisp subtle accent divider), or `"none"`.
- **`showProgress`**: Renders a clean 4px top-edge horizontal progress bar proportional to slide position across the deck.
- **3-Zone Footer Zone (`y: 944..1000`)**: Left label (`x: 80`), center label (`x: 960`), and optional `right` label or slide counter (`"2 / 6"` when `showSlideNumber` + `showTotalSlides`). `slide.visualData.footer` overrides the left zone cleanly per slide.
- **Automatic Cover/Divider Suppression**: `suppressOn` hides master header, footer, progress bars, and brand logo on `"cover"`, `"divider"`, `"statement"`, or `"photo"` slides (matching `hideHeader`/`hideFooter`/`hideLogo`).

## 3. Per-Slide Master Overrides (`visualData.masterOverride`)

Override the deck master selectively on statement, photo, or closing slides:

```json
{
  "masterOverride": {
    "hideHeader": true,
    "hideFooter": true,
    "hideLogo": true,
    "headerStyle": "none"
  }
}
```

- Always inspect rendered SVG/PNG frames after applying Brand Kit & Master settings to verify logo crispness, header spacing, and footer legibility.

## 4. Brand Mark & SVG Vector Craft Checklist

When preparing `primaryLogoSha256` / `darkLogoSha256` marks for `theme.brand`:
- **Small-Scale Legibility (`24–48px`)**: Inspect rendered header/footer marks at `logoMaxHeight: 32..42` so thin hairlines, tiny gaps, or dense wordmarks never collapse.
- **Light / Dark Polarity Pair**: Supply both light-surface (`primaryLogoSha256`) and light-on-dark (`darkLogoSha256`) marks whenever mixing light content slides with dark covers or `photo-full-bleed`.
- **Clean Vector Hygiene**: Prefer sanitized SVG with explicit `viewBox`, integer/2-decimal path coordinates, and zero embedded `<script>` or external `<image>` hrefs.
