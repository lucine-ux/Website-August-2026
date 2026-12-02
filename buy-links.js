/* Stripe Payment Links for the Deep Reset audios (live, USD, tax included).
   Each buy button also has its Stripe link written straight into the page (Stan closes 28 Dec 2026),
   so if you change a link here, change the href on that audio page too.
   After changing this file, bump the ?v= number where pages load buy-links.js. */
window.BTB_BUY = {
  "bundle":       "https://buy.stripe.com/5kQ5kD2yK5d32eSfIU0Ba0f",
  "too-much":     "https://buy.stripe.com/8x27sL7T420RcTw0O00Ba0g",
  "burnout":      "https://buy.stripe.com/14A9ATehs34V5r468k0Ba0h",
  "anxiety":      "https://buy.stripe.com/eVq5kD2yKdJz1aO9kw0Ba0i",
  "night-spiral": "https://buy.stripe.com/dRm14nddo5d33iWeEQ0Ba0j",
  "before-snap":  "https://buy.stripe.com/9B6bJ1c9k5d3bPsfIU0Ba0k"
};

/* Any link or button with data-buy="too-much" (etc) goes to its Stripe link once one is set above. */
window.btbBuyUrl = function (key, fallback) { return (window.BTB_BUY && window.BTB_BUY[key]) || fallback; };
(function () {
  function swap() {
    document.querySelectorAll('[data-buy]').forEach(function (a) {
      var url = window.BTB_BUY[a.getAttribute('data-buy')];
      if (!url) return;
      a.href = url;
      a.removeAttribute('target');
      a.addEventListener('click', function () {
        try { if (window.gtag) gtag('event', 'begin_checkout', { item_id: a.getAttribute('data-buy') }); } catch (e) {}
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', swap); else swap();
})();
