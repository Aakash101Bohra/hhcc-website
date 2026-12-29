# Helping Hands Care Centers (HHCC)

A responsive care-management and pickup/drop-off planning website for childcare,
elderly care, and pet care.

Customers can manage family and pet profiles, save and cancel journey requests,
and submit feedback. Administrators have a separate workspace for users,
services, website content, bookings, feedback, and reports.

## Team quick start

**Fork -> clone your fork -> add local config -> start Live Server -> create a
branch -> edit and test -> commit and push -> open a pull request.**

- Original repository: https://github.com/Aakash101Bohra/hhcc-website
- Everyone uses the **same existing Supabase project**.
- No Node.js installation, `npm install`, SQL setup, or new Supabase project.
- No Supabase dashboard login is needed to run the frontend. Ask the owner for
  the **project URL and publishable browser key**, not an account password.
- Your local site: `http://127.0.0.1:5500/index.html`.
- Forks and local files do not update automatically when the original changes.

The steps below use **GitHub Desktop**, so terminal Git commands are optional.

## Technology

| Area | Technology |
| --- | --- |
| Frontend | HTML5, CSS, vanilla JavaScript; no React or build step |
| Illustrations | Original local SVG artwork with brief, reduced-motion-aware animation |
| Browser API client | Official Supabase JavaScript SDK, pinned to 2.121.0 |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth: email/password, email confirmation, persistent sessions |
| Database APIs | PostgreSQL functions exposed through Supabase RPC/PostgREST |
| Access control | Row Level Security, owner checks, and server-verified admin roles |
| Account administration | TypeScript/Deno Supabase Edge Function |
| Local development | Any static HTTP server, such as VS Code Live Server |

There is **no custom Node.js/Express backend** and no frontend package installation.
Supabase provides the hosted backend and APIs.

## 1. Install these once

