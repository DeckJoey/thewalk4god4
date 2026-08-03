# Give / Donation Form — Setup Guide

This gives you a full giving flow:
**give.html → verify-phone.html → verify-code.html → Stripe Checkout → give-success.html**

Your Stripe secret key and Twilio credentials never touch the browser — they live only in
Netlify's environment variables and are used inside serverless functions.

## Files
- `give.html` — the donation form (gift type, frequency, fund, amount)
- `verify-phone.html` — "enter your mobile number" step
- `verify-code.html` — "enter the code we texted you" step
- `give-success.html` — thank-you page after payment
- `netlify/functions/send-verification.js` — sends the SMS code via Twilio Verify
- `netlify/functions/check-verification.js` — checks the code the person typed
- `netlify/functions/create-checkout-session.js` — creates the Stripe Checkout session (only after phone is verified)
- `netlify.toml` — Netlify config
- `package.json` — declares the `stripe` and `twilio` npm packages the functions need

## 1. Set up Stripe (for payments)
See the Stripe steps from before: get your secret key from
**Stripe Dashboard → Developers → API keys**.

## 2. Set up Twilio (for the SMS code)
1. Sign up at https://www.twilio.com/try-twilio (free trial includes some SMS credit)
2. In the Twilio Console, go to **Verify → Services → Create new Service**
   (name it anything, e.g. "Walk 4 God Giving") — copy the **Service SID** (starts with `VA...`)
3. From the main Console dashboard, copy your **Account SID** and **Auth Token**

⚠️ Note: while on Twilio's free trial, you can only send codes to phone numbers you've manually
verified in the Twilio Console (**Phone Numbers → Verified Caller IDs**). To text *any* phone
number, you'll need to add a small amount of billing credit to your Twilio account.

## 3. Push these files to a GitHub repo
Create a new repo (e.g. `walk4god-give`) and add all files in this folder to it.

## 4. Connect the repo to Netlify
1. Go to https://app.netlify.com → **Add new site → Import an existing project**
2. Pick your repo
3. Build settings: leave build command empty, publish directory as `.` (already set in `netlify.toml`)
4. Deploy

## 5. Add your environment variables
In Netlify: **Site settings → Environment variables**, add:
- `STRIPE_SECRET_KEY` = your Stripe secret key
- `SITE_URL` = your live Netlify URL (e.g. `https://walk4god.netlify.app`)
- `TWILIO_ACCOUNT_SID` = from Twilio Console
- `TWILIO_AUTH_TOKEN` = from Twilio Console
- `TWILIO_VERIFY_SERVICE_SID` = the `VA...` Service SID you created in step 2

Redeploy after adding these (Netlify → Deploys → Trigger deploy).

## 6. Test it
- Visit `https://yoursite.netlify.app/give.html`
- Pick an amount → Next → enter your own verified phone number → you should receive a real text
  with a code → enter it → confirm → redirected to Stripe checkout
- Use Stripe's test card `4242 4242 4242 4242` (only works with your `sk_test_...` key)

## 7. Link the "Give" button on your main site
On your main `index.html`, point the Give button/link to:
```html
<a href="give.html">Give</a>
```

