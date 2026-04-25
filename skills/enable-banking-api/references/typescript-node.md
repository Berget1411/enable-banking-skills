# TypeScript and Node Patterns

## Table of Contents

- Environment Variables
- JWT Signing
- Fetch Client
- AIS Service Shape
- PIS Service Shape
- Data Modeling Notes
- Integration Notes

## Environment Variables

Use server-only env vars:

```text
ENABLE_BANKING_BASE_URL=https://api.enablebanking.com
ENABLE_BANKING_APP_ID=<application id / JWT kid>
ENABLE_BANKING_PRIVATE_KEY=<PEM private key or escaped PEM>
```

If storing PEM in an env var, normalize escaped newlines before signing:

```ts
const privateKey = env.ENABLE_BANKING_PRIVATE_KEY.replace(/\\n/g, "\n");
```

Never expose these values through `VITE_`, `NEXT_PUBLIC_`, public app config, or client bundles.

## JWT Signing

Prefer `jose` if already installed. Otherwise Node `crypto` is enough for RS256.

```ts
import { createSign } from "node:crypto";

const base64url = (value: string | Buffer) =>
  Buffer.from(value)
    .toString("base64")
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/g, "");

export function createEnableBankingJwt(input: {
  appId: string;
  privateKey: string;
  ttlSeconds?: number;
  now?: number;
}) {
  const ttlSeconds = Math.min(input.ttlSeconds ?? 3600, 86400);
  const iat = input.now ?? Math.floor(Date.now() / 1000);
  const header = { typ: "JWT", alg: "RS256", kid: input.appId };
  const payload = {
    iss: "enablebanking.com",
    aud: "api.enablebanking.com",
    iat,
    exp: iat + ttlSeconds,
  };
  const signingInput = `${base64url(JSON.stringify(header))}.${base64url(
    JSON.stringify(payload),
  )}`;
  const signature = createSign("RSA-SHA256")
    .update(signingInput)
    .end()
    .sign(input.privateKey);
  return `${signingInput}.${base64url(signature)}`;
}
```

## Fetch Client

Keep the client server-side and inject configuration for testability.

```ts
type EnableBankingErrorBody = {
  message: string;
  code?: number;
  error?: string;
  detail?: unknown;
};

export class EnableBankingApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: EnableBankingErrorBody | unknown,
  ) {
    super(message);
  }
}

type ClientOptions = {
  baseUrl: string;
  appId: string;
  privateKey: string;
  fetch?: typeof fetch;
};

export class EnableBankingClient {
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: ClientOptions) {
    this.fetchImpl = options.fetch ?? fetch;
  }

  private async jwt() {
    return createEnableBankingJwt({
      appId: this.options.appId,
      privateKey: this.options.privateKey,
      ttlSeconds: 3600,
    });
  }

  async request<T>(
    path: string,
    init: RequestInit & { query?: Record<string, string | undefined> } = {},
  ): Promise<T> {
    const url = new URL(path, this.options.baseUrl);
    for (const [key, value] of Object.entries(init.query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, value);
    }

    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${await this.jwt()}`);
    headers.set("Accept", "application/json");
    if (init.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const response = await this.fetchImpl(url, { ...init, headers });
    const text = await response.text();
    const body = text ? JSON.parse(text) : undefined;

    if (!response.ok) {
      const message =
        typeof body?.message === "string"
          ? body.message
          : `Enable Banking request failed with ${response.status}`;
      throw new EnableBankingApiError(message, response.status, body);
    }

    return body as T;
  }
}
```

## AIS Service Shape

Recommended methods:

```ts
type Aspsp = { name: string; country: string };
type PsuType = "business" | "personal";

export async function listAspsps(
  client: EnableBankingClient,
  query?: {
    country?: string;
    psuType?: PsuType;
    service?: "AIS" | "PIS";
    paymentType?: string;
  },
) {
  return client.request("/aspsps", {
    query: {
      country: query?.country,
      psu_type: query?.psuType,
      service: query?.service,
      payment_type: query?.paymentType,
    },
  });
}

export async function startAccountAuthorization(
  client: EnableBankingClient,
  body: {
    access: {
      valid_until: string;
      accounts?: unknown[];
      balances?: boolean;
      transactions?: boolean;
    };
    aspsp: Aspsp;
    state: string;
    redirect_url: string;
    psu_type?: PsuType;
    auth_method?: string;
    credentials?: Record<string, string>;
    credentials_autosubmit?: boolean;
    language?: string;
    psu_id?: string;
  },
) {
  return client.request("/auth", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function authorizeSession(client: EnableBankingClient, code: string) {
  return client.request("/sessions", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
}
```

Implementation notes:

- Generate high-entropy `state` and store it before redirecting.
- Verify callback `state` before calling `POST /sessions`.
- Store the returned `session_id`, ASPSP, PSU type, `access.valid_until`, account `uid`, `identification_hash`, and `identification_hashes`.
- Treat account `uid` as session-scoped; use identification hashes for cross-session matching.
- For transaction pagination, loop while `continuation_key` is present and persist the key only if continuing immediately inside the same session.

## PIS Service Shape

Recommended methods:

```ts
export async function createPayment(
  client: EnableBankingClient,
  body: {
    payment_type: string;
    payment_request: {
      credit_transfer_transaction: Array<{
        instructed_amount: { amount: string; currency: string };
        beneficiary: {
          creditor?: { name?: string };
          creditor_account: { identification: string; scheme_name: string };
        };
        remittance_information?: string[];
        reference_number?: string;
      }>;
      debtor_account?: { identification: string; scheme_name: string };
    };
    aspsp: Aspsp;
    state: string;
    redirect_url: string;
    psu_type: PsuType;
    auth_method?: string;
    credentials?: Record<string, string>;
    language?: string;
    webhook_url?: string;
    psu_id?: string;
  },
) {
  return client.request("/payments", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function getPayment(client: EnableBankingClient, paymentId: string) {
  return client.request(`/payments/${encodeURIComponent(paymentId)}`);
}
```

Implementation notes:

- Validate requested payment fields against the selected ASPSP `payments` metadata before calling `POST /payments`.
- Store `payment_id`, `state`, initial `status`, selected ASPSP, payment type, and redirect URL context.
- On callback, verify `state`, check for `error`, then fetch `GET /payments/{payment_id}`.
- Use `final_status` and `status` to decide whether the business workflow can settle. Do not assume callback means funds settled.
- Preserve status reason fields for rejected payments.

## Data Modeling Notes

- Store money as decimal strings plus ISO currency, or as normalized minor units after careful currency-specific precision handling. Do not parse API amount strings with JavaScript floats for ledger decisions.
- Keep raw Enable Banking response JSON where auditability matters.
- Keep `psu_id` anonymized; use internal user IDs or random stable IDs rather than email or national identifiers.
- Redact credentials, private keys, bearer JWTs, authorization codes, and PSU headers from logs.
- Model status values as string unions but handle unknown future values defensively.

## Integration Notes

In an application codebase:

- Put the low-level HTTP client and domain orchestration in backend service modules.
- Put persistent repositories for sessions, account links, transactions, and payments behind a database/data-access boundary.
- Keep HTTP endpoints focused on auth, input validation, and calling API services.
- Keep authenticated UI screens in frontend code; never call Enable Banking directly from the browser.
- Put typed env access for server-only secrets in backend-only configuration.
- If using tRPC, expose business actions such as `listAspsps`, `startAccountAuthorization`, `handleAccountCallback`, `syncTransactions`, `createPayment`, and `handlePaymentCallback` rather than raw API endpoints.
