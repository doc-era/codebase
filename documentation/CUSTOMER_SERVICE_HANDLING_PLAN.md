# Customer and service handling: product plan (iterative)

This document tracks the plan to expand client service handling on the platform. We are **not** implementing everything at once; use the phases and checklists below to iterate.

**Decisions locked:**

| Area             | Choice                    | Phase |
| ---------------- | ------------------------- | ----- |
| Financial        | **C** Ledger (entries)    | 1     |
| Custom contracts | **A** ServiceFlowField    | 2     |
| Scope of work    | **A** Template + override | 3     |

**Order:** Phase 1 → Phase 2 → Phase 3 (scope can use custom fields from Phase 2).

---

## Current state (reference)

- **Customers:** name, email, phone, document, isActive, `metadata` (JSONB). Custom fields via CustomerField at org level; values in `Customer.metadata`. No financial data.
- **ServiceFlow:** name, description (TEXT), isActive. No money, no custom fields, no structured scope.
- **CustomerServiceFlow:** customerId, serviceFlowId, name, currentStepId. No financials, no contract custom data, no scope override.
- **ServiceFlowStep:** name, description, documents. No financial or custom fields.

---

## Phase 1: Financial ledger

**Goal:** Record costs and revenue per engagement (multiple payments/costs, history, installments).

**Approach:** New entity **CustomerServiceFlowFinancialEntry** linked to `customer_service_flow_id`:

- `type`: e.g. `revenue` | `cost` (or `payment` | `refund` | `expense` | `fee`)
- `amount`: DECIMAL
- `currency`: e.g. ISO 4217 (BRL, USD)
- `date`: when the entry occurred
- `description` (optional): e.g. "Pagamento parcela 1"
- `reference` (optional): invoice id, cost center

**Implementation checklist (tick as you go):**

- [x] Migration: table `customer_service_flow_financial_entries`
- [x] Sequelize model + associations (CustomerServiceFlow hasMany)
- [x] API: list entries for a customer service flow
- [x] API: create entry
- [x] API: update entry
- [x] API: delete entry
- [x] Optional: API or computed summary (total revenue, total cost) for an engagement — done in Web UI
- [x] Web: list entries in customer service flow detail
- [x] Web: add/edit entry (form or dialog)
- [x] Optional: show summary on engagement card/detail — totals and balance in section

**Progress / notes:**

- 2026-02-11: Phase 1 implemented. Migration `20260211000001-create_customer_service_flow_financial_entries.js`, model `CustomerServiceFlowFinancialEntry`, API under `.../service-flows/:customerServiceFlowId/financial-entries`, Web section in customer detail (Serviços Contratados > Ver Timeline > Lançamentos financeiros). Run `pnpm db:migrate` in apps/api to apply migration (if DB is up to date).

---

## Phase 2: Custom fields for services (ServiceFlowField)

**Goal:** Each service type has its own set of custom contract fields (SLAs, renewal date, etc.); values stored per engagement.

**Approach:**

- New model **ServiceFlowField**: org + serviceFlow, key, name, type, isRequired, validationRules, displayOrder (mirror CustomerField). Values in **CustomerServiceFlow** in new JSONB `contractData`.
- Reuse/adapt validation from `customer-field-validation.service.ts`.

**Implementation checklist (tick as you go):**

- [ ] Migration: table `service_flow_fields`
- [ ] Migration: add `contract_data` JSONB to `customer_service_flows` (default `{}`)
- [ ] Sequelize model ServiceFlowField + association to ServiceFlow
- [ ] API: CRUD for ServiceFlowField (scoped by org + service flow)
- [ ] Validation service (or adapter) for contractData against ServiceFlowField definitions
- [ ] API: create/update CustomerServiceFlow accepts and returns `contractData`; validate on write
- [ ] Web: service flow settings — define and reorder fields for that flow
- [ ] Web: customer service flow create/edit — form for contract fields
- [ ] Web: customer service flow detail — show contract data

**Progress / notes:**

<!-- e.g.:
- Phase 1 must be done first.
-->

---

## Phase 3: Scope of work (template + override)

**Goal:** Describe what will be delivered: template scope per service flow + optional override per engagement.

**Approach:**

- **ServiceFlow:** add optional JSONB `scope_items`: `{ "items": [ { "title", "description?", "quantity?" } ] }`.
- **CustomerServiceFlow:** optional JSONB `scope_override` (same structure). If null/empty, use template scope in UI/API.

**Implementation checklist (tick as you go):**

- [ ] Migration: add `scope_items` JSONB to `service_flows`
- [ ] Migration: add `scope_override` JSONB to `customer_service_flows`
- [ ] API: GET/Update ServiceFlow exposes scope_items
- [ ] API: GET/Create/Update CustomerServiceFlow exposes scope_override; effective scope = override ?? template
- [ ] Web: service flow settings — edit scope items (list of items)
- [ ] Web: customer service flow detail — show effective scope; optional form to set override
- [ ] Optional: scope view uses or references Phase 2 custom fields where useful

**Progress / notes:**

<!-- e.g.:
- Scope UI can show contract fields (Phase 2) in same panel if helpful.
-->

---

## Summary

| Phase | Focus           | Main artifacts                                                                 |
| ----- | --------------- | ------------------------------------------------------------------------------ |
| 1     | Financial       | `customer_service_flow_financial_entries` table, model, CRUD API, UI           |
| 2     | Custom fields   | `service_flow_fields` table, `contract_data` on customer_service_flows, UI    |
| 3     | Scope of work   | `scope_items` on service_flows, `scope_override` on customer_service_flows, UI |

When starting a phase, expand the checklist into smaller tasks in your task tracker if needed. Update "Progress / notes" in this file as you go so the plan stays in sync with the codebase.