## Notes
- Recurring gifts only support **weekly** and **monthly** (Stripe's native subscription intervals).
- The $1 minimum is enforced both in the browser and again inside the checkout-session function.
- Phone verification currently only supports **US numbers** (+1, 10 digits). If you need
  international numbers, the phone input and validation regex in `send-verification.js` and
  `verify-phone.html` would need to be loosened.
- The phone number is currently just used to verify the person and is passed along as metadata
  on the Stripe Checkout session (search "phone" in `create-checkout-session.js`) — nothing is
  stored anywhere else unless you add that yourself.

## 8. Admin Dashboard (giving stats, social clicks, account management)

There's a private admin area, **not linked anywhere on the public site** — only reachable if you
go directly to the URL:

- `yoursite.netlify.app/admin-login.html` — sign in
- `yoursite.netlify.app/admin.html` — the dashboard (charts + recent gifts)
- `yoursite.netlify.app/admin-accounts.html` — add accounts, set permissions, view/log out devices

### How it works
- **Storage:** Netlify Blobs, which is built into your Netlify account already — no extra signup,
  no extra cost, nothing to configure beyond the env vars below.
- **Login:** one permanent "owner" login (email/phone + a master password you set), plus any
  additional accounts you create from the Accounts page, each with their own permissions:
  - **View giving stats** — gift amounts, categories, and donor emails
  - **View social stats** — which platforms people click on
  - **Manage accounts** — add/remove people, change permissions, log out their devices
- **Devices:** every time someone logs in, that browser/device shows up on the Accounts page.
  You (or anyone with "Manage accounts") can log out any specific device at any time.
- **What's tracked:**
  - Every completed gift (email, amount, category, one-time vs. recurring) — logged straight from
    the Stripe webhook, so it only reflects real, completed gifts, never just clicks.
  - Every click on a social link (YouTube, Instagram, TikTok) — which platform, when.
  - The give funnel — how many people start the Give flow, verify their phone, and complete a gift.

### Required new environment variables
In Netlify: **Site settings → Environment variables**, add:
- `ADMIN_OWNER_IDENTIFIER` — the email or phone number you'll use to log in as the owner
  (e.g. `you@thewalk4god.com`)
- `ADMIN_MASTER_PASSWORD` — your permanent password for that owner login. Keep this safe — it's
  your recovery key and always works, even if something goes wrong with a regular account.
- `ADMIN_TOKEN_SECRET` — any long random string (this signs login sessions; it doesn't need to be
  memorable, just random and secret — e.g. generate one at
  [randomkeygen.com](https://randomkeygen.com) and paste a 64-character one in).

### Optional environment variables
- `ALERT_EMAIL` — if set, you'll get an email (via Resend, same as your giving receipts) any time
  a recurring donor's card gets declined, so you can follow up before you lose them.

Redeploy after adding these.

### If you see "MissingBlobsEnvironmentError" in your function logs
Netlify Blobs is supposed to auto-detect its credentials, but that only works reliably on
sites deployed through a Git-connected build. If you see this error, add two more env vars as
a manual fallback:
- `NETLIFY_SITE_ID` — find it at **Site settings → General → Site details → Site ID**
- `NETLIFY_BLOBS_TOKEN` — a Personal Access Token: **User settings (top-right avatar) →
  Applications → New access token**

Redeploy again after adding these two.

### One more Stripe setting
So that recurring donors' 2nd, 3rd, etc. payments show up in the giving stats, and so the new
retention chart and failed-payment alerts work, go to **Stripe Dashboard → Developers →
Webhooks → your endpoint** and make sure these events are checked, in addition to
`checkout.session.completed`:
- `invoice.paid`
- `invoice.payment_failed`
- `customer.subscription.deleted`

### Using it day to day
1. Go to `/admin-login.html`, sign in with your owner email/phone + master password. Check
   "Remember this device for 30 days" on a device you trust so you're not signing in constantly.
2. On the dashboard, pick a date range and watch the charts update — giving over time, by
   category, one-time vs. recurring, recurring giver retention, social clicks, traffic sources,
   page views, and the give funnel. Any failed recurring payments show in a red banner at the top.
3. Click **Export CSV** above the gifts table any time you need the raw numbers for your own
   bookkeeping or taxes.
4. To add a helper (e.g. someone who just needs to see giving stats), go to **Accounts**, fill in
   their email/phone + a temporary password, check the permissions they should have, and share
   that password with them directly — they log in themselves at `/admin-login.html`.
5. If a device shouldn't be logged in anymore (lost phone, ex-volunteer, etc.), find that account
   on the Accounts page and click **Log out** next to the device.
6. The **Recent activity** log at the bottom of the Accounts page shows every login, account
   change, and device logout, so there's a record if more than one person has access.
