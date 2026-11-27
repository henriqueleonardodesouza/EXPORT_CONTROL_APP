# Security Specification — EXPORT_FLOW Firestore Rules

## 1. Data Invariants
1. **Identity & Email Verification**: Every read and write requires an authenticated user with a verified email (`request.auth != null && request.auth.token.email_verified == true`).
2. **Workspace Isolation**: All shared workspace documents (`processes`, `importers`, `master_data`, `checklist_templates`, `users`) belong strictly to `workspaceId == 'protork-comex'`.
3. **PII Isolation (Split Collection)**: User directory documents in `/users/{userId}` never contain `email`, `phone`, or `password`. Email addresses are stored exclusively in `/users/{userId}/private/profile`, readable only by `isOwner(userId) || isAdmin()`.
4. **Admin Privilege Protection**: Non-admin users cannot self-assign `role == 'Administrador Comex'` on `/users/{userId}` or create entries in `/admins/{userId}`.
5. **Master Gate on File Chunks**: Binary file chunks in `/processes/{processId}/file_chunks/{chunkId}` require the parent `/processes/{processId}` document to exist in the same workspace and limit each chunk payload to `<= 750,000` bytes.
6. **Terminal State Locking**: Processes in `FINALIZADO` or `CANCELADO` status cannot be modified by standard team members; only an `Administrador Comex` (`isAdmin()`) can override or reopen them.
7. **Temporal & Creator Integrity**: `serverCreatedAt` and `serverUpdatedAt` must equal `request.time`; `createdByUid` and `serverCreatedAt` are immutable after creation.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Process List**: `getDocs(collection(db, 'processes'))` with `request.auth == null` -> Denied.
2. **Unverified Email Admin Spoof**: `request.auth.token.email == 'export04@protork.com'` with `email_verified == false` attempting admin write -> Denied.
3. **Self-Assigned Admin Role Escalation**: Non-admin user creating `/users/{uid}` with `role: 'Administrador Comex'` -> Denied.
4. **Shadow Field Injection on Process**: Creating `/processes/EX-2026-999` with an undeclared ghost key `isApprovedBySystem: true` -> Denied (`keys().hasOnly(...)`).
5. **Creator UID Spoofing**: Creating `/processes/EX-2026-999` with `createdByUid: 'another-uid'` != `request.auth.uid` -> Denied.
6. **Client Timestamp Forgery**: Creating `/processes/EX-2026-999` with `serverCreatedAt` set to a past client timestamp instead of `serverTimestamp()` -> Denied (`== request.time`).
7. **ID Poisoning**: Creating `/processes/../../etc/passwd` or a 500-char document ID -> Denied (`isValidId(processId)`).
8. **PII Cross-User Read**: Non-admin User A reading `/users/{userB}/private/profile` -> Denied.
9. **Terminal State Tampering**: Non-admin analyst updating `valorFOB` on a `FINALIZADO` process -> Denied.
10. **Immutable Field Modification**: Updating `createdByUid` or `abertura` / `serverCreatedAt` on an existing process -> Denied.
11. **Orphaned File Chunk**: Writing `/processes/NON_EXISTENT/file_chunks/chunk-1` -> Denied (`exists(/processes/NON_EXISTENT)` fails).
12. **Denial-of-Wallet Oversized Chunk**: Writing `/processes/EX-2026-001/file_chunks/chunk-1` with a 1MB `chunkData` string (`> 750000`) -> Denied.
