# Digital PC Permit Verification System: Team Assignments & Delivery Plan

3D Team · Fenet Wedajo, Abenezer Balcha, Bontu Asefa, Tolera Girma · Version 1.0 · December 2026

**Project timeline:** one week (Day 1–7). Calendar dates: to be confirmed.

**Delivery milestones:** design approval (Day 2), core features built (Day 4), integration (Day 5), testing (Day 6), demonstration (Day 7).

## 1. Purpose and scope

This document assigns the implementation work of the Digital PC Permit Verification System across the team. It defines owners, boundaries, dependencies, expected outcomes and verification criteria.

**Required this week:** staff and officer login, student registration, PC registration, serial-number scan, and display of the registered holder.

**Conditional:** digital permit handling, only if the required work is finished early on Day 5 and the permit rules are confirmed.

**Excluded from this week:** audit and verification logging, camera, QR or OCR scanning, and integration with university information systems.

## 2. Team members and responsibilities

| Member | Primary responsibility | Secondary responsibility | Availability |
| --- | --- | --- | --- |
| Fenet Wedajo | Backend logic and API | Schema and code review, backup approver | To be confirmed |
| Bontu Asefa | Prototype and frontend | Backend code review | To be confirmed |
| Abenezer Balcha | System design, validation and quality | Gate screen styling | To be confirmed |
| Tolera Girma | Database and Git | Setup, test data, demonstration machine | To be confirmed |

## 3. Plan and timeline

| Phase | Focus | Days | Exit condition |
| --- | --- | --- | --- |
| 1 | Foundation and design | 1–2 | Entities, API contract and prototypes approved |
| 2 | Core implementation | 3–4 | Registration and verification work |
| 3 | Integration and testing | 5–6 | Main workflow works end to end |
| 4 | Release and demonstration | 7 | Version tagged and signed off |

If Phase 1 is not approved by the end of Day 2, the team reduces scope.

## 4. Fenet Wedajo: Backend

| ID | Task and scope | Priority | Day | Depends on | Verification |
| --- | --- | --- | --- | --- | --- |
| F1 | API contract: requests, responses, error codes; agreed with Bontu | P0 | 1–2 | T2 entities | Approved and frozen |
| F2 | Server setup, login and role checks | P0 | 2 | T1 | Wrong password or role denied; passwords hashed |
| F3 | Student and PC endpoints | P0 | 3 | T2, F2 | Data saved; duplicates rejected |
| F4 | Verification endpoint | P0 | 4 | F3 | Correct result for found, not registered, inactive, invalid and unavailable |
| F5 | Permit endpoints | P2 | 5 | F4, permit rules | Follows the confirmed rules |

**Outside this role:** changing the schema, building screens, rewriting the validators.

**Status:** Not started 

## 5. Bontu Asefa: Prototype and frontend

| ID | Task and scope | Priority | Day | Depends on | Verification |
| --- | --- | --- | --- | --- | --- |
| B1 | Prototypes of login, registration and gate screens, with error states | P0 | 1–2 | Scope | Approved by Abenezer |
| B2 | Login, student and PC screens | P0 | 3 | B1, F1 | Work with the real API |
| B3 | Gate scan screen with manual entry | P0 | 4 | B1, F4 | Scan and Enter show a clear result |
| B4 | Permit screens | P2 | 5 | F5 | Work with the permit endpoints |

**Outside this role:** direct database access, changing the API alone, treating screen checks as security.

**Status:** Not started

## 6. Abenezer Balcha: Validation and quality

| ID | Task and scope | Priority | Day | Depends on | Verification |
| --- | --- | --- | --- | --- | --- |
| A1 | Review entities, API contract and prototypes | P0 | 1–2 | T2, F1, B1 | Written approval or rejection |
| A2 | Input validators for university ID and serial number | P0 | 3 | F1 | Empty, malformed and padded input handled |
| A3 | One-active-PC check | P0 | 3 | T2 | Second active PC blocked |
| A4 | Acceptance tests AT-01 to AT-08 | P0 | 4–6 | F3, F4, B3 | Results recorded |
| A5 | Gate screen styling with Bontu, and final sign-off | P1 | 4–7 | B3 | Result readable at a glance |

**Outside this role:** editing routes, tables or screen structure, and approving own code.

**Status:** Not started

## 7. Tolera Girma: Database and Git

| ID | Task and scope | Priority | Day | Depends on | Verification |
| --- | --- | --- | --- | --- | --- |
| T1 | Repository, folder structure, Git rules, task board | P0 | 1 | None | All members can push a branch; main is protected |
| T2 | Entities, schema, keys and constraints | P0 | 1–2 | Scope | Invalid and duplicate records rejected |
| T3 | Test data and setup guide | P1 | 2–3 | T2 | All members run the application the same way |
| T4 | Endpoint testing and merging | P1 | 3–6 | F3 | Defects reported to authors; main runs |
| T5 | Demonstration machine, release, scanner test if hardware is available | P1 | 6–7 | T4 | Application survives a restart; version tagged |

**Outside this role:** writing application logic, or deciding how conflicting code should behave.

**Status:** Database work in progress

## 8. Shared tasks

| Shared task | Coordinator | Participants | Verification |
| --- | --- | --- | --- |
| Scope agreement (Day 1) | Abenezer | All | Scope and open questions recorded |
| Architecture and interfaces (Days 1–2) | Abenezer | All | Entities and API contract agreed |
| Integration (Day 5) | Fenet | Fenet, Bontu, Tolera | Main workflow works with real data flow |
| Quality and release (Days 6–7) | Abenezer | All | Critical defects resolved or explicitly accepted |

## 9. Ownership and review

| Area | Accountable owner | Reviewer |
| --- | --- | --- |
| Requirements and architecture | Abenezer | Fenet |
| Prototype and frontend | Bontu | Abenezer |
| Backend and API | Fenet | Bontu |
| Database | Tolera | Fenet |
| Validators and tests | Abenezer | Fenet |
| Git, setup and release | Tolera | Abenezer |

## 10. Dependency order

1. Scope and repository
2. Entities
3. API contract and prototypes
4. Backend, frontend and validators, in parallel
5. Integration
6. End-to-end testing
7. Release and demonstration

## 11. Working rules

1. Every task has one accountable owner.
2. Each change uses its own branch and pull request, reviewed before merging.
3. Changes in another member’s area are requested from that owner.
4. Schema changes are written down and communicated to Fenet.
5. After Day 2, API changes require written agreement from Fenet and Bontu.
6. Reviews take place twice a day. Fenet is backup approver, except for her own work and prototypes.
7. Only test data is used. Passwords and secrets stay out of the repository.
8. Blockers are reported the same day.

## 12. Risks

| Risk | Response |
| --- | --- |
| Work waits on a single approver | Fixed review times and a backup approver |
| API contract changes mid-week | Freeze on Day 2 |
| Heavy Day 1 for database and repository | Repository first, then entities with Fenet’s input |
| Integration takes longer than planned | Integrate continuously; drop conditional work first |

## 13. Definition of done

A task is complete when its verification criteria pass, it is reviewed and merged, related documentation is updated, evidence is linked, and the task board shows the correct status.

## 14. Daily progress update

Each member reports once a day: completed, next, blockers, help needed, and evidence (commit, pull request, test or design).
