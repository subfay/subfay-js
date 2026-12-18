# SDK Examples

Runnable code examples demonstrating InApp Platform SDK integration.

> **New:** [`web/`](web/README.md) is a runnable web page with one screen per flow
> (configure, identify, entitlements, offering, purchase check, balances, experiments).
> The older `.ts` files below predate the current API.

## Prerequisites

1. Install the SDK:
```bash
npm install @subfay/sdk
# or
yarn add @subfay/sdk
```

2. Get your API key from the [dashboard](https://dashboard.inappplatform.com)

3. Update the `apiKey` in each example file with your key

## Examples

### 1. Basic Usage (`basic-usage.ts`)

**What it demonstrates:**
- SDK initialization
- Customer identification
- Balance queries
- Consuming balances
- Checking entitlements
- Updating attributes

**Run it:**
```bash
npx ts-node basic-usage.ts
```

**Expected output:**
```
🚀 InApp Platform SDK - Basic Usage Example

1️⃣  Configuring SDK...
2️⃣  Identifying customer...
   ✓ Customer ID: 123e4567-e89b-12d3-a456-426614174000
   ✓ New customer: false

3️⃣  Getting customer info...
   ✓ External ID: demo_user_123
   ✓ Email: demo@example.com
   ✓ Country: US

...
```

---

### 2. Game Example (`game-example.ts`)

**What it demonstrates:**
- Virtual currency system
- Power-up shop
- Level progression
- Reward system
- Purchase flow
- Event listeners

**Run it:**
```bash
npx ts-node game-example.ts
```

**Expected output:**
```
═══════════════════════════════════════
  🎮 GAME DEMO - Virtual Currency
═══════════════════════════════════════

🎮 Initializing game...

👋 Welcome back!

📊 Status: Level 1 | 🪙 Coins: 500

📖 Scenario 1: Playing Levels
─────────────────────────────
🎯 Playing Level 1...
   ✓ Level 1 completed!

...
```

---

### 3. React Example (`react-example.tsx`)

**What it demonstrates:**
- React context provider
- Custom hooks (`useBalance`, `useEntitlement`)
- Balance display component
- Purchase button component
- Premium feature gate
- Subscription status component

**Usage:**

```tsx
import { InAppProvider, useBalance, PremiumGate } from './react-example';

function App() {
  return (
    <InAppProvider apiKey="pk_test_..." environment="sandbox">
      <MyComponent />
    </InAppProvider>
  );
}

function MyComponent() {
  const { balance, consume } = useBalance('coins');

  return (
    <div>
      <h1>Coins: {balance}</h1>

      <button onClick={() => consume(50, 'power_up')}>
        Buy Power-Up (50 coins)
      </button>

      <PremiumGate entitlementKey="premium">
        <h2>Premium Content</h2>
      </PremiumGate>
    </div>
  );
}
```

**Components included:**
- `InAppProvider` - SDK configuration wrapper
- `BalanceDisplay` - Shows balance with icon
- `PurchaseButton` - Purchase with balance check
- `PremiumGate` - Hide/show based on entitlement
- `SubscriptionStatus` - Display subscription info

**Hooks included:**
- `useBalance(productId)` - Get balance with real-time updates
- `useEntitlement(key)` - Check entitlement access
- `useBalances()` - Get all balances

---

## Running with Different Environments

### Sandbox (Testing)

```typescript
InAppPlatform.configure({
  apiKey: 'pk_test_your_sandbox_key',
  environment: 'sandbox',
  debug: true
});
```

### Production

```typescript
InAppPlatform.configure({
  apiKey: 'pk_live_your_production_key',
  environment: 'production',
  debug: false
});
```

---

## Common Patterns

### Pattern 1: Check Before Consume

```typescript
const balance = await InAppPlatform.getBalance('coins');

if (balance >= cost) {
  await InAppPlatform.consume('coins', cost, {
    reason: 'purchase',
    idempotencyKey: `purchase_${Date.now()}`
  });
  // Give item
} else {
  // Show insufficient funds
}
```

### Pattern 2: Feature Gate

```typescript
const hasPremium = await InAppPlatform.hasEntitlement('premium');

if (hasPremium) {
  showPremiumFeature();
} else {
  showUpgradePrompt();
}
```

### Pattern 3: Real-time Updates

```typescript
InAppPlatform.onBalanceChange((productId, newBalance) => {
  updateUI(productId, newBalance);
});
```

### Pattern 4: Error Handling

```typescript
try {
  await InAppPlatform.consume('coins', 100, {
    reason: 'item',
    idempotencyKey: `item_${Date.now()}`
  });
} catch (error) {
  if (error.code === 'INSUFFICIENT_BALANCE') {
    showPurchaseDialog();
  } else {
    showError(error.message);
  }
}
```

---

## Testing Your Integration

### 1. Install and Configure

```typescript
import { SubfayClient } from '@subfay/sdk';

InAppPlatform.configure({
  apiKey: 'pk_test_...',
  environment: 'sandbox',
  debug: true  // Enable console logs
});
```

### 2. Identify a Test User

```typescript
await InAppPlatform.identify('test_user_123');
```

### 3. Grant Test Balance

Use the dashboard to grant test balances:
1. Go to Customers
2. Find your test user
3. Click "Grant Balance"
4. Add coins/credits for testing

### 4. Test Purchase Flow

```typescript
// Test consume
await InAppPlatform.consume('coins', 50, {
  reason: 'test_purchase',
  idempotencyKey: `test_${Date.now()}`
});
```

### 5. Verify Entitlements

```typescript
const hasPremium = await InAppPlatform.hasEntitlement('premium');
console.log('Premium access:', hasPremium);
```

---

## Troubleshooting

### "Customer not found" Error

Make sure to call `identify()` before other SDK methods:

```typescript
await InAppPlatform.identify(userId);
// Now safe to use other methods
await InAppPlatform.getBalance('coins');
```

### "Insufficient balance" Error

Check balance before consuming:

```typescript
const balance = await InAppPlatform.getBalance('coins');
if (balance >= cost) {
  // Safe to consume
}
```

### "Invalid token" Error

Token expired. Re-identify:

```typescript
await InAppPlatform.identify(userId);
```

### Network Errors

Enable offline mode:

```typescript
InAppPlatform.configure({
  apiKey: '...',
  offlineMode: {
    enabled: true
  }
});
```

---

## Next Steps

1. Review the [main documentation](../README.md)
2. See [EXAMPLES.md](../EXAMPLES.md) for more patterns
3. Read [SCENARIOS.md](../SCENARIOS.md) for complete use cases
4. Check the [API Reference](https://docs.inappplatform.com/api)

## Need Help?

- 📧 Email: support@inappplatform.com
- 💬 Discord: [Join our community](https://discord.gg/inappplatform)
- 📚 Docs: https://docs.inappplatform.com
- 🐛 Issues: https://github.com/yourorg/inapp-platform-sdk/issues
