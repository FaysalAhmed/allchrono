# API Specification

## AllChrono — Verified Trade Pipeline

**Document Version:** 1.0
**Date:** 2026-08-04

---

## 1. Authentication

### POST /auth/login

Authenticates a user and issues a JWT.

**Request:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| email | string | Yes | User email |
| password | string | Yes | User password |

**Response:**
| Field | Type | Description |
|-------|------|-------------|
| token | string | JWT access token |
| role | string | User role (BUYER, SELLER, AUTHENTICATOR, ADMIN) |

---

## 2. Watch Endpoints

### POST /watches

Seller creates a watch listing.

**Auth:** Required (SELLER or ADMIN role)

**Request Body:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| referenceNumber | string | Yes | Watch reference number |
| brand | string | Yes | Watch brand |
| model | string | Yes | Watch model |
| askingPrice | number | Yes | Asking price |
| condition | string | Yes | Watch condition |
| photos | string[] | Yes | Listing photo URLs |

**Response:** Created watch object with `id` and current Passport reference.

---

### GET /watches

Buyer-facing catalogue of watch listings.

**Auth:** Optional (public browse)

**Query Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| status | string | Filter by listing status |
| page | number | Pagination page |
| limit | number | Items per page |

**Response:** Paginated list of watch listings.

---

### GET /watches/:id

Public watch detail page.

**Auth:** None required

**Response:** Full watch detail including passport reference.

---

## 3. Trade Endpoints

### POST /trades

Buyer initiates a trade against a watch.

**Auth:** Required (BUYER role)

**Request Body:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| watchId | string | Yes | ID of the watch to trade |

**Response:** Created trade object in DRAFT state.

---

### POST /trades/:id/submit-for-auth

Seller transitions a trade to PENDING_AUTH.

**Auth:** Required (SELLER role)

**Response:** Updated trade with state PENDING_AUTH.

---

### POST /trades/:id/authentication-verdict

Authenticator records a verdict for a trade.

**Auth:** Required (AUTHENTICATOR or ADMIN role)

**Request Body:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| verdict | string | Yes | PASS, FAIL, or INCONCLUSIVE |
| notes | string | No | Authenticator notes |
| photoHashes | string[] | No | Hashes of authentication photos |

**Response:** Updated trade with state AUTH_PASSED or AUTH_FAILED.

---

### POST /trades/:id/fund-escrow

Buyer funds the escrow. Idempotent on `Idempotency-Key` header.

**Auth:** Required (BUYER role)

**Headers:**
| Header | Required | Description |
|--------|----------|-------------|
| Idempotency-Key | Yes | Client-supplied key for idempotency |

**Request Body:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| amount | number | Yes | Amount to fund |

**Responses:**
| Status | Description |
|--------|-------------|
| 200 | Original result (same key + same body) |
| 201 | New funding recorded |
| 409 | Same key + different body |

---

### POST /trades/:id/mark-shipped

Seller marks a trade as shipped.

**Auth:** Required (SELLER role)

**Request Body:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| trackingNumber | string | Yes | Shipping tracking number |

**Response:** Updated trade with state SHIPPED.

---

### POST /trades/:id/mark-delivered

Shipping webhook stub to mark delivery.

**Auth:** Webhook signature (or ADMIN for testing)

**Response:** Updated trade with state DELIVERED.

---

### POST /trades/:id/release

Buyer accepts delivery; or auto-release after dispute window expires.

**Auth:** Required (BUYER role) or system-triggered

**Response:** Updated trade with state RELEASED. Funds credited to seller.

---

### POST /trades/:id/dispute

Buyer raises a dispute inside the dispute window.

**Auth:** Required (BUYER role)

**Request Body:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| reason | string | Yes | Dispute reason |

**Response:** Updated trade with state DISPUTED.

---

### GET /trades/:id

Get trade details. Projection depends on caller role.

**Auth:** Required

**Response:** Trade object with role-specific fields:
- **Buyer sees:** funded amount, dispute deadline
- **Seller sees:** net payout, commission, shipment SLA

---

## 4. Passport Endpoints

### GET /passport/by-serial/:serial

Public endpoint to retrieve and verify a passport chain by watch serial number.

**Auth:** None required

**Response:**
| Field | Type | Description |
|-------|------|-------------|
| serial | string | Watch serial number |
| verified | boolean | Whether the chain integrity is valid |
| entries | LedgerEntry[] | Ordered list of ledger entries |

**LedgerEntry shape:**
| Field | Type | Description |
|-------|------|-------------|
| type | string | AUTHENTICATED, SERVICED, TRANSFERRED, RE_AUTHENTICATED |
| payload | object | Entry-specific data |
| prevHash | string | SHA-256 of previous entry's canonical JSON |
| thisHash | string | SHA-256 of this entry's canonical JSON |
| signer | string | Signer identifier |

---

## 5. Response Codes

| Code | Usage |
|------|-------|
| 200 | Successful GET or idempotent retry returning original result |
| 201 | Resource created |
| 400 | Bad request (validation error) |
| 401 | Unauthorized (missing/invalid JWT) |
| 403 | Forbidden (insufficient role) |
| 404 | Resource not found |
| 409 | Conflict (idempotency key mismatch) |
| 500 | Internal server error |