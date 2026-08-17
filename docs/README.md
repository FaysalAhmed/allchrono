# 📚 AllChrono Master Documentation Directory

Welcome to the **AllChrono** documentation portal. This directory contains the complete technical specifications, architectural decision records (ADRs), state machine diagrams, idempotency designs, and domain deep dives.

---

## 🗂️ Documentation Structure

```text
docs/
├── README.md                           <-- (Master Documentation Portal - You are here)
├── walkthrough.md                      <-- Project Walkthrough & System Invariants (Core Spec Deliverable)
├── release-notes-v1.1.0.md             <-- Release Notes for Version 1.1.0
├── gcp-deployment-guide.md             <-- GCP Free Tier & Staging Deployment Guide
├── chrono24-frontend-redesign.md       <-- Chrono24 Luxury Frontend Technical Spec
├── supplementary-documentation.md      <-- Combined Supplementary System Documentation (SRS, SAD, Specs)
├── project-overview.md                 <-- Comprehensive System Overview & Features
├── code-review-and-audit-report.md    <-- Repository Code Review & Technical Audit Findings
├── state-management-architecture.md   <-- Frontend & Backend State Management Architecture
├── scaling-roadmap-1m-users.md         <-- Blueprint & Architecture Roadmap for 1M Users
├── trade-aggregate-root-pattern.md    <-- DDD Trade Aggregate Root Design Analysis
├── idempotency-keys-explained.md       <-- Why We Use Idempotency Keys Specification
├── idempotency-key-localstorage-analysis.md <-- LocalStorage Idempotency Key Evaluation
├── improvements.md                     <-- Roadmap of Architecture & Code Improvements
├── passport-integrity-and-routing.md   <-- Passport Ledger Integrity & Slug Routing Analysis
├── ui-features/                        <-- UI Consoles, APIs & Feature Walkthroughs
│   ├── admin-console-actions.md        <-- Admin Console Permissions & Actions
│   ├── api-swagger.md                  <-- Swagger / OpenAPI Endpoint Specifications
│   ├── authenticator-console-ui.md     <-- Authenticator Console & Verdict Submission Workflow
│   ├── buyer-purchases-dashboard.md    <-- Buyer Purchases Dashboard & Dispute CTAs
│   ├── frontend-rbac-and-role-routing.md <-- Frontend RBAC & Role-Based Console Guard Architecture
│   ├── human-readable-watch-urls.md     <-- Watch Slug Generation & Dual URL Routing
│   ├── remove-quick-demo-login.md       <-- Removal of Quick Demo Login UI Guide
│   └── user-role-header-display.md     <-- Role Header Display & RBAC UI Behavior
│
├── adr/                                <-- Architectural Decision Records (ADRs)
│   ├── 001-orm-choice.md               <-- Prisma ORM Choice Rationale
│   ├── 002-event-driven-state-transitions.md <-- Synchronous Aggregate State Machine Rationale
│   └── 003-passport-hash-chain-in-postgres.md <-- PostgreSQL Append-Only SHA-256 Hash Chain Rationale
│
├── passport/                           <-- Passport Ledger Subsystem Deep Dives
│   ├── passport-append-locations.md     <-- Entry Append Locations Across Codebase
│   ├── passport-creation-and-immutability.md <-- Header Creation vs. Append-Only Ledger Rules
│   ├── passport-event-id-explanation.md <-- eventId Unique Idempotency Key Architecture
│   ├── passport-idempotency-replayorconflict.md <-- replayOrConflict Deduplication Logic
│   ├── passport-integrity-and-routing.md <-- Chain Verification & Hash Link Checks
│   ├── passport-o1-read-cache-explained.md <-- O(1) Redis Read-Cache Architecture Explained SHA-256 Passport Ledger Specification
│   └── redis-integration-proposal.md   <-- Redis Caching, Idempotency Locks & Pub/Sub Blueprint
│
├── architecture/                       <-- Core Technical Specifications & Design Specs
│   ├── architecture-evaluation.md      <-- Comprehensive Architectural Evaluation & DDD Reflection
│   ├── ddd-discipline.md               <-- Domain-Driven Design Context Boundaries
│   ├── engineering-judgement.md        <-- Tradeoff Analysis & System Judgements
│   ├── frontend-rsc-and-data-strategy.md <-- React Server Components & Data Fetching
│   ├── idempotent-escrow-funding.md    <-- Idempotency Protection & Request Hashing
│   ├── passport-ledger-architecture.md <-- Cryptographic SHA-256 Passport Ledger Specification
│   ├── redis-integration-proposal.md   <-- Caching & Pub/Sub Integration Proposal
│   └── trade-state-machine.md          <-- 14-State Machine Specification & Mermaid Diagrams
│
├── passport/                           <-- Passport Ledger Subsystem Deep Dives
│   ├── passport-append-locations.md     <-- Entry Append Locations Across Codebase
│   ├── passport-creation-and-immutability.md <-- Header Creation vs. Append-Only Ledger Rules
│   ├── passport-event-id-explanation.md <-- eventId Unique Idempotency Key Architecture
│   ├── passport-idempotency-replayorconflict.md <-- replayOrConflict Deduplication Logic
│   └── passport-integrity-and-routing.md <-- Chain Verification & Hash Link Checks
│
├── trading/                            <-- Trading Aggregate & Projection Deep Dives
│   ├── trade-create-draft-explanation.md <-- Domain Factory & Service createDraft Mechanics
│   └── trade-projection-type-definitions.md <-- Prisma TradeGetPayload Type Inference
│
└── ui-features/                        <-- UI Consoles, APIs & Feature Walkthroughs
    ├── admin-console-actions.md        <-- Admin Console Permissions & Actions
    ├── api-swagger.md                  <-- Swagger / OpenAPI Endpoint Specifications
    ├── authenticator-console-ui.md     <-- Authenticator Console & Verdict Submission Workflow
    ├── buyer-purchases-dashboard.md    <-- Buyer Purchases Dashboard & Dispute CTAs
    ├── human-readable-watch-urls.md     <-- Watch Slug Generation & Dual URL Routing
    ├── remove-quick-demo-login.md       <-- Removal of Quick Demo Login UI Guide
    └── user-role-header-display.md     <-- Role Header Display & RBAC UI Behavior
```

