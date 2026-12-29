"use strict";

const services = [
  { id: "school", name: "Childcare", headline: "Room to play. Space to grow.", journeyName: "School & childcare journeys", kind: "family", price: 1683, icon: "school", color: "", description: "For curious minds and busy little feet. Bring your child's routines, care notes, and pickup plans together." },
  { id: "family", name: "Elderly care", headline: "Connection at every age.", journeyName: "Family & elderly-care journeys", kind: "family", price: 2244, icon: "heart", color: "green", description: "More time for the people who matter. Keep older loved ones' preferences, family visits, and appointment journeys organized." },
  { id: "pet", name: "Pet care", headline: "For your four-legged family.", journeyName: "Pet-care journeys", kind: "pets", price: 1402.5, icon: "paw", color: "peach", description: "Big personalities. A little extra care. Keep your companion's details, daily needs, and vet or grooming journeys in one place." }
];
const careCenters = [
  { id: "school", name: "Childcare", summary: "A thoughtful approach to growing up, with play, learning, and family routines at its heart.", features: ["Play and learning", "Individual routines and care preferences", "School and childcare journey planning"] },
  { id: "family", name: "Elderly care", summary: "An approach centered on dignity, connection, and the everyday needs of older adults and their families.", features: ["Companionship and connection", "Personal preferences and routines", "Family visits and appointment journey planning"] },
  { id: "pet", name: "Pet care", summary: "An approach to care that makes room for your companion's personality, play, and daily routine.", features: ["Play and companionship", "Pet profiles and care preferences", "Vet and grooming journey planning"] }
];
const paths = {
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  home: '<path d="m3 10 9-7 9 7v10H3zM9 20v-7h6v7"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 4v3"/>',
  paw: '<ellipse cx="12" cy="16" rx="5" ry="4"/><ellipse cx="5" cy="10" rx="2" ry="2.5"/><ellipse cx="10" cy="6" rx="2" ry="2.5"/><ellipse cx="16" cy="6" rx="2" ry="2.5"/><ellipse cx="20" cy="11" rx="2" ry="2.5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18m-13 4h2m4 0h2"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/>',
  heart: '<path d="M20 5a5 5 0 0 0-8 1 5 5 0 0 0-8-1c-4 4 1 10 8 15 7-5 12-11 8-15Z"/>',
  shield: '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6zM8 12l3 3 5-6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  school: '<path d="m3 10 9-7 9 7v11H3zM9 21v-6h6v6M2 10h20"/><circle cx="12" cy="9" r="1"/>',
  pin: '<path d="M19 10c0 6-7 11-7 11S5 16 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
  support: '<path d="M4 13v-1a8 8 0 0 1 16 0v1M4 12H2v6h4v-6Zm16 0h2v6h-4v-6Zm0 6c0 3-4 3-6 3"/>',
  chart: '<path d="M4 3v18h17M8 16v-5m5 5V7m5 9v-8"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',
  sparkle: '<path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/>'
};
const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.heart}</svg>`;
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
const currencyFormat = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = value => currencyFormat.format(value);
const initials = name => name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
const uid = () => globalThis.crypto?.randomUUID?.() || `entry-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const localDate = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const dateIn = days => { const date = new Date(); date.setDate(date.getDate() + days); return localDate(date); };
const displayDate = value => new Date(`${value}T12:00:00`).toLocaleDateString("en-IN", { month: "short", day: "numeric" });
const displayTime = value => new Date(`2000-01-01T${value}`).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
const defaultState = () => ({ version: 1, profile: null, family: [], pets: [], bookings: [], feedback: [], notifications: [] });
let state = defaultState();
let activeRoute = "";
let bookingFilter = "all";
let centerServiceFilter = "all";
let modalSubmit = null;
let toastTimer;
let cloudUser = null;
let cloudReady = false;
let cloudError = "";
let connectionError = "";
let initializing = true;
let authChanging = false;
let formBusy = false;
let accountEpoch = 0;
let catalogReady = false;
let catalogError = "";
let siteContent = {};
let isAdmin = false;
let adminRoleError = "";
let adminRoleLoading = false;
const activeServices = () => services.filter(service => service.enabled !== false);
const contentText = (key, fallback) => siteContent[key] ?? fallback;

async function loadCatalog() {
  const data = await HopAlongCloud.catalog();
  const text = value => typeof value === "string" && value.trim().length > 0;
  if (!data || !Array.isArray(data.services) || data.services.length !== services.length ||
    !services.every(service => data.services.filter(item => item.id === service.id).length === 1) ||
    !data.services.every(service => ["name", "headline", "description", "summary"].every(key => text(service[key])) &&
      typeof service.enabled === "boolean" && Number.isFinite(service.price) && service.price >= 0 &&
      Array.isArray(service.features) && service.features.length > 0 && service.features.every(text)) ||
    !data.content || Array.isArray(data.content) || typeof data.content !== "object" || !Object.values(data.content).every(text)) {
    throw new Error("Website settings returned an invalid response.");
  }
  for (const service of data.services) {
    Object.assign(services.find(item => item.id === service.id), service);
    Object.assign(careCenters.find(item => item.id === service.id), { name: service.name, summary: service.summary, features: service.features });
  }
  siteContent = data.content;
  catalogReady = true;
  catalogError = "";
  if (!activeServices().some(service => service.id === centerServiceFilter)) centerServiceFilter = "all";
}

async function refreshCatalog() {
  try { await loadCatalog(); }
  catch (error) {
    console.error("Website catalog failed. Apply supabase-admin-setup.sql:", error);
    catalogError = "Website settings could not be refreshed. Previously loaded or built-in content is being shown.";
  }
  render();
}

async function loadAdminAccess() {
  const epoch = accountEpoch;
  adminRoleLoading = true;
  adminRoleError = "";
  try {
    const role = await HopAlongCloud.isAdmin();
    if (typeof role !== "boolean") throw new Error("Administrator access returned an invalid response.");
    if (epoch === accountEpoch) isAdmin = role;
  } catch (error) {
    console.error("Could not verify admin access. Apply supabase-admin-setup.sql:", error);
    if (epoch === accountEpoch) { isAdmin = false; adminRoleError = error.message; }
  } finally { if (epoch === accountEpoch) adminRoleLoading = false; }
}

