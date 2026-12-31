---
name: "SmartDine Design System"
description: "Warm Editorial Hospitality meets Clean Modern Food Ordering and AI-Native Conversational UI for Vietnamese dining."
---

## Overview

SmartDine (Hệ thống Đặt món và Đặt bàn tích hợp AI) blends **Warm Editorial Hospitality** with **Clean Modern Food Ordering** and **AI-Native Conversational UI**. The interface feels bright, appetizing, spacious, and trustworthy—anchored by warm cream paper surfaces, crisp white food cards, appetizing terracotta actions, and calm editorial typography.

- **Target Audience:** Diners in Vietnam ordering at-table via QR or reserving tables ahead of time, including guests with strict dietary or allergen requirements.
- **Visual Direction:** Light-mode only, high-craft editorial hospitality. Zero dark-mode clutter, zero neon, and zero heavy glassmorphism (`backdrop-blur` is forbidden).
- **Safety & AI Clarity:** Allergen safety controls use unmistakable red hard-filter signals paired with verified green safety badges, while AI features are cleanly isolated in intelligent violet so guests always know what is AI-assisted versus menu-verified.

## Colors

All brand, surface, text, safety, and AI colors are preserved verbatim as mode-agnostic tokens for light-mode hospitality clarity. Color is never the sole signal—allergen warnings, safe states, and AI prompts always pair color with an icon and clear Vietnamese label.

```yaml
colors:
  warm-cream: "#FFFBF7"
  ops-canvas: "#F8FAFC"
  pure-white: "#FFFFFF"
  subtle-border: "#E7E5E4"
  terracotta: "#EA580C"
  terracotta-hover: "#C2410C"
  terracotta-tint: "#FFF7ED"
  warm-espresso: "#1C1917"
  muted-text: "#57534E"
  ai-violet: "#6D28D9"
  ai-tint: "#F5F3FF"
  ai-border: "#DDD6FE"
  allergen-red: "#DC2626"
  allergen-red-text: "#B91C1C"
  allergen-tint: "#FEF2F2"
  allergen-border: "#FECACA"
  safe-green: "#15803D"
  safe-tint: "#F0FDF4"
  safe-border: "#BBF7D0"
  amber-prep: "#D97706"
  amber-text: "#B45309"
  amber-tint: "#FFFBEB"
  amber-border: "#FDE68A"
```

## Typography

**Fraunces** (bold serif) brings editorial warmth and culinary craft to the SmartDine wordmark and section headings. **Be Vietnam Pro** (geometric-humanist sans-serif with native Vietnamese diacritic support) powers all UI controls, dish titles, filter chips, allergen badges, and tabular VND prices (`tabular-nums`).

Icons: Inline SVG (Lucide style, 1.75px stroke, `stroke-linecap="round"`, `stroke-linejoin="round"`, `currentColor`). Never use raw emojis as icons, and do not load Material Symbols icon fonts.

```yaml
typography:
  brand-wordmark:
    fontFamily: "Fraunces"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.4px
  headline-lg:
    fontFamily: "Fraunces"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.3px
  headline-md:
    fontFamily: "Fraunces"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 24px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Be Vietnam Pro"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: -0.1px
  title-sm:
    fontFamily: "Be Vietnam Pro"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-md:
    fontFamily: "Be Vietnam Pro"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Be Vietnam Pro"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 17px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Be Vietnam Pro"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0px
  label-md:
    fontFamily: "Be Vietnam Pro"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Be Vietnam Pro"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.1px
  price-md:
    fontFamily: "Be Vietnam Pro"
    fontSize: 15px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: 0px
    fontFeature: "'tnum' on, 'lnum' on"
```

## Layout & Spacing

Mobile-first `390px` frame with `16px` horizontal page padding and a strict `4px` / `8px` spacing rhythm. Interactive controls, buttons, filter chips, and bottom navigation items maintain a minimum `44px × 44px` touch target (visually compact pills use padding or outer hit areas to reach 44px height).

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
  page-x: 16px
```

## Elevation & Depth

Cards sit on **Pure White** (`#FFFFFF`) over the **Warm Cream** (`#FFFBF7`) canvas, separated by a crisp `1px` border (`#E7E5E4`) and a subtle warm ambient shadow (`0 2px 8px rgba(28, 25, 23, 0.05)`). Floating sticky bars (such as the cart summary pill) use solid **Warm Espresso** (`#1C1917`) with elevated shadow (`0 8px 20px rgba(28, 25, 23, 0.18)`), never translucent blur.

## Shapes

Generous, friendly hospitality geometry: `16px` radius on dish cards and banners, `12px` radius on thumbnails and search inputs, and `9999px` pill radius on filter chips, status badges, primary CTAs, and the floating cart bar.

```yaml
rounded:
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Interactions feel crisp and tactile. Button presses and chip toggles respond within `120ms`, while cart bar updates and card transitions decelerate smoothly over `200ms`. Animate only `transform`, `opacity`, and color—never layout properties.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Language:** Natural, polite, concise Vietnamese throughout all UI copy.
- **Tone:** Warm, hospitable, and reassuring—especially around allergen safety ("Đã lọc cứng 100% dị ứng", "An toàn dị ứng").
- **Currency & Time:** Tabular VND format without space before `đ` (`65.000đ`, `120.000đ`), 24-hour time ranges (`09:00–22:00`).
- **Action Labels:** Clear Vietnamese verb phrases ("Hỏi AI ngay", "Xem giỏ hàng →").

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Searchbar** → `@components/searchbar.html` — `searchbar-standard`, `searchbar-with-suggestions`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
