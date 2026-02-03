/**
 * Basic Usage Example
 *
 * This example demonstrates the fundamental SDK operations:
 * - Initializing the SDK
 * - Identifying a customer
 * - Checking balances
 * - Consuming balances
 * - Checking entitlements
 *
 * Run with: npx ts-node basic-usage.ts
 */

import { InAppPlatform } from '@inappplatform/sdk';

async function main() {
  console.log('🚀 InApp Platform SDK - Basic Usage Example\n');

  // Step 1: Configure the SDK
  console.log('1️⃣  Configuring SDK...');
  InAppPlatform.configure({
    apiKey: 'pk_test_your_key_here',
    environment: 'sandbox',
    debug: true
  });

  // Step 2: Identify the customer
  console.log('2️⃣  Identifying customer...');
  const identifyResult = await InAppPlatform.identify('demo_user_123', {
    email: 'demo@example.com',
    country: 'US',
    customAttributes: {
      source: 'sdk_example',
      demo: true
    }
  });

  console.log(`   ✓ Customer ID: ${identifyResult.customerId}`);
  console.log(`   ✓ New customer: ${identifyResult.isNewCustomer}`);
  console.log('');

  // Step 3: Get customer info
  console.log('3️⃣  Getting customer info...');
  const customer = await InAppPlatform.getCustomer();
  console.log(`   ✓ External ID: ${customer.externalId}`);
  console.log(`   ✓ Email: ${customer.email}`);
  console.log(`   ✓ Country: ${customer.country}`);
  console.log('');

  // Step 4: Check balances
  console.log('4️⃣  Checking balances...');
  const balances = await InAppPlatform.getBalances();

  if (balances.length > 0) {
    balances.forEach(balance => {
      console.log(`   💰 ${balance.productId}: ${balance.balance}`);
    });
  } else {
    console.log('   No balances yet');
  }
  console.log('');

  // Step 5: Get specific balance
  console.log('5️⃣  Getting coin balance...');
  const coinBalance = await InAppPlatform.getBalance('coins');
  console.log(`   🪙 Coins: ${coinBalance}`);
  console.log('');

  // Step 6: Consume balance (if available)
  if (coinBalance >= 10) {
    console.log('6️⃣  Consuming 10 coins...');
    try {
      const result = await InAppPlatform.consume('coins', 10, {
        reason: 'sdk_example_purchase',
        idempotencyKey: `example_${Date.now()}`
      });

      console.log(`   ✓ Previous balance: ${result.previousBalance}`);
      console.log(`   ✓ Amount consumed: ${result.amount}`);
      console.log(`   ✓ New balance: ${result.newBalance}`);
    } catch (error: any) {
      console.error(`   ✗ Failed: ${error.message}`);
    }
  } else {
    console.log('6️⃣  Skipping consume (insufficient balance)');
  }
  console.log('');

  // Step 7: Check entitlements
  console.log('7️⃣  Checking entitlements...');
  const entitlements = await InAppPlatform.getEntitlements();

  if (entitlements.length > 0) {
    entitlements.forEach(entitlement => {
      console.log(`   🎫 ${entitlement.key}: ${entitlement.isActive ? '✓ Active' : '✗ Inactive'}`);
      if (entitlement.expiresAt) {
        console.log(`      Expires: ${new Date(entitlement.expiresAt).toLocaleDateString()}`);
      }
    });
  } else {
    console.log('   No active entitlements');
  }
  console.log('');

  // Step 8: Check specific entitlement
  console.log('8️⃣  Checking premium access...');
  const hasPremium = await InAppPlatform.hasEntitlement('premium');
  console.log(`   ${hasPremium ? '✓' : '✗'} Premium access: ${hasPremium}`);
  console.log('');

  // Step 9: Update custom attributes
  console.log('9️⃣  Updating custom attributes...');
  await InAppPlatform.updateAttributes({
    customAttributes: {
      lastExampleRun: new Date().toISOString(),
      exampleCompleted: true
    }
  });
  console.log('   ✓ Attributes updated');
  console.log('');

  console.log('✅ Example completed successfully!');
}

// Error handling
main().catch((error) => {
  console.error('❌ Example failed:', error.message);
  if (error.code) {
    console.error(`   Error code: ${error.code}`);
  }
  process.exit(1);
});
