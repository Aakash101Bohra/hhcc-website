"use strict";

const adminSections = ["overview", "users", "services", "content", "bookings", "feedback", "reports"];
let adminRequest = 0;
let adminState = { section: "overview", page: 0, query: "", data: null, loading: false, error: "", warning: "" };

function resetAdminState() {
  adminRequest++;
  adminState = { section: "overview", page: 0, query: "", data: null, loading: false, error: "", warning: "" };
}

async function loadAdmin() {
  if (!isAdmin || !cloudUser) return;
  const request = ++adminRequest;
  const epoch = accountEpoch;
  const { section, query, page } = adminState;
  adminState.loading = true;
  adminState.error = "";
  render();
  try {
    if (await HopAlongCloud.isAdmin() !== true) {
      if (epoch === accountEpoch && request === adminRequest) {
        await activateAccount(cloudUser);
      }
      return;
    }
    let data;
    if (["services", "content"].includes(section)) {
      await loadCatalog();
      data = {};
    } else data = await HopAlongCloud.adminDashboard(section, query, page);
    if (!data || (["users", "bookings", "feedback"].includes(section) && (!Array.isArray(data.rows) || !Number.isInteger(data.total) || data.total < 0)) ||
      (["overview", "reports"].includes(section) && (!data.summary || !Array.isArray(data.usage) || !Array.isArray(data.audit)))) {
      throw new Error("Administration returned an invalid response.");
    }
    if (epoch !== accountEpoch || request !== adminRequest) return;
    adminState.data = data;
  } catch (error) {
    console.error("Could not load administration:", error);
    if (epoch === accountEpoch && request === adminRequest) { adminState.error = error.message; adminState.data = null; }
  } finally {
    if (epoch === accountEpoch && request === adminRequest) { adminState.loading = false; render(); }
  }
}

async function adminChange(operation, message) {
  const result = await operation();
  adminState.warning = result?.warning || "";
  try {
    await loadCatalog();
    await loadAdmin();
    toast(adminState.warning || (adminState.error ? "Your change was saved, but the admin view could not be refreshed. Do not submit it again." : message));
  } catch (error) {
    console.error("Admin change saved but refresh failed:", error);
    adminState.error = `Your change was saved, but updated records could not be loaded. ${error.message}`;
    adminState.data = null;
    toast("Your change was saved. Refresh the admin view before making more changes.");
    render();
  }
  return true;
}

function adminDate(value) {
  return value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "Not yet";
}

function renderAdmin() {
  if (adminRoleLoading) return '<div class="dashboard"><p role="status">Checking account access...</p></div>';
  if (adminRoleError) return `<div class="dashboard">${heading("Administrator access", "Your access could not be verified.")}<div class="notice warning" role="alert">${escapeHTML(adminRoleError)}</div>${actionButton("Check access again", "retry-admin-access")}</div>`;
  if (!isAdmin) return `<div class="dashboard">${heading("Administrator access required.", "This area is only available to accounts explicitly approved by the project owner.")}<section class="panel">${empty("Your account is a customer account.", "You cannot choose an administrator role during registration. Contact the project owner to request staff access.", '<a href="#overview" class="btn secondary">Return to my account</a>')}</section></div>`;
  if (!adminState.data && !adminState.loading && !adminState.error) queueMicrotask(loadAdmin);
  let content = '<p role="status">Loading administration...</p>';
  if (adminState.error) content = `<div class="notice warning" role="alert">${escapeHTML(adminState.error)}</div>${actionButton("Refresh administration", "admin-refresh")}`;
  else if (adminState.data) {
    const renderers = { overview: renderAdminOverview, reports: renderAdminReports, users: renderAdminUsers, services: renderAdminServices, content: renderAdminContent, bookings: renderAdminBookings, feedback: renderAdminFeedback };
    content = renderers[adminState.section]();
  }
  return `<div class="dashboard admin-dashboard">${heading("Your Helping Hands control center.", `Signed in as ${escapeHTML(state.profile.email)}. Administrator access is checked by the server.`, actionButton("Refresh", "admin-refresh", "", "secondary"))}${adminState.warning ? `<div class="notice warning" role="alert">${escapeHTML(adminState.warning)}</div>` : ""}${content}</div>`;
}

