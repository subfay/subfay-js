/**
 * Subfay SDK Client
 * PRD_CustomerData compliant SDK for customer data and consumable balance tracking
 */

import type {
  SubfayConfig,
  Customer,
  IdentifyCustomerRequest,
  IdentifyCustomerResponse,
  UpdateCustomerRequest,
  ConsumableBalance,
  ConsumeBalanceRequest,
  ConsumeBalanceResponse,
  GrantBalanceRequest,
  GrantBalanceResponse,
  CustomerEntitlements,
  Entitlement,
  CurrentOffering,
  ValidatePurchaseRequest,
  ValidatePurchaseResponse,
  ExperimentAssignment,
  GetAssignmentOptions,
  ApiResponse,
  SubfayEventType,
  SubfayEventHandler,
} from './types';

import {
  SubfayError,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ValidationError,
  InsufficientBalanceError,
  RateLimitError,
  NetworkError,
  TimeoutError,
} from './errors';

const DEFAULT_BASE_URL = 'https://api.subfay.com';
const DEFAULT_TIMEOUT = 30000;

export class SubfayClient {
  private readonly config: Required<Pick<SubfayConfig, 'baseUrl' | 'apiKey' | 'timeout'>> & {
    fetch: typeof fetch;
  };
  private token: string | null = null;
  private tokenExpiresAt: Date | null = null;
  private customer: Customer | null = null;
  private eventHandlers: Map<SubfayEventType, Set<SubfayEventHandler>> = new Map();

  constructor(config: SubfayConfig) {
    if (!config.apiKey) {
      throw new ValidationError('API key is required');
    }

    this.config = {
      baseUrl: config.baseUrl || DEFAULT_BASE_URL,
      apiKey: config.apiKey,
      timeout: config.timeout || DEFAULT_TIMEOUT,
      fetch: config.fetch || globalThis.fetch.bind(globalThis),
    };
  }

  // ============================================================================
  // Customer Methods
  // ============================================================================

  /**
   * Identify a customer and get an access token
   * Call this when a user logs in or when you need to associate a user with purchases
   */
  async identify(request: IdentifyCustomerRequest): Promise<IdentifyCustomerResponse> {
    const response = await this.request<IdentifyCustomerResponse>(
      'POST',
      '/customers/identify',
      request,
      { useApiKey: true }
    );

    // Store the token for subsequent requests. The profile is not part of this
    // response — the endpoint returns an identity — so `customer` stays unset
    // until getCustomer() fetches it.
    this.token = response.token;
    this.tokenExpiresAt = new Date(response.expiresAt);

    this.emit('customer:identified', response);

    return response;
  }

  /**
   * Get the current customer's profile
   */
  async getCustomer(): Promise<Customer> {
    this.ensureAuthenticated();

    const response = await this.request<Customer>('GET', '/customers/me');
    this.customer = response;

    return response;
  }

  /**
   * Update the current customer's profile
   */
  async updateCustomer(request: UpdateCustomerRequest): Promise<Customer> {
    this.ensureAuthenticated();

    const response = await this.request<Customer>('PATCH', '/customers/me', request);
    this.customer = response;

    this.emit('customer:updated', response);

    return response;
  }

  /**
   * Get the cached customer (without making an API call)
   */
  getCachedCustomer(): Customer | null {
    return this.customer;
  }

  // ============================================================================
  // Balance Methods
  // ============================================================================

  /**
   * Get all consumable balances for the current customer
   */
  async getBalances(): Promise<ConsumableBalance[]> {
    this.ensureAuthenticated();

    return this.request<ConsumableBalance[]>('GET', '/customers/me/balances');
  }

  /**
   * Get balance for a specific product
   */
  async getBalance(productId: string): Promise<ConsumableBalance | null> {
    const balances = await this.getBalances();
    return balances.find((b) => b.productId === productId) || null;
  }

  /**
   * Consume balance from a product (e.g., spend coins).
   *
   * Callable with a publishable key: spending is an action the customer takes
   * on their own balance, authorised by their token. Only granting needs the
   * secret key. This previously required a server key, which made the call
   * unusable from the client apps it exists for.
   */
  async consumeBalance(
    productId: string,
    request: ConsumeBalanceRequest
  ): Promise<ConsumeBalanceResponse> {
    this.ensureAuthenticated();

    if (request.amount <= 0) {
      throw new ValidationError('Amount must be positive');
    }

    const response = await this.request<ConsumeBalanceResponse>(
      'POST',
      `/customers/me/balances/${encodeURIComponent(productId)}/consume`,
      request
    );

    this.emit('balance:consumed', { productId, ...response });

    return response;
  }

