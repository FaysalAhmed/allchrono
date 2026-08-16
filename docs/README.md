# 📚 AllChrono Master Documentation Directory

Welcome to the **AllChrono** documentation portal. This directory contains the complete technical specifications, architectural decision records (ADRs), state machine diagrams, idempotency designs, and interview preparation guides.

---

## 🗂️ Documentation Structure

```text
docs/
├── README.md                           <-- (Master Documentation Portal - You are here)
├── walkthrough.md                      <-- Project Walkthrough & System Invariants (Core Spec Deliverable)
├── release-notes-v1.1.0.md             <-- Release Notes for Version 1.1.0
├── supplementary-documentation.md      <-- Combined Supplementary System Documentation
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
│   ├── catalogue-auto-scroll.md          <-- Catalogue Auto-Scroll & Search UX
│   ├── watch-detail-chrono24-layout.md   <-- Chrono24-Style Watch Detail Page & Spec Matrix
│   ├── remove-quick-demo-login.md       <-- Removal of Quick Demo Login UI Guide
│   └── user-role-header-display.md     <-- Role Header Display & RBAC UI Behavior
│
├── adr/                                <-- Architectural Decision Records (ADRs)
│   ├── 001-orm-choice.md               <-- Prisma ORM Choice Rationale
│   ├── 002-event-driven-state-transitions.md <-- Synchronous Aggregate State Machine Rationale
│   ├── 003-passport-hash-chain-in-postgres.md <-- PostgreSQL Append-Only SHA-256 Hash Chain Rationale
│   ├── 004-observability-stack.md      <-- LGTM Observability Stack Rationale
│   └── 005-watch-horological-schema.md <-- Watch Schema Horological Attributes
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
│   ├── trade-state-machine.md          <-- 14-State Machine Specification & Mermaid Diagrams
│   ├── idempotent-escrow-funding.md    <-- Idempotency Protection & SHA-256 Hashing Specification
│   ├── passport-ledger-architecture.md  <-- Cryptographic SHA-256 Passport Ledger Specification
│   └── redis-integration-proposal.md   <-- Redis Caching, Idempotency Locks & Pub/Sub Blueprint
│
└── interview/                          <-- Final Interview & Code Walkthrough Guides
    ├── interview-preparation.md        <-- Master Technical Interview Preparation Guide
    └── senior-engineer-interview-questions.md <-- Senior Engineer Q&A & Architecture Reflections
```

---

## 🚀 Quick Navigation

### 1. 🏁 Primary Deliverables & Overview
* **[Project Walkthrough](walkthrough.md)** — Core walkthrough covering state machine transitions, idempotency design, and system tradeoffs.
* **[Supplementary System Documentation](supplementary-documentation.md)** — Consolidated end-to-end documentation including SRS, SAD, API reference, and domain models.
* **[Project Overview](project-overview.md)** — System architecture summary and functional domain features.
* **[Authenticator Console Workflow](authenticator-console-ui.md)** — Authenticator Console UI and verdict submission lifecycle.
* **[Admin Console Actions](admin-console-actions.md)** — Which trade state transitions admins can drive and how they are authorized.
* **[Human-Readable Watch Slugs](human-readable-watch-urls.md)** — Watch slug generation and dual UUID/slug URL routing.
* **[Catalogue Auto-Scroll UX](ui-features/catalogue-auto-scroll.md)** — Anchor-based auto-scroll to the catalogue section on search, brand filter, tab change, and pagination.
* **[Chrono24-Style Watch Detail Page](ui-features/watch-detail-chrono24-layout.md)** — Watch gallery, purchase box with fee breakdown, specifications matrix, and passport timeline.
* **[Removal of Quick Demo Login](remove-quick-demo-login.md)** — Security refactoring and removal of demo login UI shortcuts.

---

### 2. 🏛️ Architectural Decision Records (ADRs)
* **[ADR 001: ORM Choice](adr/001-orm-choice.md)** — Rationale for selecting Prisma ORM over TypeORM/MikroORM.
* **[ADR 002: Synchronous Aggregate State Transitions](adr/002-event-driven-state-transitions.md)** — Synchronous Aggregate Root transitions vs. Asynchronous Event Sourcing.
* **[ADR 003: Passport Ledger](adr/003-passport-hash-chain-in-postgres.md)** — PostgreSQL Append-Only SHA-256 Hash Chains vs. Blockchain tooling.
* **[ADR 004: Observability Stack](adr/004-observability-stack.md)** — LGTM (Loki/Grafana/Tempo/Prometheus) stack, metrics listeners, and cAdvisor placement.
* **[ADR 005: Watch Horological Schema](adr/005-watch-horological-schema.md)** — Extending the Watch model with specifications-matrix attributes.

---

### 3. 📐 Technical & Deep-Dive Specifications
* **[Architecture Evaluation & DDD Reflection](architecture/architecture-evaluation.md)** — DDD bounded context evaluation, NestJS patterns, RSC frontend architecture, and empirical verification.
* **[Trade State Machine Specification](architecture/trade-state-machine.md)** — Mermaid state diagrams, transition matrices, trigger methods, and invariant guards.
* **[Idempotent Escrow Funding Architecture](architecture/idempotent-escrow-funding.md)** — In-depth breakdown of `POST /trades/:id/fund-escrow`, canonical request hashing, race-condition handling, and double-charging protection.
* **[Cryptographic Passport Ledger Specification](architecture/passport-ledger-architecture.md)** — Deep-dive into SHA-256 hash chains, raw PostgreSQL append-only SQL triggers, anti-fork indexes, and $O(N)$ read verification.
* **[Redis Integration Architecture & Proposal](architecture/redis-integration-proposal.md)** — Step-by-step blueprint for Redis container setup, $O(1)$ passport read-caching, Redlock idempotency locks, and pub/sub event streaming.

---

### 4. 🎯 Technical Interview Preparation
* **[Master Interview Preparation Guide](interview/interview-preparation.md)** — 30-second pitch, deep-dive code walkthroughs, 5 honest engineering tradeoffs, PostgreSQL database invariants, and model Q&A answers.
* **[Senior Software Engineer Interview Q&A](interview/senior-engineer-interview-questions.md)** — Comprehensive interview questions, answers, and technical system reflections.