async function loadCloudState() {
  const epoch = accountEpoch;
  const data = await HopAlongCloud.dashboard();
  if (data.currency !== "INR" || data.pricingVersion !== 2) {
    console.error("Apply supabase-inr-update.sql to update the booking currency and prices.");
    throw new Error("Booking prices are being updated. Please try again shortly.");
  }
  for (const booking of data.bookings || []) {
    const start = new Date(booking.startsAt);
    const end = new Date(booking.endsAt);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) throw new Error("The database returned an invalid booking date.");
    booking.date = localDate(start);
    booking.pickupTime = `${String(start.getHours()).padStart(2, "0")}:${String(start.getMinutes()).padStart(2, "0")}`;
    booking.dropoffTime = `${String(end.getHours()).padStart(2, "0")}:${String(end.getMinutes()).padStart(2, "0")}`;
  }
  if (!validState(data)) throw new Error("We couldn't load your account details. Please refresh and try again.");
  if (epoch !== accountEpoch) return;
  state = data;
  cloudReady = true;
  cloudError = "";
}

async function activateAccount(user) {
  const epoch = ++accountEpoch;
  cloudUser = user;
  cloudReady = false;
  cloudError = "";
  state = defaultState();
  isAdmin = false;
  adminRoleLoading = true;
  resetAdminState();
  state.profile = { name: user.user_metadata?.name?.trim() || user.email.split("@")[0], email: user.email };
  render();
  await loadAdminAccess();
  if (epoch !== accountEpoch) return;
  if (isAdmin) {
    cloudReady = true;
    render();
    return;
  }
  if (adminRoleError) { render(); return; }
  try { await loadCloudState(); }
  catch (error) {
    if (epoch !== accountEpoch) return;
    console.error("Could not load Supabase records:", error);
    cloudError = error.message;
  }
  if (epoch === accountEpoch) render();
}

async function initializeCloud() {
  initializing = true;
  connectionError = "";
  render();
  try {
    const [session] = await Promise.all([HopAlongCloud.session(), refreshCatalog()]);
    if (session) await activateAccount(session.user);
  } catch (error) {
    console.error("Could not connect to Supabase:", error);
    connectionError = error.message;
  } finally { initializing = false; render(); }
}

async function cloudChange(operation, message) {
  await operation();
  try { await loadCloudState(); toast(message); }
  catch (error) {
    console.error("Saved to Supabase but could not refresh:", error);
    cloudReady = false;
    cloudError = `Your change was saved, but updated records could not be loaded. ${error.message}`;
    toast("Your changes were saved. Refresh your records before making more changes.");
  }
  return true;
}

function openAccountForm(signUp = false) {
  if (initializing) { toast("Please wait for the account connection check."); return; }
  const title = signUp ? "Create your account." : "Welcome back.";
  openModal(title, `<form id="modal-form" autocomplete="${signUp ? "on" : "off"}">${formError()}<p class="form-hint">${signUp ? "Your Helping Hands account brings loved ones, pets, and journey requests together." : "Sign in to your Helping Hands account."}</p>${signUp ? field("Your name", "name", "text", "", 'maxlength="80" autocomplete="name"') : ""}${field("Email address", "email", "email", "", `maxlength="120" autocomplete="${signUp ? "email" : "off"}"`)}${field("Password", "password", "password", "", `minlength="${signUp ? 12 : 1}" maxlength="128" autocomplete="${signUp ? "new-password" : "off"}"`)}${signUp ? '<p class="form-hint">Use at least 12 characters for your password.</p>' : ""}<p class="form-hint">${signUp ? "Already registered?" : "New here?"} <button type="button" class="text-button" data-action="${signUp ? "login" : "signup"}">${signUp ? "Sign in" : "Create account"}</button></p>${formActions(signUp ? "Create account" : "Sign in")}</form>`, async (form, data) => {
    const name = signUp ? data.get("name").trim() : "";
    if (signUp && !name) { setFormError(form, "Please enter your name, not only spaces."); return; }
    if (location.protocol === "file:") {
      setFormError(form, "Please open the website using its http:// or https:// address to sign in.");
      return;
    }
    authChanging = true;
    try {
      const email = data.get("email").trim();
      const result = signUp ? await HopAlongCloud.signUp(name, email, data.get("password")) : await HopAlongCloud.signIn(email, data.get("password"));
      if (!result.session) {
        openModal("Check your inbox.", `<p class="form-hint">If this address is eligible, you'll receive an email with a confirmation link. Confirm your email, then sign in. Already have an account? Sign in below.</p>${actionButton("Sign in", "login")}`);
        return;
      }
      closeModal();
      await activateAccount(result.session.user);
      navigate(isAdmin ? "admin" : "overview");
      if (cloudReady) toast(signUp ? "Account created. Your workspace is ready." : "Signed in. Your records are up to date.");
    } finally { authChanging = false; }
  });
}

async function signOutAccount() {
  await HopAlongCloud.signOut();
  accountEpoch++;
  cloudUser = null;
  cloudReady = false;
  cloudError = "";
  state = defaultState();
  isAdmin = false;
  adminRoleError = "";
  resetAdminState();
  bookingFilter = "all";
  navigate("home");
  toast("Signed out. Your records will be here when you return.");
}

function validState(value) {
  if (!value || value.version !== 1 || !["family", "pets", "bookings", "feedback", "notifications"].every(key => Array.isArray(value[key]))) return false;
  const text = value => typeof value === "string";
  if (value.profile !== null && (!value.profile || !text(value.profile.name) || !value.profile.name.trim() || !text(value.profile.email))) return false;
  if (!["family", "pets"].every(key => value[key].every(item => item && text(item.id) && text(item.name) && text(item.detail) && text(item.notes)))) return false;
  if (!value.bookings.every(item => item && ["id", "memberId", "memberName", "pickup", "dropoff", "date", "pickupTime", "dropoffTime"].every(key => text(item[key])) && item.currency === "INR" && services.some(service => service.id === item.serviceId) && ["scheduled", "completed", "cancelled"].includes(item.status) && Number.isFinite(item.price) && item.price >= 0)) return false;
  if (!value.feedback.every(item => item && text(item.id) && text(item.name) && text(item.email) && text(item.message) && text(item.topic) && text(item.createdAt) && Number.isInteger(item.rating) && item.rating >= 1 && item.rating <= 5)) return false;
  return value.notifications.every(item => item && text(item.id) && text(item.message) && text(item.createdAt));
}

function toast(message) {
  const element = document.getElementById("toast");
  element.textContent = message;
  element.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove("visible"), 6000);
}

function navigate(route) {
  if (location.hash === `#${route}`) render();
  else location.hash = route;
}

function heading(title, description, action = "") {
  return `<div class="page-heading"><div><div class="page-kicker">Helping Hands Care Centers</div><h1>${title}</h1><p>${description}</p></div>${action}</div>`;
}
const actionButton = (label, action, id = "", style = "") => `<button type="button" class="btn ${style}" data-action="${action}"${id ? ` data-id="${escapeHTML(id)}"` : ""}>${escapeHTML(label)}</button>`;
const empty = (title, description, action = "") => `<div class="empty"><span class="icon-tile">${icon("sparkle")}</span><h3>${title}</h3><p>${description}</p>${action}</div>`;
const serviceFor = booking => services.find(service => service.id === booking.serviceId);
const sortedBookings = () => [...state.bookings].sort((a, b) => `${a.date}T${a.pickupTime}`.localeCompare(`${b.date}T${b.pickupTime}`));
const badge = (text, color = "") => `<span class="badge ${color}">${escapeHTML(text)}</span>`;
const personAvatar = (person, pet = false) => `<span class="avatar"${pet ? ' style="background:#fff0df;color:#af7840"' : ""}>${pet ? icon("paw") : escapeHTML(initials(person.name))}</span>`;