function renderAdminOverview() {
  const { summary, audit } = adminState.data;
  return `<div class="stats">${stat("Registered accounts", summary.users, "users")}${stat("Saved journey requests", summary.scheduled, "calendar")}${stat("Household profiles", summary.members, "heart")}${stat("Unreviewed feedback", summary.feedback, "support")}</div><div class="dashboard-columns"><section class="panel"><div class="panel-head"><h2>Administrator profile</h2>${badge("Administrator", "green")}</div><h3>${escapeHTML(state.profile.name)}</h3><p class="form-hint">${escapeHTML(state.profile.email)}</p><p class="form-hint">This is your normal Supabase account with an explicitly assigned administrator role. Admin assignments are managed in the Supabase SQL Editor.</p>${actionButton("Manage accounts", "admin-section", "users", "secondary")}</section><section class="panel"><h2 class="admin-panel-title">Recent administration activity</h2>${audit.length ? audit.map(entry => `<div class="activity"><span class="activity-dot"></span><div><p>${escapeHTML(entry.action)}</p><small>${escapeHTML(entry.target)}<br>${escapeHTML(adminDate(entry.created_at))}</small></div></div>`).join("") : '<p class="form-hint">No administration changes recorded yet.</p>'}</section></div>`;
}

function renderAdminReports() {
  const { summary, usage } = adminState.data;
  return `<div class="stats">${stat("Accounts active in 30 days", summary.activeUsers, "users")}${stat("New accounts in 30 days", summary.newUsers, "plus")}${stat("Total journey requests", summary.bookings, "calendar")}${stat("Average feedback rating", summary.rating ?? "No ratings", "heart")}</div><section class="panel"><div class="panel-head"><h2>Service usage</h2>${actionButton("Download CSV", "admin-export", "", "secondary small")}</div><p class="form-hint">Activity is based on sign-ins. Booked values exclude cancelled requests and are not payment revenue. No payments are processed by this website.</p><div class="admin-usage">${usage.map(row => `<article><h3>${escapeHTML(row.name)}</h3><p><strong>${row.total}</strong> requests</p><progress value="${row.total}" max="${Math.max(1, ...usage.map(item => item.total))}" aria-label="${escapeHTML(row.name)} request count"></progress><p class="form-hint">${row.scheduled} saved &middot; ${row.cancelled} cancelled<br>Booked value: ${money(row.bookedValue)}</p></article>`).join("")}</div></section>`;
}

function adminSearch(label) {
  return `<form id="admin-search-form" class="admin-search"><div class="field"><label for="admin-search">${label}</label><input id="admin-search" name="query" type="search" maxlength="120" value="${escapeHTML(adminState.query)}"></div><button class="btn secondary" type="submit">Search</button></form>`;
}

function adminPagination() {
  const { total } = adminState.data;
  return `<div class="admin-pagination"><span>${total} records &middot; Page ${adminState.page + 1} of ${Math.max(1, Math.ceil(total / 25))}</span><div>${adminState.page > 0 ? actionButton("Previous", "admin-page", String(adminState.page - 1), "secondary small") : ""}${(adminState.page + 1) * 25 < total ? actionButton("Next", "admin-page", String(adminState.page + 1), "secondary small") : ""}</div></div>`;
}