  /**
   * Grant balance to a product (e.g., reward coins).
   * Requires a secret key (sk_*) — the API rejects publishable keys here, so
   * this must run on your server.
   */
  async grantBalance(
    productId: string,
    request: GrantBalanceRequest
  ): Promise<GrantBalanceResponse> {
    this.ensureAuthenticated();
    this.ensureServerKey();

    if (request.amount <= 0) {
      throw new ValidationError('Amount must be positive');
    }

    const response = await this.request<GrantBalanceResponse>(
      'POST',
      `/customers/me/balances/${encodeURIComponent(productId)}/grant`,
      request
    );

    this.emit('balance:granted', { productId, ...response });

    return response;
  }

  // ============================================================================
  // Entitlement Methods
  // ============================================================================

  /**
   * Get all active entitlements for the current customer
   */
  async getEntitlements(): Promise<CustomerEntitlements> {
    this.ensureAuthenticated();

    // The endpoint returns a bare array of entitlements. Older builds of this
    // SDK typed it as the wrapper object and read `.entitlements` off the
    // array, which was always undefined. Accept both so the client keeps
    // working if the envelope is ever normalised.
    const response = await this.request<Entitlement[] | CustomerEntitlements>(
      'GET',
      '/customers/me/entitlements'
    );

    const normalised: CustomerEntitlements = Array.isArray(response)
      ? { customerId: this.customer?.id ?? '', entitlements: response }
      : response;

    this.emit('entitlements:updated', normalised);

    return normalised;
  }

  /**
   * Check if customer has a specific entitlement
   */
  async hasEntitlement(entitlementKey: string): Promise<boolean> {
    const { entitlements } = await this.getEntitlements();
    return entitlements.some((e) => e.key === entitlementKey && e.isActive);
  }

  // ============================================================================
  // Offerings
  // ============================================================================

  /**
   * Fetches the current offering's plans and, when configured, the visual
   * paywall design. Authenticates with the publishable API key, so it works
   * before identify(). Pass a customerId to also get the user's active plan
   * (for upgrade/downgrade UI).
   *
   * Throws NotFoundError when no offering is marked current.
   */
  async getCurrentOffering(customerId?: string): Promise<CurrentOffering> {
    const query = customerId
      ? `?customerId=${encodeURIComponent(customerId)}`
      : '';

    return this.request<CurrentOffering>(
      'GET',
      `/offerings/current${query}`,
      undefined,
      { useApiKey: true }
    );
  }

  // ============================================================================
  // Purchase Validation
  // ============================================================================

  /**
   * Hand a store transaction to the backend, which verifies it directly with
   * Apple or Google and grants whatever entitlements the product maps to.
   *
   * This is the endpoint a purchase flow calls once the store reports success;
   * the client never decides what a receipt is worth. Authenticates with the
   * API key rather than a customer token, so it can run immediately after a
   * purchase without an identify() round trip first.
   */
  async validatePurchase(
    request: ValidatePurchaseRequest
  ): Promise<ValidatePurchaseResponse> {
    if (!request.transactionId && !request.receiptData) {
      throw new ValidationError(
        'Either transactionId or receiptData must be provided'
      );
    }

    const response = await this.request<ValidatePurchaseResponse>(
      'POST',
      '/iap/validate',
      request,
      { useApiKey: true }
    );

    this.emit('entitlements:updated', response);

    return response;
  }

  // ============================================================================
  // Token Management
  // ============================================================================

  /**
   * Set the access token manually (e.g., from stored credentials)
   */
  setToken(token: string, expiresAt?: Date): void {
    this.token = token;
    this.tokenExpiresAt = expiresAt || null;
  }

  /**
   * Get the current access token
   */
  getToken(): string | null {
    return this.token;
  }

  /**
   * Check if the current token is valid (not expired)
   */
  isTokenValid(): boolean {
    if (!this.token) return false;
    if (!this.tokenExpiresAt) return true; // Assume valid if no expiry set
    return this.tokenExpiresAt > new Date();
  }

  /**
   * Clear the stored token and customer data
   */
  logout(): void {
    this.token = null;
    this.tokenExpiresAt = null;
    this.customer = null;
  }

  // ============================================================================
  // Event System
  // ============================================================================

