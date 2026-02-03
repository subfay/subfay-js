# Usage Examples

Complete examples for common use cases with the InApp Platform SDK.

## Table of Contents

- [Simple Examples](#simple-examples)
  - [Basic Setup](#basic-setup)
  - [User Identification](#user-identification)
  - [Checking Entitlements](#checking-entitlements)
  - [Managing Balances](#managing-balances)
  - [Recording Purchases](#recording-purchases)
- [Advanced Examples](#advanced-examples)
  - [Custom Attributes](#custom-attributes)
  - [Offline Mode](#offline-mode)
  - [Error Recovery](#error-recovery)
  - [Event Listeners](#event-listeners)
  - [Retry Logic](#retry-logic)

---

## Simple Examples

### Basic Setup

The simplest way to get started:

```typescript
import { InAppPlatform } from '@inappplatform/sdk';

// Initialize once at app startup
InAppPlatform.configure({
  apiKey: 'pk_live_your_key_here',
  environment: 'production'
});

// Identify the current user
await InAppPlatform.identify('user_12345');

// Ready to use!
const balance = await InAppPlatform.getBalance('coins');
console.log(`You have ${balance} coins`);
```

### User Identification

#### Simple Identification

```typescript
// Just the user ID
await InAppPlatform.identify('user_12345');
```

#### With Email

```typescript
await InAppPlatform.identify('user_12345', {
  email: 'user@example.com'
});
```

#### With Full Profile

```typescript
await InAppPlatform.identify('user_12345', {
  email: 'user@example.com',
  country: 'US',
  locale: 'en-US',
  displayName: 'John Doe'
});
```

#### On Login

```typescript
async function handleLogin(userId: string, email: string) {
  try {
    const result = await InAppPlatform.identify(userId, { email });

    if (result.isNewCustomer) {
      // Give welcome bonus
      console.log('Welcome new user!');
    } else {
      console.log('Welcome back!');
    }
  } catch (error) {
    console.error('Failed to identify user:', error);
  }
}
```

### Checking Entitlements

#### Check Single Entitlement

```typescript
const isPremium = await InAppPlatform.hasEntitlement('premium');

if (isPremium) {
  // Show premium features
  enablePremiumFeatures();
} else {
  // Show upgrade prompt
  showUpgradeButton();
}
```

#### Check Multiple Entitlements

```typescript
const [hasPremium, hasProFeatures, hasExtraLives] = await Promise.all([
  InAppPlatform.hasEntitlement('premium'),
  InAppPlatform.hasEntitlement('pro_features'),
  InAppPlatform.hasEntitlement('extra_lives')
]);

console.log('Premium:', hasPremium);
console.log('Pro Features:', hasProFeatures);
console.log('Extra Lives:', hasExtraLives);
```

#### Get All Entitlements

```typescript
const entitlements = await InAppPlatform.getEntitlements();

entitlements.forEach(entitlement => {
  console.log(`${entitlement.key}: ${entitlement.isActive}`);
  if (entitlement.expiresAt) {
    console.log(`  Expires: ${entitlement.expiresAt}`);
  }
});
```

### Managing Balances

#### Get Balance

```typescript
const coinBalance = await InAppPlatform.getBalance('coins');
console.log(`Coins: ${coinBalance}`);
```

#### Get All Balances

```typescript
const balances = await InAppPlatform.getBalances();

balances.forEach(balance => {
  console.log(`${balance.productId}: ${balance.balance}`);
});

// Output:
// coins: 150
// gems: 25
// credits: 500
```

#### Consume Balance

```typescript
// User wants to buy a power-up for 50 coins
try {
  const result = await InAppPlatform.consume('coins', 50, {
    reason: 'power_up_purchase',
    idempotencyKey: `power_up_${Date.now()}`
  });

  console.log(`Previous: ${result.previousBalance}`);
  console.log(`Spent: ${result.amount}`);
  console.log(`Remaining: ${result.newBalance}`);

  // Give the user the power-up
  grantPowerUp();
} catch (error) {
  if (error.code === 'INSUFFICIENT_BALANCE') {
    showMessage('Not enough coins! Buy more?');
  }
}
```

#### Check Before Consume

```typescript
async function buyItem(itemCost: number) {
  const balance = await InAppPlatform.getBalance('coins');

  if (balance < itemCost) {
    showInsufficientFundsDialog(itemCost - balance);
    return;
  }

  await InAppPlatform.consume('coins', itemCost, {
    reason: 'item_purchase',
    idempotencyKey: `item_${itemId}_${Date.now()}`
  });

  giveItemToUser();
}
```

### Recording Purchases

#### Apple App Store Purchase

```typescript
// After successful Apple purchase
import * as InAppPurchases from 'react-native-iap';

async function handleApplePurchase(productId: string) {
  try {
    // Purchase from Apple
    const purchase = await InAppPurchases.requestPurchase(productId);

    // Record with InApp Platform
    await InAppPlatform.recordPurchase({
      storeType: 'Apple',
      storeTransactionId: purchase.transactionId,
      productId: productId,
      receipt: purchase.transactionReceipt
    });

    // Finish Apple transaction
    await InAppPurchases.finishTransaction(purchase);

    console.log('Purchase successful!');
  } catch (error) {
    console.error('Purchase failed:', error);
  }
}
```

#### Google Play Purchase

```typescript
async function handleGooglePurchase(productId: string, purchaseToken: string) {
  await InAppPlatform.recordPurchase({
    storeType: 'Google',
    storeTransactionId: purchaseToken,
    productId: productId
  });
}
```

#### Stripe Purchase

```typescript
async function handleStripePurchase(paymentIntentId: string, productId: string) {
  await InAppPlatform.recordPurchase({
    storeType: 'Stripe',
    storeTransactionId: paymentIntentId,
    productId: productId,
    amount: 999, // $9.99 in cents
    currency: 'USD'
  });
}
```

---

## Advanced Examples

### Custom Attributes

#### Game Progress Tracking

```typescript
// Update user's game progress
await InAppPlatform.updateAttributes({
  customAttributes: {
    level: 42,
    experience: 15000,
    achievements: ['first_win', 'level_10', 'boss_defeated'],
    lastPlayedLevel: 'castle_stage_3',
    preferredCharacter: 'warrior'
  }
});
```

#### User Preferences

```typescript
await InAppPlatform.updateAttributes({
  customAttributes: {
    theme: 'dark',
    language: 'en',
    notifications: {
      email: true,
      push: true,
      marketing: false
    },
    soundEnabled: true,
    musicVolume: 0.7
  }
});
```

#### A/B Testing Cohorts

```typescript
// Assign user to A/B test variant
await InAppPlatform.identify(userId, {
  customAttributes: {
    abTestGroup: 'variant_B',
    featureFlags: {
      newUI: true,
      betaFeatures: false
    }
  }
});
```

#### VIP Tiers

```typescript
async function upgradeToVIP(tier: string) {
  await InAppPlatform.updateAttributes({
    customAttributes: {
      vipTier: tier,
      vipStartDate: new Date().toISOString(),
      vipPerks: ['exclusive_items', 'priority_support', 'bonus_rewards']
    }
  });
}
```

### Offline Mode

#### Enable Offline Support

```typescript
InAppPlatform.configure({
  apiKey: 'pk_live_...',
  offlineMode: {
    enabled: true,
    maxQueueSize: 100,
    syncInterval: 30000 // Sync every 30 seconds
  }
});
```

#### Handle Offline Operations

```typescript
async function spendCoins(amount: number, reason: string) {
  try {
    const result = await InAppPlatform.consume('coins', amount, {
      reason,
      idempotencyKey: `offline_${reason}_${Date.now()}`
    });

    // Operation succeeded (online or queued)
    updateLocalUI(result.newBalance);
  } catch (error) {
    if (error.code === 'NETWORK_ERROR') {
      // Queued for later sync
      showMessage('Saved! Will sync when online.');
      optimisticallyUpdateUI(amount);
    } else {
      throw error;
    }
  }
}
```

#### Check Sync Status

```typescript
// Get pending operations
const pending = InAppPlatform.getPendingOperations();

if (pending.length > 0) {
  console.log(`${pending.length} operations waiting to sync`);

  // Show indicator
  showSyncIndicator();
}

// Listen to sync events
InAppPlatform.onSyncStatusChange((status) => {
  switch (status) {
    case 'syncing':
      showSyncInProgress();
      break;
    case 'synced':
      showSyncSuccess();
      setTimeout(hideSyncIndicator, 2000);
      break;
    case 'error':
      showSyncError();
      break;
  }
});
```

#### Manual Sync

```typescript
// Force sync all pending operations
async function forceSyncNow() {
  try {
    await InAppPlatform.syncAll();
    console.log('Sync completed!');
  } catch (error) {
    console.error('Sync failed:', error);
  }
}

// Sync on app resume
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    InAppPlatform.syncAll();
  }
});
```

### Error Recovery

#### Automatic Retry

```typescript
async function consumeWithRetry(
  productId: string,
  amount: number,
  maxRetries: number = 3
) {
  let lastError;

  for (let i = 0; i < maxRetries; i++) {
    try {
      return await InAppPlatform.consume(productId, amount, {
        reason: 'game_action',
        idempotencyKey: `action_${Date.now()}`
      });
    } catch (error) {
      lastError = error;

      if (error.code === 'NETWORK_ERROR') {
        // Wait before retry
        await sleep(1000 * Math.pow(2, i)); // Exponential backoff
        continue;
      } else {
        // Non-recoverable error
        throw error;
      }
    }
  }

  throw lastError;
}

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
```

#### Token Refresh

```typescript
async function callAPIWithTokenRefresh<T>(
  apiCall: () => Promise<T>
): Promise<T> {
  try {
    return await apiCall();
  } catch (error) {
    if (error.code === 'INVALID_TOKEN') {
      // Re-identify to get new token
      const userId = getCurrentUserId();
      await InAppPlatform.identify(userId);

      // Retry the call
      return await apiCall();
    }
    throw error;
  }
}

// Usage
const balance = await callAPIWithTokenRefresh(() =>
  InAppPlatform.getBalance('coins')
);
```

#### Conflict Resolution

```typescript
// Handle concurrent updates
async function consumeWithConflictHandling(
  productId: string,
  amount: number
) {
  const maxAttempts = 5;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await InAppPlatform.consume(productId, amount, {
        reason: 'purchase',
        idempotencyKey: `purchase_${Date.now()}_${attempt}`
      });
    } catch (error) {
      if (error.code === 'CONFLICT') {
        // Refresh balance and retry
        await InAppPlatform.getBalance(productId);
        await sleep(100 * attempt); // Brief delay
        continue;
      }
      throw error;
    }
  }

  throw new Error('Failed after maximum attempts');
}
```

### Event Listeners

#### Balance Change Listener

```typescript
// Listen to all balance changes
const unsubscribe = InAppPlatform.onBalanceChange((productId, newBalance, change) => {
  console.log(`${productId} changed by ${change} to ${newBalance}`);

  // Update UI
  updateBalanceDisplay(productId, newBalance);

  // Show notification
  if (change > 0) {
    showNotification(`+${change} ${productId}!`);
  }

  // Check affordability
  updatePurchaseButtons(productId, newBalance);
});

// Cleanup when done
unsubscribe();
```

#### Entitlement Change Listener

```typescript
InAppPlatform.onEntitlementChange((entitlements) => {
  const hasPremium = entitlements.some(e => e.key === 'premium' && e.isActive);

  if (hasPremium) {
    unlockPremiumFeatures();
    hideAds();
  } else {
    lockPremiumFeatures();
    showAds();
  }

  // Update UI
  renderNavigationMenu(entitlements);
});
```

#### Combined Listeners

```typescript
function setupListeners() {
  // Balance updates
  InAppPlatform.onBalanceChange((productId, balance) => {
    store.dispatch(updateBalance({ productId, balance }));
  });

  // Entitlement updates
  InAppPlatform.onEntitlementChange((entitlements) => {
    store.dispatch(updateEntitlements(entitlements));
  });

  // Sync status
  InAppPlatform.onSyncStatusChange((status) => {
    store.dispatch(updateSyncStatus(status));
  });
}
```

### Retry Logic

#### Smart Retry with Backoff

```typescript
class RetryHelper {
  static async withExponentialBackoff<T>(
    operation: () => Promise<T>,
    options = {
      maxRetries: 3,
      initialDelay: 1000,
      maxDelay: 10000,
      backoffMultiplier: 2
    }
  ): Promise<T> {
    let delay = options.initialDelay;

    for (let i = 0; i <= options.maxRetries; i++) {
      try {
        return await operation();
      } catch (error) {
        if (i === options.maxRetries) {
          throw error;
        }

        if (!this.isRetryable(error)) {
          throw error;
        }

        console.log(`Retry ${i + 1}/${options.maxRetries} after ${delay}ms`);
        await sleep(delay);

        delay = Math.min(delay * options.backoffMultiplier, options.maxDelay);
      }
    }

    throw new Error('Unexpected retry failure');
  }

  private static isRetryable(error: any): boolean {
    return error.code === 'NETWORK_ERROR' || error.code === 'CONFLICT';
  }
}

// Usage
const balance = await RetryHelper.withExponentialBackoff(() =>
  InAppPlatform.getBalance('coins')
);
```

#### Circuit Breaker Pattern

```typescript
class CircuitBreaker {
  private failureCount = 0;
  private lastFailureTime = 0;
  private state: 'closed' | 'open' | 'half-open' = 'closed';

  constructor(
    private maxFailures = 5,
    private resetTimeout = 60000
  ) {}

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.state === 'open') {
      if (Date.now() - this.lastFailureTime > this.resetTimeout) {
        this.state = 'half-open';
      } else {
        throw new Error('Circuit breaker is open');
      }
    }

    try {
      const result = await operation();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess() {
    this.failureCount = 0;
    this.state = 'closed';
  }

  private onFailure() {
    this.failureCount++;
    this.lastFailureTime = Date.now();

    if (this.failureCount >= this.maxFailures) {
      this.state = 'open';
    }
  }
}

// Usage
const breaker = new CircuitBreaker();

try {
  const balance = await breaker.execute(() =>
    InAppPlatform.getBalance('coins')
  );
} catch (error) {
  console.error('Operation failed or circuit open:', error);
}
```

---

## Helper Utilities

### Balance Formatter

```typescript
function formatBalance(balance: number, productId: string): string {
  const formats: Record<string, string> = {
    coins: '🪙 {amount}',
    gems: '💎 {amount}',
    credits: '⭐ {amount}'
  };

  const format = formats[productId] || '{amount}';
  return format.replace('{amount}', balance.toLocaleString());
}

// Usage
const balance = await InAppPlatform.getBalance('coins');
console.log(formatBalance(balance, 'coins')); // "🪙 1,500"
```

### Transaction Logger

```typescript
class TransactionLogger {
  static async loggedConsume(
    productId: string,
    amount: number,
    reason: string
  ) {
    console.log(`[TX] Starting consume: ${amount} ${productId} for ${reason}`);

    try {
      const result = await InAppPlatform.consume(productId, amount, {
        reason,
        idempotencyKey: `${reason}_${Date.now()}`
      });

      console.log(`[TX] Success:`, result);
      return result;
    } catch (error) {
      console.error(`[TX] Failed:`, error);
      throw error;
    }
  }
}
```

---

## Next Steps

- See [SCENARIOS.md](./SCENARIOS.md) for complete real-world use cases
- Check [examples/](./examples/) for runnable sample apps
- Read the [API Reference](https://docs.inappplatform.com/api) for full details