function renderAdminUsers() {
  return `<section class="panel"><div class="panel-head"><h2>Account management</h2>${actionButton("+ Invite user", "admin-invite", "", "small")}</div><p class="form-hint">Invitations, account-name changes, suspension, and deletion require the deployed account administration function. Administrator accounts are protected from suspension and deletion here.</p>${adminSearch("Find by account name or email")}<div class="admin-record-list">${adminState.data.rows.map(user => `<article class="admin-record"><div><h3>${escapeHTML(user.name || user.email)}</h3><p>${escapeHTML(user.email)}</p>${badge(user.admin ? "Administrator" : user.banned ? "Suspended" : "Customer", user.banned ? "amber" : "green")}<small>Joined ${escapeHTML(adminDate(user.createdAt))}<br>Last sign-in: ${escapeHTML(adminDate(user.lastSignIn))}</small></div><div class="admin-record-actions">${actionButton("Edit name", "admin-user-edit", user.id, "secondary small")}${!user.admin ? `${actionButton(user.banned ? "Restore access" : "Suspend", user.banned ? "admin-user-resume" : "admin-user-suspend", user.id, "secondary small")}${actionButton("Delete account", "admin-user-delete", user.id, "danger small")}` : ""}</div></article>`).join("") || '<p class="form-hint">No matching accounts.</p>'}</div>${adminPagination()}</section>`;
}

function renderAdminServices() {
  return `<section class="panel"><div class="panel-head"><h2>Services and journey prices</h2></div><p class="form-hint">Manage the three care services. Disabling a service stops new requests without removing previous bookings. Same-service edits retain the original price.</p><div class="admin-record-list">${services.map(service => `<article class="admin-record"><div><h3>${escapeHTML(service.name)}</h3><p>${escapeHTML(service.description)}</p>${badge(service.enabled ? "Accepting requests" : "New requests paused", service.enabled ? "green" : "amber")}<small>Pickup &amp; drop-off journey: ${money(service.price)}</small></div>${actionButton("Edit service", "admin-service-edit", service.id, "secondary small")}</article>`).join("")}</div></section>`;
}

const contentFields = [
  ["hero_eyebrow", "Home introduction", "One family. Every kind of care."],
  ["hero_title", "Home headline (line breaks allowed)", "Good care.\nFor every"],
  ["hero_highlight", "Home headline highlight", "kind of family."],
  ["hero_description", "Home description", "One Helping Hands experience, built around the people and companions who make your world."],
  ["footer_tagline", "Footer text", "Helping Hands Care Centers. Care that grows with your family."]
];

function renderAdminContent() {
  return `<section class="panel"><div class="panel-head"><h2>Website content</h2>${actionButton("Edit content", "admin-content-edit", "", "secondary small")}</div><p class="form-hint">Content is plain text, never executable HTML. Care-center summaries and feature lists can be edited under Services.</p><div class="admin-record-list">${contentFields.map(([key, label, fallback]) => `<article class="admin-content-row"><h3>${label}</h3><p>${escapeHTML(contentText(key, fallback))}</p></article>`).join("")}</div></section>`;
}

function renderAdminBookings() {
  return `<section class="panel"><div class="panel-head"><h2>All journey requests</h2></div>${adminSearch("Find by passenger name")}<div class="admin-record-list">${adminState.data.rows.map(booking => `<article class="admin-record"><div><h3>${escapeHTML(booking.memberName)}</h3><p>${escapeHTML(booking.ownerEmail)}<br>${escapeHTML(serviceFor(booking).journeyName)} &middot; ${money(booking.price)}</p><small>${escapeHTML(adminDate(booking.startsAt))} &rarr; ${escapeHTML(adminDate(booking.endsAt))}<br>${escapeHTML(booking.pickup)} &rarr; ${escapeHTML(booking.dropoff)}</small>${badge(booking.status === "scheduled" ? "Request saved" : booking.status)}</div>${booking.status === "scheduled" ? actionButton("Cancel request", "admin-booking-cancel", booking.id, "secondary small") : ""}</article>`).join("") || '<p class="form-hint">No matching requests.</p>'}</div>${adminPagination()}</section>`;
}

