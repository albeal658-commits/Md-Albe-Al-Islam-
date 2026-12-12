# Security Specification — PRAN UHT & Dairy Dealer Point DSR Ledger

## 1. Data Invariants
1. All dealer point records (`dsrs`, `products`, `sheets`, `items`) are strictly scoped under `/users/{userId}` and belong exclusively to the authenticated, email-verified user whose `request.auth.uid == userId`.
2. Every document in subcollections must store `ownerId == request.auth.uid`, which is immutable on update.
3. A `DsrSheetItem` under `/users/{userId}/sheets/{sheetId}/items/{itemId}` cannot exist without a valid parent `DsrSheet` at `/users/{userId}/sheets/{sheetId}` owned by `userId` (verified via `existsAfter` on create and `exists` on update/delete).
4. Once a `DsrSheet` reaches terminal status `finalized`, neither the sheet nor its line items can be modified or deleted.
5. All `createdAt` and `updatedAt` fields must equal `request.time`; `createdAt` is immutable after creation.
6. All document IDs (`userId`, `dsrId`, `productId`, `sheetId`, `itemId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on UserProfile**: Creating `/users/u1` with an extra `isAdmin: true` field -> rejected by `hasOnly(...)`.
2. **Identity Spoofing on DsrProfile**: User `u1` creating `/users/u1/dsrs/d1` with `ownerId: "u2"` -> rejected by `data.ownerId == request.auth.uid`.
3. **Unverified Email Bypass**: Request with `email_verified: false` attempting write -> rejected by `isVerified()`.
4. **Cross-Tenant Read/List**: User `u2` attempting `get` or `list` on `/users/u1/sheets` -> rejected by `request.auth.uid == userId` and `resource.data.ownerId == request.auth.uid`.
5. **User Enumeration**: Any user attempting `list` on `/users` -> rejected by `allow list: if false`.
6. **ID Poisoning**: Creating a sheet with 500-char or `foo/bar` ID -> rejected by `isValidId(sheetId)`.
7. **Client Timestamp Forgery**: Creating a sheet with client-supplied past timestamp instead of `request.time` -> rejected by `data.createdAt == request.time`.
8. **Immutable Field Tampering**: Updating `createdAt` or `ownerId` on an existing `DsrSheet` -> rejected by immutability checks.
9. **Terminal State Violation**: Updating a `DsrSheet` whose existing `status == "finalized"` -> rejected by `existing().status != 'finalized'`.
10. **Orphaned Line Item**: Creating `/users/u1/sheets/nonexistent/items/i1` without creating the parent sheet -> rejected by `existsAfter(...)`.
11. **Value Poisoning**: Updating `ratePerCtn` on a `ProductItem` to a negative number or string -> rejected by `isValidProductItem(incoming())`.
12. **Unbounded String DoS**: Sending a 10KB `notes` string in `DsrSheet` -> rejected by `data.notes.size() <= 500`.
