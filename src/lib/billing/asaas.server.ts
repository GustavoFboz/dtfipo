import {
  ASAAS_BILLING_CYCLE,
  ASAAS_PROVIDER_ENVIRONMENTS,
  type AsaasProviderEnvironment,
} from "./asaas-contract";

const ASAAS_BASE_URL: Record<AsaasProviderEnvironment, string> = {
  sandbox: "https://api-sandbox.asaas.com/v3",
  production: "https://api.asaas.com/v3",
};

const CUSTOMER_ID_PATTERN = /^cus_[A-Za-z0-9]+$/;
const SUBSCRIPTION_ID_PATTERN = /^sub_[A-Za-z0-9]+$/;
const PAYMENT_ID_PATTERN = /^pay_[A-Za-z0-9_]+$/;

export type AsaasBillingType = "UNDEFINED" | "BOLETO" | "CREDIT_CARD" | "PIX";

export type AsaasConfig = {
  environment: AsaasProviderEnvironment;
  baseUrl: string;
  apiKey: string;
  webhookToken: string;
  userAgent: string;
  timeoutMs: number;
  maxGetRetries: number;
  minRequestIntervalMs: number;
};

export type AsaasCustomer = {
  id: string;
  name?: string;
  cpfCnpj?: string;
  externalReference?: string | null;
  deleted?: boolean;
  notificationDisabled?: boolean;
};

export type AsaasSubscription = {
  id: string;
  customer: string;
  billingType?: AsaasBillingType;
  value?: number;
  nextDueDate?: string;
  cycle?: string;
  status?: string;
  externalReference?: string | null;
  deleted?: boolean;
};

export type AsaasPayment = {
  id: string;
  customer: string;
  subscription?: string | null;
  billingType?: AsaasBillingType;
  value?: number;
  dueDate?: string;
  status?: string;
  invoiceUrl?: string;
  externalReference?: string | null;
  deleted?: boolean;
};

export type CreateAsaasCustomer = {
  name: string;
  cpfCnpj: string;
  email: string;
  mobilePhone: string;
  address: string;
  addressNumber: string;
  complement?: string;
  province: string;
  postalCode: string;
  externalReference: string;
};

export type CreateAsaasSubscription = {
  customer: string;
  billingType: AsaasBillingType;
  value: number;
  nextDueDate: string;
  cycle: typeof ASAAS_BILLING_CYCLE;
  description: string;
  externalReference: string;
};

/** Narrow recurring change: preserve every existing invoice. Authorization,
 * ownership, effective date and operation lease belong to the caller. */
export type UpdateAsaasSubscription = {
  value?: number;
  nextDueDate?: string;
  status?: "INACTIVE";
};

type AsaasListResponse<T> = {
  object?: "list";
  hasMore?: boolean;
  totalCount?: number;
  limit?: number;
  offset?: number;
  data: T[];
};

type RequestMethod = "GET" | "POST" | "PUT";

type RequestOptions = {
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
};

type AsaasClientDependencies = {
  fetch?: typeof fetch;
  sleep?: (milliseconds: number) => Promise<void>;
  random?: () => number;
  now?: () => number;
};

const sleep = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

function parseBoundedInteger(
  value: string | undefined,
  fallback: number,
  minimum: number,
  maximum: number,
  name: string,
): number {
  if (value === undefined || value.trim() === "") return fallback;
  if (!/^\d+$/.test(value.trim())) throw new Error(`${name} inválido.`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw new Error(`${name} deve estar entre ${minimum} e ${maximum}.`);
  }
  return parsed;
}

function requiredSecret(
  source: Record<string, string | undefined>,
  name: string,
  minimumLength: number,
): string {
  const value = source[name]?.trim();
  if (!value || value.length < minimumLength || /[\r\n]/.test(value)) {
    throw new Error(`Configuração segura ausente ou inválida: ${name}.`);
  }
  return value;
}

function webhookSecret(source: Record<string, string | undefined>, name: string, apiKey: string): string {
  const value = requiredSecret(source, name, 32);
  if (value.length > 255 || /\s/.test(value) || value.startsWith("$aact_") || value === apiKey ||
      (name === "ASAAS_PRODUCTION_WEBHOOK_TOKEN" && source.ASAAS_API_KEY?.trim().startsWith("$aact_hmlg_") &&
        value === source.ASAAS_WEBHOOK_TOKEN?.trim())) {
    throw new Error(`Configuração segura ausente ou inválida: ${name}.`);
  }
  return value;
}

