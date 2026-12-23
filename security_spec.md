# Clearpath Security Specification

## 1. Data Invariants
- Every document lives strictly under `/users/{userId}` and belongs exclusively to the authenticated owner (`request.auth.uid == userId`).
- PII (`email`, `phone`, journal notes) is never readable by any other authenticated or unauthenticated user.
- `checkins`, `resets`, and `customMilestones` must reference an existing `trackerId` under `/users/{userId}/trackers/{trackerId}` on creation.
- `ownerId` and `createdAt` are immutable across updates.
- `createdAt` and `updatedAt` must equal server `request.time`.
- Every string, number, and array field is strictly type- and size-bounded to prevent denial-of-wallet and poisoning attacks.
- Document IDs must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.

## 2. Dirty Dozen Malicious Payloads
1. **Unauthenticated read of another user's profile**: `GET /users/alice` with `auth: null` -> `PERMISSION_DENIED`.
2. **Cross-user read of private check-ins**: `GET /users/alice/checkins/c1` with `auth.uid: bob` -> `PERMISSION_DENIED`.
3. **Cross-user list query**: `LIST /users/alice/trackers` with `auth.uid: bob` -> `PERMISSION_DENIED`.
4. **Identity spoofing on create**: `CREATE /users/bob/trackers/t1` with `ownerId: "alice"` -> `PERMISSION_DENIED`.
5. **Shadow field injection on create**: `CREATE /users/bob/trackers/t1` with extra `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Shadow field injection on update**: `UPDATE /users/bob/trackers/t1` with extra `role: "admin"` -> `PERMISSION_DENIED`.
7. **Unverified email write**: `CREATE /users/bob/trackers/t1` with `email_verified: false` -> `PERMISSION_DENIED`.
8. **Orphaned check-in creation**: `CREATE /users/bob/checkins/c1` with nonexistent `trackerId: "missing"` -> `PERMISSION_DENIED`.
9. **Array overflow / trigger poisoning**: `CREATE /users/bob/checkins/c1` with `triggers` array length 9 or non-string element `[123]` -> `PERMISSION_DENIED`.
10. **ID poisoning**: `CREATE /users/bob/contacts/bad$id!space` -> `PERMISSION_DENIED`.
11. **Value poisoning on update**: `UPDATE /users/bob/checkins/c1` with `urgeLevel: 99` or 2000-char `note` -> `PERMISSION_DENIED`.
12. **Timestamp tampering / immutable overwrite**: `UPDATE /users/bob/trackers/t1` altering `createdAt` or `ownerId`, or setting `updatedAt` to a client timestamp != `request.time` -> `PERMISSION_DENIED`.
