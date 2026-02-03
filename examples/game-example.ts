/**
 * Game Example - Virtual Currency & Power-Ups
 *
 * This example simulates a mobile game with:
 * - Coin-based economy
 * - Power-up purchases
 * - Level progression
 * - Reward system
 *
 * Run with: npx ts-node game-example.ts
 */

import { InAppPlatform } from '@inappplatform/sdk';

// Game configuration
const POWER_UPS = {
  shield: { name: 'Shield', cost: 50, icon: '🛡️' },
  speedBoost: { name: 'Speed Boost', cost: 75, icon: '⚡' },
  doublePoints: { name: 'Double Points', cost: 100, icon: '⭐' }
};

const LEVEL_REWARDS = {
  5: { coins: 100, message: 'Level 5 bonus!' },
  10: { coins: 250, message: 'Level 10 achievement!' },
  20: { coins: 500, message: 'Level 20 master!' }
};

class GameSimulator {
  private userId: string;
  private currentLevel: number = 1;

  constructor(userId: string) {
    this.userId = userId;
  }

  async initialize() {
    console.log('🎮 Initializing game...\n');

    // Configure SDK
    InAppPlatform.configure({
      apiKey: 'pk_test_your_key_here',
      environment: 'sandbox',
      debug: false
    });

    // Setup event listeners
    this.setupListeners();

    // Identify player
    const result = await InAppPlatform.identify(this.userId, {
      customAttributes: {
        gameVersion: '1.0.0',
        platform: 'demo'
      }
    });

    if (result.isNewCustomer) {
      console.log('👋 Welcome new player!');
      console.log('   Starting bonus: 500 coins\n');
    } else {
      console.log('👋 Welcome back!\n');
    }

    // Load saved progress
    const customer = await InAppPlatform.getCustomer();
    this.currentLevel = customer.customAttributes?.currentLevel || 1;
  }

  private setupListeners() {
    // Listen to balance changes
    InAppPlatform.onBalanceChange((productId, newBalance, change) => {
      if (change !== 0) {
        const icon = change > 0 ? '📈' : '📉';
        console.log(`   ${icon} Coins: ${change > 0 ? '+' : ''}${change} (Total: ${newBalance})`);
      }
    });
  }

  async showStatus() {
    const balance = await InAppPlatform.getBalance('coins');
    console.log(`📊 Status: Level ${this.currentLevel} | 🪙 Coins: ${balance}`);
    console.log('');
  }

  async playLevel(levelNumber: number) {
    console.log(`🎯 Playing Level ${levelNumber}...`);

    // Simulate gameplay
    await this.simulateGameplay();

    // Level completed!
    this.currentLevel = levelNumber;
    await InAppPlatform.updateAttributes({
      customAttributes: {
        currentLevel: levelNumber,
        lastPlayed: new Date().toISOString()
      }
    });

    console.log(`   ✓ Level ${levelNumber} completed!`);

    // Check for level rewards
    await this.checkLevelReward(levelNumber);

    console.log('');
  }

  async buyPowerUp(powerUpType: keyof typeof POWER_UPS) {
    const powerUp = POWER_UPS[powerUpType];
    console.log(`🛒 Buying ${powerUp.icon} ${powerUp.name}...`);

    const balance = await InAppPlatform.getBalance('coins');

    if (balance < powerUp.cost) {
      console.log(`   ✗ Insufficient coins! Need ${powerUp.cost - balance} more.`);
      console.log('   💡 Tip: Complete more levels or purchase coins\n');
      return false;
    }

    try {
      await InAppPlatform.consume('coins', powerUp.cost, {
        reason: `powerup_${powerUpType}`,
        idempotencyKey: `powerup_${powerUpType}_${Date.now()}`
      });

      console.log(`   ✓ ${powerUp.name} purchased!`);
      console.log('');
      return true;
    } catch (error: any) {
      console.error(`   ✗ Purchase failed: ${error.message}\n`);
      return false;
    }
  }

  async simulatePurchase(packageName: string, coins: number) {
    console.log(`💳 Simulating purchase: ${packageName}...`);

    // Simulate purchase (in real app, this would be Apple/Google purchase)
    await InAppPlatform.recordPurchase({
      storeType: 'Stripe',
      storeTransactionId: `demo_txn_${Date.now()}`,
      productId: packageName,
      amount: 999, // $9.99
      currency: 'USD'
    });

    console.log(`   ✓ Purchase successful!`);
    console.log(`   📦 Package: ${packageName}`);
    console.log('');
  }

  private async checkLevelReward(level: number) {
    const reward = LEVEL_REWARDS[level as keyof typeof LEVEL_REWARDS];

    if (reward) {
      console.log(`   🎁 ${reward.message}`);
      console.log(`   📦 Reward: ${reward.coins} coins`);

      // Note: In production, rewards are granted server-side via webhooks
      // Here we simulate the UI update
    }
  }

  private async simulateGameplay() {
    // Simulate game time
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  async showShop() {
    console.log('🏪 Power-Up Shop');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━');

    const balance = await InAppPlatform.getBalance('coins');

    Object.entries(POWER_UPS).forEach(([key, powerUp]) => {
      const canAfford = balance >= powerUp.cost;
      const affordIcon = canAfford ? '✓' : '✗';

      console.log(`${powerUp.icon} ${powerUp.name}`);
      console.log(`   Cost: ${powerUp.cost} coins ${affordIcon}`);
    });

    console.log('');
  }
}

// Main game loop
async function runGameDemo() {
  console.log('═══════════════════════════════════════');
  console.log('  🎮 GAME DEMO - Virtual Currency');
  console.log('═══════════════════════════════════════\n');

  const game = new GameSimulator('demo_player_456');

  try {
    // Initialize game
    await game.initialize();
    await game.showStatus();

    // Scenario 1: Play some levels
    console.log('📖 Scenario 1: Playing Levels');
    console.log('─────────────────────────────');
    await game.playLevel(1);
    await game.playLevel(2);
    await game.playLevel(3);
    await game.showStatus();

    // Scenario 2: Shop interaction
    console.log('📖 Scenario 2: Shopping');
    console.log('─────────────────────────────');
    await game.showShop();

    // Try to buy a power-up
    await game.buyPowerUp('shield');
    await game.showStatus();

    // Scenario 3: Continue playing
    console.log('📖 Scenario 3: More Progress');
    console.log('─────────────────────────────');
    await game.playLevel(4);
    await game.playLevel(5); // Level 5 has a reward!
    await game.showStatus();

    // Scenario 4: Buy another power-up
    console.log('📖 Scenario 4: Another Purchase');
    console.log('─────────────────────────────');
    await game.buyPowerUp('speedBoost');
    await game.showStatus();

    // Scenario 5: Simulate IAP
    console.log('📖 Scenario 5: In-App Purchase');
    console.log('─────────────────────────────');
    await game.simulatePurchase('coins_1000', 1000);
    await game.showStatus();

    // Final shop visit
    console.log('📖 Final Shop Check');
    console.log('─────────────────────────────');
    await game.showShop();

    console.log('═══════════════════════════════════════');
    console.log('  ✅ DEMO COMPLETED SUCCESSFULLY!');
    console.log('═══════════════════════════════════════');

  } catch (error: any) {
    console.error('❌ Demo failed:', error.message);
    if (error.code) {
      console.error(`   Error code: ${error.code}`);
    }
    process.exit(1);
  }
}

// Run the demo
runGameDemo();
