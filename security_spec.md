# Security Specification: anythingbymich Firestore Rules

## 1. Data Invariants
1. All workspace documents live under `/users/{userId}/...` and belong strictly to the authenticated, email-verified user whose `request.auth.uid == userId` and `request.auth.token.email.lower() == 'anythingbymich@gmail.com'`.
2. Every document includes an immutable `ownerId` matching `request.auth.uid` and server-verified `createdAt` / `updatedAt` timestamps (`request.time`).
3. Every document ID path variable conforms to `^[a-zA-Z0-9_\-]+$` with max length 128 characters.
4. No unverified email users, unauthenticated requests, unauthorized Google accounts, or cross-tenant reads/writes are permitted.
5. Terminal statuses (`orders.status == 'cancelled'` and `invoices.status == 'void'`) lock documents against further client updates.
6. All arrays (`items` in recipes, orders, invoices) are strictly bounded (`size() <= 50`) and type-checked.
7. All strings enforce explicit `.size()` upper bounds, and all numeric financial/quantity fields enforce non-negative bounds where applicable.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/users/userA/orders/ord_1`
2. Cross-tenant or unauthorized-account read/write by any authenticated user whose verified email is not `anythingbymich@gmail.com`
3. Unverified email write to `/users/userA/ingredients/ing_1` (`email_verified: false`, even with matching email)
4. Identity spoofing on create: `ownerId: "userB"` inside `/users/userA/products/prod_1`
5. Shadow field injection on create: adding `isAdmin: true` to `/users/userA`
6. Shadow field injection on update: modifying undeclared field `shadowFlag` on `/users/userA/expenses/exp_1`
7. Path poisoning: document ID `"a".repeat(200)` or `"bad/id$!"`
8. Timestamp spoofing: passing a client-forged `createdAt` not equal to `request.time`
9. Immutable field tampering: changing `ownerId` or `createdAt` during an `update`
10. Unbounded array DoS: `items` array with 51 elements in `/users/userA/orders/ord_1`
11. Resource exhaustion string: 5,000-character string in `ingredient.name`
12. Terminal state mutation: updating an invoice whose existing `status == 'void'` or order whose existing `status == 'cancelled'`
