"use strict";

window.HopAlongCloud = (() => {
  let client;

  function getClient() {
    if (!window.supabase?.createClient) {
      throw new Error("Sign-in services couldn't load. Check your internet connection and refresh the page.");
    }
    if (!client) {
      const config = window.HOPALONG_SUPABASE;
      if (!config?.url || !config.publishableKey) throw new Error("Account services are unavailable. Please try again later.");
      client = window.supabase.createClient(config.url, config.publishableKey, {
        auth: { storageKey: "hopalong-supabase-auth", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });
    }
    return client;
  }

  function unwrap(result) {
    if (result.error) {
      if (["PGRST202", "PGRST205", "42P01", "42883"].includes(result.error.code)) {
        console.error("Apply the HopAlong SQL setup or migration:", result.error);
        throw new Error("Account services are being updated. Please try again shortly.");
      }
      if (result.error.code === "23P01") throw new Error("This family member or pet already has an overlapping journey. Choose another time.");
      throw new Error(result.error.message || "We couldn't complete your request. Please try again.");
    }
    return result.data;
  }

  async function rpc(name, parameters = {}) {
    return unwrap(await getClient().rpc(name, parameters));
  }

  function memberParameters(kind, person) {
    return { p_id: person.id || null, p_kind: kind, p_name: person.name, p_detail: person.detail, p_notes: person.notes };
  }

  return {
    async session() { return unwrap(await getClient().auth.getSession()).session; },
    subscribe(callback) { return getClient().auth.onAuthStateChange(callback); },
    async signIn(email, password) { return unwrap(await getClient().auth.signInWithPassword({ email, password })); },
    async signUp(name, email, password) {
      const options = { data: { name } };
      if (location.protocol !== "file:") options.emailRedirectTo = `${location.origin}${location.pathname}`;
      return unwrap(await getClient().auth.signUp({ email, password, options }));
    },
    async signOut() { unwrap(await getClient().auth.signOut({ scope: "local" })); },
    async updatePassword(password) { unwrap(await getClient().auth.updateUser({ password })); },
    catalog() { return rpc("hopalong_catalog"); },
    isAdmin() { return rpc("hopalong_is_admin"); },
    adminDashboard(section, query, page) { return rpc("hopalong_admin_dashboard", { p_section: section, p_query: query, p_page: page }); },
    adminSaveService(service) {
      return rpc("hopalong_admin_save_service", {
        p_id: service.id, p_name: service.name, p_headline: service.headline, p_description: service.description,
        p_summary: service.summary, p_features: service.features, p_price: service.price, p_enabled: service.enabled
      });
    },
    adminSaveContent(values) { return rpc("hopalong_admin_save_content", { p_values: values }); },
    adminCancelBooking(id) { return rpc("hopalong_admin_cancel_booking", { p_id: id }); },
    adminReviewFeedback(id, reviewed) { return rpc("hopalong_admin_review_feedback", { p_id: id, p_reviewed: reviewed }); },
    async adminUserAction(input) {
      const result = await getClient().functions.invoke("hhcc-admin-users", { body: input });
      if (result.error) {
        console.error("Account administration failed:", result.error);
        const response = result.error.context;
        if (response instanceof Response) {
          const text = await response.text();
          let body;
          try { body = JSON.parse(text); }
          catch { throw new Error("Account administration is unavailable. Check the Edge Function deployment and refresh the user list before retrying."); }
          throw new Error(body.error || "Account administration failed. Refresh the user list before retrying.");
        }
        throw new Error("Account administration is unavailable. Check the Edge Function deployment and refresh the user list before retrying.");
      }
      if (!result.data?.userId) throw new Error("The account action returned an invalid response. Refresh the user list before retrying.");
      return result.data;
    },
    dashboard() { return rpc("hopalong_dashboard"); },
    saveMember(kind, person) { return rpc("hopalong_save_member", memberParameters(kind, person)); },
    removeMember(id) { return rpc("hopalong_remove_member", { p_id: id }); },
    saveBooking(booking) {
      return rpc("hopalong_save_booking", {
        p_id: booking.id || null, p_service: booking.serviceId, p_member: booking.memberId,
        p_pickup: booking.pickup, p_dropoff: booking.dropoff,
        p_starts: new Date(`${booking.date}T${booking.pickupTime}`).toISOString(),
        p_ends: new Date(`${booking.date}T${booking.dropoffTime}`).toISOString()
      });
    },
    cancelBooking(id) { return rpc("hopalong_cancel_booking", { p_id: id }); },
    saveFeedback(feedback) {
      return rpc("hopalong_add_feedback", { p_name: feedback.name, p_email: feedback.email, p_topic: feedback.topic, p_rating: feedback.rating, p_message: feedback.message });
    }
  };
})();
