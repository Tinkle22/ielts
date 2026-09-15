# IELTSPrep — Style Guide

## Design Philosophy
**Calm. Professional. Focused.**
The product should feel like a refined study workspace: generous spacing, clear hierarchy, and a single confident accent used sparingly.

---

## 1. Typography
**Font Family**: `Geist Sans` (system UI fallback). `Geist Mono` for timers and scores.

| Role | Size | Weight | Tracking | Usage |
|------|------|--------|----------|-------|
| **Display / H1** | 3xl – 6xl | Semibold (600) | Tight | Hero and page titles |
| **H2** | 2xl – 3xl | Semibold (600) | Tight | Section headers |
| **H3** | lg – xl | Semibold (600) | Normal | Card titles |
| **Body** | sm / base | Regular (400) | Normal | Main content |
| **Meta** | xs | Medium (500) | Wide | Labels, captions, badges |

---

## 2. Color Palette

### Primary
- **Blue-700** (`#1d4ed8`): Primary actions, active nav, key links.
- **Blue-50** (`#eef3ff`): Soft washes, selected chips.

### Neutrals
- **Slate-900** (`#0f172a`): Headings.
- **Slate-600** (`#475569`): Body text.
- **Slate-500** (`#64748b`): Meta, helper copy.
- **Slate-200** (`#e7eaf0`): Borders.
- **Canvas** (`#f6f7f9`): Page background.
- **Surface** (`#ffffff`): Cards, headers, sheets.

### Semantic
- **Emerald-600**: Success, Band 7+.
- **Amber-600**: Caution, Band 6.
- **Rose-600**: Errors, Band below 6.
Do not rely on color alone — pair with labels, icons, or scores.

---

## 3. Components

### Buttons
- Radius: `rounded-xl`
- Height: 36 / 44 / 48
- Primary: solid blue, white text, subtle shadow
- Secondary: white surface, light border
- Ghost: transparent, hover wash
- Press: `scale(0.98)` in 160ms

### Cards
- Background: white
- Border: `1px solid var(--color-border)`
- Radius: `rounded-2xl`
- Shadow: soft, no colored glow
- Padding: 20–24px (`p-5` / `p-6`)
- Hover: 1px lift + slightly deeper shadow

### Inputs
- Height: 48px
- Radius: `rounded-xl`
- Rest: slate-50 fill
- Focus: white fill + 4px primary ring

---

## 4. Layout & Spacing
- Rhythm: 8px
- Marketing container: `max-w-6xl`
- App content: `max-w-7xl`
- Study flows: `max-w-3xl` / `max-w-4xl`
- Section padding: `py-16`–`py-24` marketing; `p-4`/`p-6`/`p-8` app

## 5. Motion
- Duration: 150–280ms
- Easing: `cubic-bezier(0.22, 1, 0.36, 1)`
- Use: page fade-up, card reveal, hover/press, skeleton shimmer
- Honor `prefers-reduced-motion`

## 6. Accessibility
- Contrast: 4.5:1 for body text
- Visible focus rings on all interactive elements
- Semantic landmarks (`header`, `nav`, `main`, `footer`)
- Loading, empty, and error states are explicit