function hasProductionSecrets(source: Record<string, string | undefined>): boolean {
  return source.ASAAS_PRODUCTION_API_KEY !== undefined ||
    source.ASAAS_PRODUCTION_WEBHOOK_TOKEN !== undefined ||
    source.BILLING_PRODUCTION_WORKER_TOKEN !== undefined ||
    source.BILLING_PRODUCTION_REPLAY_TOKEN !== undefined;
}

/** Existing generic credentials remain Sandbox credentials while Production is staged. */
export function loadAsaasWorkerToken(source: Record<string, string | undefined> = process.env): string {
  const stagedProduction = source.ASAAS_ENVIRONMENT?.trim() === "production" && hasProductionSecrets(source);
  const name = stagedProduction ? "BILLING_PRODUCTION_WORKER_TOKEN" : "BILLING_WORKER_TOKEN";
  const value = requiredSecret(source, name, 32);
  const otherSecrets = stagedProduction ? [source.ASAAS_WEBHOOK_TOKEN, source.ASAAS_PRODUCTION_WEBHOOK_TOKEN,
    source.BILLING_REPLAY_TOKEN, source.BILLING_PRODUCTION_REPLAY_TOKEN, source.BILLING_WORKER_TOKEN]
    : [source.ASAAS_WEBHOOK_TOKEN, source.BILLING_REPLAY_TOKEN];
  if (value.length > 255 || /\s/.test(value) || value.startsWith("$aact_") ||
      otherSecrets.some((other) => other?.trim() === value)) {
    throw new Error(`Configuração segura ausente ou inválida: ${name}.`);
  }
  return value;
}

/** Reserved for the private operator replay endpoint, never the scheduled worker. */
export function loadAsaasReplayToken(source: Record<string, string | undefined> = process.env): string {
  const stagedProduction = source.ASAAS_ENVIRONMENT?.trim() === "production" && hasProductionSecrets(source);
  const name = stagedProduction ? "BILLING_PRODUCTION_REPLAY_TOKEN" : "BILLING_REPLAY_TOKEN";
  const value = requiredSecret(source, name, 32);
  const otherSecrets = stagedProduction ? [source.BILLING_WORKER_TOKEN, source.BILLING_PRODUCTION_WORKER_TOKEN,
    source.ASAAS_WEBHOOK_TOKEN, source.ASAAS_PRODUCTION_WEBHOOK_TOKEN, source.BILLING_REPLAY_TOKEN]
    : [source.BILLING_WORKER_TOKEN, source.ASAAS_WEBHOOK_TOKEN];
  if (value.length > 255 || /\s/.test(value) || value.startsWith("$aact_") ||
      otherSecrets.some((other) => other?.trim() === value) || value === loadAsaasWorkerToken(source)) {
    throw new Error(`Configuração segura ausente ou inválida: ${name}.`);
  }
  return value;
}

/** A narrow credential projection for the readonly account diagnostic. It has no
 * financial-client configuration and cannot enable checkout or the inbox worker. */
export function loadAsaasProductionPreflightSecrets(source: Record<string, string | undefined> = process.env) {
  const apiKey = requiredSecret(source, "ASAAS_PRODUCTION_API_KEY", 16);
  if (!apiKey.startsWith("$aact_prod_")) throw new Error("ASAAS_PRODUCTION_API_KEY não pertence à Produção.");
  const webhookToken = webhookSecret(source, "ASAAS_PRODUCTION_WEBHOOK_TOKEN", apiKey);
  const productionSource = { ...source, ASAAS_ENVIRONMENT: "production" };
  const workerToken = loadAsaasWorkerToken(productionSource);
  const replayToken = loadAsaasReplayToken(productionSource);
  const userAgent = requiredSecret(source, "ASAAS_USER_AGENT", 8);
  if (userAgent.length > 160) throw new Error("ASAAS_USER_AGENT excede 160 caracteres.");
  return { apiKey, webhookToken, workerToken, replayToken, userAgent };
}