function render() {
  const requested = location.hash.slice(1) || "home";
  const routes = ["home", "centers", "services", "overview", "family", "pets", "bookings", "payments", "support", "admin"];
  activeRoute = routes.includes(requested) ? requested : "home";
  if (isAdmin) {
    activeRoute = "admin";
    if (requested !== "admin") history.replaceState(null, "", "#admin");
  }
  const verifyingAccess = Boolean(cloudUser) && (adminRoleLoading || Boolean(adminRoleError));
  const staffView = isAdmin || verifyingAccess;
  const customerView = Boolean(state.profile) && !staffView;
  if (customerView && ["home", "centers", "services"].includes(activeRoute)) {
    activeRoute = "overview";
    history.replaceState(null, "", "#overview");
  }
  const protectedPage = ["overview", "family", "pets", "bookings", "payments", "admin"].includes(activeRoute);
  if (protectedPage && !state.profile) {
    if (initializing) {
      document.getElementById("main").innerHTML = '<div class="container section"><p role="status">Restoring your account...</p></div>';
      return;
    }
    navigate("home");
    toast("Please sign in or create an account to continue.");
    return;
  }
  const workspace = Boolean(state.profile) && !verifyingAccess && !["home", "centers", "services"].includes(activeRoute);
  document.getElementById("app-layout").className = workspace ? "workspace" : "";
  const sidebar = document.getElementById("sidebar");
  sidebar.hidden = !workspace;
  sidebar.setAttribute("aria-label", isAdmin ? "Administrator controls" : "Your workspace");
  const nav = verifyingAccess ? [] : isAdmin ? [["admin", "Administrator dashboard"]] : customerView ? [["overview", "Overview"], ["bookings", "My bookings"], ["support", "Support"]] : [["home", "Home"], ["services", "Services"], ["support", "Support"]];
  document.getElementById("top-nav").classList.toggle("staff-nav", staffView);
  document.getElementById("top-nav").classList.toggle("customer-nav", customerView);
  document.getElementById("top-nav").innerHTML = nav.map(([route, name]) => `<a href="#${route}" class="${activeRoute === route ? "active" : ""}"${activeRoute === route ? ' aria-current="page"' : ""}>${name}</a>`).join("");
  document.querySelectorAll(".brand[href]").forEach(link => { link.setAttribute("href", staffView ? "#admin" : customerView ? "#overview" : "#home"); });
  document.querySelector(".header .brand").setAttribute("aria-label", staffView ? "Helping Hands administrator dashboard" : customerView ? "Helping Hands overview" : "Helping Hands Care Centers home");
  document.getElementById("account-actions").innerHTML = state.profile
    ? `<a href="#${staffView ? "admin" : "overview"}" class="avatar" aria-label="${staffView ? "Open administration" : "Open your dashboard"}">${escapeHTML(initials(state.profile.name))}</a><span class="account-name">${escapeHTML(state.profile.name.split(" ")[0])}</span><button class="text-button" data-action="signout">Sign out</button>`
    : `<button class="text-button" data-action="login">Sign in</button>${actionButton("Get started", "signup")}`;
  if (workspace) {
    sidebar.innerHTML = isAdmin
      ? `<span class="nav-caption">ADMINISTRATION</span>${adminSections.map(section => `<button type="button" class="side-link${adminState.section === section ? " active" : ""}" data-action="admin-section" data-id="${section}" aria-pressed="${adminState.section === section}">${icon({ overview: "shield", users: "users", services: "heart", content: "home", bookings: "calendar", feedback: "support", reports: "chart" }[section])}${section === "overview" ? "Dashboard" : section[0].toUpperCase() + section.slice(1)}</button>`).join("")}<button class="text-button password-action" data-action="set-password">Set password</button><div class="sidebar-note">${icon("shield")}<br><strong>Administrator workspace</strong><p>Manage accounts, services, website content, and customer requests.</p></div>`
      : `<span class="nav-caption">YOUR CARE CIRCLE</span>${[
      ["overview", "home", "Overview"], ["family", "users", "My family"], ["pets", "paw", "My pets"], ["bookings", "calendar", "My bookings"], ["payments", "card", "Payments"], ["support", "support", "Help & support"]
    ].map(([route, symbol, label]) => `<a href="#${route}" class="side-link ${activeRoute === route ? "active" : ""}"${activeRoute === route ? ' aria-current="page"' : ""}>${icon(symbol)}${label}</a>`).join("")}<button class="text-button password-action" data-action="set-password">Set password</button><div class="sidebar-note">${icon("heart")}<br><strong>Care for every chapter.</strong><p>Your care services, family, and upcoming plans, together in Overview.</p><a class="text-button" href="#overview">Back to overview &rarr;</a></div>`;
  } else sidebar.innerHTML = "";
  const renderers = { home: renderHome, centers: renderCentersPage, services: renderServicesPage, overview: renderOverview, family: () => renderMembers("family"), pets: () => renderMembers("pets"), bookings: renderBookings, payments: renderPayments, support: renderSupport, admin: renderAdmin };
  document.getElementById("footer-tagline").textContent = staffView ? "Helping Hands Care Centers." : contentText("footer_tagline", "Helping Hands Care Centers. Care that grows with your family.");
  document.querySelector('[data-action="staff-access"]').hidden = Boolean(state.profile);
  document.getElementById("connection-status").innerHTML = staffView
    ? (isAdmin ? 'Administrator workspace. <span>Manage services, accounts, content, and customer requests.</span>' : 'Verifying account access.')
    : 'Your care circle, connected. <span>Journey requests are saved; transport, care enrollment, and online payments are not available here yet.</span>';
  document.getElementById("storage-description").textContent = staffView ? "Staff access only." : "All journey prices in Indian rupees.";
  let content;
  if (verifyingAccess) content = renderAdmin();
  else if (cloudUser && !cloudReady) {
    content = `<div class="container section">${cloudError ? `<div class="notice warning" role="alert">${escapeHTML(cloudError)}</div>${actionButton("Retry connection", "retry-cloud")}` : '<p role="status">Loading your saved records...</p>'}</div>`;
  } else content = renderers[activeRoute]();
  document.getElementById("main").innerHTML = `${catalogError ? `<div class="notice warning catalog-notice" role="alert">${escapeHTML(catalogError)} <button class="text-button" data-action="retry-catalog">Try again</button></div>` : ""}${connectionError ? `<div class="notice warning" role="alert">${escapeHTML(connectionError)} <button class="text-button" data-action="retry-init">Try again</button></div>` : ""}${content}`;
  document.title = `HHCC | ${activeRoute === "home" ? "Helping Hands Care Centers" : activeRoute === "centers" ? "Care centers" : activeRoute[0].toUpperCase() + activeRoute.slice(1)}`;
}

