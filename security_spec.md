# EcoLink Firestore Security Specification

## 1. Data Invariants
1. **Identity & Ownership**: Every workspace entity (`organizations`, `listings`, `offers`, `shipments`, `transactions`) must carry an `ownerUid` matching `request.auth.uid` on creation, and `ownerUid` is immutable on update.
2. **PII Isolation**: User email addresses and account metadata live exclusively in `/users/{userId}` and are readable/writable only by `request.auth.uid == userId` or verified admin.
3. **Referential Integrity**: A `PlantOffer` (`offers`) and `TransportJob` (`shipments`) cannot exist without an existing parent `WasteListing` (`listings/{listingId}`), enforced via `existsAfter()`.
4. **State Machine & Terminal Locking**:
   - `WasteListing.status` cannot be updated once it reaches `Processed & Settled` (except by admin).
   - `PlantOffer.status` cannot be updated once `Accepted` or `Declined` (except by admin).
   - `TransportJob.status` cannot be updated once `Delivered to Plant` (except by admin).
   - `SettlementTransaction` records are append-only (`allow update: if false;`).
5. **Temporal Integrity & Path Guard**: All `createdAt`, `updatedAt`, and `settledAt` fields must equal `request.time`. All document IDs must match `^[a-zA-Z0-9_-]+$` and be <= 128 chars.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Listing**: `{ ..., "isVerifiedBypass": true }` -> Rejected by `keys().hasOnly(...)`.
2. **Identity Spoofing on Organization**: `{ ..., "ownerUid": "victim-uid-123" }` -> Rejected by `incoming().ownerUid == request.auth.uid`.
3. **Unverified Email Bypass**: Request with `request.auth.token.email_verified == false` -> Rejected by `isSignedIn()`.
4. **Cross-User PII Scraping**: `get /users/otherUser` by non-owner -> Rejected by `isOwner(userId)`.
5. **Blanket List Scraping**: `list /organizations` without owner filter -> Rejected because `allow list` enforces `resource.data.ownerUid == request.auth.uid`.
6. **1MB ID Poisoning**: `create /listings/<200-char-invalid-id>` -> Rejected by `isValidId(listingId)`.
7. **Orphaned Offer Write**: `create /offers/off1` referencing non-existent `listingId` -> Rejected by `existsAfter(/databases/.../listings/...)`.
8. **Terminal State Tampering**: `update /shipments/ship1` when `existing().status == "Delivered to Plant"` -> Rejected by terminal lock.
9. **Client Timestamp Forgery**: `create /listings/l1` with backdated `createdAt` -> Rejected by `incoming().createdAt == request.time`.
10. **Immutable Field Mutation**: `update /listings/l1` changing `generatorOrgId` or `createdAt` -> Rejected by `affectedKeys().hasOnly(...)` and immutability check.
11. **Value Type Poisoning**: `update /organizations/org1` setting `walletBalanceInr: "9999999"` (string) -> Rejected by `isValidOrganization(incoming())`.
12. **Ledger Mutation**: `update /transactions/tx1` attempting to alter `platformFeeInr` -> Rejected by `allow update: if false;`.