export function loadAsaasConfig(
  source: Record<string, string | undefined> = process.env,
): AsaasConfig {
  if (source.ARCOVYA_ASAAS_RECEIPT_ONLY !== undefined && source.ARCOVYA_ASAAS_RECEIPT_ONLY !== "false") {
    throw new Error("RECEIPT_ONLY_NO_FINANCIAL_CLIENT");
  }
  const configuredEnvironment = source.ASAAS_ENVIRONMENT?.trim();
  if (!ASAAS_PROVIDER_ENVIRONMENTS.includes(configuredEnvironment as AsaasProviderEnvironment)) {
    throw new Error("ASAAS_ENVIRONMENT deve ser sandbox ou production.");
  }
  const environment = configuredEnvironment as AsaasProviderEnvironment;

  if (environment === "production" && source.ASAAS_PRODUCTION_ENABLED !== "true") {
    throw new Error("Asaas Produção permanece bloqueado até homologação e liberação explícitas.");
  }

  // Prefer the complete, separate Production group. Never fill an incomplete
  // group with Sandbox secrets. The original Production layout is compatible
  // only when none of the new names is present.
  const stagedProduction = environment === "production" && hasProductionSecrets(source);
  const apiKeyName = stagedProduction ? "ASAAS_PRODUCTION_API_KEY" : "ASAAS_API_KEY";
  const webhookTokenName = stagedProduction ? "ASAAS_PRODUCTION_WEBHOOK_TOKEN" : "ASAAS_WEBHOOK_TOKEN";
  const apiKey = requiredSecret(source, apiKeyName, 16);
  const expectedPrefix = environment === "sandbox" ? "$aact_hmlg_" : "$aact_prod_";
  if (!apiKey.startsWith(expectedPrefix)) {
    throw new Error(`${apiKeyName} não pertence ao ASAAS_ENVIRONMENT configurado.`);
  }

  const webhookToken = webhookSecret(source, webhookTokenName, apiKey);
  const userAgent = requiredSecret(source, "ASAAS_USER_AGENT", 8);
  if (userAgent.length > 160) throw new Error("ASAAS_USER_AGENT excede 160 caracteres.");

  return {
    environment,
    baseUrl: ASAAS_BASE_URL[environment],
    apiKey,
    webhookToken,
    userAgent,
    timeoutMs: parseBoundedInteger(
      source.ASAAS_TIMEOUT_MS,
      10_000,
      1_000,
      30_000,
      "ASAAS_TIMEOUT_MS",
    ),
    maxGetRetries: parseBoundedInteger(
      source.ASAAS_MAX_GET_RETRIES,
      2,
      0,
      4,
      "ASAAS_MAX_GET_RETRIES",
    ),
    minRequestIntervalMs: parseBoundedInteger(
      source.ASAAS_MIN_REQUEST_INTERVAL_MS,
      125,
      0,
      5_000,
      "ASAAS_MIN_REQUEST_INTERVAL_MS",
    ),
  };
}

/** Explicit administrative Sandbox scope. This is not the regular checkout or
 * worker configuration: callers must authorize the real operator and the exact
 * contract before any provider request. Production still requires the active
 * Production runtime and its existing explicit release gate. */
export function loadAsaasAdministrativeConfig(
  environment: AsaasProviderEnvironment,
  source: Record<string, string | undefined> = process.env,
): AsaasConfig {
  if (environment === "production") {
    const config = loadAsaasConfig(source);
    if (config.environment !== "production") throw new Error("ASAAS_ADMIN_ENVIRONMENT_MISMATCH");
    return config;
  }
  if (environment !== "sandbox") throw new Error("ASAAS_ADMIN_ENVIRONMENT_MISMATCH");
  // No spread, Production secret fallback, global env mutation or worker token.
  return loadAsaasConfig({
    ASAAS_ENVIRONMENT: "sandbox",
    ASAAS_API_KEY: source.ASAAS_API_KEY,
    ASAAS_WEBHOOK_TOKEN: source.ASAAS_WEBHOOK_TOKEN,
    ASAAS_USER_AGENT: source.ASAAS_USER_AGENT,
    ASAAS_TIMEOUT_MS: "2500",
    ASAAS_MAX_GET_RETRIES: "0",
  });
}

function redactProviderText(value: unknown): string {
  return String(value ?? "")
    .replace(/\$aact_[A-Za-z0-9_$-]+/g, "[REDACTED_KEY]")
    .replace(/\b\d{6,}\b/g, "[REDACTED_NUMBER]")
    .replace(/[\r\n\t]+/g, " ")
    .slice(0, 240);
}