function serviceCards(filter = "all") {
  return activeServices().filter(service => filter === "all" || service.id === filter).map((service, index) => `<article class="service-card care-${service.id}"><div class="service-card-top">${centerArtwork(service.id)}<span class="service-index" aria-hidden="true">0${index + 1}</span></div><h3>${escapeHTML(service.name)}</h3><p>${escapeHTML(service.description)}</p><button class="text-button service-details" data-action="view-center" data-id="${service.id}">Discover ${escapeHTML(service.name.toLowerCase())} ${icon("arrow")}</button><div class="service-bottom"><span class="price"><strong>${money(service.price)}</strong><br>per pickup &amp; drop-off journey</span><button class="text-button" data-action="book-service" data-id="${service.id}">Plan a journey &rarr;</button></div></article>`).join("") || empty("New journey requests are paused.", "Please check back for service availability.");
}

function renderHome() {
  const artwork = { school: "childcare", family: "elderly", pet: "pet" };
  const cards = activeServices().map(service => `<article class="home-care-card care-${service.id}"><img src="assets/care-${artwork[service.id]}.svg" width="520" height="320" loading="lazy" decoding="async" alt="${escapeHTML(service.name)} stylized illustration"><div><h3>${escapeHTML(service.name)}</h3><p>${escapeHTML(service.headline)}</p><button class="text-button" data-action="view-center" data-id="${service.id}">Explore ${icon("arrow")}</button></div></article>`).join("");
  return `<div class="home-page">
    <section class="hero">
      <div class="hero-content"><div class="eyebrow"><span class="live-dot" aria-hidden="true"></span> ${escapeHTML(contentText("hero_eyebrow", "One family. Every kind of care."))}</div><h1>${escapeHTML(contentText("hero_title", "Good care.\nFor every")).replace(/\n/g, "<br>")}<br> <em>${escapeHTML(contentText("hero_highlight", "kind of family."))}</em></h1><p class="hero-copy">${escapeHTML(contentText("hero_description", "One Helping Hands experience, built around the people and companions who make your world."))}</p>${actionButton("Get started", "signup")}</div>
      <img class="home-hero-art" src="assets/care-circle.svg" width="600" height="460" fetchpriority="high" alt="Stylized hands holding a heart, surrounded by family and pet symbols">
    </section>
    <section class="home-care-section" aria-labelledby="home-care-title"><h2 id="home-care-title">Care for your whole circle.</h2><div class="cards">${cards || empty("New journey requests are paused.", "Please check back for service availability.")}</div></section>
  </div>`;
}

function renderServicesPage() {
  return `<div class="container section">${heading("Your family. Every chapter.", "Childcare, elderly care, and pet care. One connected Helping Hands experience.")}<div class="cards">${serviceCards()}</div><p class="service-disclaimer">Journey prices cover one pickup and drop-off, not care fees, admission, or treatment. Saving a request does not reserve a care-center place or arrange transport.</p><section class="home-cta service-cta"><div><div class="section-label">Care, without the categories</div><h2>A place for everyone<br>who matters to you.</h2><p>Get to know our approach to caring for your whole family.</p></div><a class="btn secondary" href="#centers">Explore care centers ${icon("arrow")}</a></section></div>`;
}

function centerArtwork(serviceId) {
  const service = services.find(item => item.id === serviceId);
  const scenes = {
    school: '<rect x="114" y="221" width="63" height="57" rx="6" fill="#e7ad77"/><rect x="157" y="175" width="52" height="46" rx="6" fill="#d9ed9a"/><path d="m99 221 47-52 47 52" fill="#f5d490"/><circle cx="294" cy="134" r="31" fill="#c88e6a"/><path d="M266 123q2-52 39-30 29 5 19 41l-16-26-42 15" fill="#233e37"/><path d="M246 238v-38a48 48 0 0 1 96 0v38" fill="#d9ed9a"/><path d="m270 237-14 48m60-48 18 48" stroke="#233e37" stroke-width="20" stroke-linecap="round"/><path d="m251 190-35 33m120-34 31 30" stroke="#c88e6a" stroke-width="17" stroke-linecap="round"/><rect x="364" y="236" width="48" height="43" rx="6" fill="#839dcd"/><circle cx="396" cy="213" r="23" fill="#ebbe96"/>',
    family: '<path d="M156 268v-73q0-30 30-30h42q30 0 30 30v73" fill="#d8e6d9"/><path d="M151 209v60m112-60v60" stroke="#e8b389" stroke-width="19" stroke-linecap="round"/><circle cx="204" cy="123" r="29" fill="#c88e6a"/><path d="M176 122q-14-42 22-38 39-8 39 40l-19-20-42 18" fill="#e5e9dd"/><path d="M178 207v-34q26-30 52 0v34" fill="#709e8b"/><path d="m184 215 5 55m34-55 14 55" stroke="#24483e" stroke-width="17" stroke-linecap="round"/><circle cx="329" cy="100" r="27" fill="#e5b38f"/><path d="M303 96q-3-38 29-34 31 6 26 41l-22-21-33 14" fill="#253f36"/><path d="M300 190v-40q28-30 58 0v40" fill="#ebca91"/><path d="m311 192-6 79m42-79 13 79" stroke="#24483e" stroke-width="18" stroke-linecap="round"/><path d="m305 147-50 30m99-26 20 47" stroke="#e5b38f" stroke-width="15" stroke-linecap="round"/>',
    pet: '<ellipse cx="227" cy="219" rx="82" ry="48" fill="#dfad78"/><path d="M165 210q-55-53-48-15" stroke="#dfad78" stroke-width="21" stroke-linecap="round"/><path d="M185 238v40m78-40v40" stroke="#c88e59" stroke-width="23" stroke-linecap="round"/><rect x="249" y="130" width="90" height="98" rx="37" fill="#e9bf8d"/><path d="M251 141q-33-10-28 37 2 24 24 13m86-50q29-12 24 29-1 26-21 25" fill="#9d6845"/><circle cx="275" cy="167" r="5" fill="#253f36"/><circle cx="314" cy="167" r="5" fill="#253f36"/><path d="m287 185 8 7 8-7" fill="#253f36"/><path d="M294 192v11" stroke="#253f36" stroke-width="3"/><path d="M255 222h78" stroke="#739d89" stroke-width="12"/><circle cx="294" cy="225" r="8" fill="#f5d68e"/><path d="M369 275v-53q-13-34 0-58l22 17 21-17q16 25 0 58v53" fill="#8ca699"/><circle cx="380" cy="203" r="3" fill="#253f36"/><circle cx="401" cy="203" r="3" fill="#253f36"/><circle cx="118" cy="264" r="19" fill="#d9ed9a"/><path d="m105 252 25 25" stroke="#739d89" stroke-width="3"/>'
  };
  return `<svg class="center-art" viewBox="0 0 520 320" fill="none" role="img" aria-label="${escapeHTML(service.name)} illustration">
    <path d="M86 287V153a174 174 0 0 1 348 0v134" fill="currentColor" opacity=".12"/><circle cx="398" cy="67" r="27" fill="#f3dcab"/><path d="M63 288h397" stroke="currentColor" stroke-opacity=".3" stroke-width="2" stroke-linecap="round"/>
    <path d="M75 279v-62m0 29q-38-2-29-35 31-4 29 35m0-14q34-4 28-33-29-3-28 33" stroke="#709c83" stroke-width="5" fill="#9bbd99" stroke-linecap="round"/>
    ${scenes[serviceId]}
    <g transform="translate(409 119)" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[service.icon]}</g>
  </svg>`;
}

