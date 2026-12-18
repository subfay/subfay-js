# Subfay web sample

A small web page that runs each Subfay flow on its own screen, the way Stripe's
samples do: pick a flow on the left, press its button, and read the call and its
result in the log. Every flow is one file in `src/flows/`, so you can copy the
part you need.

| Screen | SDK calls |
| --- | --- |
| 1. Configure | `new SubfayClient({ apiKey, baseUrl })` |
| 2. Identify | `identify`, `getCustomer`, `logout` |
| 3. Entitlements | `hasEntitlement`, `getEntitlements` |
| 4. Offering | `getCurrentOffering` (plans, current plan, paywall design) |
| 5. Check a purchase | `validatePurchase` with a sandbox transaction from your mobile app |
| 6. Balances | `getBalances`, `consumeBalance` with an idempotency key |
| 7. Experiments | `getAssignment`, `trackImpression`, `trackEvent` |

## What the web can and cannot do

- **Publishable key only.** A web page is public. Use `pk_test_…` (Sandbox) or `pk_live_…`
  (Production); the sample refuses anything else. `sk_` keys and `grantBalance` belong on your server.
- **No buying on the web yet.** Purchases come from the App Store and Google Play through the
  mobile SDKs. Paying on the web would need Stripe, which Subfay does not support for apps yet.
  Choosing a plan on the Offering screen says so.
- **Access is decided on the server.** Subfay checks each purchase with Apple or Google and grants
  the entitlements. The page only reads them. For anything valuable, check again on your own
  server with a secret key; a check in the browser can be changed by the user.
- **Restore** lives in the mobile SDKs, because it reads the store. On the web, identify the same
  user id and the entitlements are there.

## Set up your app in the Subfay dashboard

1. Create the app and add your products with their store product ids; attach them to entitlements.
2. Create an offering, add plans and mark it as current.
3. For iOS, set App Store Server Notifications in App Store Connect to the URL from the Subfay
   dashboard and choose **Version 2**. For Android, set up Real-time developer notifications.
4. Copy the publishable key.

## Run

```bash
# from the repo root: build the SDK the sample uses
npm install && npm run build

cd examples/web
cp .env.example .env    # put your pk_ key in it, or type it on the Configure screen
npm install
npm run dev
```

Open the address Vite prints. The sample builds against the SDK in this repo; in your own
project use `npm install @subfay/sdk`.

To try "Check a purchase", make a sandbox purchase in your iOS or Android app, identify the
same user id here, and paste the App Store transaction id, or the Android package name,
product id and purchase token.