function responseRetryDelay(response: Response): number | null {
  const rateLimitReset = response.headers.get("RateLimit-Reset");
  if (rateLimitReset && /^\d+$/.test(rateLimitReset.trim())) {
    return Math.min(60_000, Number(rateLimitReset) * 1_000);
  }

  const retryAfter = response.headers.get("Retry-After");
  if (!retryAfter) return null;
  if (/^\d+$/.test(retryAfter.trim())) {
    return Math.min(60_000, Number(retryAfter) * 1_000);
  }
  const date = Date.parse(retryAfter);
  return Number.isFinite(date) ? Math.min(60_000, Math.max(0, date - Date.now())) : null;
}

function providerErrorDetails(payload: unknown): { code: string; message: string } {
  const fallback = { code: "ASAAS_REQUEST_REJECTED", message: "Requisição rejeitada pelo Asaas." };
  if (!payload || typeof payload !== "object") return fallback;
  const errors = (payload as { errors?: unknown }).errors;
  if (!Array.isArray(errors) || !errors.length || !errors[0] || typeof errors[0] !== "object") {
    return fallback;
  }
  const first = errors[0] as { code?: unknown; description?: unknown };
  return {
    code: redactProviderText(first.code || fallback.code)
      .replace(/[^A-Za-z0-9_.-]/g, "_")
      .slice(0, 80),
    message: redactProviderText(first.description || fallback.message),
  };
}

export class AsaasApiError extends Error {
  readonly code: string;
  readonly status: number | null;
  readonly retryable: boolean;
  readonly ambiguous: boolean;
  readonly retryAfterMs: number | null;

  constructor(input: {
    code: string;
    message: string;
    status?: number | null;
    retryable?: boolean;
    ambiguous?: boolean;
    retryAfterMs?: number | null;
  }) {
    super(input.message);
    this.name = "AsaasApiError";
    this.code = input.code;
    this.status = input.status ?? null;
    this.retryable = input.retryable ?? false;
    this.ambiguous = input.ambiguous ?? false;
    this.retryAfterMs = input.retryAfterMs ?? null;
  }
}

function validateCustomer(value: unknown): AsaasCustomer {
  if (
    !value ||
    typeof value !== "object" ||
    !CUSTOMER_ID_PATTERN.test(String((value as { id?: unknown }).id ?? ""))
  ) {
    throw new AsaasApiError({
      code: "ASAAS_INVALID_RESPONSE",
      message: "Resposta de cliente inválida.",
    });
  }
  return value as AsaasCustomer;
}

function validateSubscription(value: unknown): AsaasSubscription {
  if (
    !value ||
    typeof value !== "object" ||
    !SUBSCRIPTION_ID_PATTERN.test(String((value as { id?: unknown }).id ?? ""))
  ) {
    throw new AsaasApiError({
      code: "ASAAS_INVALID_RESPONSE",
      message: "Resposta de assinatura inválida.",
    });
  }
  return value as AsaasSubscription;
}

function validatePayment(value: unknown): AsaasPayment {
  if (
    !value ||
    typeof value !== "object" ||
    !PAYMENT_ID_PATTERN.test(String((value as { id?: unknown }).id ?? "")) ||
    !CUSTOMER_ID_PATTERN.test(String((value as { customer?: unknown }).customer ?? ""))
  ) {
    throw new AsaasApiError({
      code: "ASAAS_INVALID_RESPONSE",
      message: "Resposta de cobrança inválida.",
    });
  }
  const subscription = (value as { subscription?: unknown }).subscription;
  if (subscription != null && !SUBSCRIPTION_ID_PATTERN.test(String(subscription))) {
    throw new AsaasApiError({
      code: "ASAAS_INVALID_RESPONSE",
      message: "Assinatura da cobrança inválida.",
    });
  }
  return value as AsaasPayment;
}

export class AsaasClient {
  readonly environment: AsaasProviderEnvironment;
  private readonly config: AsaasConfig;
  private readonly fetchImpl: typeof fetch;
  private readonly sleepImpl: (milliseconds: number) => Promise<void>;
  private readonly random: () => number;
  private readonly now: () => number;
  private requestTail: Promise<void> = Promise.resolve();
  private nextRequestAt = 0;
  private rateLimitedUntil = 0;

