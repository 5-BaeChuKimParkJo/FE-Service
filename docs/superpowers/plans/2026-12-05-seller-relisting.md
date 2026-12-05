# Seller Relisting Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans inline. Steps use checkbox syntax.

**Goal:** Recreate an eligible owned auction once, preserving original records.
**Architecture:** Existing AuctionRepositoryPort/Prisma adapter with relist helper and atomic edge;
RelistAuctionService/controller, Next server actions and a focused prefilled form.
**Tech Stack:** Nest/Prisma/PostgreSQL and Next/TypeScript, existing Vitest/Playwright/CI.
**Spec:** docs/superpowers/specs/2026-12-05-seller-relisting.md

## Global Constraints

No worktrees/local Docker/new services/dependencies/secrets. Source ownership and historical
bid/purchase protection apply to GET and locked POST. One successor per source, new UUID,
normal media/taxonomy validation and same-transaction images/Outbox/edge. Private data no-store.
Five fields plus version only; title5-100/description1000/min1000..2147483647, whole-hour dates,
start >= freshDBnow+1h and duration>=1h. Existing source and financial history immutable.

## Review Focus

Concurrent requests/same source across tabs; retry after unknown outcome and changed payload;
source hidden/deleted/other owner or sold/checkout/bid even deleted; changed source/version/media;
invalid price/date/UUID/body/private leaks; transaction failure must roll back edge and outbox.

### Task 1: Backend contract and atomic persistence

Files: new domain/model/relist-auction-policy.ts+spec; application/model/relist-auction.result.ts;
application/service/relist-auction.service.ts+spec; adapter/in/web/relist-auction.controller.ts+spec;
adapter/out/postgresql/relist-auction.query.ts and relist-auction-prisma.integration.spec.ts;
existing auction-repository.port.ts/auction-prisma.adapter.ts/auction.module.ts; Prisma schema
and migration20261205000000_auction_relisting; scripts/run-payment-integration.mjs.
Interfaces: findRelistSource(member,id)->RelistAuctionSource|null; createRelistAuction(member,id,
version,newAuction)->{auctionUuid,status:created|reused}; source.command remains server-only.

- [x] Policy/service/HTTP tests RED, implement ownership, strict fields, normal creator validation.
- [x] Add migration/locked persistence and isolated PG cases for review focus; run local full
      checks/unit/build/client generation, never production DB integration.

### Task 2: Customer relist form

Files: new types/auction/relisting.ts, libs/relisting.ts (covered by action tests), actions/auction-service/relisting.ts+test;
app/(minimalLayout)/mypage/sales/[auctionUuid]/relist/page.tsx and \_components/RelistAuctionForm.tsx;
existing management page link; e2e/relisting.spec.ts, docs/seller-relisting.md.
Consumes Task1 GET/POST exact wire contract, no source metadata input overrides.

- [x] Action/parser tests RED then implement projected private DTOs, safe error messages.
- [x] Add image preview/prefill/blank dates/confirmation/duplicate guard/manual refresh flow.
- [x] Full FE tests/checker/no-cache lint/types/build and desktop/mobile production fixture
      for submission/reuse/error/blocked/other user/duplicate clicks; inspect captures.

### Task 3: Review, publish and verify

- [x] Commit reviewed immutable ranges; one fresh read-only whole-change reviewer;
      Important/Critical fixes once RED->GREEN, record Minor and all judgment rulings.
- [x] Publish feature branches and draft PRs; actual PR CI PostgreSQL124/new15,
      Kafka4/four builds and FE161/types/build passed. No images published or main changed.
- [ ] DEPLOYMENT BLOCKED: existing production DB SELECT1 fails, Oracle workerNotReady,
      account/search restarting before feature. Restore dependencies, merge backend first,
      verify startup migration/GHCR/exact image Ready, then FE rollout and read-only live checks.
- [x] Persist actual evidence/limits and verified feature commit CI links; docs-only commits
      skip duplicate CI. Preview stopped; retain owned ledger for blocked deployment resumption.

Ruling: approved publishing authority remains, but actual DB connectivity failure makes automatic
main deployment unsuitable. Deliver reviewed draft BE PR65/FE PR27 with tested functional commits,
not an attempted migration against an unavailable database. Scope cost: production feature and
live checks remain pending. Documentation-only follow-up commits do not change tested code;
if merge policy requires checks on their exact head, rerun required checks when restoring deployment.
