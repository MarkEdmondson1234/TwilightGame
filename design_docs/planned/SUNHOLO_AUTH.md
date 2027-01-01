# Sunholo Auth Sign-in, with Logins Grown-ups Make for Children

**Status**: Steps 0 to 3 built. Managed accounts are in production, switched off in every realm there; the `twilight` realm and the bridge are on dev. The game's sign-in is behind `VITE_SUNHOLO_AUTH_URL`, which is unset on the live site. Written 2026-12-23.
**Repos**: this one, and `sunholo-data/auth-server` (called "the auth server" below).

## Summary

1. Sunholo auth can replace the game's logins. Firebase stays underneath for saves and multiplayer.
2. The auth server needed one new feature first: **managed accounts**, meaning a username and
   password with no email, created by a parent or teacher. **Built**; AIPLA can use it too.
3. The game needs one small new service, a **sign-in bridge**, because it is a static site and
   every database rule relies on a Firebase user id.
4. Moving existing players is easy: there are only five accounts.

## What exists today

### The game

- `firebase/authService.ts` is the only file that signs anyone in. About 20 services read the user
  id from it, so the switch stays contained.
- `firestore.rules` and `database.rules.json` use `auth.uid` throughout. Saves are at `users/{uid}`.
- Production accounts (project `twiightgame`, counted 2026-12-23): **2 Google, both the admin
  addresses, and 3 guests**.
- **Email/password sign-in is switched off in that project**, yet the game still shows the email
  and "Create Account" form. It should fail for anyone who tries it (read from the project
  settings, not tested in the live game).
- **Guests can enter the shared world and chat.** The Realtime Database rules ask only for
  `auth != null`, which a guest satisfies. `CLAUDE.md` says the world is accounts-only; it is not.

### The auth server

- Live, with one isolated realm per product: own database, keys and hostname.
- Has: hosted sign-in pages, OIDC with PKCE, Google/GitHub/Microsoft, emailed invites, password
  reset, deactivation with sign-out notices, attempt limits, an operator console, and a client
  library.
- Missing for us:

| Gap                                                                                      | Where                                  |
| ---------------------------------------------------------------------------------------- | -------------------------------------- |
| Accounts need a unique email                                                             | `migrations/0001_better_auth_core.sql` |
| No username sign-in. Better Auth 1.7.28, already installed, includes a `username` plugin | `src/auth.ts`                          |
| No way for one user to manage another. Admin calls are for products and operators        | `src/admin.ts`                         |
| Passwords need 12 characters, for everyone                                               | `src/config.ts`                        |
| Clients need a secret, so a browser-only game cannot connect directly                    | `src/oidc-clients.ts`                  |
| Hosted pages in Danish and English only (fine for us)                                    | `src/messages/`                        |

## What people will see

**Parent or teacher**

1. Gets an invite, sent by an admin from inside the game.
2. Opens "My group" and types a child's nickname.
3. Gets a username and a three-word password, such as `mossy-otter` / `lantern-plum-river-47`, on a
   card to print or copy. The password is shown once.
4. Can later set a new password, pause a login or delete it. A teacher can make several at once.

**Child**

1. Presses "Sign in" in the game, types the username and password, and is back in the village.
2. Forgot it? The page says to ask the grown-up who made the login. No email is involved.

**No login**: "Play as guest" stays. Guests can see the shared world but not add to it or meet the
other players (decision 2).

## Design

```
Game (GitHub Pages) -> Sign-in bridge (Cloud Run) -> twilight.auth.sunholo.com
        ^                      |
        +-- Firebase token ----+     then Firestore and multiplayer work as now
```

### A. Auth server: managed accounts (built)

What was built is described in `docs/design/v0.4.0-managed-accounts.md` in the auth server repo.
The notes below are the original plan. In the end a child belongs to one group, which can have
several adults.

Switched on per realm, so no existing realm changes. Other school products could use it.

- **Data**: `username` on the user; `auth_group`; `auth_group_member` with role `adult` or `child`.
  Any adult in a group can manage its children, so two parents, or a parent and a teacher, both work.
- **Email**: the column is required, so store `<id>@managed.invalid`, which can never receive mail.
  Never release it in tokens or userinfo, never queue mail to it, and refuse it at the email
  sign-in, sign-in link and reset routes.
- **Sign-in**: one "Username or email" field. Expose only `/sign-in/username`, not the plugin's
  `/is-username-available`, which would let anyone test names.
- **Limits**: count failures per username and per IP, as for email. A classmate can lock a child out
  for 15 minutes by guessing wrongly, so setting a new password must also clear the lock. A school
  shares one IP, so check the limit of 50 failures against a whole class.
- **Passwords**: generated from a child-friendly word list, chosen at random, in the realm's
  language. Three words from at least 256, plus two digits, give 1.5 billion combinations, adequate
  with the limits.
- **Children cannot** link Google, add passkeys or two-factor, manage others, or delete themselves.
- **Hosted "My group" page**: create, print card, new password, pause, delete.
- **Every change checks** that the caller is an adult in that child's group, and is logged.
- **New password or pause** ends the child's sessions at once.
- **New signed `user-deleted` hook**, so a product can erase its own data. None exists today.

### B. Realm `twilight`