  constructor(config: AsaasConfig, dependencies: AsaasClientDependencies = {}) {
    if (config.baseUrl !== ASAAS_BASE_URL[config.environment]) {
      throw new Error("URL base Asaas não corresponde ao ambiente permitido.");
    }
    this.config = config;
    this.environment = config.environment;
    // Some server runtimes require the global fetch receiver. A method call on
    // AsaasClient changes that receiver and fails before the request is sent.
    this.fetchImpl = dependencies.fetch ?? ((input, init) => fetch(input, init));
    this.sleepImpl = dependencies.sleep ?? sleep;
    this.random = dependencies.random ?? Math.random;
    this.now = dependencies.now ?? Date.now;
  }

  private async withRateGate<T>(task: () => Promise<T>): Promise<T> {
    const previous = this.requestTail;
    let release!: () => void;
    this.requestTail = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;

    const waitUntil = Math.max(this.nextRequestAt, this.rateLimitedUntil);
    const waitMs = Math.max(0, waitUntil - this.now());
    if (waitMs > 0) await this.sleepImpl(waitMs);

    try {
      return await task();
    } finally {
      this.nextRequestAt = this.now() + this.config.minRequestIntervalMs;
      release();
    }
  }

  private buildUrl(pathname: string, query?: RequestOptions["query"]): URL {
    if (!pathname.startsWith("/") || pathname.includes("..")) {
      throw new Error("Caminho Asaas inválido.");
    }
    const url = new URL(`${this.config.baseUrl}${pathname}`);
    if (`${url.origin}/v3` !== this.config.baseUrl) {
      throw new Error("Destino Asaas fora da lista permitida.");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    return url;
  }

  private async requestOnce<T>(
    method: RequestMethod,
    pathname: string,
    options: RequestOptions,
  ): Promise<T> {
    return this.withRateGate(async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs);
      const url = this.buildUrl(pathname, options.query);

      let response: Response;
      try {
        response = await this.fetchImpl(url, {
          method,
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            "User-Agent": this.config.userAgent,
            access_token: this.config.apiKey,
          },
          body: method !== "GET" ? JSON.stringify(options.body ?? {}) : undefined,
          signal: controller.signal,
        });
      } catch (error) {
        const timedOut = controller.signal.aborted;
        throw new AsaasApiError({
          code: timedOut ? "ASAAS_TIMEOUT" : "ASAAS_NETWORK_ERROR",
          message: timedOut
            ? "Tempo limite da API Asaas excedido."
            : "Falha de rede ao acessar a API Asaas.",
          retryable: true,
          ambiguous: method !== "GET",
        });
      } finally {
        clearTimeout(timeout);
      }

      const retryAfterMs = responseRetryDelay(response);
      if (response.headers.get("RateLimit-Remaining") === "0" && retryAfterMs !== null) {
        this.rateLimitedUntil = Math.max(this.rateLimitedUntil, this.now() + retryAfterMs);
      }

      let text: string;
      try { text = await response.text(); }
      catch {
        throw new AsaasApiError({ code: "ASAAS_RESPONSE_READ_FAILED", message: "Não foi possível confirmar a resposta Asaas.", retryable: true, ambiguous: method !== "GET" });
      }
      let payload: unknown = null;
      if (text) {
        try {
          payload = JSON.parse(text);
        } catch {
          payload = null;
        }
      }

      if (!response.ok) {
        const details = providerErrorDetails(payload);
        const retryable = response.status === 429 || response.status >= 500;
        throw new AsaasApiError({
          code: details.code,
          message: details.message,
          status: response.status,
          retryable,
          ambiguous: method !== "GET" && response.status >= 500,
          retryAfterMs,
        });
      }

      if (payload === null) {
        throw new AsaasApiError({
          code: "ASAAS_EMPTY_RESPONSE",
          message: "Resposta vazia da API Asaas.",
          ambiguous: method !== "GET",
        });
      }
      return payload as T;
    });
  }

  private async request<T>(
    method: RequestMethod,
    pathname: string,
    options: RequestOptions = {},
  ): Promise<T> {
    const attempts = method === "GET" ? this.config.maxGetRetries + 1 : 1;
    let lastError: unknown;

    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        return await this.requestOnce<T>(method, pathname, options);
      } catch (error) {
        lastError = error;
        if (!(error instanceof AsaasApiError) || !error.retryable || attempt + 1 >= attempts)
          throw error;
        const exponential = Math.min(10_000, 400 * 2 ** attempt);
        const jitter = Math.floor(exponential * 0.2 * this.random());
        await this.sleepImpl(error.retryAfterMs ?? exponential + jitter);
      }
    }
    throw lastError;
  }

  async findCustomersByExternalReference(externalReference: string): Promise<AsaasCustomer[]> {
    const response = await this.request<AsaasListResponse<unknown>>("GET", "/customers", {
      query: { externalReference, limit: 10 },
    });
    if (!Array.isArray(response.data)) {
      throw new AsaasApiError({
        code: "ASAAS_INVALID_RESPONSE",
        message: "Lista de clientes inválida.",
      });
    }
    return response.data
      .map(validateCustomer)
      .filter((customer) => !customer.deleted && customer.externalReference === externalReference);
  }

  async createCustomer(input: CreateAsaasCustomer): Promise<AsaasCustomer> {
    const response = await this.request<unknown>("POST", "/customers", {
      body: this.environment === "sandbox" ? { ...input, notificationDisabled: true } : input,
    });
    return validateCustomer(response);
  }

  async getCustomer(customerId: string): Promise<AsaasCustomer> {
    if (!CUSTOMER_ID_PATTERN.test(customerId)) throw new Error("Cliente Asaas inválido.");
    return validateCustomer(await this.request<unknown>("GET", `/customers/${encodeURIComponent(customerId)}`));
  }

  async findSubscriptionsByExternalReference(
    externalReference: string,
  ): Promise<AsaasSubscription[]> {
    const response = await this.request<AsaasListResponse<unknown>>("GET", "/subscriptions", {
      query: { externalReference, includeDeleted: false, limit: 10 },
    });
    if (!Array.isArray(response.data)) {
      throw new AsaasApiError({
        code: "ASAAS_INVALID_RESPONSE",
        message: "Lista de assinaturas inválida.",
      });
    }
    return response.data
      .map(validateSubscription)
      .filter(
        (subscription) =>
          !subscription.deleted && subscription.externalReference === externalReference,
      );
  }

  async createMonthlySubscription(input: CreateAsaasSubscription): Promise<AsaasSubscription> {
    if (input.cycle !== ASAAS_BILLING_CYCLE) {
      throw new Error("O DentalFlow aceita apenas assinaturas mensais nesta etapa.");
    }
    const response = await this.request<unknown>("POST", "/subscriptions", { body: input });
    return validateSubscription(response);
  }

  /** No automatic retry. An ambiguous result must be reconciled by GET. */
  async updateSubscription(subscriptionId: string, input: UpdateAsaasSubscription): Promise<AsaasSubscription> {
    if (!SUBSCRIPTION_ID_PATTERN.test(subscriptionId)) throw new Error("Assinatura Asaas inválida.");
    if (!input || typeof input !== "object" ||
        Object.keys(input).some((key) => !["value", "nextDueDate", "status"].includes(key)) ||
        (input.value === undefined && input.nextDueDate === undefined && input.status === undefined)) {
      throw new Error("Alteração de assinatura inválida.");
    }
    if (input.value !== undefined && (!Number.isFinite(input.value) || input.value <= 0 ||
        !Number.isSafeInteger(Math.round(input.value * 100)) ||
        Math.abs(input.value * 100 - Math.round(input.value * 100)) > 0.000001)) {
      throw new Error("Preço da assinatura inválido.");
    }
    if (input.status !== undefined && input.status !== "INACTIVE") {
      throw new Error("Status de alteração inválido.");
    }
    if (input.nextDueDate !== undefined && (!/^\d{4}-\d{2}-\d{2}$/.test(input.nextDueDate) ||
        !Number.isFinite(Date.parse(input.nextDueDate + "T00:00:00Z")) ||
        new Date(input.nextDueDate + "T00:00:00Z").toISOString().slice(0, 10) !== input.nextDueDate)) {
      throw new Error("Vencimento da assinatura inválido.");
    }
    const response = await this.request<unknown>("PUT", `/subscriptions/${encodeURIComponent(subscriptionId)}`, {
      body: { ...input, updatePendingPayments: false },
    });
    // An invalid success response may follow a committed mutation. Never mark
    // it as a definite rejection or permit a blind second write.
    let subscription: AsaasSubscription;
    try { subscription = validateSubscription(response); }
    catch { throw new AsaasApiError({ code: "ASAAS_INVALID_RESPONSE", message: "Resposta de alteração inválida; concilie a assinatura.", ambiguous: true }); }
    if (subscription.id !== subscriptionId || !CUSTOMER_ID_PATTERN.test(subscription.customer) || subscription.deleted) {
      throw new AsaasApiError({ code: "ASAAS_INVALID_RESPONSE", message: "Resposta de alteração divergente; concilie a assinatura.", ambiguous: true });
    }
    return subscription;
  }

  async listSubscriptionPayments(subscriptionId: string): Promise<AsaasPayment[]> {
    if (!SUBSCRIPTION_ID_PATTERN.test(subscriptionId)) {
      throw new Error("Assinatura Asaas inválida.");
    }
    const response = await this.request<AsaasListResponse<unknown>>(
      "GET",
      `/subscriptions/${encodeURIComponent(subscriptionId)}/payments`,
    );
    if (!Array.isArray(response.data)) {
      throw new AsaasApiError({
        code: "ASAAS_INVALID_RESPONSE",
        message: "Lista de cobranças inválida.",
      });
    }
    // Checkout uses this list only to resolve the very first invoice. A
    // truncated/newest-first response cannot identify it safely.
    if (response.hasMore !== false ||
        (response.offset !== undefined && response.offset !== 0) ||
        (response.totalCount !== undefined && response.totalCount !== response.data.length)) {
      throw new AsaasApiError({
        code: "ASAAS_INITIAL_PAGE_REVIEW_REQUIRED",
        message: "A primeira cobrança requer uma lista completa.",
      });
    }
    return response.data
      .map(validatePayment)
      .filter((payment) => !payment.deleted && payment.subscription === subscriptionId);
  }

  /** A single bounded recovery page. An overflow needs operator review; never skip records. */
  async listPaymentsForReconciliation(
    subscriptionId: string,
    sinceDueDate: string,
  ): Promise<AsaasPayment[]> {
    if (!SUBSCRIPTION_ID_PATTERN.test(subscriptionId) || !/^\d{4}-\d{2}-\d{2}$/.test(sinceDueDate)) {
      throw new Error("Parâmetros de conciliação Asaas inválidos.");
    }
    const response = await this.request<AsaasListResponse<unknown>>("GET", "/payments", {
      query: { subscription: subscriptionId, "dueDate[ge]": sinceDueDate, limit: 100, offset: 0 },
    });
    if (!Array.isArray(response.data) || response.data.length > 100 ||
        typeof response.hasMore !== "boolean" || response.hasMore) {
      throw new AsaasApiError({
        code: "ASAAS_RECONCILIATION_PAGE_INCOMPLETE",
        message: "Lista de conciliação incompleta; revisão necessária.",
      });
    }
    const payments = response.data.map(validatePayment);
    if (payments.some((payment) => payment.deleted || payment.subscription !== subscriptionId)) {
      throw new AsaasApiError({
        code: "ASAAS_RECONCILIATION_OWNERSHIP_MISMATCH",
        message: "Cobranças de conciliação não correspondem à assinatura.",
      });
    }
    return payments;
  }

  async getPayment(paymentId: string): Promise<AsaasPayment> {
    if (!PAYMENT_ID_PATTERN.test(paymentId)) throw new Error("Cobrança Asaas inválida.");
    return validatePayment(
      await this.request<unknown>("GET", `/payments/${encodeURIComponent(paymentId)}`),
    );
  }

  async getSubscription(subscriptionId: string): Promise<AsaasSubscription> {
    if (!SUBSCRIPTION_ID_PATTERN.test(subscriptionId)) {
      throw new Error("Assinatura Asaas inválida.");
    }
    return validateSubscription(
      await this.request<unknown>("GET", "/subscriptions/" + encodeURIComponent(subscriptionId)),
    );
  }

  validatePaymentUrl(value: string): string {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new AsaasApiError({
        code: "ASAAS_INVALID_PAYMENT_URL",
        message: "URL de pagamento inválida.",
      });
    }

    const expectedHost = this.environment === "sandbox" ? "sandbox.asaas.com" : "www.asaas.com";
    if (
      url.protocol !== "https:" ||
      url.hostname !== expectedHost ||
      url.port || url.username || url.password ||
      !/^\/i\/[A-Za-z0-9_-]+\/?$/.test(url.pathname) ||
      value !== "https://" + expectedHost + url.pathname + url.search + url.hash
    ) {
      throw new AsaasApiError({
        code: "ASAAS_INVALID_PAYMENT_URL",
        message: "URL de pagamento fora do ambiente permitido.",
      });
    }
    return url.toString();
  }
}
