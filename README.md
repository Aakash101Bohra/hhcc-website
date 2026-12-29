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

4. Connect to the team's existing shared Supabase project as described below.
   Do not create another project or rerun database setup.
5. Install the **Live Server** VS Code extension by Ritwick Dey, open
   `index.html`, and choose **Open with Live Server**.
6. Open `http://127.0.0.1:5500/index.html`. Use the same hostname and port in
   Supabase's authentication URL settings.

Do not open the site using `file://` for authentication. Node.js is not required.
Internet access is needed for Supabase and the pinned browser SDK.

## Connect to the shared Supabase project

The team uses **one existing Supabase project**, not a separate database for
each teammate. The repository contains the website and backend function source,
not a database export.

1. Get the existing project's URL and publishable browser key from the project
   owner. Do not use a secret or service-role key.
2. Copy `supabase-config.example.js` to `supabase-config.js` and fill in those
   same shared-project values.
3. Start Live Server and register/sign in through the website. Confirm your
   email if creating an account.
4. Use fictional test records. Everyone connects to the same backend, so
   changing shared services, website content, or records affects that project.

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

### Authentication settings: project owner only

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

## Team contributions

- The owner can invite teammates through **Repository Settings > Collaborators**.
  Public visibility alone does not grant push access.
- Clone the repository, create your own ignored local configuration, and work
  on a feature branch. Open a pull request for review before merging to `main`.
- Never upload customer records, database dumps, credentials, or the owner's
  local setup/grant SQL files.
- Everyone uses the same Supabase project. Coordinate any database or hosted
  function changes with the project owner; do not rerun initial setup.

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