function centerCard(center) {
  return `<article class="center-card care-${center.id}">${centerArtwork(center.id)}<div class="center-card-body"><h2>${escapeHTML(center.name)}</h2><p>${escapeHTML(center.summary)}</p><button class="btn secondary" data-action="view-center" data-id="${center.id}">Explore ${escapeHTML(center.name.toLowerCase())} ${icon("arrow")}</button></div></article>`;
}

function renderCareDirectory(useServices = false) {
  const centers = careCenters.filter(center => activeServices().some(service => service.id === center.id) && (centerServiceFilter === "all" || center.id === centerServiceFilter));
  return `<section id="care-directory" class="center-directory" aria-label="Care services and center profiles"><div class="center-filters"><div class="filter-chips" role="group" aria-label="Filter care services">${[{ id: "all", name: "All care" }, ...activeServices()].map(service => `<button type="button" data-action="filter-care" data-id="${service.id}" aria-pressed="${centerServiceFilter === service.id}">${escapeHTML(service.name)}</button>`).join("")}</div><p class="center-count" role="status">${centers.length} care ${centers.length === 1 ? "profile" : "profiles"}</p></div><div class="${useServices ? "cards" : "center-grid"}">${useServices ? serviceCards(centerServiceFilter) : centers.map(centerCard).join("") || empty("New journey requests are paused.", "Please check back for service availability.")}</div></section>`;
}

function renderCentersPage() {
  return `<div class="container section">${heading("A place in your care circle.", "One Helping Hands approach. Childcare, elderly care, and pet care, together.")}${renderCareDirectory()}<p class="service-disclaimer">These profiles explain our approach to care, not confirmed locations. Center addresses, photographs, and availability have not been supplied. Care enrollment is not available through this website.</p></div>`;
}

function openCenter(id) {
  const center = careCenters.find(item => item.id === id);
  const service = services.find(item => item.id === center.id);
  openModal(center.name, `<div class="center-detail care-${center.id}">${centerArtwork(center.id)}<p>${escapeHTML(center.summary)}</p><h3>Our approach</h3><ul class="care-features">${center.features.map(feature => `<li>${icon("check")}${escapeHTML(feature)}</li>`).join("")}</ul><div class="notice">Center addresses, photographs, opening hours, and availability are not confirmed here. Care enrollment is not available through this website.</div><p class="form-hint">Separately, you can save a pickup and drop-off request for ${money(service.price)}. This does not reserve a center place, arrange transport, or include care fees.</p>${actionButton("Plan a journey", "book-service", service.id)}</div>`);
}

function stat(label, value, symbol, color = "") {
  return `<div class="stat"><span class="icon-tile ${color}">${icon(symbol)}</span><div><small>${label}</small><strong>${value}</strong></div></div>`;
}

function bookingRow(booking) {
  const service = serviceFor(booking);
  const date = new Date(`${booking.date}T12:00:00`);
  return `<div class="booking-row"><div class="date-tile"><small>${date.toLocaleDateString("en-IN", { month: "short" })}</small><strong>${date.getDate()}</strong></div><div class="booking-details"><strong>${escapeHTML(booking.memberName)}</strong> ${badge(service.journeyName)}<div class="booking-meta">${icon("clock")}${displayTime(booking.pickupTime)} &ndash; ${displayTime(booking.dropoffTime)}<br>${icon("pin")}${escapeHTML(booking.pickup)} &rarr; ${escapeHTML(booking.dropoff)}</div><span class="badge ${booking.status === "cancelled" ? "gray" : "green"}">${booking.status === "scheduled" ? "Request saved" : booking.status === "completed" ? "Completed" : "Cancelled"}</span></div><div class="booking-end"><strong style="font-size:13px">${money(booking.price)}</strong>${booking.status === "scheduled" ? `<button class="text-button" data-action="edit-booking" data-id="${booking.id}">Edit</button><button class="text-button danger" data-action="cancel-booking" data-id="${booking.id}">Cancel</button>` : ""}</div></div>`;
}

