# InApp Platform TypeScript SDK

The official TypeScript/JavaScript SDK for InApp Platform - A powerful RevenueCat alternative for managing in-app purchases, subscriptions, and consumable balances.

[![npm version](https://badge.fury.io/js/@inappplatform%2Fsdk.svg)](https://www.npmjs.com/package/@inappplatform/sdk)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

## Features

✨ **Customer Management** - Identify and manage customers across platforms
🔐 **Secure Authentication** - JWT-based customer tokens with automatic refresh
💰 **Consumable Balances** - Track and manage coins, gems, credits
🎫 **Entitlements** - Check subscription and purchase entitlements
📦 **Purchase Recording** - Record purchases from Apple, Google, Stripe
🔄 **Offline Support** - Queue operations when offline, sync when online
⚡ **Type Safe** - Full TypeScript support with strong typing

## Installation

```bash
npm install @inappplatform/sdk
# or
yarn add @inappplatform/sdk
# or
pnpm add @inappplatform/sdk
```

## Quick Start

### 1. Initialize the SDK

```typescript
import { InAppPlatform } from '@inappplatform/sdk';

// Initialize with your public API key
InAppPlatform.configure({
  apiKey: 'pk_live_your_public_key_here',
  environment: 'production', // or 'sandbox'
  baseUrl: 'https://api.yourplatform.com' // optional
});
```

### 2. Identify Your Customer

```typescript
// Simple identification
await InAppPlatform.identify('user_12345');

// With user attributes
await InAppPlatform.identify('user_12345', {
  email: 'user@example.com',
  country: 'US',
  locale: 'en-US',
  customAttributes: {
    vipLevel: 'gold',
    signupSource: 'facebook'
  }
});
```

### 3. Check Entitlements

```typescript
// Check if user has premium access
const hasPremium = await InAppPlatform.hasEntitlement('premium');

if (hasPremium) {
  // Show premium features
}

// Get all entitlements
const entitlements = await InAppPlatform.getEntitlements();
console.log('Active entitlements:', entitlements);
```

### 4. Work with Consumable Balances

```typescript
// Get coin balance
const coinBalance = await InAppPlatform.getBalance('coins');
console.log(`You have ${coinBalance} coins`);

// Consume coins (e.g., buying a power-up)
try {
  const result = await InAppPlatform.consume('coins', 50, {
    reason: 'power_up_purchase',
    idempotencyKey: `power_up_${Date.now()}`
  });

  console.log(`Spent 50 coins. Remaining: ${result.newBalance}`);
} catch (error) {
  if (error.code === 'INSUFFICIENT_BALANCE') {
    // Show purchase prompt
  }
}
```

### 5. Record Purchases

```typescript
// RECOMMENDED: Record an Apple purchase using transactionId (StoreKit 2)
// Note: customerId is optional now, but will be required in future versions
await InAppPlatform.recordPurchase({
  storeType: 'Apple',
  storeTransactionId: '1000000123456789', // From StoreKit transaction
  productId: 'com.app.coins100',
  customerId: 'customer-uuid-here' // Optional: Authenticated customer (recommended)
  // No receipt needed! Uses Apple App Store Server API
});

// LEGACY: Using full receipt (deprecated, slower)
await InAppPlatform.recordPurchase({
  storeType: 'Apple',
  storeTransactionId: '1000000123456789',
  productId: 'com.app.coins100',
  receipt: base64ReceiptData, // base64-encoded receipt (old method)
  customerId: 'customer-uuid-here' // Optional but recommended
});

// The SDK automatically:
// - Verifies the purchase with Apple using App Store Server API
// - Validates customer ownership (if customerId provided)
// - Credits consumable balances
// - Updates entitlements
// - Syncs with server
```

## Core Concepts

### Authentication Flow

```
┌─────────────┐      identify()      ┌──────────────┐
│  Mobile App │ ──────────────────> │  InApp API   │
└─────────────┘                      └──────────────┘
       │                                     │
       │        JWT Token (24h)              │
       │ <─────────────────────────────────  │
       │                                     │
       │  API calls with Bearer token        │
       │ ──────────────────────────────────> │
```

The SDK automatically:
- Stores the JWT token securely
- Includes it in all API requests
- Refreshes before expiration
- Re-identifies if token is invalid

### Idempotency

All mutating operations require an idempotency key to prevent duplicate processing:

```typescript
// Safe to retry - same idempotency key
await InAppPlatform.consume('coins', 50, {
  idempotencyKey: 'purchase_power_up_abc123'
});

// Even if called twice, only processes once
await InAppPlatform.consume('coins', 50, {
  idempotencyKey: 'purchase_power_up_abc123' // Same key!
});
```

### Offline Support

The SDK queues operations when offline and syncs when connection is restored:

```typescript
// Enable offline mode
InAppPlatform.configure({
  apiKey: 'pk_live_...',
  offlineMode: {
    enabled: true,
    maxQueueSize: 100,
    syncInterval: 30000 // Sync every 30 seconds
  }
});

// This works offline - queued automatically
await InAppPlatform.consume('coins', 50, {
  reason: 'offline_purchase'
});

// Check pending operations
const pending = InAppPlatform.getPendingOperations();
console.log(`${pending.length} operations queued`);

// Manually trigger sync
await InAppPlatform.syncAll();
```

## API Reference

### Configuration

```typescript
interface SDKConfig {
  apiKey: string;                    // Required: Your public API key (pk_*)
  environment?: 'production' | 'sandbox';
  baseUrl?: string;                  // Optional: Custom API URL
  offlineMode?: {
    enabled: boolean;
    maxQueueSize?: number;
    syncInterval?: number;           // Milliseconds
  };
  debug?: boolean;                   // Enable debug logging
}

InAppPlatform.configure(config: SDKConfig): void
```

### Customer Methods

```typescript
// Identify customer
identify(
  externalId: string,
  attributes?: {
    email?: string;
    phone?: string;
    country?: string;
    locale?: string;
    displayName?: string;
    customAttributes?: Record<string, any>;
  }
): Promise<{ customerId: string; token: string; isNewCustomer: boolean }>

// Get current customer
getCustomer(): Promise<Customer>

// Update attributes
updateAttributes(attributes: {
  email?: string;
  phone?: string;
  country?: string;
  locale?: string;
  displayName?: string;
  customAttributes?: Record<string, any>;
}): Promise<Customer>

// Logout (clears local token)
logout(): void
```

### Entitlement Methods

```typescript
// Get all active entitlements
getEntitlements(): Promise<Entitlement[]>

// Check specific entitlement
hasEntitlement(key: string): Promise<boolean>
```

### Balance Methods

```typescript
// Get all balances
getBalances(): Promise<Balance[]>

// Get specific balance
getBalance(productId: string): Promise<number>

// Consume balance
consume(
  productId: string,
  amount: number,
  options: {
    reason?: string;
    idempotencyKey: string;
  }
): Promise<{
  productId: string;
  previousBalance: number;
  newBalance: number;
  amount: number;
}>
```

### Purchase Methods

```typescript
// Record a purchase
recordPurchase(data: {
  storeType: 'Apple' | 'Google' | 'Stripe';
  storeTransactionId: string;  // Transaction ID from the store
  productId: string;
  customerId?: string;         // RECOMMENDED: Authenticated customer ID (will be required in future)
  amount?: number;             // Optional (extracted from store)
  currency?: string;           // Optional (defaults to USD)
  receipt?: string;            // DEPRECATED: Use transactionId only for Apple
}): Promise<{
  transactionId: string;
  customerId: string;
  wasProcessed: boolean;
}>
```

### Event Listeners

```typescript
// Listen to balance changes
InAppPlatform.onBalanceChange((productId, newBalance, change) => {
  console.log(`${productId}: ${newBalance} (${change > 0 ? '+' : ''}${change})`);
});

// Listen to entitlement changes
InAppPlatform.onEntitlementChange((entitlements) => {
  updateUI(entitlements);
});

// Listen to sync status
InAppPlatform.onSyncStatusChange((status) => {
  if (status === 'syncing') showLoadingIndicator();
  if (status === 'synced') hideLoadingIndicator();
  if (status === 'error') showErrorMessage();
});
```

## Error Handling

The SDK uses typed errors for better error handling:

```typescript
import { InAppPlatformError, ErrorCode } from '@inappplatform/sdk';

try {
  await InAppPlatform.consume('coins', 100);
} catch (error) {
  if (error instanceof InAppPlatformError) {
    switch (error.code) {
      case ErrorCode.INSUFFICIENT_BALANCE:
        showPurchaseDialog('coins');
        break;
      case ErrorCode.CUSTOMER_NOT_FOUND:
        await InAppPlatform.identify(userId);
        break;
      case ErrorCode.NETWORK_ERROR:
        // Automatically queued for offline sync
        showMessage('Operation will sync when online');
        break;
      case ErrorCode.INVALID_TOKEN:
        await InAppPlatform.identify(userId);
        break;
      default:
        showError(error.message);
    }
  }
}
```

### Error Codes

| Code | Description |
|------|-------------|
| `INSUFFICIENT_BALANCE` | Not enough balance for consume operation |
| `CUSTOMER_NOT_FOUND` | Need to call `identify()` first |
| `INVALID_PRODUCT` | Product ID doesn't exist |
| `CONFLICT` | Concurrent update conflict (automatically retried) |
| `RATE_LIMITED` | Too many requests, slow down |
| `NETWORK_ERROR` | Network connection issue |
| `INVALID_TOKEN` | Token expired or invalid |
| `AUTHENTICATION_ERROR` | Invalid API key or token |

## Platform Integration

### React

```typescript
import { useEffect, useState } from 'react';
import { InAppPlatform } from '@inappplatform/sdk';

function useBalance(productId: string) {
  const [balance, setBalance] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadBalance = async () => {
      const bal = await InAppPlatform.getBalance(productId);
      setBalance(bal);
      setLoading(false);
    };

    loadBalance();

    // Listen for changes
    const unsubscribe = InAppPlatform.onBalanceChange((pid, newBalance) => {
      if (pid === productId) {
        setBalance(newBalance);
      }
    });

    return unsubscribe;
  }, [productId]);

  return { balance, loading };
}

// Usage
function CoinBalance() {
  const { balance, loading } = useBalance('coins');

  if (loading) return <div>Loading...</div>;
  return <div>Coins: {balance}</div>;
}
```

### React Native

```typescript
import { InAppPlatform } from '@inappplatform/sdk';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Configure with AsyncStorage for persistence
InAppPlatform.configure({
  apiKey: 'pk_live_...',
  storage: AsyncStorage
});

// iOS Purchase Example (Modern - StoreKit 2 / React Native IAP)
import * as InAppPurchases from 'react-native-iap';

async function purchaseProduct(productId: string) {
  try {
    const purchase = await InAppPurchases.requestPurchase(productId);

    // RECOMMENDED: Record with transactionId only
    await InAppPlatform.recordPurchase({
      storeType: 'Apple',
      storeTransactionId: purchase.transactionId,
      productId: productId
      // No receipt needed! Uses Apple App Store Server API
    });

    // LEGACY: If you must use receipt (not recommended)
    // await InAppPlatform.recordPurchase({
    //   storeType: 'Apple',
    //   storeTransactionId: purchase.transactionId,
    //   productId: productId,
    //   receipt: purchase.transactionReceipt // Deprecated
    // });

    // Finish the transaction
    await InAppPurchases.finishTransaction(purchase);
  } catch (error) {
    console.error('Purchase failed:', error);
  }
}
```

### Vue 3

```vue
<template>
  <div>
    <h2>Your Coins: {{ balance }}</h2>
    <button @click="buyPowerUp" :disabled="balance < 50">
      Buy Power Up (50 coins)
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { InAppPlatform } from '@inappplatform/sdk';

const balance = ref(0);

onMounted(async () => {
  balance.value = await InAppPlatform.getBalance('coins');

  InAppPlatform.onBalanceChange((productId, newBalance) => {
    if (productId === 'coins') {
      balance.value = newBalance;
    }
  });
});

async function buyPowerUp() {
  try {
    await InAppPlatform.consume('coins', 50, {
      reason: 'power_up',
      idempotencyKey: `power_up_${Date.now()}`
    });
  } catch (error) {
    if (error.code === 'INSUFFICIENT_BALANCE') {
      alert('Not enough coins!');
    }
  }
}
</script>
```

## Best Practices

### 1. Always Use Idempotency Keys

```typescript
// ✅ Good - unique, deterministic key
await InAppPlatform.consume('coins', 50, {
  idempotencyKey: `game_level_${levelId}_attempt_${attemptId}`
});

// ❌ Bad - random key, can cause duplicates
await InAppPlatform.consume('coins', 50, {
  idempotencyKey: `consume_${Math.random()}`
});
```

### 2. Handle Errors Gracefully

```typescript
// ✅ Good - specific error handling
try {
  await InAppPlatform.consume('coins', 50);
} catch (error) {
  if (error.code === 'INSUFFICIENT_BALANCE') {
    showPurchaseDialog();
  } else if (error.code === 'NETWORK_ERROR') {
    // Operation queued, continue
  } else {
    logError(error);
  }
}

// ❌ Bad - silent failure
try {
  await InAppPlatform.consume('coins', 50);
} catch (error) {
  // Nothing...
}
```

### 3. Identify Early

```typescript
// ✅ Good - identify on app start
async function initializeApp() {
  const userId = await getAuthenticatedUserId();
  await InAppPlatform.identify(userId);
  // Now safe to use other SDK methods
}

// ❌ Bad - calling methods before identify
await InAppPlatform.getBalance('coins'); // Error: CUSTOMER_NOT_FOUND
```

### 4. Use Listeners for Real-time Updates

```typescript
// ✅ Good - reactive UI updates
InAppPlatform.onBalanceChange((productId, newBalance) => {
  updateBalanceDisplay(productId, newBalance);
  checkIfCanAffordItems(productId, newBalance);
});

// ❌ Bad - polling
setInterval(async () => {
  const balance = await InAppPlatform.getBalance('coins');
  updateDisplay(balance);
}, 5000);
```

## Examples

- [Simple Examples](./EXAMPLES.md) - Common usage patterns
- [Real-world Scenarios](./SCENARIOS.md) - Complete use cases
- [Example Apps](./examples/) - Runnable code samples

## Links

- [Documentation](https://docs.inappplatform.com)
- [API Reference](https://docs.inappplatform.com/api)
- [Dashboard](https://dashboard.inappplatform.com)
- [GitHub](https://github.com/yourorg/inapp-platform)
- [Support](https://support.inappplatform.com)

## License

MIT © InApp Platform
