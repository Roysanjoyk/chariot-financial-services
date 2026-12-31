/* Consent-gated interaction measurement. Never read form fields or link contact details. */
(function () {
  "use strict";
  if (window.chariotInteractionTracking) return;
  window.chariotInteractionTracking = true;
  const id = "G-6GVKWZF6YZ";
  function allowed() {
    try {
      const c = JSON.parse(localStorage.getItem("chariot_consent"));
      const age = Date.now() - Date.parse(c?.savedAt);
      return c?.version === 1 && c.analytics === true && age >= 0 && age <= 183 * 86400000 && window["ga-disable-" + id] !== true && typeof window.gtag === "function";
    } catch { return false; }
  }
  function send(name, details = {}) {
    if (allowed()) window.gtag("event", name, {send_to: id, page_location: location.origin + location.pathname, ...details});
  }
  document.addEventListener("click", function (e) {
    const a = e.target.closest?.("a[href]");
    if (!a) return;
    const href = a.getAttribute("href");
    if (/^tel:/i.test(href)) send("click_to_call");
    else if (/^mailto:/i.test(href)) send("click_to_email");
    else if (a.origin === location.origin && a.pathname === "/contact/" && location.pathname !== "/contact/") send("enquiry_click", {
      // Only send fixed categories, never the label or destination.
      cta_type: /consultation|arrange a conversation/i.test(a.textContent) ? "consultation" :
        /quote/i.test(a.textContent) ? "quote" : "contact",
      cta_position: a.closest("header") ? "header" : a.closest("footer") ? "footer" : a.closest(".hero") ? "hero" : "content", content_group: location.pathname.startsWith("/insights/") ? "insights" : "service_or_other"});
    else if (a.origin === location.origin && a.pathname === "/pricing/") send("pricing_click");
    else if (a.origin === location.origin && /^\/insights\/[a-z0-9-]+\/$/.test(a.pathname)) send("article_click", {article_path: a.pathname});
  });
  let started = false;
  document.addEventListener("focusin", function(e) {
    if (!started && allowed() && e.target.closest?.("form.contact-form")) { started = true; send("enquiry_start"); }
  });
  // scripts.js alone records generate_lead on a confirmed return.
  document.addEventListener("submit", function (e) {
    if (!e.target.matches("form.contact-form")) return;
    queueMicrotask(() => {
      if (!e.defaultPrevented || "sends" in (e.target.dataset || {})) send("enquiry_submit_attempt");
    });
  });
})();
