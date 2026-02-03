/**
 * React Example - Hooks & Components
 *
 * This example shows how to integrate InApp Platform SDK
 * with React applications using custom hooks and components.
 *
 * Features:
 * - Custom hooks for balances and entitlements
 * - Real-time updates with listeners
 * - Balance display component
 * - Purchase button component
 *
 * Usage:
 * import { useBalance, useEntitlement } from './react-example';
 */

import React, { useEffect, useState, useCallback, createContext, useContext } from 'react';
import { InAppPlatform } from '@inappplatform/sdk';

// ============================================================================
// Context & Provider
// ============================================================================

interface InAppContextValue {
  isInitialized: boolean;
  customerId: string | null;
}

const InAppContext = createContext<InAppContextValue>({
  isInitialized: false,
  customerId: null
});

interface InAppProviderProps {
  apiKey: string;
  environment?: 'production' | 'sandbox';
  children: React.ReactNode;
}

export function InAppProvider({ apiKey, environment = 'production', children }: InAppProviderProps) {
  const [isInitialized, setIsInitialized] = useState(false);
  const [customerId, setCustomerId] = useState<string | null>(null);

  useEffect(() => {
    // Configure SDK
    InAppPlatform.configure({
      apiKey,
      environment
    });

    setIsInitialized(true);
  }, [apiKey, environment]);

  return (
    <InAppContext.Provider value={{ isInitialized, customerId }}>
      {children}
    </InAppContext.Provider>
  );
}

// ============================================================================
// Custom Hooks
// ============================================================================

/**
 * Hook to manage balance for a product
 */
