/**
 * InApp Platform TypeScript SDK
 *
 * A TypeScript/JavaScript SDK for integrating with the InApp Platform API.
 * Supports customer identification, consumable balance tracking, and entitlements.
 *
 * @example
 * ```typescript
 * import { SubfayClient } from '@subfay/sdk';
 *
 * // Client-side: Use public key for identify
 * const client = new SubfayClient({
 *   apiKey: 'pk_live_xxxxx',
 *   baseUrl: 'https://api.yourplatform.com'
 * });
 *
 * // Identify user when they log in
 * const { customer, token } = await client.identify({
 *   externalId: 'user_12345',
 *   email: 'user@example.com'
 * });
 *
 * // Get customer profile
 * const profile = await client.getCustomer();
 *
 * // Get consumable balances
 * const balances = await client.getBalances();
 * console.log('Coins:', balances.find(b => b.productId === 'coins')?.balance);
 *
 * // Check entitlements
 * const hasPremium = await client.hasEntitlement('premium');
 * ```
 *
 * @example
 * ```typescript
 * // Server-side: Use server key for balance mutations
 * const serverClient = new SubfayClient({
 *   apiKey: 'sk_live_xxxxx',
 *   baseUrl: 'https://api.yourplatform.com'
 * });
 *
 * // Grant coins after watching an ad (server-side only)
 * serverClient.setToken(userToken);
 * await serverClient.grantBalance('coins', {
 *   amount: 100,
 *   idempotencyKey: `ad_reward_${sessionId}`,
 *   reason: 'Watched rewarded ad'
 * });
 *
 * // Consume coins for a purchase (server-side only)
 * await serverClient.consumeBalance('coins', {
 *   amount: 50,
 *   idempotencyKey: `purchase_${orderId}`,
 *   reason: 'Purchased power-up'
 * });
 * ```
 *
 * @packageDocumentation
 */

// Main client
export { SubfayClient } from './client';

/**
 * @deprecated Renamed to `SubfayClient`. Kept so existing imports keep working;
 * it will be removed in a future major version.
 */
export { SubfayClient as InAppClient } from './client';

// Types
export type {
  // Configuration
  InAppConfig,
  // Customer
  Customer,
  IdentifyCustomerRequest,
  IdentifyCustomerResponse,
  UpdateCustomerRequest,
  // Balance
  ConsumableBalance,
  BalanceTransaction,
  ConsumeBalanceRequest,
  ConsumeBalanceResponse,
  GrantBalanceRequest,
  GrantBalanceResponse,
  // Entitlements
  Entitlement,
  CustomerEntitlements,
  // Offerings & paywall
  CurrentOffering,
  CurrentPlanInfo,
  OfferingPlan,
  OfferingPlanProduct,
  PaywallInfo,
  // Purchase validation
  PurchasePlatform,
  ValidatePurchaseRequest,
  ValidatePurchaseResponse,
  // API
  ApiResponse,
  // Events
  InAppEventType,
  InAppEvent,
  InAppEventHandler,
} from './types';

// Errors
export {
  InAppError,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ValidationError,
  InsufficientBalanceError,
  ConflictError,
  RateLimitError,
  NetworkError,
  TimeoutError,
} from './errors';

// Version
export const VERSION = '0.1.0';
