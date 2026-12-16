# Security Audit

**Method:** static source/configuration inspection. No penetration test, live database, browser session, or production environment was available. No secret values were read or copied into this report.

## Controls observed

- Session tokens are generated with `node:crypto` random bytes; only SHA-256 token hashes are stored (`src/lib/auth.ts`).
- Session cookie is `httpOnly`, `sameSite: "lax"`, path `/`, and `secure` in production.
- Password registration hashes with bcrypt cost 12; login uses bcrypt comparison (`src/app/api/v1/auth/*`).
- API resource identifiers are allow-listed and most data access uses `businessId` scoping plus membership checks.
- Request bodies use Zod validation in the inspected login/register/payment/generic-resource handlers.
- `.gitignore` excludes `.env` and `.env.*`, with an explicit `.env.example` exception. Secret contents were not inspected.

## Findings

### S1 — Role checks are not visible in common business authorization

- **Priority:** P2
- **Status:** Confirmed in inspected call paths; product impact depends on intended role policy.
- **Evidence:** `requireBusinessAccess` returns any membership without checking its role. Generic record create/update/delete and payment handlers call this helper. The schema defines OWNER, ADMIN, MANAGER, STAFF.
- **Risk:** if some roles are intended to be read-only or restricted, they can perform the same writes through these handlers.
- **Recommendation:** document an action-to-role matrix and enforce it centrally; test each role against read/write/admin operations.

### S2 — Login and registration throttling not found

- **Priority:** P2
- **Status:** Confirmed absent from inspected auth handlers and repository-wide API scan; deployment-level controls not verified.
- **Evidence:** login performs a user lookup and bcrypt compare; no application rate-limit mechanism appeared in inspected code/config.
- **Risk:** exposed deployments may be vulnerable to password guessing or registration abuse.
- **Recommendation:** apply IP/account-aware throttling at a trusted edge or application layer and monitor repeated failures.

### S3 — User-list endpoint exposes member email to every business member

- **Priority:** P2
- **Status:** Confirmed behavior; policy impact requires owner approval.
- **Evidence:** `src/app/api/v1/businesses/[id]/users/route.ts` uses membership-only access and returns all member names/emails.
- **Risk:** members without an administrative role can enumerate colleagues' email addresses if this is not intended.
- **Recommendation:** restrict to authorized roles or return the minimum fields required by the UI.

### S4 — Error logging may include operational details

- **Priority:** P3
- **Status:** Potential; inspected business update catch logs the error object server-side.
- **Evidence:** `src/app/api/v1/businesses/route.ts` logs `console.error("Failed to update business:", error)` while returning a generic client error. No direct secret exposure confirmed.
- **Risk:** logs can retain database or request context depending on thrown error and logging platform.
- **Recommendation:** use structured logging with reviewed/redacted fields and access controls.

## Areas not verified

- Deployed HTTPS, reverse proxy headers, CORS policy, security headers beyond `poweredByHeader`, backups, database network policy, dependency advisories, log retention, and production rate limits.
- No secret scan of file contents or live environment was performed.

## Safe next actions

1. Define role permissions before changing authorization.
2. Add auth abuse controls and test lockout/throttle behavior.
3. Confirm intended member-directory visibility.
4. Run dependency/security scans and deployment configuration review in an environment with installed dependencies.
