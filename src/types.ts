/**
 * InApp Platform SDK Types
 * PRD_CustomerData compliant types for customer data and consumable balance tracking
 */

// ============================================================================
// Configuration
// ============================================================================

export interface InAppConfig {
  /**
   * API base URL (default: https://api.inappplatform.com)
   */
  baseUrl?: string;

  /**
   * Public API key (pk_*) for client-side operations
   * or Server API key (sk_*) for server-side operations
   */
  apiKey: string;

  /**
   * Request timeout in milliseconds (default: 30000)
   */
  timeout?: number;

  /**
   * Custom fetch implementation (for Node.js or testing)
   */
  fetch?: typeof fetch;
}

// ============================================================================
// Customer
// ============================================================================

export interface Customer {
  id: string;
  organizationId: string;
  primaryExternalId: string;
  email?: string;
  phone?: string;
  displayName?: string;
  country?: string; // ISO 3166-1 alpha-2
  locale?: string; // BCP 47
  firstSeenAt?: string;
  lastSeenAt?: string;
  totalSpent: number; // Minor units (cents)
  totalSpentCurrency: string;
  customAttributes?: Record<string, unknown>;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface IdentifyCustomerRequest {
  /**
   * Your app's user ID for this customer
   */
  externalId: string;

  /**
   * Optional: Customer email (will be encrypted at rest)
   */
  email?: string;

  /**
   * Optional: Customer phone (will be encrypted at rest)
   */
  phone?: string;

  /**
   * Optional: Display name
   */
  displayName?: string;

  /**
   * Optional: Country code (ISO 3166-1 alpha-2)
   */
  country?: string;

  /**
   * Optional: Locale (BCP 47 format, e.g., "en-US")
   */
  locale?: string;

  /**
   * Optional: Custom attributes (key-value pairs)
   */
  customAttributes?: Record<string, unknown>;
}

/**
 * What POST /customers/identify actually returns.
 *
 * Note this is an identity, not a full Customer — the endpoint answers "who is
 * this and what token do they get", not "what is on their profile". Call
 * getCustomer() when you need the profile.
 */
export interface IdentifyCustomerResponse {
  customerId: string;
  externalId: string;
  token: string;
  expiresAt: string;
  /** True the first time this externalId is seen. */
  isNewCustomer?: boolean;
  /** Device fingerprint the token is bound to. */
  deviceId?: string;
  /** Set when the backend detected something odd about the device binding. */
  deviceWarning?: string | null;
}

export interface UpdateCustomerRequest {
  email?: string;
  phone?: string;
  displayName?: string;
  country?: string;
  locale?: string;
  customAttributes?: Record<string, unknown>;
}

// ============================================================================
// Consumable Balance
// ============================================================================

export interface ConsumableBalance {
  id: string;
  customerId: string;
  productId: string;
  balance: number;
  updatedAt: string;
}

export interface BalanceTransaction {
  id: string;
  consumableBalanceId: string;
  amount: number; // Positive for grant, negative for consume
  previousBalance: number;
  newBalance: number;
  reason?: string;
  sourceType?: string;
  sourceId?: string;
  createdAt: string;
}

export interface ConsumeBalanceRequest {
  /**
   * Amount to consume (must be positive)
   */
  amount: number;

  /**
   * Idempotency key to prevent duplicate operations
   */
  idempotencyKey: string;

  /**
   * Optional: Reason for consumption
   */
  reason?: string;
}

export interface ConsumeBalanceResponse {
  success: boolean;
  previousBalance: number;
  newBalance: number;
  transaction: BalanceTransaction;
}

export interface GrantBalanceRequest {
  /**
   * Amount to grant (must be positive)
   */
  amount: number;

  /**
   * Idempotency key to prevent duplicate operations
   */
  idempotencyKey: string;

  /**
   * Optional: Reason for grant
   */
  reason?: string;
}

export interface GrantBalanceResponse {
  success: boolean;
  previousBalance: number;
  newBalance: number;
  transaction: BalanceTransaction;
}

// ============================================================================
// Entitlements
// ============================================================================

export interface Entitlement {
  id: string;
  key: string;
  productId?: string;
  isActive: boolean;
  expiresAt?: string;
  source?: string;
}

export interface CustomerEntitlements {
  customerId: string;
  entitlements: Entitlement[];
}

// ============================================================================
// Offerings & Paywall
// ============================================================================

export interface OfferingPlanProduct {
  storeProductId: string;
  name: string;
  description?: string | null;
  type: string;
}

export interface OfferingPlan {
  identifier: string;
  displayName: string;
  planType: string;
  grade: number;
  position: number;
  promoBadge?: string | null;
  promoDescription?: string | null;
  originalDisplayPrice?: string | null;
  promoEndDate?: string | null;
  products: OfferingPlanProduct[];
}

export interface CurrentPlanInfo {
  identifier: string;
  displayName: string;
  planType: string;
  grade: number;
  product?: OfferingPlanProduct | null;
}

/**
 * Visual paywall design attached to the current offering. `config` is the raw
 * JSON string (theme, content, planOverrides) the renderer parses; null when
 * the offering has no paywall configured.
 */
export interface PaywallInfo {
  template?: string | null;
  config?: string | null;
}

export interface CurrentOffering {
  currentPlan?: CurrentPlanInfo | null;
  plans: OfferingPlan[];
  paywall?: PaywallInfo | null;
}

// ============================================================================
// Purchase Validation
// ============================================================================

export type PurchasePlatform = 'ios' | 'android' | 'stripe';

export interface ValidatePurchaseRequest {
  /** Which store the purchase came from. */
  platform: PurchasePlatform;
  /**
   * Preferred. iOS: the StoreKit 2 transaction id (`purchase.id`).
   * Android: the purchase token.
   */
  transactionId?: string;
  /** Deprecated Apple receipt blob. Send `transactionId` instead. */
  receiptData?: string;
  /** The app's own user identifier, the same one passed to `identify()`. */
  appUserId: string;
  /** Optional Subfay customer id, when the caller already knows it. */
  customerId?: string;
}

export interface ValidatePurchaseResponse {
  isValid: boolean;
  activeEntitlements: Entitlement[];
  expirationDates: Record<string, string | null>;
  errorMessage?: string;
}

// ============================================================================
// API Response Wrapper
// ============================================================================

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// ============================================================================
// SDK Events
// ============================================================================

// ============================================================================
// Experiments
// ============================================================================

export interface ExperimentAssignment {
  experimentId: string;
  experimentKey: string;
  variantId: string;
  variantKey: string;
  payload?: string;
  isControl: boolean;
  excluded: boolean;
}

export interface GetAssignmentOptions {
  /**
   * Override platform (default: detected from environment)
   */
  platform?: string;

  /**
   * Override app version (default: detected if possible)
   */
  appVersion?: string;

  /**
   * Override country (default: detected from IP)
   */
  country?: string;

  /**
   * Custom attributes for segmentation rules
   */
  customAttributes?: Record<string, string>;
}

// ============================================================================
// SDK Events
// ============================================================================

export type InAppEventType =
  | 'customer:identified'
  | 'customer:updated'
  | 'balance:consumed'
  | 'balance:granted'
  | 'entitlements:updated'
  | 'experiment:assigned'
  | 'experiment:impression'
  | 'error';

export interface InAppEvent<T = unknown> {
  type: InAppEventType;
  data: T;
  timestamp: number;
}

export type InAppEventHandler<T = unknown> = (event: InAppEvent<T>) => void;