function renderOverview() {
  const upcoming = sortedBookings().filter(booking => booking.status === "scheduled");
  return `<div class="dashboard customer-overview">${heading(`Good to see you, ${escapeHTML(state.profile.name.split(" ")[0])}.`, "Your loved ones, care services, and upcoming plans. All in one place.", actionButton("+ New booking", "book"))}
    <section class="welcome-banner"><div><div class="section-label">Your everyday, a little easier</div><h2>One family.<br>A whole circle of care.</h2><p>Explore childcare, elderly care, and pet care. Find your next step without leaving your overview.</p><div class="hero-buttons">${actionButton("Explore your care", "explore-care", "", "small")}<a class="btn secondary small" href="#family">Manage my family ${icon("arrow")}</a></div></div><div class="overview-art" aria-hidden="true">${centerArtwork("family")}</div></section>
    <div class="stats">${stat("Upcoming journeys", upcoming.length, "calendar")}${stat("Family members", state.family.length, "users", "green")}${stat("Furry companions", state.pets.length, "paw", "peach")}${stat("Completed journeys", state.bookings.filter(booking => booking.status === "completed").length, "check", "green")}</div>
    <section class="overview-care"><div class="section-header"><div><div class="section-label">Find your kind of care</div><h2 id="overview-care-title" tabindex="-1">Every chapter. Every companion.</h2></div><p>Services, journey prices, and our approach to care, together.</p></div>${renderCareDirectory(true)}<p class="service-disclaimer">Illustrations show our care approach, not actual HHCC locations. View each profile for care details. Journey prices exclude care fees; saving a request does not reserve a place or arrange transport.</p></section>
    <div class="dashboard-columns"><div><section class="panel"><div class="panel-head"><h2>Upcoming journey requests</h2><a href="#bookings" class="text-button">View all &rarr;</a></div>${upcoming.length ? upcoming.slice(0, 3).map(booking => bookingRow(booking)).join("") : empty("Your next plan starts here.", "No journey requests saved yet. Add one when you're ready.", actionButton("Plan a journey", "book", "", "small"))}</section><section class="panel"><div class="panel-head"><h2>Your updates</h2>${badge("In-app only")}</div>${renderActivity(3)}</section></div>
    <div><section class="panel"><div class="panel-head"><h2>Your care circle</h2><a href="#family" class="text-button">Manage</a></div>${[...state.family.map(person => ({ ...person, pet: false })), ...state.pets.map(person => ({ ...person, pet: true }))].map(person => `<div class="member-row">${personAvatar(person, person.pet)}<div><strong>${escapeHTML(person.name)}</strong><small>${escapeHTML(person.detail)}</small></div>${badge(person.pet ? "Pet" : "Family", person.pet ? "amber" : "")}</div>`).join("") || '<p class="form-hint">Add children, older loved ones, and pets to start planning journeys.</p>'}</section><section class="panel" style="background:#f0f5f0"><span class="icon-tile green">${icon("support")}</span><h3 style="margin:15px 0 8px">A helping hand?</h3><p class="form-hint">Questions, ideas, or just a little feedback? We're all ears.</p><a class="text-button" href="#support">Let's talk &rarr;</a></section></div></div>
  </div>`;
}

function renderMembers(kind) {
  const pet = kind === "pets";
  return `<div class="dashboard">${heading(pet ? "The furry side of your family." : "Every generation, together.", pet ? "Keep pet profiles and notes ready for journey planning." : "Add children, parents, and older loved ones to your care circle.", actionButton(pet ? "+ Add pet" : "+ Add family member", pet ? "add-pet" : "add-family"))}<div class="cards">${state[kind].map(person => `<article class="member-card">${personAvatar(person, pet)}<h2>${escapeHTML(person.name)}</h2>${badge(person.detail, pet ? "amber" : "")}<p>${escapeHTML(person.notes || "No special instructions added.")}</p><div class="member-actions"><button class="text-button" data-action="edit-${pet ? "pet" : "family"}" data-id="${person.id}">Edit details</button><button class="text-button danger" data-action="delete-${pet ? "pet" : "family"}" data-id="${person.id}">Remove</button></div></article>`).join("")}</div>${!state[kind].length ? `<section class="panel">${empty(pet ? "Make room for your companion." : "Let's meet your family.", pet ? "Add a pet to plan grooming trips, vet visits, and more." : "Add a family member to start planning their journeys.", actionButton(pet ? "Add your first pet" : "Add a family member", pet ? "add-pet" : "add-family"))}</section>` : ""}</div>`;
}

function renderBookings() {
  const bookings = sortedBookings().filter(booking => bookingFilter === "all" || booking.status === bookingFilter);
  return `<div class="dashboard">${heading("Your journeys, together.", "Manage pickup and drop-off requests. These do not confirm transport or care enrollment.", actionButton("+ New booking", "book"))}<section class="panel"><div class="toolbar"><h2 style="font-size:16px;margin:0">Your bookings</h2><div><label class="form-hint" for="booking-filter">Filter by status</label><select id="booking-filter">${["all", "scheduled", "completed", "cancelled"].map(value => `<option value="${value}"${value === bookingFilter ? " selected" : ""}>${value === "all" ? "All journeys" : value === "scheduled" ? "Saved requests" : value[0].toUpperCase() + value.slice(1)}</option>`).join("")}</select></div></div>${bookings.length ? bookings.map(booking => bookingRow(booking)).join("") : empty("No matching journey requests.", "Try another filter, or plan a new journey.", actionButton("Plan a journey", "book", "", "small"))}</section></div>`;
}

function renderPayments() {
  return `<div class="dashboard">${heading("Payments", "Clear prices. Everything in one place.")}<section class="panel">${empty("Online payments are not available yet.", "You can view and manage your bookings here. No payment has been collected.", '<a class="btn secondary" href="#bookings">View my bookings</a>')}</section></div>`;
}

function renderSupport() {
  return `<div class="${state.profile ? "dashboard" : "container section"}">${heading("A little help is always here.", "Share your thoughts or tell us how we could do better.")}<div class="support-grid"><section class="panel"><div class="panel-head"><h2>We're all ears.</h2></div>${cloudUser ? `<form id="feedback-form">${formError()}<div class="form-grid">${field("Your name", "name", "text", state.profile.name, 'maxlength="80" autocomplete="name"')}${field("Email address", "email", "email", state.profile.email, 'maxlength="120" autocomplete="email"')}</div><div class="form-grid"><div class="field"><label for="feedback-topic">What is it about?</label><select id="feedback-topic" name="topic"><option>General feedback</option><option>Booking help</option><option>Payment help</option><option>Service idea</option></select></div><div class="field"><label for="feedback-rating">Your experience</label><select id="feedback-rating" name="rating"><option value="5">5 - Loved it</option><option value="4">4 - Pretty good</option><option value="3">3 - It's okay</option><option value="2">2 - Could be better</option><option value="1">1 - Needs work</option></select></div></div><div class="field"><label for="feedback-message">Your message</label><textarea id="feedback-message" name="message" maxlength="2000" required placeholder="A little thought can make a big difference..."></textarea></div><p class="form-hint">Your feedback will be saved with your account. Email, phone, and live chat support are not available yet.</p><button class="btn" type="submit">Save feedback ${icon("arrow")}</button></form>` : empty("Your thoughts matter.", "Sign in to save feedback with your account.", actionButton("Sign in", "login"))}</section><div><section class="panel"><h2 style="font-size:17px">A few quick answers</h2><details class="faq"><summary>How are bookings handled?</summary><p>Your booking requests are saved to your account. Transport services are not available yet, so no driver is assigned.</p></details><details class="faq"><summary>Where are my details saved?</summary><p>Your family, pets, and bookings are saved to your account. Sign in on any device to access them.</p></details><details class="faq"><summary>Can I cancel a journey?</summary><p>Yes. Cancel a scheduled journey under My bookings. No payments are collected at this time.</p></details><details class="faq"><summary>Which currency are prices in?</summary><p>All prices are in Indian rupees (INR).</p></details></section></div></div></div>`;
}

function renderActivity(limit = 8) {
  return state.notifications.slice(0, limit).map(item => `<div class="activity"><span class="activity-dot"></span><div><p>${escapeHTML(item.message)}</p><small>${new Date(item.createdAt).toLocaleString("en-IN", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</small></div></div>`).join("") || '<p class="form-hint">Your family and booking updates will appear here.</p>';
}