1. [Visual Studio Code](https://code.visualstudio.com/).
2. [GitHub Desktop](https://desktop.github.com/) and sign in to your own GitHub account.
3. In VS Code, press `Ctrl+Shift+X`, search **Live Server**, and install the
   extension by **Ritwick Dey** (`ritwickdey.LiveServer`).

## 2. Fork and download your own copy

1. Open https://github.com/Aakash101Bohra/hhcc-website.
2. Click **Fork > Create a new fork** and create it under your GitHub account.
   You now have `YOUR_USERNAME/hhcc-website`.
3. In GitHub Desktop, choose **File > Clone repository > URL**.
4. Paste `https://github.com/YOUR_USERNAME/hhcc-website.git`, choose a local
   folder, and click **Clone**. Replace `YOUR_USERNAME` with your actual username.
5. If asked how you will use the fork, choose contributing to the parent project.
6. Choose **Repository > Open in Visual Studio Code**.
   If VS Code is not listed, set it as the external editor in GitHub Desktop's
   **File > Options > Integrations**.

Use a clone, not a downloaded ZIP, if you want to commit, push, and sync changes.
Forking a public repository does not require collaborator access to the original.

## 3. Connect to our existing Supabase project

1. Ask the project owner privately for the existing **project URL** and
   **publishable browser key**.
2. In VS Code's Explorer, duplicate `supabase-config.example.js` and rename the
   copy to `supabase-config.js`. Or open a PowerShell terminal in the project
   folder and run:

   ```powershell
   Copy-Item .\supabase-config.example.js .\supabase-config.js
   ```

3. Open `supabase-config.js` and replace only the two placeholder values:

   ```js
   "use strict";
   window.HOPALONG_SUPABASE = Object.freeze({
     url: "https://YOUR_PROJECT_REF.supabase.co",
     publishableKey: "YOUR_SUPABASE_PUBLISHABLE_KEY"
   });
   ```

4. Save the file. Keep the example file as a template. Your real local config
   is ignored by Git and should not appear among files to commit.

**Do not put a Supabase dashboard email/password, database password, secret key,
service-role key, SMTP password, or personal access token in this repository.**
The project URL and publishable key are browser configuration, not the owner's
dashboard login. For dashboard maintenance, ask for an individual invitation
to the existing Supabase organization/project instead of sharing passwords.

## 4. Run the website

1. In VS Code, right-click `index.html` and choose **Open with Live Server**,
   or click **Go Live** in the status bar.
2. Open `http://127.0.0.1:5500/index.html`.
3. Create your own account through the website, confirm your email, and sign in.
   Website accounts are different from Supabase dashboard accounts.
4. Live Server refreshes the page when you save files with `Ctrl+S`; refresh
   manually if needed. Create a branch in step 5 before making your changes.
5. Test using fictional family/pet profiles and bookings. Check mobile layouts
   through your browser's developer tools as well as desktop.

Keep the same hostname and port. If 5500 is already occupied, stop your other
Live Server instance; otherwise ask the owner to approve your different URL in
Supabase Auth redirects and the admin function's allowed origins.

`127.0.0.1` means **your own computer**. A teammate opening that same address
sees their own files, not yours. Do not double-click the HTML file to sign in;
use Live Server, not `file://`. Internet is needed for Supabase and its SDK.

### Which files should I change?

| Change | File |
| --- | --- |
| Colors, spacing, responsive layout, hover effects | `styles.css` |
| Public/customer pages, forms, navigation | `app.js` |
| Administrator pages | `admin.js` |
| Page shell and loaded scripts | `index.html` |
| Illustrations | `assets/` |
| Supabase API wrappers | `supabase-client.js` |

Coordinate API, database, and hosted function changes with the project owner.

## Shared backend rules

The team uses **one existing Supabase project**, not a separate database for
each teammate. The repository contains the website and backend function source,
not a database export.

Use fictional test records. Changing shared services, website content, or
records affects the existing project, even when your frontend runs locally.

**No SQL execution is required when cloning or pulling this repository.**
The setup SQL has already been used to configure the database; it is retained
locally by the project owner and intentionally excluded from this repository.
Removing a local SQL file does not remove database tables or functions, and the
browser does not load SQL files at runtime.

The existing backend uses `hopalong_*` tables/functions for household profiles,
journey requests, feedback, notifications, service/content settings, admin roles,
and audit records. PostgreSQL enforces prices and scheduling checks, while RLS
and protected RPCs enforce access. Sharing a project does not remove customer
account isolation.

Do not reset the shared database, rerun setup, or change schemas without
coordinating with the project owner. Pulling website changes does not apply
database changes automatically.

See [SUPABASE_SETUP.txt](SUPABASE_SETUP.txt) for shared-project connection,
pricing behavior, and troubleshooting.

<details>
<summary>Project owner only: Auth settings, administrator access, and hosted function maintenance</summary>

### Authentication settings

Teammates do not need to reconfigure Auth just to run the frontend. The owner
maintains email/password signup, email confirmation, and the allowed URLs:

- Local Site URL/Redirect URL: `http://127.0.0.1:5500/index.html`
- Add other approved local URLs if teammates use a different hostname or port.
- Add the actual HTTPS website URL separately when deploying.
- Configure custom SMTP for reliable production authentication/invitation emails.

### Administrator access

Register and confirm a normal account, then ask the project owner to grant
administrator access through trusted SQL in the existing project. Sign out and
sign in again afterward. No shared/default administrator password is provided.

Admin status is assigned in the database, never through signup fields or
user-editable metadata. Admins see only management controls; customers see
their own overview, household profiles, and journey requests.

### Shared account-management function: project owner only

The dashboard, reports, catalog editing, feedback review, and booking cancellation
use protected database RPCs. Invitations, name changes, suspension, restoration,
and permanent customer-account deletion also require `hhcc-admin-users`.

Teammates use the existing hosted function; **do not deploy it merely to run a
local copy of the website**. The project owner handles initial deployment, if
still needed, and coordinated server-code updates.

The dashboard and CLI maintenance instructions are in
[ADMIN_SETUP.txt](ADMIN_SETUP.txt). With the Supabase CLI already installed:

```sh
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy hhcc-admin-users --no-verify-jwt
```

In the hosted function's secrets, set `ALLOWED_ORIGINS` to the exact permitted
website origins, separated by commas and without trailing slashes:

```text
http://127.0.0.1:5500,http://localhost:5500,https://your-site.example
```

Supabase provides the function's server-side Supabase environment variables.
Do not copy those secrets into the frontend. The legacy gateway JWT check is
disabled specifically because the handler validates the access token with
Supabase Auth and then verifies the database admin assignment on every request.

Authentication/invitation emails do **not** enable booking/cancellation emails;
that integration has not been added.

</details>

## 5. Make a change on your own branch

1. In GitHub Desktop, select your fork and switch **Current Branch** to `main`.
2. Follow the sync instructions below before starting a new task.
3. Choose **Current Branch > New Branch**.
4. Name it for your task, for example `improve-support-page`, and create it
   from `main`. Work on this branch, not directly on `main`.
5. Open VS Code, edit, save, and test with Live Server.

## 6. Commit, push, and open a pull request

1. Return to GitHub Desktop's **Changes** tab.
2. Review the diff and select only the files you intended to change.
   Do not include local configuration, passwords, customer records, or SQL setup.
3. Write a short summary, such as `Improve support page layout`.
4. Click **Commit to improve-support-page** (using your branch's actual name).
5. Click **Publish branch**, or **Push origin** if it was already published.
   This uploads your commits to **your fork**, not the original repository.
6. Click **Create Pull Request** to open GitHub. If that option is not shown,
   open your fork on GitHub, select your feature branch, and choose
   **Contribute > Open pull request**.
7. Check the pull request targets:
   - **Base repository:** `Aakash101Bohra/hhcc-website`
   - **Base branch:** `main`
   - **Head repository:** `YOUR_USERNAME/hhcc-website`
   - **Compare branch:** your feature branch
   - Use **compare across forks** if GitHub does not show both repositories.
8. Add a title, describe what changed and how you tested it, and include a
   screenshot for visual changes. Click **Create pull request**.

For review fixes, edit on the **same branch**, then commit and push again.
The existing pull request updates automatically; do not create another one.
If GitHub reports conflicts, coordinate with the owner rather than force-pushing.

## 7. Owner: review, merge, and run teammates' changes

1. Open **Pull requests** in the original repository and select the request.
2. Review **Files changed**. To test before merging, clone the contributor's
   fork into a separate folder using step 2. In GitHub Desktop, select their
   feature branch under **Current Branch**, add your ignored local config,
   and run Live Server from that folder.
3. Request corrections if needed. When ready, choose **Merge pull request >
   Confirm merge**.
4. In your local clone of the **original repository**, switch to `main`.
5. Click **Fetch origin**, then **Pull origin** if updates are available.
6. Open that clone in VS Code, run Live Server, and refresh.

**For the owner's original standalone folder:** it is not a Git checkout.
Clone the original repository into a new folder once, copy your working
`supabase-config.js` into the clone, and run Live Server from the clone.
Keep the old folder and its local SQL copies. Future pulls update the clone,
not the old standalone folder.

Merging a pull request does not automatically update anyone's local files or
deploy a shared website. Shared Supabase data changes can affect other users
as soon as they are saved; frontend file changes require syncing/pulling.

## 8. Keep your fork up to date

After changes are merged:

1. Finish/commit your current work first.
2. On GitHub, open **your fork**, select `main`, and choose **Sync fork >
   Update branch**.
3. In GitHub Desktop, select your fork and switch to `main`.
4. Click **Fetch origin**, then **Pull origin** if available.
5. Create a fresh feature branch from the updated `main` for your next task.

This keeps both your online fork and your local clone current. Syncing only
one of them does not update the other.

<details>
<summary>Project layout and optional server-side tests</summary>

## Project layout

```text
index.html                         Website shell
styles.css                         Responsive customer/public/admin styles
app.js                             Customer/public pages and account lifecycle
admin.js                           Administrator views and controls
supabase-client.js                 Supabase API wrappers
supabase-config.example.js         Browser configuration template
assets/                            Original animated SVG illustrations
SUPABASE_SETUP.txt                  Shared backend connection and behavior
ADMIN_SETUP.txt                     Admin access and function maintenance
supabase/config.toml               Edge Function configuration
supabase/functions/hhcc-admin-users/
  index.ts                         Server-side account administration
  index_test.ts                    Isolated Deno tests
```

## Testing

Use fictional data and at least two customer accounts to check that each sees
only its own records. Check family/pet management, booking creation/editing/
cancellation, overlapping-time rejection, feedback, sign-out, and session
restoration. Use a separate admin account to verify the management-only view.

The existing Edge Function tests mock network requests and do not change live
Supabase accounts. With Deno installed, run from the project root:

```powershell
deno test --no-config --no-lock --allow-env .\supabase\functions\hhcc-admin-users\index_test.ts
```

Deno is optional for local frontend work; it is not required to open the website.

</details>

## Troubleshooting

- **Account services unavailable:** check that `supabase-config.js` exists,
  has the exact filename, and contains both shared-project values.
- **Changes do not show:** save the file, check that Live Server serves the
  correct clone/folder, pull the latest branch, and refresh (`Ctrl+Shift+R`).
- **Wrong branch:** check **Current Branch** in GitHub Desktop before editing.
- **Email not confirmed / wrong redirect:** confirm the signup email and ask
  the owner to check the allowed Auth URLs. Do not reset the shared database.
- **Push denied:** push to your own fork, not the original repository.
  Direct pushes to the original require an invitation under **Settings >
  Collaborators**; fork-based pull requests do not.
- **Supabase dashboard access:** request an invitation using your own Supabase
  account. Never put dashboard login details in GitHub or browser code.

## Deployment and current limits

This repository hosts source code; creating it does not deploy the website.
The frontend can be served by a static HTTPS host. Supply `supabase-config.js`
during deployment, update Auth URLs, and update the Edge Function origin list.
Only the project URL and publishable browser key belong in that public file.

Online payments/refunds, booking-event emails, live chat/phone support,
real center availability, day-care reservations, and transport dispatch are
not connected. Stock images are not used; the artwork does not depict actual
HHCC centers or customers. Complete privacy and operational readiness work
before collecting real family, child, or location data.
