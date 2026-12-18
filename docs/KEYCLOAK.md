# Local RMS access

Each API deployment and restaurant database shares one subscription. Plans currently describe billing only. For separate restaurants use separate deployments, databases, realms and license files.

## Development setup

1. Set ADMIN_EMAIL and ADMIN_PASSWORD in .env before the first realm import. Use a unique local password. Seed the RMS owner with that email. Set JWT_SECRET to a random secret of at least 32 characters. Generate it with `node -p "require('crypto').randomBytes(48).toString('hex')"`.
2. Create .keycloak.env containing KC_BOOTSTRAP_ADMIN_PASSWORD with a different random password. Both environment files must stay private.
3. Run `docker compose up -d`. The loopback-only development server imports qenenia-rms and the rms-web public PKCE client on first start. The local owner signs in using the initial ADMIN_EMAIL and ADMIN_PASSWORD. Editing .env later does not rotate credentials in the persistent realm.
4. Run the API and web dev servers. Open http://localhost:3000/login. The configured web origin and registered callback must match exactly.
5. At http://127.0.0.1:8180/admin/ sign in to the master realm as rms-admin using the password from .keycloak.env. Select qenenia-rms. Create each employee in Keycloak and RMS Staff with the same email. Confirm ownership before marking email verified. Disable registration and restrict email changes to trusted administrators. RMS assigns roles and checks active staff status. Disable departing staff in RMS as well as Keycloak.
6. To enroll on a shared terminal, sign in through Keycloak as the waiter and set a six-digit PIN within five minutes. Old terminal enrollments need to be replaced. PIN access lasts up to 12 hours. RMS logout clears the local session. Each browser login asks Keycloak for credentials. Use the Keycloak account page to close SSO sessions.

## Server operator commands

Run these in the API directory. Replace the sample date with the agreed renewal date. The date is exclusive at 00:00 UTC.

```sh
npm run subscription -- status
npm run subscription -- activate 2027-01-17 Professional Monthly
npm run subscription -- suspend
npm run subscription -- resume
```

Use activate again with a future date to renew. Plans are Starter, Professional or Enterprise. Cycles are Monthly or Annual. No automatic charges occur. Set RMS_BILLING_CONTACT to display renewal instructions. Missing activation, suspension and expiry block protected restaurant operations. Signed-in users can still read their subscription. Protect .rms-subscription.json with server filesystem permissions and persistent storage. Set RMS_LICENSE_FILE for an alternate path shared by the operator command and API.

## Deployment

The supplied Compose stack is for local development. For production provide a maintained Keycloak deployment with HTTPS, persistent storage and verified email administration. Set KEYCLOAK_ISSUER, KEYCLOAK_CLIENT_ID and RMS_WEB_ORIGIN. Register the exact web origin and its /login redirect with S256 PKCE. Use a separate unpredictable JWT_SECRET. RMS issues its own time-limited session after verifying the Keycloak ID token. Keycloak session revocation alone does not revoke an existing RMS token.