export function useBalance(productId: string) {
  const [balance, setBalance] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load initial balance
  useEffect(() => {
    const loadBalance = async () => {
      try {
        setLoading(true);
        const bal = await InAppPlatform.getBalance(productId);
        setBalance(bal);
        setError(null);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadBalance();
  }, [productId]);

  // Listen for real-time updates
  useEffect(() => {
    const unsubscribe = InAppPlatform.onBalanceChange((pid, newBalance) => {
      if (pid === productId) {
        setBalance(newBalance);
      }
    });

    return unsubscribe;
  }, [productId]);

  // Consume function
  const consume = useCallback(async (amount: number, reason: string) => {
    try {
      const result = await InAppPlatform.consume(productId, amount, {
        reason,
        idempotencyKey: `${reason}_${Date.now()}`
      });
      return result;
    } catch (err: any) {
      setError(err.message);
      throw err;
    }
  }, [productId]);

  return {
    balance,
    loading,
    error,
    consume
  };
}

/**
 * Hook to check entitlement status
 */
export function useEntitlement(entitlementKey: string) {
  const [hasAccess, setHasAccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [expiresAt, setExpiresAt] = useState<Date | null>(null);

  useEffect(() => {
    const checkEntitlement = async () => {
      try {
        setLoading(true);
        const hasIt = await InAppPlatform.hasEntitlement(entitlementKey);
        setHasAccess(hasIt);

        // Get full entitlement details
        const entitlements = await InAppPlatform.getEntitlements();
        const entitlement = entitlements.find(e => e.key === entitlementKey);

        if (entitlement?.expiresAt) {
          setExpiresAt(new Date(entitlement.expiresAt));
        }
      } catch (err) {
        console.error('Failed to check entitlement:', err);
      } finally {
        setLoading(false);
      }
    };

    checkEntitlement();

    // Listen for entitlement changes
    const unsubscribe = InAppPlatform.onEntitlementChange((entitlements) => {
      const entitlement = entitlements.find(e => e.key === entitlementKey);
      setHasAccess(entitlement?.isActive || false);

      if (entitlement?.expiresAt) {
        setExpiresAt(new Date(entitlement.expiresAt));
      } else {
        setExpiresAt(null);
      }
    });

    return unsubscribe;
  }, [entitlementKey]);

  return {
    hasAccess,
    loading,
    expiresAt
  };
}

/**
 * Hook to get all balances
 */
export function useBalances() {
  const [balances, setBalances] = useState<Array<{ productId: string; balance: number }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadBalances = async () => {
      try {
        setLoading(true);
        const bals = await InAppPlatform.getBalances();
        setBalances(bals);
      } catch (err) {
        console.error('Failed to load balances:', err);
      } finally {
        setLoading(false);
      }
    };

    loadBalances();

    // Listen for updates
    const unsubscribe = InAppPlatform.onBalanceChange(() => {
      loadBalances();
    });

    return unsubscribe;
  }, []);

  return { balances, loading };
}

// ============================================================================
// Components
// ============================================================================

/**
 * Balance Display Component
 */
interface BalanceDisplayProps {
  productId: string;
  icon?: string;
  label?: string;
}

export function BalanceDisplay({ productId, icon = '🪙', label }: BalanceDisplayProps) {
  const { balance, loading, error } = useBalance(productId);

  if (loading) {
    return <div className="balance-display loading">Loading...</div>;
  }

  if (error) {
    return <div className="balance-display error">Error: {error}</div>;
  }

  return (
    <div className="balance-display">
      <span className="icon">{icon}</span>
      <span className="label">{label || productId}:</span>
      <span className="amount">{balance.toLocaleString()}</span>
    </div>
  );
}

/**
 * Purchase Button Component
 */
interface PurchaseButtonProps {
  productId: string;
  cost: number;
  label: string;
  onPurchase: () => void | Promise<void>;
}

export function PurchaseButton({ productId, cost, label, onPurchase }: PurchaseButtonProps) {
  const { balance, consume } = useBalance(productId);
  const [isPurchasing, setIsPurchasing] = useState(false);

  const canAfford = balance >= cost;

  const handleClick = async () => {
    if (!canAfford || isPurchasing) return;

    setIsPurchasing(true);

    try {
      await consume(cost, label);
      await onPurchase();
    } catch (error: any) {
      if (error.code === 'INSUFFICIENT_BALANCE') {
        alert('Not enough balance!');
      } else {
        alert('Purchase failed');
      }
    } finally {
      setIsPurchasing(false);
    }
  };

  return (
    <button
      onClick={handleClick}
      disabled={!canAfford || isPurchasing}
      className={`purchase-button ${!canAfford ? 'disabled' : ''}`}
    >
      {isPurchasing ? 'Processing...' : `${label} (${cost} coins)`}
    </button>
  );
}

/**
 * Premium Feature Gate Component
 */
interface PremiumGateProps {
  entitlementKey: string;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function PremiumGate({ entitlementKey, children, fallback }: PremiumGateProps) {
  const { hasAccess, loading } = useEntitlement(entitlementKey);

  if (loading) {
    return <div>Loading...</div>;
  }

  if (!hasAccess) {
    return fallback || (
      <div className="premium-gate">
        <h3>🔒 Premium Feature</h3>
        <p>Upgrade to access this feature</p>
        <button onClick={() => window.location.href = '/pricing'}>
          View Plans
        </button>
      </div>
    );
  }

  return <>{children}</>;
}

/**
 * Subscription Status Component
 */
interface SubscriptionStatusProps {
  entitlementKey: string;
}

export function SubscriptionStatus({ entitlementKey }: SubscriptionStatusProps) {
  const { hasAccess, loading, expiresAt } = useEntitlement(entitlementKey);

  if (loading) {
    return <div>Loading subscription status...</div>;
  }

  if (!hasAccess) {
    return (
      <div className="subscription-status inactive">
        <span>❌ No active subscription</span>
        <button onClick={() => window.location.href = '/subscribe'}>
          Subscribe Now
        </button>
      </div>
    );
  }

  return (
    <div className="subscription-status active">
      <span>✅ Premium Active</span>
      {expiresAt && (
        <span className="expires">
          Renews: {expiresAt.toLocaleDateString()}
        </span>
      )}
    </div>
  );
}

// ============================================================================
// Example App Component
// ============================================================================

export function ExampleApp() {
  const [userId, setUserId] = useState('demo_user');

  useEffect(() => {
    // Identify user on mount
    InAppPlatform.identify(userId);
  }, [userId]);

  return (
    <InAppProvider apiKey="pk_test_your_key" environment="sandbox">
      <div className="app">
        <header>
          <h1>My App</h1>
          <BalanceDisplay productId="coins" icon="🪙" label="Coins" />
          <SubscriptionStatus entitlementKey="premium" />
        </header>

        <main>
          <section className="shop">
            <h2>Shop</h2>

            <PurchaseButton
              productId="coins"
              cost={50}
              label="Shield Power-Up"
              onPurchase={async () => {
                console.log('Shield purchased!');
              }}
            />

            <PurchaseButton
              productId="coins"
              cost={100}
              label="Speed Boost"
              onPurchase={async () => {
                console.log('Speed boost purchased!');
              }}
            />
          </section>

          <section className="premium">
            <h2>Premium Features</h2>

            <PremiumGate entitlementKey="premium">
              <div className="premium-content">
                <h3>Welcome, Premium Member! 🎉</h3>
                <p>Enjoy exclusive features and benefits.</p>
              </div>
            </PremiumGate>
          </section>
        </main>
      </div>
    </InAppProvider>
  );
}

// Export for use in other files
export default ExampleApp;
