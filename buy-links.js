/* Stripe Payment Links for the Deep Reset audios.
   Paste each link from Stripe between the quotes (it starts with https://buy.stripe.com/).
   While a link is empty, its button keeps going to Stan, so nothing breaks.
   After changing this file, bump the ?v= number where pages load buy-links.js. */
/* TEST MODE links (buy.stripe.com/test_...): no real money. Swap for the live links before this goes public. */
window.BTB_BUY = {
  "bundle":       "https://buy.stripe.com/test_5kQ5kD7T49tjdXAbsE0Ba00",
  "too-much":     "https://buy.stripe.com/test_cNicN50qCdJzg5I9kw0Ba01",
  "burnout":      "https://buy.stripe.com/test_00waEX3CO9tj2eSfIU0Ba02",
  "anxiety":      "https://buy.stripe.com/test_cNi5kD1uG8pfdXA40c0Ba03",
  "night-spiral": "https://buy.stripe.com/test_cNi5kDflwfRHf1EeEQ0Ba04",
  "before-snap":  "https://buy.stripe.com/test_fZu00ja1cdJz8Dg9kw0Ba05"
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
