# 📚 AllChrono Master Documentation Portal

Welcome to the **AllChrono** documentation portal. This directory contains the technical specifications, architectural decision records (ADRs), state machine diagrams, domain models, user guides, and interview preparation resources.

---

## 🗂️ Documentation Tree

```text
docs/
├── README.md                           <-- Master Documentation Index (You are here)
├── walkthrough.md                      <-- Project Walkthrough & Technical Tradeoffs
├── user-guide.md                       <-- End-to-End User Guide & Role Operations
├── user-stories.md                     <-- Product Requirements & User Stories
├── PM_tasklist.md                      <-- Project Management Tasklist
│
├── adr/                                <-- Architectural Decision Records (ADRs)
│   ├── 001-orm-choice.md               <-- Prisma ORM Choice Rationale
│   ├── 002-event-driven-state-transitions.md <-- Aggregate Root State Machine Rationale
│   └── 003-passport-hash-chain-in-postgres.md <-- PostgreSQL Append-Only SHA-256 Ledger Rationale
│
├── architecture/                       <-- Technical Architecture & System Specs
│   ├── SAD.md                          <-- Software Architecture Document
│   ├── SRS.md                          <-- Software Requirements Specification
│   ├── api-spec.md                     <-- REST API Endpoint Specifications
│   ├── database-schema.md              <-- PostgreSQL Relational Schema
│   ├── database-diagram.md             <-- Mermaid Entity Relationship Diagrams
│   ├── domain-model.md                 <-- DDD Bounded Contexts & Domain Model
│   ├── state-machine.md                <-- 14-State Machine Specifications & Matrix
│   └── passport.md                     <-- Cryptographic Passport Ledger Architecture
│
└── interview/                          <-- Interview & Assessment Guides
    ├── interview-preparation.md        <-- Master Technical Interview Preparation Guide
    └── senior-engineer-interview-questions.md <-- Senior Engineer Q&A & Architecture Reflections
```

---

## 🚀 Quick Navigation

### 1. 🏁 Primary Guides & Overview
* **[Project Walkthrough](walkthrough.md)** — Core walkthrough covering state machine transitions, idempotency design, and system tradeoffs.
* **[End-to-End User Guide](user-guide.md)** — Step-by-step user manual for Sellers, Buyers, and Authenticators.
* **[User Stories & Acceptance Criteria](user-stories.md)** — Core product requirements and functional acceptance criteria.
* **[Project Management Tasklist](PM_tasklist.md)** — Task execution and module delivery checklist.

---

### 2. 🏛️ Architectural Decision Records (ADRs)
* **[ADR 001: ORM Choice](adr/001-orm-choice.md)** — Rationale for selecting Prisma ORM over TypeORM / MikroORM.
* **[ADR 002: Synchronous Aggregate State Transitions](adr/002-event-driven-state-transitions.md)** — Synchronous Aggregate Root state transitions vs. Event Sourcing.
* **[ADR 003: Passport Hash Chain in PostgreSQL](adr/003-passport-hash-chain-in-postgres.md)** — PostgreSQL Append-Only SHA-256 Hash Chain vs. Real Blockchain.

---

### 3. 📐 Technical Architecture & System Specifications
* **[Software Architecture Document (SAD)](architecture/SAD.md)** — Comprehensive architecture breakdown, module ownership, and system design.
* **[Software Requirements Specification (SRS)](architecture/SRS.md)** — Functional specifications, constraints, and security requirements.
* **[REST API Specifications](architecture/api-spec.md)** — Complete API endpoint definitions, request DTOs, and response schemas.
* **[Database Schema Specification](architecture/database-schema.md)** — Prisma data models, PostgreSQL triggers, and database check constraints.
* **[Database Diagram](architecture/database-diagram.md)** — Visual Mermaid Entity-Relationship Diagrams (ERD).
* **[Domain-Driven Design Model](architecture/domain-model.md)** — DDD Bounded Contexts (`trading`, `passport`, `escrow`, `watches`, `identity`, `authentication`).
* **[14-State Machine Specification](architecture/state-machine.md)** — Mermaid state diagrams, transition matrices, trigger methods, and invariant guards.
* **[Cryptographic Passport Ledger](architecture/passport.md)** — SHA-256 hash-chain architecture, raw PostgreSQL triggers, and $O(N)$ read verification.

---

### 4. 🎯 Technical Interview Preparation
* **[Master Interview Preparation Guide](interview/interview-preparation.md)** — 30-second pitch, deep-dive code walkthroughs, 5 engineering tradeoffs, and database invariants.
* **[Senior Software Engineer Interview Q&A](interview/senior-engineer-interview-questions.md)** — Comprehensive interview questions, answers, and technical system reflections.