function renderAdminFeedback() {
  return `<section class="panel"><div class="panel-head"><h2>Customer feedback</h2></div><div class="admin-record-list">${adminState.data.rows.map(item => `<article class="admin-record"><div><h3>${escapeHTML(item.topic)} &middot; ${item.rating}/5</h3><p>${escapeHTML(item.name)} &middot; ${escapeHTML(item.email)}</p><p class="admin-feedback-message">${escapeHTML(item.message)}</p><small>${escapeHTML(adminDate(item.createdAt))}</small>${badge(item.reviewedAt ? "Reviewed" : "Needs review", item.reviewedAt ? "green" : "amber")}</div>${actionButton(item.reviewedAt ? "Mark unreviewed" : "Mark reviewed", "admin-feedback-review", item.id, "secondary small")}</article>`).join("") || '<p class="form-hint">No feedback yet.</p>'}</div>${adminPagination()}</section>`;
}

function adminTextarea(label, name, value, maxLength) {
  return `<div class="field"><label for="admin-${name}">${label}</label><textarea id="admin-${name}" name="${name}" maxlength="${maxLength}" required>${escapeHTML(value)}</textarea></div>`;
}

function editAdminService(id) {
  const service = services.find(item => item.id === id);
  const center = careCenters.find(item => item.id === id);
  openModal(`Edit ${service.name}`, `<form id="modal-form">${formError()}${field("Service name", "name", "text", service.name, 'maxlength="60"')}${field("Spotlight headline", "headline", "text", service.headline, 'maxlength="100"')}${adminTextarea("Description", "description", service.description, 600)}${adminTextarea("Care-center summary", "summary", center.summary, 600)}${adminTextarea("Care features (one per line, up to 8)", "features", center.features.join("\n"), 1607)}${field("Journey price (INR)", "price", "number", service.price, 'min="0" max="99999999.99" step="0.01"')}<div class="field"><label for="admin-enabled">New journey requests</label><select id="admin-enabled" name="enabled"><option value="true"${service.enabled ? " selected" : ""}>Accept requests</option><option value="false"${!service.enabled ? " selected" : ""}>Pause requests</option></select></div>${formActions("Save service")}</form>`, async (form, data) => {
    const features = data.get("features").split(/\r?\n/).map(value => value.trim()).filter(Boolean);
    const values = { id, name: data.get("name").trim(), headline: data.get("headline").trim(), description: data.get("description").trim(), summary: data.get("summary").trim(), features, price: Number(data.get("price")), enabled: data.get("enabled") === "true" };
    if (!values.name || !values.headline || !values.description || !values.summary || !features.length || features.length > 8) { setFormError(form, "Complete all fields and provide between 1 and 8 care features."); return; }
    await adminChange(() => HopAlongCloud.adminSaveService(values), "Service updated.");
    finishModal();
  });
}

function editAdminContent() {
  openModal("Edit website content", `<form id="modal-form">${formError()}${contentFields.map(([key, label, fallback]) => adminTextarea(label, key, contentText(key, fallback), 1000)).join("")}${formActions("Publish content")}</form>`, async (form, data) => {
    const values = Object.fromEntries(contentFields.map(([key]) => [key, data.get(key).trim()]));
    if (Object.values(values).some(value => !value)) { setFormError(form, "Every content field needs text."); return; }
    await adminChange(() => HopAlongCloud.adminSaveContent(values), "Website content published.");
    finishModal();
  });
}

