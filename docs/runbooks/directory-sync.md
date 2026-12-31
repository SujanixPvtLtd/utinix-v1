# Directory sync

Every few minutes the API reads the Keycloak groups of everyone who is signed in, and ends the
sessions of anyone disabled or gone (#83, ADR 0011 decision 9). Owner: Keystone (Rajesh).

## Turn it on

1. Check that every directory group has its full path. This must return no rows:

   ```sql
   SELECT name, external_id FROM identity.user_group
   WHERE source = 'idp' AND NOT starts_with(external_id, '/');
   ```

   A group below another one needs its whole path (`/north/billing`), which this does not check.
2. In Keycloak, make a client only for the sync: client authentication on, **Service accounts
   roles** on, every other flow off. Give its service account the `realm-management` role
   `view-users` and nothing else. Add `kc-admin-api` to its default client scopes.
3. On each LDAP provider, keep **Import Users** on, and set the cache policy to `MAX_LIFESPAN` with a
   lifetime no longer than the interval. By default Keycloak keeps a user cached with no end, and
   the sync would not see a removal in LDAP.
4. Set these for the API and restart it:

   | Setting | Value |
   |---|---|
   | `UTINIX_DIRECTORY_SYNC` | `on` |
   | `UTINIX_DIRECTORY_CLIENT_ID` | the client from step 2 |
   | `UTINIX_DIRECTORY_CLIENT_SECRET_FILE` | a file with its secret, mode 600 |
   | `UTINIX_DIRECTORY_SYNC_MINUTES` | minutes between runs (5) |
   | `UTINIX_DIRECTORY_SUBJECT_ATTRIBUTE` | only if the user attribute is not named like `UTINIX_OIDC_SUBJECT_CLAIM` |
   | `UTINIX_DIRECTORY_LDAP` | `off` only when no one comes from LDAP |

5. The log shows `keystone.directory_sync.started`, then `keystone.directory_sync.completed`.

**Turn it off:** set `UTINIX_DIRECTORY_SYNC=off` and restart. Groups then change only at sign-in.

## What the log says

The log has counts, never names (I-1). `keystone.directory_sync.people` gives one count
(`utinix.items`) for each `utinix.outcome`: `synced`, `signed_out`, `unclear` or `held`.

| Event | What it means | What to do |
|---|---|---|
| `…incomplete` with `relay.directory.failed` | Keycloak or LDAP could not be read. Nobody is signed out because of it, but removals wait | Look at `error.type` below. The next run tries again |
| `…incomplete` with outcome `held` | More than three people, and more than a fifth of those read, look disabled or gone. **None of them was signed out** | See "Held" below, today: real leavers stay in until their session ends (up to 8 h) |
| `…incomplete` with only `…person_failed` | A database write failed for someone | Check Postgres. The next run tries again |
| `…failed` | The run could not start, for example with the database down | Check Postgres |
| outcome `unclear` | Someone's Keycloak record is a duplicate or not an exact match. They keep what they have | Find two users with one employee id, and fix the record |

| `error.type` | Look at |
|---|---|
| `token_refused` | the client id and secret |
| `status` with 403 | the `view-users` role and the `kc-admin-api` scope |
| `status` with 500 | LDAP: Keycloak cannot reach it |
| `no_users_visible` | the `view-users` role, and the attribute's name |
| `no_ldap_users_visible` | LDAP is down or no LDAP user is among Keycloak's first 100. With no LDAP at all, set `UTINIX_DIRECTORY_LDAP=off` |
| `ConnectError`, `ReadTimeout` | whether Keycloak is up |

## Held

1. Find out whether they really left. List who is signed in, and look some of them up in Keycloak:

   ```sql
   SELECT identity.live_subjects('<org id>');
   ```

2. **They are still there and enabled:** a setting is wrong, such as another realm or a changed
   attribute. Fix it. Nobody was signed out, so there is nothing to undo.
3. **They really left**, such as a closed branch: end each one's sessions by hand.

   ```sql
   SELECT identity.end_user_sessions('<org id>', '<employee id>');
   ```

   It returns how many sessions ended. They cannot sign in again while Keycloak has them disabled.
   Someone signed out by mistake only has to sign in again.
4. Check that the next run logs `keystone.directory_sync.completed`.

Run both as a login in `utinix_api`. They need no other rights, and the API cannot read the
session table itself.