Adults use Google or an emailed invite. Google auto-sign-up stays off, so only invited adults get
in. Clients: `twilight-web` and `ops-console`. The bridge sends this realm's mail. (The operator
console has no mail route, so it cannot, and the `ops` and `ailang` realms send none today.)

### C. Sign-in bridge

**Built**; see `docs/design/v0.5.0-firebase-bridge.md` in the auth server repo, which replaces this
section where they differ. It runs beside the auth server and has rights in the game's Firebase
project. Dev uses a separate project, `twilightgame-dev`, so tests never touch real players.

| Route                | Job                                                                    |
| -------------------- | ---------------------------------------------------------------------- |
| `GET /login`         | Starts the OIDC flow with `prompt=login`                               |
| `GET /callback`      | Checks the result, then returns to the game with a one-time ticket     |
| `POST /token`        | Swaps the ticket for a Firebase custom token                           |
| `POST /invites`      | Lets a game admin invite a parent or teacher; checks the `admin` claim |
| `POST /logout-hook`  | On a pause or deletion, revokes the Firebase session                   |
| `POST /deleted-hook` | Deletes that player's saves and shared records                         |

- **User id**: the realm's `sub`, except where `authLinks/{sub}` points to an older Firebase id.
- **`prompt=login` matters.** The auth server remembers a browser for 30 days. Without it, the next
  child on a shared iPad would be signed in as the previous one.
- **Ticket**: single use, lasts about a minute, and tied to a secret the game made before leaving,
  so a copied link is useless. Return addresses come from a fixed list.
- **Full-page redirect, not a pop-up**, which is unreliable on iPads. Save before leaving.
- **Claims**: `world` (may add to the shared world) and `admin`.
- **A paused child** can keep playing online for up to an hour, until the Firebase token expires.

### D. The game

- Add `signInWithSunholo()` to `authService.ts`, using `signInWithCustomToken`. Its listeners,
  sync and sign-out clean-up stay as they are.
- Replace the form in `HelpBrowser.tsx` with "Sign in" and "Play as guest", moved to a new file.
- Put it behind `VITE_SUNHOLO_AUTH_URL`; when unset, the game behaves as now, so forks still work.
- Replace the hard-coded admin emails in `firestore.rules` and `adminUtils.ts` with the `admin` claim.
- Require the `world` claim to **write** anything shared: chat, gifts, battles, farm plots, placed
  items, pictures, gossip and presence. Reading stays open to guests. Do it in both rules files and
  hide the controls. A guest therefore sees others but is not seen.
- Add an admin screen for inviting a parent or teacher.
- Send no username or nickname to Sentry; keep the existing uid-only rule.
- Update `public/docs/CLOUD_SAVES.md` and `CLAUDE.md`.
- Tests: ticket handling, a second child on the same device, guests refused by the rules, and
  sign-in returning to the correct save.

## Moving existing players

- **The two Google accounts**: write their `authLinks` entries by hand. Saves stay in place.
- **Guests**: when a guest signs in to a login that has never been used, the bridge links it to the
  guest's existing id, so the game they started carries over.
- **Afterwards**: turn off Google sign-in in Firebase, and leave guests on.

## Order of work

| Step                                                                  | Where       | Finished when                                                                                                                         |
| --------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 0. Hide the email form, which cannot work                             | Game        | Checked on the live site                                                                                                              |
| 1. Managed accounts and "My group"                                    | Auth server | **Done**, in production 2026-12-23, switched off                                                                                      |
| 2. `twilight` realm on dev, and the bridge                            | Both        | **Done** on dev 2026-12-23, checked live                                                                                              |
| 3. Game sign-in behind the flag                                       | Game        | **Built**; `scripts/account-check.mjs` passes in headless Chrome, two children sharing a device included. Still to try on a real iPad |
| 4. Production realm, link the two accounts, flag on, guests read-only | Both        | Both owners see their old saves; a guest's write is refused                                                                           |
| 5. Remove old sign-in code and Firebase Google sign-in                | Game        | No old route works                                                                                                                    |

## Decisions (2026-12-23)

1. **Parents and teachers join by invite only**, and admins send the invites from inside the game.
2. **Guests can see the shared world but not add to it.** Today they can add to it: the rules only ask
   for `auth != null`. Change this when children's logins go live, not before, because recent players
   are guests. Since January 2027 they do not see other players or chat either.
3. **Everyone shares one world for now**, and since January 2027 an admin chooses which groups do.
   Invited groups share from the start; any other waits. A world per group comes later; the realm already tells the
   game which group a player is in. Do it before opening sign-up to people you don't know.
4. **The bridge lives in the auth server repo.**

## Children's data

- Store a nickname, username and password hash. Ask adults not to use full names.
- Below the national age of digital consent, a parent must agree where consent is the legal basis.
  Sources point to 15 in Denmark, though one older guide says 13; check the Act itself. A teacher
  creating a login may not amount to parental consent, so get advice before any school uses this.
- Needed before inviting other families: a short privacy page, and deletion that works end to end.

## Rejected

- **Firebase's own OIDC connection, with no bridge**: needs an Identity Platform upgrade, and gives
  no way to end sessions, delete data or join guests to new logins.
- **Fake emails in Firebase** (`otter@kids.example`): quick, but builds a second login system.
- **Replacing Firebase entirely**: would mean rebuilding saves and multiplayer.
