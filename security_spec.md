# Security Specification — SKM SDN Bendunganjati

## 1. Data Invariants
1. **Responses PII Isolation**: Documents in `/responses/{responseId}` contain respondent names (`nama`) and open-ended feedback (`saran_puas`, `saran_perbaikan`, `saran_harapan`). Only verified admins (`isAdmin()`) may `get`, `list`, `update`, or `delete` responses.
2. **Validated Public Survey Submission**: Anyone may `create` a survey response in `/responses/{responseId}` only if all required fields match exact allowed keys (`hasOnly`), string lengths are strictly bounded, enums match allowed values, all 10 indicator scores (`u1`..`u10`) are integers between `0` and `4`, `isSample` is `false` (unless `isAdmin()`), and `createdAt == request.time && updatedAt == request.time`.
3. **Immutable Audit Fields**: On `update` of `/responses/{responseId}`, `createdAt` must remain equal to `existing().createdAt` and `updatedAt` must equal `request.time`.
4. **Public Branding / Protected Mutation**: `/settings/school` may be read via `get` to display the school logo on the public survey header, while `write` (`create`, `update`, `delete`) is restricted strictly to `isAdmin()`.
5. **Verified Admin Identity**: `isAdmin()` requires `request.auth != null && request.auth.token.email_verified == true` and either primary admin email (`satuhijrahislami@gmail.com`) or existence of `/admins/$(request.auth.uid)`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated List Read**: Unauthenticated client runs `getDocs(collection(db, 'responses'))`.
2. **Non-Admin Authenticated List Read**: Signed-in non-admin user runs `getDocs(collection(db, 'responses'))`.
3. **Unverified Admin Email Spoof**: Signed-in user with `email == 'satuhijrahislami@gmail.com'` and `email_verified == false` attempts `get` or `list` on `/responses`.
4. **Shadow Field Injection on Create**: Public user creates `/responses/r1` with an extra field `isAdminApproved: true`.
5. **Client Timestamp Forgery on Create**: Public user creates `/responses/r2` with `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()`.
6. **Sample Flag Spoofing by Public User**: Unauthenticated user submits `/responses/r3` with `isSample: true`.
7. **Resource Exhaustion (1MB String)**: Public user submits `/responses/r4` with `saran_perbaikan` of 15,000 characters (> 1000).
8. **Invalid Score Out of Range**: Public user submits `/responses/r5` with `scores.u1 = 99` or `scores.u1 = "bad"`.
9. **Path ID Poisoning**: Client attempts `create` at `/responses/bad$id!` with invalid characters.
10. **Non-Admin Update Response**: Non-admin user attempts to `update` `/responses/r1` to alter `penilaian_umum`.
11. **Non-Admin Delete Response**: Non-admin user attempts to `delete` `/responses/r1`.
12. **Non-Admin Logo Tampering**: Non-admin user attempts to `setDoc` `/settings/school` to overwrite `logoData`.
