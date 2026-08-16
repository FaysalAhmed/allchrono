# 📦 AllChrono Release Notes — Version 1.1.0

> **Tag**: `v1.1.0`  
> **Release Date**: August 15, 2026  
> **Git Branch**: [`master`](https://github.com/FaysalAhmed/allchrono/tree/master) | Tag: [`v1.1.0`](https://github.com/FaysalAhmed/allchrono/releases/tag/v1.1.0)  

---

## 🌟 Overview

Release **v1.1.0** introduces major security enhancements to the frontend role-based access control (RBAC), formalizes core Domain-Driven Design (DDD) aggregate patterns, and delivers enterprise-grade scaling architecture specifications for 1 Million+ concurrent users.

---

## 🚀 Key Highlights & New Capabilities

### 1. 🔐 Frontend Role-Based Access Control (RBAC) & Route Guards
* **Enforced Protection**: Updated [`RequireAuth.tsx`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/components/RequireAuth.tsx) to support `allowedRoles`. Protected the Seller Console ([`seller/layout.tsx`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/app/seller/layout.tsx)) with `['SELLER', 'ADMIN']` and Authenticator Console ([`authenticator/page.tsx`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/app/authenticator/page.tsx)) with `['AUTHENTICATOR', 'ADMIN']`.
* **Dynamic Role Navigation**: Updated [`Header.tsx`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/components/Header.tsx) to render role-appropriate navigation items (e.g. buyers cannot see seller dashboard links) and subscribe reactively to auth changes.

### 2. 🏗️ 1 Million User Architecture Scaling Blueprint
* **PostgreSQL Connection Pooling & Read Replicas**: Detailed PgBouncer connection pooling and 1 Primary + 3 Read Replicas database architecture to scale past 1M users.
* **$O(1)$ Cryptographic Passport Verification Cache**: Designed a Redis read-cache layer that eliminates linear $O(N)$ SHA-256 CPU hashing loops on public watch passport queries, reducing lookup latency to **< 1ms**.
* **Kafka Event Bus & Outbox Pattern**: Defined asynchronous event streaming architecture to decouple domain mutations from downstream side-effects.

### 3. 🏛️ Domain-Driven Design & State Management Architecture
* **`Trade` Aggregate Root Pattern**: Formally documented the `Trade` aggregate root pattern ([`docs/trade-aggregate-root-pattern.md`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/docs/trade-aggregate-root-pattern.md)), detailing boundary control, financial calculations (`Money`), and invariant transition guards ([`TradeStateMachine`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/trading/domain/trade-state-machine.ts)).
* **Command Query Responsibility Segregation (CQRS)**: Detailed write-side Command handlers vs read-side Query handlers in [`docs/state-management-architecture.md`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/docs/state-management-architecture.md#L98-L233).

### 4. 🛡️ Idempotency Protection & Security Evaluation
* **Idempotency Key Specification**: Documented double-submit protection mechanics in [`docs/idempotency-keys-explained.md`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/docs/idempotency-keys-explained.md).
* **LocalStorage Security Analysis**: Conducted an engineering evaluation of client-side idempotency storage in [`docs/idempotency-key-localstorage-analysis.md`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/docs/idempotency-key-localstorage-analysis.md).

---

## 🛠️ Bug Fixes & Refactoring

* **Homepage Cleanup**: Removed the debug API wiring `<details>` block from the public landing page ([`frontend/src/app/page.tsx`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/app/page.tsx)).
* **Mermaid Syntax Compatibility**: Quoted all subgraph and node labels across markdown documentation files to ensure 100% rendering compatibility with Mermaid parsers.
* **Audit Fixes**: Resolved repository code audit items detailed in [`docs/code-review-and-audit-report.md`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/docs/code-review-and-audit-report.md).

---

## 🔀 Merged Pull Requests

* **[PR #54](https://github.com/FaysalAhmed/allchrono/pull/54)** — Repository Code Review & Technical Audit Findings Report
* **[PR #55](https://github.com/FaysalAhmed/allchrono/pull/55)** — Removal of Debug API Wiring UI Section
* **[PR #56](https://github.com/FaysalAhmed/allchrono/pull/56)** — Frontend RBAC Security Access Control & State Management Docs
* **[PR #57](https://github.com/FaysalAhmed/allchrono/pull/57)** — 1M Scaling Roadmap, Trade Aggregate Root & Idempotency Specs
* **[PR #58](https://github.com/FaysalAhmed/allchrono/pull/58)** — Release v1.1.0 Version Bump & Master Integration

---

## 📊 Summary of Modified Files

```text
backend/package.json
frontend/package.json
frontend/src/app/page.tsx
frontend/src/app/seller/layout.tsx
frontend/src/app/authenticator/page.tsx
frontend/src/components/Header.tsx
frontend/src/components/RequireAuth.tsx
docs/README.md
docs/code-review-and-audit-report.md
docs/idempotency-key-localstorage-analysis.md
docs/idempotency-keys-explained.md
docs/passport/passport-o1-read-cache-explained.md
docs/release-notes-v1.1.0.md
docs/scaling-roadmap-1m-users.md
docs/state-management-architecture.md
docs/trade-aggregate-root-pattern.md
docs/ui-features/frontend-rbac-and-role-routing.md
```