function field(label, name, type = "text", value = "", attributes = "") {
  const id = `field-${name}-${uid()}`;
  return `<div class="field"><label for="${id}">${label}</label><input id="${id}" name="${name}" type="${type}" value="${escapeHTML(value)}" ${attributes} required></div>`;
}
function formError() { return '<p class="form-error" role="alert" hidden></p>'; }
function formActions(label) { return `<div class="form-actions"><button class="btn secondary" type="button" data-action="close-modal">Not now</button><button class="btn" type="submit">${label}</button></div>`; }
function setFormError(form, message) {
  const error = form.querySelector(".form-error");
  error.textContent = message;
  error.hidden = false;
}
function openModal(title, content, submit = null) {
  const modal = document.getElementById("modal");
  document.getElementById("modal-title").textContent = title;
  document.getElementById("modal-content").innerHTML = content;
  modalSubmit = submit;
  if (!modal.open) modal.showModal();
}
function closeModal() { document.getElementById("modal").close(); modalSubmit = null; }
function finishModal() { closeModal(); render(); }
function confirmAction(title, description, label, action) {
  openModal(title, `<form id="modal-form">${formError()}<p class="form-hint">${description}</p>${formActions(label)}</form>`, async () => { if (await action()) finishModal(); });
}

function openMember(kind, id = "") {
  const pet = kind === "pets";
  const person = state[kind].find(item => item.id === id);
  const choices = pet ? ["Dog", "Cat", "Bird", "Other pet"] : ["Child", "Parent", "Partner", "Sibling", "Other family"];
  openModal(`${person ? "Edit" : "Add"} ${pet ? "pet" : "family member"}`, `<form id="modal-form">${formError()}${field("Name", "name", "text", person?.name || "", 'maxlength="80"')}<div class="field"><label for="member-detail">${pet ? "Pet type" : "Relationship"}</label><select name="detail" id="member-detail">${choices.map(choice => `<option${choice === person?.detail ? " selected" : ""}>${choice}</option>`).join("")}</select></div><div class="field"><label for="member-notes">Care notes <span style="font-weight:400">(optional)</span></label><textarea id="member-notes" name="notes" maxlength="500" placeholder="Anything that makes their journey a little easier...">${escapeHTML(person?.notes || "")}</textarea></div>${formActions(person ? "Save changes" : pet ? "Add pet" : "Add family member")}</form>`, async (form, data) => {
    const name = data.get("name").trim();
    if (!name) { setFormError(form, "Please enter a name, not only spaces."); return; }
    await cloudChange(() => HopAlongCloud.saveMember(kind, { id: person?.id, name, detail: data.get("detail"), notes: data.get("notes").trim() }), `${name} saved to your account.`);
    finishModal();
  });
}

function removeMember(kind, id) {
  const person = state[kind].find(item => item.id === id);
  if (state.bookings.some(booking => booking.memberId === id && booking.status === "scheduled")) { toast("Cancel or complete this member's scheduled journeys before removing them."); return; }
  confirmAction(`Remove ${person.name}?`, "Their profile will be removed. Past and cancelled journeys will remain in your booking history.", "Remove", () => cloudChange(() => HopAlongCloud.removeMember(id), "Profile removed from your account."));
}

function openBooking(id = "", serviceId = "") {
  const booking = state.bookings.find(item => item.id === id);
  const available = services.filter(service => service.enabled !== false || booking?.serviceId === service.id);
  if (!available.length || (!booking && serviceId && !available.some(service => service.id === serviceId))) {
    toast("This service is not accepting new journey requests.");
    return;
  }
  if (!state.family.length && !state.pets.length) {
    openModal("First, bring someone along.", `<p class="form-hint">Add a family member or pet before planning their first journey.</p><div class="hero-buttons">${actionButton("Add family member", "add-family")}${actionButton("Add pet", "add-pet", "", "secondary")}</div>`);
    return;
  }
  const initialService = booking?.serviceId || serviceId || available.find(service => state[service.kind].length)?.id || available[0].id;
  openModal(booking ? "Update your journey request." : "Plan a pickup and drop-off.", `<form id="modal-form" data-booking-id="${escapeHTML(id)}">${formError()}<div class="form-grid"><div class="field"><label for="booking-service">Journey type</label><select id="booking-service" name="serviceId">${available.map(service => `<option value="${service.id}"${service.id === initialService ? " selected" : ""}>${escapeHTML(service.journeyName)}</option>`).join("")}</select></div><div class="field"><label for="booking-member">Who's coming along?</label><select id="booking-member" name="memberId" required></select></div></div>${field("Pickup address", "pickup", "text", booking?.pickup || "", 'maxlength="180" placeholder="e.g. 12 Park Road"')}${field("Drop-off address", "dropoff", "text", booking?.dropoff || "", 'maxlength="180" placeholder="Enter your destination address"')}${field("Journey date", "date", "date", booking?.date || dateIn(1), `min="${localDate(new Date())}"`)}<div class="form-grid">${field("Pickup time", "pickupTime", "time", booking?.pickupTime || "09:00")}${field("Drop-off time", "dropoffTime", "time", booking?.dropoffTime || "09:30")}</div><div id="booking-price" class="notice"></div><p class="form-hint">Times use your device's time zone and the selected date. Saving a request does not arrange transport or reserve a care-center place. Prices do not include care fees. New requests use the current service price when saved.</p>${formActions(booking ? "Save changes" : "Save request")}</form>`, async (form, data) => {
    const service = services.find(item => item.id === data.get("serviceId"));
    const member = state[service.kind].find(item => item.id === data.get("memberId"));
    if (!member) { setFormError(form, "Add a matching family member or pet before booking this service."); return; }
    const pickup = data.get("pickup").trim();
    const dropoff = data.get("dropoff").trim();
    if (!pickup || !dropoff) { setFormError(form, "Please provide both pickup and drop-off addresses."); return; }
    if (pickup.toLowerCase() === dropoff.toLowerCase()) { setFormError(form, "Pickup and drop-off addresses must be different."); return; }
    const date = data.get("date");
    const pickupTime = data.get("pickupTime");
    const dropoffTime = data.get("dropoffTime");
    if (new Date(`${date}T${pickupTime}`) <= new Date()) { setFormError(form, "Choose a pickup date and time in the future."); return; }
    if (dropoffTime <= pickupTime) { setFormError(form, "Drop-off time must be after pickup time on the same day."); return; }
    if (state.bookings.some(item => item.id !== id && item.status === "scheduled" && item.memberId === member.id && item.date === date && pickupTime < item.dropoffTime && dropoffTime > item.pickupTime)) { setFormError(form, "This family member or pet already has an overlapping journey. Please choose another time."); return; }
    await cloudChange(() => HopAlongCloud.saveBooking({ id: booking?.id, serviceId: service.id, memberId: member.id, pickup, dropoff, date, pickupTime, dropoffTime }), "Journey saved to your account.");
    closeModal();
    bookingFilter = "all";
    navigate("bookings");
  });
  updateBookingMembers(booking?.memberId);
}