---

## 🚀 Quick Navigation

### 1. 🏁 Primary Deliverables & Overview
* **[Project Walkthrough](walkthrough.md)** — Core walkthrough covering state machine transitions, idempotency design, and system tradeoffs.
* **[Supplementary System Documentation](supplementary-documentation.md)** — Consolidated end-to-end documentation including SRS, SAD, API reference, and domain models.
* **[Project Overview](project-overview.md)** — System architecture summary and functional domain features.
* **[Improvements Roadmap](improvements.md)** — Architectural & code improvements roadmap.

---

### 2. 🏛️ Architectural Decision Records (ADRs)
* **[ADR 001: ORM Choice](adr/001-orm-choice.md)** — Rationale for selecting Prisma ORM over TypeORM/MikroORM.
* **[ADR 002: Synchronous Aggregate State Transitions](adr/002-event-driven-state-transitions.md)** — Synchronous Aggregate Root transitions vs. Asynchronous Event Sourcing.
* **[ADR 003: Passport Ledger](adr/003-passport-hash-chain-in-postgres.md)** — PostgreSQL Append-Only SHA-256 Hash Chains vs. Blockchain tooling.
* **[ADR 004: Database Structure Optimizations](adr/004-database-structure-optimizations.md)** — Composite indexes, domain CHECKs, DB-level `updated_at` trigger, and FK reconciliation (issue #32).

---

### 3. 📐 Architecture & System Specs
* **[Architecture Evaluation & DDD Reflection](architecture/architecture-evaluation.md)** — DDD bounded context evaluation, NestJS patterns, RSC frontend architecture, and empirical verification.
* **[Trade State Machine Specification](architecture/trade-state-machine.md)** — Mermaid state diagrams, transition matrices, trigger methods, and invariant guards.
* **[Idempotent Escrow Funding Architecture](architecture/idempotent-escrow-funding.md)** — In-depth breakdown of `POST /trades/:id/fund-escrow`, canonical request hashing, race-condition handling, and double-charging protection.
* **[Cryptographic Passport Ledger Specification](architecture/passport-ledger-architecture.md)** — Deep-dive into SHA-256 hash chains, raw PostgreSQL append-only SQL triggers, anti-fork indexes, and $O(N)$ read verification.
* **[Redis Integration Architecture & Proposal](architecture/redis-integration-proposal.md)** — Blueprint for Redis caching, Redlock idempotency locks, and pub/sub event streaming.

---

### 4. 🛡️ Passport Subsystem Deep Dives
* **[Passport Creation & Immutability](passport/passport-creation-and-immutability.md)** — Passport aggregate root creation vs. append-only rules.
* **[Passport Entry Append Locations](passport/passport-append-locations.md)** — Map of entry append locations in services, seed script, and tests.
* **[Passport `eventId` Architecture](passport/passport-event-id-explanation.md)** — Idempotency key design for ledger entries.
* **[Passport `replayOrConflict` Logic](passport/passport-idempotency-replayorconflict.md)** — Deduplication and HTTP 409 conflict handling.
* **[Passport Chain Integrity & Routing](passport/passport-integrity-and-routing.md)** — Verification algorithm and troubleshooting `verified: false`.

---

### 5. 🤝 Trading Subsystem Deep Dives
* **[Trade `createDraft` Explanation](trading/trade-create-draft-explanation.md)** — Domain aggregate factory and application service flow.
* **[Trade Projection Type Safety](trading/trade-projection-type-definitions.md)** — Prisma `TradeGetPayload` and role-based data masking.

---

### 6. 💻 UI Consoles & Feature Guides
* **[Admin Console Actions](ui-features/admin-console-actions.md)** — Admin console state transitions and authorizations.
* **[Authenticator Console UI](ui-features/authenticator-console-ui.md)** — Authenticator Console UI and verdict submission lifecycle.
* **[Buyer Purchases Dashboard](ui-features/buyer-purchases-dashboard.md)** — Buyer purchase list and dispute/release CTAs.
* **[User Role Header Display](ui-features/user-role-header-display.md)** — RBAC role header component behavior.
* **[Human-Readable Watch Slugs](ui-features/human-readable-watch-urls.md)** — Watch slug generation and dual UUID/slug URL routing.
* **[API Swagger Specification](ui-features/api-swagger.md)** — OpenAPI endpoint specifications.
* **[Removal of Quick Demo Login](ui-features/remove-quick-demo-login.md)** — Security refactoring and removal of demo login UI shortcuts.
