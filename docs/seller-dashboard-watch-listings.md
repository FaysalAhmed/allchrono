# Seller Dashboard Watch Listings

## Overview

Feature: Display created watch listings directly on the authenticated Seller Dashboard.

## Problem & Solution

- **Problem**: When a seller creates a watch via `/seller/list/new` (`POST /watches`), the watch is listed with status `AVAILABLE`. Prior to this change, the Seller Dashboard only rendered the `Trades & State-Aware Actions` table (which only shows watches involved in active trades). As a result, newly listed watches were visible on the public catalogue but omitted from the seller's dashboard view.
- **Solution**: Added a dedicated **"My Watch Listings"** table section to `SellerDashboard.tsx`. This section lists all timepieces owned by the seller, displaying watch name, reference number, serial number, asking price, status badge (`AVAILABLE`, `IN_TRADE`, `SOLD`), and a direct CTA link to view the watch detail page.

## Data Flow

1. `api.listWatches({ limit: 50 })` fetches watches.
2. Filtered by seller ID: `watches.filter((w) => w.seller.id === seller.id)`.
3. Rendered in both stat cards (`My Listings: X`) and the new **My Watch Listings** table.