function editAdminUser(id = "") {
  const user = id ? adminState.data.rows.find(item => item.id === id) : null;
  openModal(user ? "Edit account name" : "Invite a customer", `<form id="modal-form">${formError()}${field("Account name", "name", "text", user?.name || "", 'maxlength="80"')}${!user ? field("Email address", "email", "email", "", 'maxlength="120"') : `<p class="form-hint">${escapeHTML(user.email)}. Existing passwords are never displayed or changed by administrators.</p>`}${!user ? '<p class="form-hint">An invitation email will be sent. The recipient can follow the link, then choose Set password in their account. Staff access is assigned separately in Supabase.</p>' : ""}${formActions(user ? "Save name" : "Send invitation")}</form>`, async (form, data) => {
    const name = data.get("name").trim();
    if (!name) { setFormError(form, "Enter an account name."); return; }
    await adminChange(() => HopAlongCloud.adminUserAction(user ? { action: "rename", userId: id, name } : { action: "invite", name, email: data.get("email").trim() }), user ? "Account name updated." : "Invitation sent.");
    finishModal();
  });
}

function changeAdminUser(id, action) {
  const user = adminState.data.rows.find(item => item.id === id);
  const descriptions = {
    suspend: "This prevents new sign-ins and session refreshes. An existing access token can remain valid until it expires.",
    resume: "This restores the customer's ability to sign in.",
    delete: "Permanently delete this account and its family/pet profiles, bookings, feedback, and notifications? This cannot be undone."
  };
  confirmAction(`${action === "delete" ? "Delete" : action === "suspend" ? "Suspend" : "Restore"} ${user.email}?`, descriptions[action], action === "delete" ? "Permanently delete" : "Confirm", () => adminChange(() => HopAlongCloud.adminUserAction({ action, userId: id }), "Account updated."));
}

function exportAdminReport() {
  const cell = value => {
    let text = String(value ?? "");
    if (/^[=+\-@\t\r\n]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  const rows = [["Service", "Requests", "Saved requests", "Cancelled", "Booked value INR (not revenue)"], ...adminState.data.usage.map(row => [row.name, row.total, row.scheduled, row.cancelled, row.bookedValue])];
  const url = URL.createObjectURL(new Blob([rows.map(row => row.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "hhcc-service-report.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function handleAdminAction(action, id) {
  if (!action.startsWith("admin-")) return false;
  if (!isAdmin) { toast("Administrator access required."); return true; }
  const actions = {
    "admin-section": () => {
      if (!adminSections.includes(id)) return;
      adminState.section = id; adminState.page = 0; adminState.query = ""; adminState.data = null; adminState.error = "";
      loadAdmin();
    },
    "admin-refresh": loadAdmin,
    "admin-page": () => { adminState.page = Number(id); loadAdmin(); },
    "admin-service-edit": () => editAdminService(id),
    "admin-content-edit": editAdminContent,
    "admin-invite": () => editAdminUser(),
    "admin-user-edit": () => editAdminUser(id),
    "admin-user-suspend": () => changeAdminUser(id, "suspend"),
    "admin-user-resume": () => changeAdminUser(id, "resume"),
    "admin-user-delete": () => changeAdminUser(id, "delete"),
    "admin-booking-cancel": () => confirmAction("Cancel this journey request?", "The customer will see the cancellation in their account. No refund is processed because no payment was collected.", "Cancel request", () => adminChange(() => HopAlongCloud.adminCancelBooking(id), "Journey request cancelled.")),
    "admin-feedback-review": () => {
      const item = adminState.data.rows.find(entry => entry.id === id);
      confirmAction(item.reviewedAt ? "Mark feedback unreviewed?" : "Mark feedback reviewed?", "This changes the internal review status without changing the customer's feedback.", "Confirm", () => adminChange(() => HopAlongCloud.adminReviewFeedback(id, !item.reviewedAt), "Feedback review status updated."));
    },
    "admin-export": exportAdminReport
  };
  if (actions[action]) actions[action]();
  return true;
}

document.addEventListener("submit", event => {
  if (event.target.id !== "admin-search-form") return;
  event.preventDefault();
  if (!isAdmin || adminState.loading || formBusy) return;
  adminState.query = new FormData(event.target).get("query").trim();
  adminState.page = 0;
  loadAdmin();
});
