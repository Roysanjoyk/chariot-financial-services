/* Consent-gated interaction measurement. Never read form fields or link contact details. */
(function () {
  "use strict";
  const id = "G-6GVKWZF6YZ", key = "chariot_pending_enquiry";
  function allowed() {
    try {
      const c = JSON.parse(localStorage.getItem("chariot_consent"));
      const age = Date.now() - Date.parse(c?.savedAt);
      return c?.version === 1 && c.analytics === true && age >= 0 && age <= 183 * 86400000 && window["ga-disable-" + id] !== true && typeof window.gtag === "function";
    } catch { return false; }
  }
  function send(name) {
    if (allowed()) window.gtag("event", name, {send_to: id, page_location: location.origin + location.pathname});
  }
  document.addEventListener("click", function (e) {
    const a = e.target.closest?.("a[href]");
    if (!a) return;
    const href = a.getAttribute("href");
    if (/^tel:/i.test(href)) send("click_to_call");
    else if (/^mailto:/i.test(href)) send("click_to_email");
    else if (a.origin === location.origin && a.pathname === "/contact/" && location.pathname !== "/contact/") send("enquiry_click");
    else if (a.origin === location.origin && a.pathname === "/pricing/") send("pricing_click");
  });
  document.addEventListener("submit", function (e) {
    if (!e.target.matches("form.contact-form") || !allowed()) return;
    try { sessionStorage.setItem(key, String(Date.now())); } catch {}
    send("enquiry_submit_attempt");
  });
  function complete() {
    if (location.pathname.replace(/\/$/, "") !== "/contact/thank-you") return;
    try {
      const stamp = Number(sessionStorage.getItem(key));
      sessionStorage.removeItem(key);
      if (stamp > 0 && Date.now() - stamp >= 0 && Date.now() - stamp < 30 * 60000) send("generate_lead");
    } catch {}
  }
  if (document.readyState === "complete") complete();
  else window.addEventListener("load", complete, {once: true});
})();