function updateBookingMembers(selectedId = "") {
  const service = services.find(item => item.id === document.getElementById("booking-service").value);
  const members = state[service.kind];
  document.getElementById("booking-member").innerHTML = members.length ? members.map(member => `<option value="${member.id}"${member.id === selectedId ? " selected" : ""}>${escapeHTML(member.name)}</option>`).join("") : `<option value="">Add a ${service.kind === "pets" ? "pet" : "family member"} first</option>`;
  const booking = state.bookings.find(item => item.id === document.getElementById("modal-form").dataset.bookingId);
  const price = booking?.serviceId === service.id ? booking.price : service.price;
  document.getElementById("booking-price").textContent = `Journey total: ${money(price)}. No payment is collected at this time.`;
}

function cancelBooking(id) {
  const booking = state.bookings.find(item => item.id === id);
  confirmAction("A change of plans?", `Cancel ${escapeHTML(booking.memberName)}'s journey on ${displayDate(booking.date)}? There is no cancellation fee.`, "Cancel journey", () => cloudChange(() => HopAlongCloud.cancelBooking(id), "Journey cancelled."));
}

document.addEventListener("click", event => {
  if (formBusy && event.target.closest("button, a")) { event.preventDefault(); return; }
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const { action, id } = button.dataset;
  if (handleAdminAction(action, id)) return;
  const actions = {
    "staff-access": () => state.profile ? navigate("admin") : openAccountForm(false),
    "retry-catalog": refreshCatalog,
    "retry-admin-access": () => activateAccount(cloudUser),
    "set-password": () => {
      openModal("Set your account password", `<form id="modal-form">${formError()}${field("New password", "password", "password", "", 'minlength="12" maxlength="128" autocomplete="new-password"')}${field("Confirm password", "confirmation", "password", "", 'minlength="12" maxlength="128" autocomplete="new-password"')}${formActions("Save password")}</form>`, async (form, data) => {
        if (data.get("password") !== data.get("confirmation")) { setFormError(form, "Passwords do not match."); return; }
        await HopAlongCloud.updatePassword(data.get("password"));
        finishModal();
        toast("Your password has been updated.");
      });
    },
    dashboard: () => navigate("overview"),
    "view-center": () => openCenter(id),
    "filter-care": () => {
      centerServiceFilter = id;
      document.getElementById("care-directory").outerHTML = renderCareDirectory(activeRoute === "overview");
      document.querySelector(`[data-action="filter-care"][data-id="${id}"]`).focus({ preventScroll: true });
    },
    "explore-care": () => {
      const target = document.getElementById("overview-care-title");
      target.scrollIntoView({ behavior: "instant", block: "start" });
      target.focus({ preventScroll: true });
    },
    signup: () => openAccountForm(true),
    login: () => openAccountForm(false),
    signout: () => signOutAccount().catch(error => { console.error("Could not sign out:", error); toast(`Could not sign out: ${error.message}`); }),
    "retry-cloud": () => activateAccount(cloudUser),
    "retry-init": initializeCloud,
    "add-family": () => openMember("family"),
    "edit-family": () => openMember("family", id),
    "delete-family": () => removeMember("family", id),
    "add-pet": () => openMember("pets"),
    "edit-pet": () => openMember("pets", id),
    "delete-pet": () => removeMember("pets", id),
    book: () => openBooking(),
    "book-service": () => state.profile ? openBooking("", id) : openAccountForm(true),
    "edit-booking": () => openBooking(id),
    "cancel-booking": () => cancelBooking(id),
    "close-modal": closeModal
  };
  if (actions[action]) actions[action]();
});
document.addEventListener("submit", async event => {
  if (!["modal-form", "feedback-form"].includes(event.target.id)) return;
  event.preventDefault();
  if (formBusy) return;
  const form = event.target;
  const data = new FormData(form);
  formBusy = true;
  const buttons = [...form.querySelectorAll("button")];
  buttons.forEach(button => { button.disabled = true; });
  form.setAttribute("aria-busy", "true");
  try {
    if (form.id === "modal-form" && modalSubmit) await modalSubmit(form, data);
    if (form.id === "feedback-form") {
      const name = data.get("name").trim();
      const message = data.get("message").trim();
      if (!name || !message) { setFormError(form, "Please enter a name and a message, not only spaces."); return; }
      await cloudChange(() => HopAlongCloud.saveFeedback({ name, email: data.get("email").trim(), topic: data.get("topic"), rating: Number(data.get("rating")), message }), "Thank you! Your feedback has been saved.");
      render();
    }
  } catch (error) {
    console.error("Could not complete the request:", error);
    if (form.isConnected) setFormError(form, error.message);
    else toast(error.message);
  } finally {
    formBusy = false;
    form.removeAttribute("aria-busy");
    buttons.forEach(button => { button.disabled = false; });
  }
});
document.addEventListener("change", event => {
  if (event.target.id === "booking-service") updateBookingMembers();
  if (event.target.id === "booking-filter") { bookingFilter = event.target.value; render(); document.getElementById("booking-filter").focus(); }
});
document.getElementById("close-modal").addEventListener("click", () => { if (!formBusy) closeModal(); });
document.getElementById("modal").addEventListener("cancel", event => { if (formBusy) event.preventDefault(); });
document.getElementById("modal").addEventListener("close", event => {
  if (!event.target.open) {
    document.getElementById("modal-content").replaceChildren();
    modalSubmit = null;
  }
});
window.addEventListener("hashchange", () => {
  closeModal();
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
  document.getElementById("main").focus({ preventScroll: true });
});
try {
  HopAlongCloud.subscribe((event, session) => {
    if (authChanging) return;
    if (event === "SIGNED_OUT" && cloudUser) {
      accountEpoch++;
      cloudUser = null;
      cloudReady = false;
      cloudError = "";
      state = defaultState();
      isAdmin = false;
      adminRoleError = "";
      resetAdminState();
      closeModal();
      navigate("home");
      toast("Your account session ended. Sign in again to view saved records.");
    }
    if (event === "SIGNED_IN" && session && !initializing && session.user.id !== cloudUser?.id) {
      setTimeout(() => {
        if (!authChanging && session.user.id !== cloudUser?.id) { closeModal(); activateAccount(session.user); }
      }, 0);
    }
  });
} catch (error) {
  console.error("Could not subscribe to account changes:", error);
}
initializeCloud();