  /**
   * Subscribe to SDK events
   */
  on<T = unknown>(event: SubfayEventType, handler: SubfayEventHandler<T>): () => void {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, new Set());
    }
    this.eventHandlers.get(event)!.add(handler as SubfayEventHandler);

    // Return unsubscribe function
    return () => {
      this.eventHandlers.get(event)?.delete(handler as SubfayEventHandler);
    };
  }

  /**
   * Emit an event to all subscribers
   */
  private emit<T>(type: SubfayEventType, data: T): void {
    const handlers = this.eventHandlers.get(type);
    if (handlers) {
      const event = { type, data, timestamp: Date.now() };
      handlers.forEach((handler) => {
        try {
          handler(event);
        } catch (error) {
          console.error(`Error in event handler for ${type}:`, error);
        }
      });
    }
  }

  // ============================================================================
  // Experiment Methods
  // ============================================================================

  /**
   * Get experiment assignment for the current customer.
   * Automatically handles segmentation using the provided options.
   */
  async getAssignment(
    experimentKey: string,
    options: GetAssignmentOptions = {}
  ): Promise<ExperimentAssignment> {
    this.ensureAuthenticated();

    const query = new URLSearchParams();
    query.append('customerId', this.customer!.id);

    // Platform detection (browser)
    if (options.platform) {
      query.append('platform', options.platform);
    } else if (typeof window !== 'undefined') {
      // Simple detection
      const ua = navigator.userAgent.toLowerCase();
      if (ua.includes('iphone') || ua.includes('ipad')) query.append('platform', 'ios');
      else if (ua.includes('android')) query.append('platform', 'android');
      else query.append('platform', 'web');
    }

    if (options.country) query.append('country', options.country);
    if (options.appVersion) query.append('appVersion', options.appVersion);

    // Custom attributes
    if (options.customAttributes) {
      Object.entries(options.customAttributes).forEach(([key, value]) => {
        query.append(`customAttributes[${key}]`, value);
      });
    }

    const response = await this.request<ExperimentAssignment>(
      'GET',
      `/experiments/${encodeURIComponent(experimentKey)}/assignment?${query.toString()}`
    );

    this.emit('experiment:assigned', response);

    return response;
  }

  /**
   * Track an impression for an experiment variant.
   * Call this when the user actually sees the variant.
   */
  async trackImpression(experimentId: string, variantId: string): Promise<void> {
    this.ensureAuthenticated();

    await this.request(
      'POST',
      `/experiments/${encodeURIComponent(experimentId)}/track/impression`,
      {
        variantId,
        customerId: this.customer!.id,
      }
    );

    this.emit('experiment:impression', { experimentId, variantId });
  }

  /**
   * Track a conversion or custom event for an experiment.
   */
  async trackEvent(
    experimentId: string,
    variantId: string,
    eventName: string,
    metadata?: string
  ): Promise<void> {
    this.ensureAuthenticated();

    await this.request(
      'POST',
      `/experiments/${encodeURIComponent(experimentId)}/track/event`,
      {
        variantId,
        customerId: this.customer!.id,
        eventName,
        metadata,
        eventType: 'Conversion'
      }
    );
  }

  // ============================================================================
  // Internal Methods
  // ============================================================================

  private ensureAuthenticated(): void {
    if (!this.token) {
      throw new AuthenticationError('Not authenticated. Call identify() first.');
    }
    if (this.tokenExpiresAt && this.tokenExpiresAt <= new Date()) {
      throw new AuthenticationError('Token expired. Call identify() to refresh.');
    }
  }

  private ensureServerKey(): void {
    if (!this.config.apiKey.startsWith('sk_')) {
      throw new AuthorizationError(
        'This operation requires a server API key (sk_*). ' +
        'Balance mutations should be done server-side for security.'
      );
    }
  }

  private isServerKey(): boolean {
    return this.config.apiKey.startsWith('sk_');
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    options: { useApiKey?: boolean } = {}
  ): Promise<T> {
    const url = `${this.config.baseUrl}${path}`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };

    // Add authentication
    if (options.useApiKey || !this.token) {
      headers['X-API-Key'] = this.config.apiKey;
    }
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    // Create abort controller for timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

    try {
      const response = await this.config.fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      // Parse response
      const contentType = response.headers.get('content-type');
      let data: ApiResponse<T> | null = null;

      if (contentType?.includes('application/json')) {
        data = await response.json();
      }

      // Handle errors
      if (!response.ok) {
        this.handleErrorResponse(response.status, data);
      }

      // Return data
      if (data?.success && data.data !== undefined) {
        return data.data;
      }

      // Handle direct response (not wrapped in ApiResponse)
      return data as unknown as T;
    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof SubfayError) {
        this.emit('error', error);
        throw error;
      }

      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          const err = new TimeoutError();
          this.emit('error', err);
          throw err;
        }

        const err = new NetworkError(error.message);
        this.emit('error', err);
        throw err;
      }

      throw error;
    }
  }

  private handleErrorResponse(status: number, data: ApiResponse<unknown> | null): never {
    const message = data?.error || data?.message || 'Unknown error';

    switch (status) {
      case 400:
        if (message.includes('Insufficient balance')) {
          // Parse balance info from error message if available
          throw new InsufficientBalanceError(0, 0);
        }
        throw new ValidationError(message);
      case 401:
        throw new AuthenticationError(message);
      case 403:
        throw new AuthorizationError(message);
      case 404:
        throw new NotFoundError('Resource');
      case 409:
        throw new SubfayError(message, 'CONFLICT', 409);
      case 429:
        throw new RateLimitError(message);
      default:
        throw new SubfayError(message, 'API_ERROR', status);
    }
  }
}
