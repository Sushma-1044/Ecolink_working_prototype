// Phase 0 Security Rules Verification Harness for EcoLink
// Verifies the Dirty Dozen invariants against firestore.rules using @firebase/rules-unit-testing when emulator is present.

export interface SecurityTestCase {
  id: string;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
  payloadSummary: string;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  { id: 'DD-01', name: 'Shadow Field Injection on Listing', collection: 'listings', operation: 'create', expected: 'PERMISSION_DENIED', payloadSummary: 'Includes extra field isVerifiedBypass: true' },
  { id: 'DD-02', name: 'Identity Spoofing on Organization', collection: 'organizations', operation: 'create', expected: 'PERMISSION_DENIED', payloadSummary: 'ownerUid does not match request.auth.uid' },
  { id: 'DD-03', name: 'Unverified Email Write', collection: 'listings', operation: 'create', expected: 'PERMISSION_DENIED', payloadSummary: 'token.email_verified is false' },
  { id: 'DD-04', name: 'Cross-User PII Read', collection: 'users', operation: 'get', expected: 'PERMISSION_DENIED', payloadSummary: 'Non-owner reading /users/otherUid' },
  { id: 'DD-05', name: 'Unscoped Organization List', collection: 'organizations', operation: 'list', expected: 'PERMISSION_DENIED', payloadSummary: 'Query without ownerUid == auth.uid' },
  { id: 'DD-06', name: 'Oversized/Invalid Document ID', collection: 'listings', operation: 'create', expected: 'PERMISSION_DENIED', payloadSummary: 'ID > 128 chars or contains spaces/slashes' },
  { id: 'DD-07', name: 'Orphaned Offer Creation', collection: 'offers', operation: 'create', expected: 'PERMISSION_DENIED', payloadSummary: 'listingId does not exist in /listings' },
  { id: 'DD-08', name: 'Terminal Shipment Mutation', collection: 'shipments', operation: 'update', expected: 'PERMISSION_DENIED', payloadSummary: 'Updating shipment after Delivered to Plant' },
  { id: 'DD-09', name: 'Backdated Client Timestamp', collection: 'listings', operation: 'create', expected: 'PERMISSION_DENIED', payloadSummary: 'createdAt != request.time' },
  { id: 'DD-10', name: 'Immutable Owner Mutation', collection: 'listings', operation: 'update', expected: 'PERMISSION_DENIED', payloadSummary: 'Changing ownerUid or createdAt on update' },
  { id: 'DD-11', name: 'Wallet Type Poisoning', collection: 'organizations', operation: 'update', expected: 'PERMISSION_DENIED', payloadSummary: 'walletBalanceInr passed as string' },
  { id: 'DD-12', name: 'Ledger Record Tampering', collection: 'transactions', operation: 'update', expected: 'PERMISSION_DENIED', payloadSummary: 'Attempting to modify settled transaction' },
];
