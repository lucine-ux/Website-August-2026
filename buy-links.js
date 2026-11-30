/* Stripe Payment Links for the Deep Reset audios.
   Paste each link from Stripe between the quotes (it starts with https://buy.stripe.com/).
   While a link is empty, its button keeps going to Stan, so nothing breaks.
   After changing this file, bump the ?v= number where pages load buy-links.js. */
window.BTB_BUY = {
  "bundle":       "",
  "too-much":     "",
  "burnout":      "",
  "anxiety":      "",
  "night-spiral": "",
  "before-snap":  ""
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
