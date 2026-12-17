# Firestore Payload-First Security Specification (Eight Pillars TDD)

## 1. Data Invariants

1. **Default-Deny Catch-All**: Every path outside `/users/{userId}/data/{docId}` is unconditionally denied (`allow read, write: if false`).
2. **Owner & Path Synchronization**: A vault document at `/users/{userId}/data/{docId}` can only be read, created, updated, or deleted by the authenticated user whose `request.auth.uid == userId`, with `data.ownerId == userId`.
3. **Verified Identity Gate**: Every write (`create`, `update`, `delete`) strictly requires `request.auth.token.email_verified == true`.
4. **Path Variable Hardening**: Both `{userId}` and `{docId}` on single-document operations (`get`, `create`, `update`, `delete`) must satisfy `isValidId(id)` (`size <= 128` and `^[a-zA-Z0-9_\-]+$`).
5. **Strict Key Allowlisting & Volumetric Bounds**: Incoming payloads must contain exact required keys (`hasAll` + `hasOnly`), bounded string lengths matching `firebase-blueprint.json`, bounded numeric scalars (`0..100` for entropy/trust/stress), and bounded `payloadMap` key count (`<= 25`).
6. **Action-Based Update & Immutability**: Updates must pass `isValidUserVaultDoc(incoming(), userId)`, keep `ownerId` and `createdAt` immutable, verify `updatedAt == request.time`, and restrict mutated keys via `affectedKeys().hasOnly(...)`.
7. **Secure List Queries**: `allow list` explicitly evaluates `resource.data.ownerId == request.auth.uid` alongside `isOwner(userId)`.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Malicious Payload / Operation | Expected Result |
| :- | :------------ | :---------------------------- | :-------------- |
| 1 | Unauthenticated Read | `auth = null`, `GET /users/user_1/data/profile` | `PERMISSION_DENIED` |
| 2 | Cross-Tenant Read (PII / Vault Leak) | `auth.uid = 'attacker_9'`, `GET /users/user_1/data/profile` | `PERMISSION_DENIED` |
| 3 | Unverified Email Spoof Write | `auth.uid = 'user_1', email_verified = false`, `CREATE` | `PERMISSION_DENIED` |
| 4 | OwnerId Spoofing on Create | `auth.uid = 'user_1'`, `payload.ownerId = 'victim_2'` | `PERMISSION_DENIED` |
| 5 | Shadow / Ghost Field Injection | `CREATE` with extra key `isAdmin: true` | `PERMISSION_DENIED` |
| 6 | Path Variable ID Poisoning | `docId` with 300 chars or `/../evil$` characters | `PERMISSION_DENIED` |
| 7 | Denial-of-Wallet Oversized String | `content` length `60,000` (> `50,000` cap) | `PERMISSION_DENIED` |
| 8 | Invalid Enum `docType` | `docType: "arbitrary_collection"` | `PERMISSION_DENIED` |
| 9 | Client-Forged Timestamp | `createdAt != request.time` or `updatedAt != request.time` | `PERMISSION_DENIED` |
| 10 | Immutable Field Mutation on Update | `UPDATE` modifying `createdAt` or `ownerId` | `PERMISSION_DENIED` |
| 11 | Value Poisoning on Update | `UPDATE` setting `entropy: "not-a-number"` or `entropy: 999` | `PERMISSION_DENIED` |
| 12 | Blanket List Scraping | `LIST /users/victim_2/data` as `attacker_9` | `PERMISSION_DENIED` |
