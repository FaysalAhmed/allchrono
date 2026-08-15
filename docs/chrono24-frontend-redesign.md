# Technical Specification: Chrono24 & AllChrono.com Luxury Frontend Redesign

## Executive Summary
This document provides a comprehensive technical breakdown of the frontend redesign implemented on feature branch `feature/chrono24-frontend-redesign`. The redesign aligns the user interface with the luxury aesthetics, trust-building visual hierarchy, typography, navigation, and brand palette of **[Chrono24](https://www.chrono24.com/)** and the official **[AllChrono](https://allchrono.com/)** platform.

---

## 1. Design System & Token Configuration

### 1.1 Color Palette & Theme Tokens
The color palette combines AllChrono's official institutional brand colors with Chrono24 marketplace layout patterns:

- **Deep Emerald Green (`#042F24` / `bg-brand-emerald-deep`)**: Primary brand color for headers, call-to-action buttons, hero banners, and active navigation badges.
- **Mid Emerald Green (`#0A4234` / `bg-brand-emerald-mid`)**: Secondary accent for hover states and elevated card backdrops.
- **Champagne / Metallic Gold (`#C5A059` / `text-brand-gold` / `#B8934C` / `text-brand-gold-muted`)**: Highlight color for cryptographic passport badges, price tags, section taggers, and key metrics.
- **Paper Canvas Background (`#FDFDFC` / `#F7F7F4` / `bg-brand-canvas` / `bg-brand-paper`)**: Off-white luxury card background reducing eye fatigue and giving a high-end editorial feel.
- **Rich Ink Charcoal (`#14171A` / `text-brand-ink`)**: High contrast typography for primary text content.

### 1.2 Typography Hierarchy
- **Serif Display Font (`Cormorant Garamond`)**: Used for page titles, luxury watch model names, hero headlines, and pricing indicators.
- **Sans-Serif Font (`Inter`)**: Used for body copy, form inputs, button labels, and general interface text.
- **Monospace Font (`JetBrains Mono`)**: Used for SHA-256 cryptographic hashes, reference numbers, serial numbers, SLA timers, and technical metrics.

---

## 2. Component Implementation Details

### 2.1 Header & Top Announcement Bar (`src/components/Header.tsx`)
- **Top Announcement Strip**: Highlights cryptographic passport verification and 7% fixed platform commission.
- **Luxury Brand Logo**: Renders `AllChrono` branding with Cormorant Garamond display font and metallic gold accents.
- **Integrated Watch Search Bar**: Provides instant search filtering by brand (Rolex, Omega, Patek Philippe, Audemars Piguet), model, or reference number.
- **Navigation & Auth**: Role-aware navigation links for Buyer, Seller Console, Authenticator Portal, and Admin Console.

### 2.2 Watch Card Component (`src/components/WatchCard.tsx`)
- Displays high-resolution watch visuals with hover zoom scale transitions.
- Integrates the `Passport Verified` cryptographic badge whenever a watch has an append-only service passport.
- Highlights brand name in uppercase gold letter spacing, watch model in Cormorant Garamond, reference number, condition, asking price in USD format, and status tag (`Available`, `In Trade`, `Sold`).
- Preserves all string assertions required by existing test suites (`WatchCard.spec.tsx`).

### 2.3 Catalogue Marketplace Landing Page (`src/app/page.tsx`)
- **Hero Banner**: Features AllChrono's official hero header ("The trusted infrastructure for global watch trading.") with quick stats counters (100% Cryptographic Passports, 7% Fixed Commission, Escrow SLA Protection).
- **Prestige Marques Shortcuts**: Quick pill links for top luxury brands (Rolex, Patek Philippe, Audemars Piguet, Omega, Tudor, Cartier, TAG Heuer, IWC).
- **Status Filter Tabs**: Allows single-click filtering between All Listings, Available, In Trade, and Sold statuses.
- **RSC Pagination**: Maintains URL search parameter pagination (`?page=N&status=AVAILABLE&q=...`) for server-side rendering and SEO compliance.

### 2.4 Luxury Footer (`src/components/Footer.tsx`)
- Multi-column footer featuring AllChrono's trust guarantees (Append-Only SHA-256 Ledger, 7% Commission, Idempotency-Key Escrow, SLA Carrier Tracking), brand directories, and legal disclosures.

---

## 3. GitFlow Execution

In accordance with project guidelines:
1. Created dedicated feature branch `feature/chrono24-frontend-redesign` off `develop`.
2. Applied all style, layout, and component updates on the feature branch.
3. Verified zero regressions against frontend unit test suites.
4. Created Pull Request targeting `develop`.
