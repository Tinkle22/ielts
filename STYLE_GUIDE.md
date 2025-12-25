# IELTS Band Coach - Style Guide

## Design Philosophy
**Modern. Minimalist. Focused.**
The UI focuses on clarity and speed, using ample white space and subtle interactions to guide the user.

---

## 1. Typography
**Font Family**: `Geist Sans` (System UI fallback) for clean, legible text.

| Role | Size | Weight | Tracking | Usage |
|------|------|--------|----------|-------|
| **H1** | 5xl - 7xl | Bold (700) | Tight | Hero headlines |
| **H2** | 3xl - 4xl | Bold (700) | Normal | Section headers |
| **H3** | xl | Bold (700) | Normal | Card titles |
| **Body** | base / lg | Regular (400) | Normal | Main content |
| **Small** | sm | Medium (500) | Wide | Labels, captions |

---

## 2. Color Palette

### Primary
- **Blue-600** (`#2563eb`): Primary actions, links, active states.
- **Indigo-600** (`#4f46e5`): Gradients, secondary accents.

### Neutrals
- **Slate-900** (`#0f172a`): Main text, headings.
- **Slate-600** (`#475569`): Body text.
- **Slate-400** (`#94a3b8`): Subtitles, inactive icons.
- **Slate-50** (`#f8fafc`): Page backgrounds, subtle sections.

### Semantic
- **Green-500**: Success, high scores (Band 7+).
- **Red-400**: Errors, missing criteria.
- **Yellow-400**: Ratings, stars.

---

## 3. Components

### Buttons
**Primary Button**
- **Bg**: `bg-primary` (Blue-600)
- **Text**: `text-white`
- **Radius**: `rounded-2xl`
- **Shadow**: `shadow-sm` -> `hover:shadow-lg`
- **Height**: `h-14` (Large), `h-11` (Medium)

**Secondary/Ghost**
- **Bg**: Transparent or `bg-slate-50`
- **Text**: `text-slate-600` -> `hover:text-primary`

### Cards
- **Bg**: `bg-white`
- **Border**: `border border-slate-100`
- **Radius**: `rounded-3xl`
- **Shadow**: `shadow-sm` -> `hover:shadow-md`
- **Padding**: `p-8`

---

## 4. Layout & Spacing
- **Container**: `max-w-6xl` centered.
- **Section Padding**: `py-24` (96px) for ample breathing room.
- **Grid Gap**: `gap-8` (32px) standard.

## 5. Accessibility (WCAG 2.1 AA)
- **Contrast**: All text meets 4.5:1 ratio.
- **Focus**: Visible focus rings on all interactive elements.
- **Semantics**: Proper HTML5 tags (`<main>`, `<section>`, `<header>`, `<footer>`).
- **Motion**: `prefers-reduced-motion` support (via Framer Motion defaults).

## 6. Performance
- **Images**: Next.js `<Image>` component (not used in MVP but planned).
- **Icons**: SVG symbols via `lucide-react`.
- **Fonts**: `next/font` with zero layout shift.
