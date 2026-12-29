# Run the HHCC website locally

This project uses plain HTML, CSS, JavaScript, and a hosted Supabase backend.
It does not require Node.js or `npm install`.

## Fast setup script

From PowerShell in the project folder, run:

```powershell
.\setup-local.ps1
```

The script:

- Creates `supabase-config.js`
- Adds the shared project URL and publishable browser key
- Checks the Supabase configuration
- Installs the Live Server extension if VS Code can find it
- Opens the project in VS Code

After the script finishes, right-click `index.html` in VS Code and choose
**Open with Live Server**, then visit `http://127.0.0.1:5500/index.html`.

## 1. Set up the Supabase configuration

Copy the example configuration:

```powershell
Copy-Item .\supabase-config.example.js .\supabase-config.js
```

Open `supabase-config.js` and replace the placeholder values with:

- Project URL: `https://zairdptgykgcmdodfmsd.supabase.co`
- Publishable browser key: `sb_publishable_ucb70KtAqn6TLmcW42RhMg_cvZBJfmE`

In plain JavaScript, the values should look like this:

```javascript
"use strict";

window.HOPALONG_SUPABASE = Object.freeze({
  url: "https://zairdptgykgcmdodfmsd.supabase.co",
  publishableKey: "sb_publishable_ucb70KtAqn6TLmcW42RhMg_cvZBJfmE"
});
```

The project URL and publishable key are browser-safe configuration values.
Do not add a dashboard password, database password, service-role key, or other
secret to this file.

`supabase-config.js` is ignored by Git.

## 1A. Ask GitHub Copilot to set up the project

Open GitHub Copilot Chat in VS Code and send this plain-English request:

```text
Create supabase-config.js from supabase-config.example.js, set the project URL
to https://zairdptgykgcmdodfmsd.supabase.co and set the publishable browser
key to sb_publishable_ucb70KtAqn6TLmcW42RhMg_cvZBJfmE. Do not add any secret
keys or passwords.
```

Copilot can also run this PowerShell command for you:

```powershell
Copy-Item .\supabase-config.example.js .\supabase-config.js
```

## 2. Start Live Server

Install the VS Code extension named **Live Server** by Ritwick Dey
(`ritwickdey.LiveServer`) if it is not already installed.

Then:

1. Open the project in VS Code.
2. Right-click `index.html`.
3. Select **Open with Live Server**.
4. Open `http://127.0.0.1:5500/index.html`.

Use Live Server rather than opening the HTML file directly. The website needs
HTTP hosting and internet access for the Supabase SDK and API.

To ask GitHub Copilot to help with this, send:

```text
Open this project in Live Server and tell me the local address to visit.
Right-click index.html and open it with Live Server.
```

## 3. Create an account

1. On the website, create a normal customer account.
2. Confirm the account using the signup email.
3. Sign in again.

Use fictional profiles and bookings for testing. The local frontend uses the
team's existing shared Supabase project, so changes to shared records affect
that project.

## Repeating local setup

To start the site later:

1. Open the project in VS Code.
2. Click **Go Live**, or right-click `index.html` and choose
   **Open with Live Server**.
3. Visit `http://127.0.0.1:5500/index.html`.

Do not rerun database setup SQL or deploy the Supabase function just to run the
website.
