# Helping Hands Care Centers (HHCC)

A responsive care-management and pickup/drop-off planning website for childcare,
elderly care, and pet care.

Customers can manage family and pet profiles, save and cancel journey requests,
and submit feedback. Administrators have a separate workspace for users,
services, website content, bookings, feedback, and reports.

> This is a project application, not an operating care or transport service.
> Journey requests do not reserve day-care places or dispatch vehicles.
> Payments and booking/cancellation emails are not implemented.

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

## Run locally

1. Clone this repository, or download and extract its ZIP:

   ```sh
   git clone https://github.com/Aakash101Bohra/hhcc-website.git
   cd hhcc-website
   ```

2. Create the local browser configuration. In PowerShell:

   ```powershell
   Copy-Item .\supabase-config.example.js .\supabase-config.js
   ```

3. Edit `supabase-config.js` with your Supabase project URL and **publishable
   browser key**, available in your project's API settings.
   The local configuration is ignored by Git.

   **Never put a database password, secret key, service-role key, SMTP password,
   or personal access token in browser files.**

4. Complete the database setup below before using accounts.
5. Install the **Live Server** VS Code extension by Ritwick Dey, open
   `index.html`, and choose **Open with Live Server**.
6. Open `http://127.0.0.1:5500/index.html`. Use the same hostname and port in
   Supabase's authentication URL settings.

Do not open the site using `file://` for authentication. Node.js is not required.
Internet access is needed for Supabase and the pinned browser SDK.

## Supabase setup

### New Supabase project

1. Create a Supabase project.
2. In **SQL Editor**, run [supabase-setup.sql](supabase-setup.sql) once.
3. Next, run [supabase-admin-setup.sql](supabase-admin-setup.sql) once.
   It also creates the public service/content catalog used by the website,
   so this migration is required even if you are initially testing customers.
4. Enable email/password authentication and keep email confirmation enabled.
5. In **Authentication > URL Configuration**, set:
   - Site URL: `http://127.0.0.1:5500/index.html`
   - Redirect URL: `http://127.0.0.1:5500/index.html`
   - Add your actual HTTPS website URL separately when deploying.
6. Configure `supabase-config.js` as described above.
7. Register through the website, confirm the email, and sign in.

The current initial schema already uses INR. **Do not run the legacy INR update
on a fresh project or after the admin migration.** These setup scripts are
transactional, run-once migrations, not scripts to rerun whenever pulling code.
Existing `hopalong_*` database names are retained intentionally.

### Existing Supabase project

Do not rerun the original schema. If your project still has the old USD pricing,
apply [supabase-inr-update.sql](supabase-inr-update.sql) **before**
`supabase-admin-setup.sql`. If both are already installed, do not rerun them.

Read [SUPABASE_SETUP.txt](SUPABASE_SETUP.txt) for migration details,
authentication troubleshooting, and existing-booking pricing behavior.
Use a separate development Supabase project and fictional records for team tests.

### Create an administrator

1. Register and confirm a normal account.
2. Open [supabase-admin-grant.sql](supabase-admin-grant.sql), replace
   `YOUR_CONFIRMED_EMAIL_HERE` with that account's email, and run it in SQL Editor.
   Do not commit the edited personal email back to this repository.
3. Sign out and sign in again.

Admin status is assigned in the database, never through signup fields or
user-editable metadata. Admins see only management controls; customers see
their own overview, household profiles, and journey requests.

### Deploy account-management actions

The dashboard, reports, catalog editing, feedback review, and booking cancellation
use protected database RPCs. Invitations, name changes, suspension, restoration,
and permanent customer-account deletion also require `hhcc-admin-users`.

The complete dashboard and CLI deployment instructions are in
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

Configure custom SMTP for reliable production authentication and invitation
emails. This does **not** enable booking/cancellation emails; that integration
has not been added.

## Project layout

```text
index.html                         Website shell
styles.css                         Responsive customer/public/admin styles
app.js                             Customer/public pages and account lifecycle
admin.js                           Administrator views and controls
supabase-client.js                 Supabase API wrappers
supabase-config.example.js         Browser configuration template
assets/                            Original animated SVG illustrations
supabase-setup.sql                 Initial database schema and customer RPCs
supabase-inr-update.sql            Legacy installed-project INR migration
supabase-admin-setup.sql           Admin permissions, catalog, and management RPCs
supabase-admin-grant.sql           Confirmed-account admin grant template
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

## Team contributions

- The owner can invite teammates through **Repository Settings > Collaborators**.
  Public visibility alone does not grant push access.
- Clone the repository, create your own ignored local configuration, and work
  on a feature branch. Open a pull request for review before merging to `main`.
- Never upload customer records, database dumps, credentials, or modified
  admin-grant scripts containing personal email addresses.
- Review database migrations with the team before applying them to a shared
  project. Pulling website changes does not automatically migrate Supabase.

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
