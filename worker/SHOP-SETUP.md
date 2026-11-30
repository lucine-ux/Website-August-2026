# Selling the Deep Reset audios with Stripe (btb-shop)

1. Stripe Payment Link per product. After payment: redirect to
   `https://www.backtobreath.net.au/thanks?session_id={CHECKOUT_SESSION_ID}`
2. Paste each link into `buy-links.js`. Empty links keep going to Stan.
3. Cloudflare worker `btb-shop` runs `worker/shop-worker.js` (paste in the dashboard).
   - R2 binding `AUDIOS` → bucket `btb-audios` with too-much.mp3, burnout.mp3, anxiety.mp3, night-spiral.mp3, before-snap.mp3
   - Secret `STRIPE_TEST_KEY` (rk_test_...) and later `STRIPE_KEY` (rk_live_...), restricted keys with Checkout Sessions: Read
4. Product names in Stripe must contain: "too much", "burnt out", "anxiety", "night spiral", "snap", or "bundle" so the worker knows which audio to give.

The audio files never go in this repo (it's public).
