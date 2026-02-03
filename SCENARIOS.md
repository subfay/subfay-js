# Real-World Scenarios

Complete end-to-end examples for common app monetization scenarios.

## Table of Contents

1. [Mobile Game with Virtual Currency](#scenario-1-mobile-game-with-virtual-currency)
2. [Subscription SaaS App](#scenario-2-subscription-saas-app)
3. [Freemium Fitness App](#scenario-3-freemium-fitness-app)
4. [E-Learning Platform](#scenario-4-e-learning-platform)
5. [Social Media App with Premium Features](#scenario-5-social-media-app-with-premium-features)
6. [Multiplayer Game with Battle Pass](#scenario-6-multiplayer-game-with-battle-pass)

---

## Scenario 1: Mobile Game with Virtual Currency

**App Type:** Match-3 Puzzle Game
**Monetization:** Lives system + coin purchases + power-ups
**Platforms:** iOS, Android

### Overview

Players get 5 free lives that regenerate over time. They can purchase coins to buy power-ups and extra lives.

### Implementation

#### 1. App Initialization

```typescript
// app.ts
import { InAppPlatform } from '@inappplatform/sdk';

export async function initializeApp(userId: string) {
  // Configure SDK
  InAppPlatform.configure({
    apiKey: 'pk_live_your_key',
    environment: 'production',
    offlineMode: {
      enabled: true,
      maxQueueSize: 50
    }
  });

  // Identify user
  await InAppPlatform.identify(userId, {
    customAttributes: {
      gameVersion: '2.1.0',
      platform: 'ios',
      tutorialCompleted: true
    }
  });

  // Setup listeners
  setupBalanceListeners();
  setupEntitlementListeners();
}

function setupBalanceListeners() {
  InAppPlatform.onBalanceChange((productId, newBalance, change) => {
    if (productId === 'coins') {
      updateCoinDisplay(newBalance);

      if (change > 0) {
        showCoinAnimation(`+${change}`);
      }
    } else if (productId === 'lives') {
      updateLivesDisplay(newBalance);
    }
  });
}
```

#### 2. Starting a Level

```typescript
// game/level.ts
interface LevelCost {
  lives: number;
}

export async function startLevel(levelId: number) {
  const cost: LevelCost = { lives: 1 };

  // Check if player has enough lives
  const livesBalance = await InAppPlatform.getBalance('lives');

  if (livesBalance < cost.lives) {
    // Show purchase dialog
    await showInsufficientLivesDialog();
    return false;
  }

  // Consume a life
  try {
    await InAppPlatform.consume('lives', cost.lives, {
      reason: `start_level_${levelId}`,
      idempotencyKey: `level_${levelId}_${Date.now()}`
    });

    // Start the game
    await startGamePlay(levelId);
    return true;
  } catch (error) {
    if (error.code === 'INSUFFICIENT_BALANCE') {
      showError('Not enough lives!');
      return false;
    }
    throw error;
  }
}
```

#### 3. Using Power-Ups

```typescript
// game/powerups.ts
interface PowerUp {
  id: string;
  name: string;
  cost: number;
  effect: string;
}

const POWER_UPS: PowerUp[] = [
  { id: 'hammer', name: 'Hammer', cost: 50, effect: 'destroy_single' },
  { id: 'bomb', name: 'Bomb', cost: 100, effect: 'destroy_area' },
  { id: 'rainbow', name: 'Rainbow', cost: 150, effect: 'destroy_color' }
];

export async function usePowerUp(powerUpId: string, gameSessionId: string) {
  const powerUp = POWER_UPS.find(p => p.id === powerUpId);
  if (!powerUp) return false;

  // Check balance
  const coinBalance = await InAppPlatform.getBalance('coins');

  if (coinBalance < powerUp.cost) {
    showInsufficientCoinsDialog(powerUp.cost - coinBalance);
    return false;
  }

  // Consume coins
  try {
    await InAppPlatform.consume('coins', powerUp.cost, {
      reason: `powerup_${powerUpId}`,
      idempotencyKey: `game_${gameSessionId}_powerup_${powerUpId}_${Date.now()}`
    });

    // Apply power-up effect
    applyPowerUpEffect(powerUp.effect);

    // Track analytics
    trackEvent('powerup_used', {
      powerUpId,
      cost: powerUp.cost,
      gameSessionId
    });

    return true;
  } catch (error) {
    if (error.code === 'INSUFFICIENT_BALANCE') {
      showError('Not enough coins!');
      return false;
    }
    throw error;
  }
}
```

#### 4. In-App Purchases

```typescript
// store/purchases.ts
import * as InAppPurchases from 'react-native-iap';

interface CoinPackage {
  sku: string;
  coins: number;
  price: string;
  bonusPercent?: number;
}

const COIN_PACKAGES: CoinPackage[] = [
  { sku: 'com.game.coins_100', coins: 100, price: '$0.99' },
  { sku: 'com.game.coins_500', coins: 500, price: '$3.99', bonusPercent: 25 },
  { sku: 'com.game.coins_1200', coins: 1200, price: '$7.99', bonusPercent: 50 },
  { sku: 'com.game.coins_2500', coins: 2500, price: '$14.99', bonusPercent: 100 }
];

export async function purchaseCoins(packageSku: string) {
  const pkg = COIN_PACKAGES.find(p => p.sku === packageSku);
  if (!pkg) throw new Error('Invalid package');

  try {
    showLoadingIndicator('Processing purchase...');

    // Purchase from Apple/Google
    const purchase = await InAppPurchases.requestPurchase(packageSku);

    // Record with InApp Platform
    await InAppPlatform.recordPurchase({
      storeType: Platform.OS === 'ios' ? 'Apple' : 'Google',
      storeTransactionId: purchase.transactionId,
      productId: packageSku,
      receipt: purchase.transactionReceipt
    });

    // Finish platform transaction
    await InAppPurchases.finishTransaction(purchase);

    hideLoadingIndicator();

    // Show success animation
    showPurchaseSuccessAnimation(pkg.coins);

    // Track conversion
    trackEvent('coin_purchase', {
      sku: packageSku,
      coins: pkg.coins,
      revenue: parseFloat(pkg.price.substring(1))
    });

    return true;
  } catch (error) {
    hideLoadingIndicator();

    if (error.code === 'E_USER_CANCELLED') {
      // User cancelled, no error needed
      return false;
    }

    showError('Purchase failed. Please try again.');
    trackEvent('purchase_failed', { error: error.message });
    return false;
  }
}
```

#### 5. Daily Rewards

```typescript
// rewards/daily.ts
interface DailyReward {
  day: number;
  coins: number;
  lives?: number;
}

const DAILY_REWARDS: DailyReward[] = [
  { day: 1, coins: 50 },
  { day: 2, coins: 75 },
  { day: 3, coins: 100, lives: 2 },
  { day: 4, coins: 150 },
  { day: 5, coins: 200 },
  { day: 6, coins: 300, lives: 3 },
  { day: 7, coins: 500, lives: 5 }
];

export async function claimDailyReward() {
  const customer = await InAppPlatform.getCustomer();
  const lastClaim = customer.customAttributes?.lastDailyReward;
  const currentDay = customer.customAttributes?.dailyStreak || 0;

  // Check if already claimed today
  if (lastClaim && isToday(lastClaim)) {
    showMessage('Already claimed today! Come back tomorrow.');
    return;
  }

  // Calculate reward
  const nextDay = (currentDay % 7) + 1;
  const reward = DAILY_REWARDS.find(r => r.day === nextDay)!;

  // Update attributes
  await InAppPlatform.updateAttributes({
    customAttributes: {
      lastDailyReward: new Date().toISOString(),
      dailyStreak: nextDay
    }
  });

  // Show reward screen
  showDailyRewardScreen({
    day: nextDay,
    coins: reward.coins,
    lives: reward.lives
  });

  // Note: Coins are granted by server via webhook
  // Client just updates UI optimistically
  const currentCoins = await InAppPlatform.getBalance('coins');
  updateCoinDisplay(currentCoins + reward.coins);
}

function isToday(dateString: string): boolean {
  const date = new Date(dateString);
  const today = new Date();
  return date.toDateString() === today.toDateString();
}
```

---

## Scenario 2: Subscription SaaS App

**App Type:** Project Management Tool
**Monetization:** Freemium with Pro/Team/Enterprise tiers
**Platforms:** Web, iOS, Android

### Overview

Users can create up to 3 projects for free. Pro subscription unlocks unlimited projects and premium features.

### Implementation

#### 1. Feature Gating

```typescript
// features/permissions.ts
interface FeatureAccess {
  maxProjects: number;
  maxTeamMembers: number;
  canExport: boolean;
  canIntegrate: boolean;
  prioritySupport: boolean;
  customBranding: boolean;
}

async function getFeatureAccess(): Promise<FeatureAccess> {
  const entitlements = await InAppPlatform.getEntitlements();

  const hasPro = entitlements.some(e => e.key === 'pro' && e.isActive);
  const hasTeam = entitlements.some(e => e.key === 'team' && e.isActive);
  const hasEnterprise = entitlements.some(e => e.key === 'enterprise' && e.isActive);

  if (hasEnterprise) {
    return {
      maxProjects: Infinity,
      maxTeamMembers: Infinity,
      canExport: true,
      canIntegrate: true,
      prioritySupport: true,
      customBranding: true
    };
  }

  if (hasTeam) {
    return {
      maxProjects: Infinity,
      maxTeamMembers: 25,
      canExport: true,
      canIntegrate: true,
      prioritySupport: true,
      customBranding: false
    };
  }

  if (hasPro) {
    return {
      maxProjects: Infinity,
      maxTeamMembers: 5,
      canExport: true,
      canIntegrate: false,
      prioritySupport: false,
      customBranding: false
    };
  }

  // Free tier
  return {
    maxProjects: 3,
    maxTeamMembers: 1,
    canExport: false,
    canIntegrate: false,
    prioritySupport: false,
    customBranding: false
  };
}

export async function canCreateProject(): Promise<boolean> {
  const access = await getFeatureAccess();
  const currentProjectCount = await getProjectCount();

  if (currentProjectCount >= access.maxProjects) {
    showUpgradePrompt('projects');
    return false;
  }

  return true;
}

export async function canInviteTeamMember(): Promise<boolean> {
  const access = await getFeatureAccess();
  const currentTeamSize = await getTeamSize();

  if (currentTeamSize >= access.maxTeamMembers) {
    showUpgradePrompt('team');
    return false;
  }

  return true;
}
```

#### 2. Paywall Component

```typescript
// components/Paywall.tsx
import React from 'react';
import { InAppPlatform } from '@inappplatform/sdk';

interface PaywallProps {
  feature: string;
  requiredPlan: 'pro' | 'team' | 'enterprise';
}

export function Paywall({ feature, requiredPlan }: PaywallProps) {
  const handleUpgrade = async () => {
    // Redirect to pricing page or show subscription modal
    window.location.href = `/pricing?plan=${requiredPlan}&feature=${feature}`;
  };

  return (
    <div className="paywall">
      <h2>🔒 Premium Feature</h2>
      <p>{feature} is available on {requiredPlan} plan and above.</p>

      <button onClick={handleUpgrade}>
        Upgrade to {requiredPlan}
      </button>
    </div>
  );
}

// Usage
function ExportButton() {
  const [canExport, setCanExport] = useState(false);

  useEffect(() => {
    getFeatureAccess().then(access => {
      setCanExport(access.canExport);
    });
  }, []);

  if (!canExport) {
    return <Paywall feature="Export to PDF" requiredPlan="pro" />;
  }

  return <button onClick={handleExport}>Export to PDF</button>;
}
```

#### 3. Subscription Management

```typescript
// subscription/manager.ts
export async function subscribeToStripe(priceId: string) {
  try {
    showLoadingIndicator('Setting up subscription...');

    // Create Stripe checkout session (server-side)
    const { sessionId } = await fetch('/api/create-checkout-session', {
      method: 'POST',
      body: JSON.stringify({ priceId })
    }).then(r => r.json());

    // Redirect to Stripe Checkout
    const stripe = await loadStripe(process.env.STRIPE_PUBLIC_KEY!);
    await stripe!.redirectToCheckout({ sessionId });

  } catch (error) {
    hideLoadingIndicator();
    showError('Failed to start subscription');
  }
}

// Server webhook handler (Node.js)
export async function handleStripeWebhook(event: Stripe.Event) {
  switch (event.type) {
    case 'checkout.session.completed':
      const session = event.data.object as Stripe.Checkout.Session;

      // Record subscription purchase
      await fetch('https://api.inappplatform.com/v1/purchases', {
        method: 'POST',
        headers: {
          'X-API-Key': process.env.INAPP_SERVER_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          storeType: 'Stripe',
          storeTransactionId: session.subscription as string,
          productId: session.metadata?.priceId,
          customerId: session.metadata?.inappCustomerId,
          amount: session.amount_total,
          currency: session.currency
        })
      });
      break;

    case 'customer.subscription.deleted':
      // Subscription cancelled - entitlements automatically revoked
      break;
  }
}
```

---

## Scenario 3: Freemium Fitness App

**App Type:** Workout & Nutrition Tracker
**Monetization:** Free workouts + Premium meal plans + Personal coaching credits
**Platforms:** iOS, Android

### Implementation

#### 1. Workout Access Control

```typescript
// workouts/access.ts
interface Workout {
  id: string;
  title: string;
  isPremium: boolean;
  coachingCredits?: number;
}

export async function canAccessWorkout(workout: Workout): Promise<boolean> {
  if (!workout.isPremium) {
    return true; // Free workouts always accessible
  }

  // Check premium subscription
  const hasPremium = await InAppPlatform.hasEntitlement('premium');

  if (hasPremium) {
    return true;
  }

  // Check if user has coaching credits
  if (workout.coachingCredits) {
    const credits = await InAppPlatform.getBalance('coaching_credits');
    return credits >= workout.coachingCredits;
  }

  return false;
}

export async function startWorkout(workout: Workout) {
  const canAccess = await canAccessWorkout(workout);

  if (!canAccess) {
    showWorkoutPaywall(workout);
    return;
  }

  // If workout requires credits, consume them
  if (workout.coachingCredits) {
    await InAppPlatform.consume('coaching_credits', workout.coachingCredits, {
      reason: `workout_${workout.id}`,
      idempotencyKey: `workout_${workout.id}_${Date.now()}`
    });
  }

  // Start workout
  navigateToWorkout(workout.id);
}
```

#### 2. Credits System for Coaching

```typescript
// coaching/credits.ts
interface CoachingSession {
  id: string;
  type: 'quick_question' | 'plan_review' | 'video_call';
  creditCost: number;
}

const COACHING_CREDITS = {
  quick_question: 1,
  plan_review: 3,
  video_call: 10
};

export async function bookCoachingSession(type: CoachingSession['type']) {
  const cost = COACHING_CREDITS[type];
  const balance = await InAppPlatform.getBalance('coaching_credits');

  if (balance < cost) {
    showBuyCreditsDialog(cost - balance);
    return false;
  }

  try {
    // Reserve credits
    await InAppPlatform.consume('coaching_credits', cost, {
      reason: `coaching_${type}`,
      idempotencyKey: `coaching_${type}_${Date.now()}`
    });

    // Book session
    const session = await bookSession(type);

    showSuccess(`Session booked! ${balance - cost} credits remaining.`);
    return session;
  } catch (error) {
    if (error.code === 'INSUFFICIENT_BALANCE') {
      showBuyCreditsDialog(cost - balance);
    }
    return false;
  }
}
```

---

## Scenario 4: E-Learning Platform

**App Type:** Online Course Platform
**Monetization:** Pay-per-course + Course credits + Unlimited subscription
**Platforms:** Web, Mobile

### Implementation

```typescript
// courses/enrollment.ts
interface Course {
  id: string;
  title: string;
  price: number;
  creditCost: number;
}

export async function enrollInCourse(course: Course) {
  // Check if user has unlimited subscription
  const hasUnlimited = await InAppPlatform.hasEntitlement('unlimited');

  if (hasUnlimited) {
    await enrollUser(course.id);
    showSuccess(`Enrolled in ${course.title}!`);
    return;
  }

  // Check if user has course credits
  const credits = await InAppPlatform.getBalance('course_credits');

  if (credits >= course.creditCost) {
    // Use credits
    const confirmed = await showConfirmDialog(
      `Use ${course.creditCost} credits to enroll in ${course.title}?`
    );

    if (confirmed) {
      await InAppPlatform.consume('course_credits', course.creditCost, {
        reason: `enroll_course_${course.id}`,
        idempotencyKey: `enroll_${course.id}_${Date.now()}`
      });

      await enrollUser(course.id);
      showSuccess(`Enrolled! ${credits - course.creditCost} credits remaining.`);
    }
    return;
  }

  // Show purchase options
  showCoursePaymentDialog(course);
}

async function showCoursePaymentDialog(course: Course) {
  const choice = await showDialog({
    title: `Enroll in ${course.title}`,
    options: [
      { label: `Buy Course - $${course.price}`, value: 'buy' },
      { label: `Use ${course.creditCost} Credits`, value: 'credits' },
      { label: 'Get Unlimited Access', value: 'subscription' }
    ]
  });

  switch (choice) {
    case 'buy':
      await purchaseCourse(course);
      break;
    case 'credits':
      await buyCourseCredits();
      break;
    case 'subscription':
      await showSubscriptionPlans();
      break;
  }
}
```

---

## Scenario 5: Social Media App with Premium Features

**App Type:** Photo Sharing App
**Monetization:** Free tier + Premium filters + Storage boosts
**Platforms:** iOS, Android, Web

### Implementation

```typescript
// media/filters.ts
interface Filter {
  id: string;
  name: string;
  isPremium: boolean;
  category: 'basic' | 'pro' | 'artistic';
}

export async function canUseFilter(filter: Filter): Promise<boolean> {
  if (!filter.isPremium) return true;

  const hasPremium = await InAppPlatform.hasEntitlement('premium');
  return hasPremium;
}

// storage/quota.ts
export async function getStorageQuota() {
  const entitlements = await InAppPlatform.getEntitlements();
  const hasPremium = entitlements.some(e => e.key === 'premium' && e.isActive);

  const baseQuota = 5 * 1024 * 1024 * 1024; // 5GB free

  if (hasPremium) {
    return 100 * 1024 * 1024 * 1024; // 100GB premium
  }

  // Check for storage boosts (consumable)
  const boosts = await InAppPlatform.getBalance('storage_boost_gb');
  return baseQuota + (boosts * 1024 * 1024 * 1024); // +1GB per boost
}

export async function canUploadPhoto(photoSize: number): Promise<boolean> {
  const quota = await getStorageQuota();
  const used = await getCurrentStorageUsed();

  if (used + photoSize > quota) {
    showStorageFullDialog(quota - used);
    return false;
  }

  return true;
}
```

---

## Scenario 6: Multiplayer Game with Battle Pass

**App Type:** Battle Royale Game
**Monetization:** Free battle pass + Premium battle pass + Level skips
**Platforms:** PC, Console, Mobile

### Implementation

```typescript
// battlepass/progression.ts
interface BattlePassLevel {
  level: number;
  freeReward?: Reward;
  premiumReward?: Reward;
  xpRequired: number;
}

export async function canClaimReward(level: number, isPremiumReward: boolean): Promise<boolean> {
  const customer = await InAppPlatform.getCustomer();
  const currentLevel = customer.customAttributes?.battlePassLevel || 0;

  if (currentLevel < level) {
    showMessage('Reach this level to claim reward!');
    return false;
  }

  if (isPremiumReward) {
    const hasPremiumPass = await InAppPlatform.hasEntitlement('battle_pass_premium');

    if (!hasPremiumPass) {
      showPremiumBattlePassUpsell();
      return false;
    }
  }

  return true;
}

export async function buyLevelSkip() {
  const SKIP_COST = 100; // 100 coins per level
  const balance = await InAppPlatform.getBalance('coins');

  if (balance < SKIP_COST) {
    showBuyCoinsDialog();
    return false;
  }

  await InAppPlatform.consume('coins', SKIP_COST, {
    reason: 'battle_pass_skip',
    idempotencyKey: `skip_${Date.now()}`
  });

  await InAppPlatform.updateAttributes({
    customAttributes: {
      battlePassLevel: (await getCurrentBattlePassLevel()) + 1
    }
  });

  showSuccess('Level skipped!');
  return true;
}
```

---

## Common Patterns

### Pattern 1: Try Premium Feature

```typescript
async function tryPremiumFeature(featureName: string) {
  const hasAccess = await InAppPlatform.hasEntitlement('premium');

  if (!hasAccess) {
    const choice = await showDialog({
      title: `${featureName} is Premium`,
      message: 'Upgrade to Premium to unlock this feature',
      buttons: ['Start Free Trial', 'View Plans', 'Cancel']
    });

    if (choice === 'Start Free Trial') {
      await startFreeTrial();
    } else if (choice === 'View Plans') {
      showPricingPage();
    }

    return false;
  }

  return true;
}
```

### Pattern 2: Reward Ad Watching

```typescript
async function watchRewardedAd(rewardType: string, amount: number) {
  // Show rewarded ad
  await showRewardedAd();

  // Grant reward via server (not client)
  // Server detects ad completion and calls:
  // POST /v1/customers/{id}/balances/{productId}/grant

  // Client just updates UI optimistically
  const currentBalance = await InAppPlatform.getBalance(rewardType);
  updateDisplay(currentBalance + amount);
}
```

### Pattern 3: Referral System

```typescript
async function applyReferralCode(code: string) {
  await InAppPlatform.updateAttributes({
    customAttributes: {
      referralCode: code,
      referredAt: new Date().toISOString()
    }
  });

  // Server webhook grants bonus
  // Client shows success
  showSuccess('Referral applied! Bonus coins coming soon.');
}
```

---

## Next Steps

- Review [EXAMPLES.md](./EXAMPLES.md) for code patterns
- Check [examples/](./examples/) for runnable samples
- Read [API Documentation](https://docs.inappplatform.com)
