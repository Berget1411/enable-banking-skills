# Enable Banking API Reference

## Table of Contents

- Auth and Registration
- AIS Flow
- PIS Flow
- Endpoints
- PSU Headers
- Core Schemas
- Enums and Status Values
- Error Handling

## Auth and Registration

Base URL: `https://api.enablebanking.com`.

Deprecated base URL: `https://api.tilisy.com`.

Authentication uses a JWT bearer token signed with the application private RSA key. The uploaded certificate/public key identifies the application. Keep private keys server-side.

JWT header:

```json
{
  "typ": "JWT",
  "alg": "RS256",
  "kid": "<application_id>"
}
```

JWT payload:

```json
{
  "iss": "enablebanking.com",
  "aud": "api.enablebanking.com",
  "iat": 1601456603,
  "exp": 1601460203
}
```

Maximum JWT TTL is 86400 seconds. Prefer shorter TTLs for generated tokens.

Generate key/certificate:

```bash
openssl genrsa -out private.key 4096
openssl req -new -x509 -days 365 -key private.key -out public.crt \
  -subj "/C=FI/ST=Uusimaa/L=Helsinki/O=ExampleOrganisation/CN=www.example.com"
```

Register applications through the Enable Banking control panel or `POST https://enablebanking.com/api/applications`. Sandbox and production apps are separate. Production apps require activation. Production payment initiation requires PISP licensing.

Registration body:

```json
{
  "name": "My app",
  "certificate": "-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----\n",
  "environment": "SANDBOX",
  "redirect_urls": ["https://example.org/callback"]
}
```

Production registration also requires `description`, `gdpr_email`, `privacy_url`, and `terms_url`.

## AIS Flow

1. Fetch ASPSPs with `GET /aspsps` or use an ASPSP selection widget.
2. User selects a bank/ASPSP.
3. Start authorization with `POST /auth`, including `access`, `aspsp`, `state`, and `redirect_url`.
4. Redirect PSU to the returned `url`.
5. Enable Banking and ASPSP handle authentication.
6. Callback returns `code` and `state` on success, or `error` and `error_description` on failure.
7. Verify `state`, exchange `code` with `POST /sessions`.
8. Store returned `session_id`, account `uid` values, identification hashes, ASPSP, PSU type, and access validity.
9. Fetch session, account details, balances, and transactions while the session remains authorized.

Common AIS callback errors:

- `access_denied` with `Denied data sharing consent`
- `access_denied` with `Cancelled by user`
- ASPSP-specific arbitrary descriptions

## PIS Flow

1. Fetch ASPSPs with `GET /aspsps`, commonly filtered by `service=PIS`, `country`, `psu_type`, and `payment_type`.
2. Create payment with `POST /payments`, including `payment_type`, `payment_request`, `aspsp`, `state`, `redirect_url`, and `psu_type`.
3. Redirect PSU to returned `url`.
4. Callback returns `state` and possibly `error`/`error_description`.
5. Verify `state`. If no `error`, fetch `GET /payments/{payment_id}` before treating the payment as successful or final.
6. If a webhook URL was provided when creating the payment, status changes can be sent in the background.

In sandbox, PIS is automatically enabled for newly registered apps. In production, PIS is available only to companies holding a PISP license.

## Endpoints

All endpoints below require `Authorization: Bearer <JWT>`.

### Application and ASPSPs

- `GET /application`: return application details for the JWT `kid`.
- `GET /aspsps`: list available ASPSPs. Query params: `country`, `psu_type`, `service`, `payment_type`.

`GET /aspsps` returns bank metadata including `auth_methods`, `psu_types`, `maximum_consent_validity`, `required_psu_headers`, sandbox users, and supported payment properties.

### Sessions

- `POST /auth`: start AIS authorization. Body: `StartAuthorizationRequest`. Returns `StartAuthorizationResponse` with redirect `url`, `authorization_id`, and `psu_id_hash`.
- `POST /sessions`: exchange callback `code` for an authorized session. Body: `{ "code": "..." }`. Returns `session_id`, `accounts`, `aspsp`, `psu_type`, and `access`.
- `GET /sessions/{session_id}`: fetch session status, account IDs, account identification hashes, access, and timestamps.
- `DELETE /sessions/{session_id}`: close session and bank consent if possible.

`StartAuthorizationRequest`:

```json
{
  "access": { "valid_until": "2026-12-01T12:00:00.000000+00:00" },
  "aspsp": { "name": "Nordea", "country": "FI" },
  "state": "opaque-csrf-value",
  "redirect_url": "https://example.com/enable-banking/callback",
  "psu_type": "business",
  "auth_method": "methodName",
  "credentials": { "userId": "MyUsername" },
  "credentials_autosubmit": true,
  "language": "fi",
  "psu_id": "anonymous-user-id"
}
```

Notes:

- `access.valid_until` must be RFC3339 date-time with timezone.
- `valid_until` cannot exceed now plus the ASPSP `maximum_consent_validity`.
- If credentials are supplied, `auth_method` must be supplied.
- Prefer anonymized `psu_id` values; Enable Banking returns only a hash.

### Account Data

- `GET /accounts/{account_id}/details`
- `GET /accounts/{account_id}/balances`
- `GET /accounts/{account_id}/transactions`
- `GET /accounts/{account_id}/transactions/{transaction_id}`

`account_id` is the session-scoped account `uid`. It is valid only while the related session is authorized.

`GET /accounts/{account_id}/transactions` query params:

- `date_from`: inclusive date, UTC assumed.
- `date_to`: inclusive date, UTC assumed. Requires `date_from`.
- `continuation_key`: fetch next page. Valid only in the current session.
- `transaction_status`: one of `BOOK`, `CNCL`, `HOLD`, `OTHR`, `PDNG`, `RJCT`, `SCHD`.
- `strategy`: `default` or `longest`. `longest` tries to fetch the longest possible period and ignores `date_to`.

### Payments

- `POST /payments`: create a payment. Returns `payment_id`, `status`, `url`, and `psu_id_hash`.
- `GET /payments/{payment_id}`: fetch status and payment details.
- `DELETE /payments/{payment_id}`: delete finished or failed payment.
- `GET /payments/{payment_id}/transactions/{transaction_id}`: fetch a single transaction within a bulk payment.

Minimal SEPA payment body:

```json
{
  "aspsp": { "country": "FI", "name": "S-Pankki" },
  "payment_request": {
    "credit_transfer_transaction": [
      {
        "beneficiary": {
          "creditor": { "name": "Organisation/Person Name" },
          "creditor_account": {
            "identification": "FI0455231152453547",
            "scheme_name": "IBAN"
          }
        },
        "instructed_amount": { "amount": "10.33", "currency": "EUR" }
      }
    ]
  },
  "payment_type": "SEPA",
  "psu_type": "personal",
  "redirect_url": "https://example.com/payments/callback",
  "state": "opaque-csrf-value"
}
```

Use ASPSP `payments` metadata to validate payment type, currencies, account schemes, auth methods, remittance requirements, reference number support, debtor account requirements, and regulatory reporting fields before creating a payment.

## PSU Headers

Data retrieval and delete-session endpoints can accept PSU context headers:

- `Psu-Ip-Address`
- `Psu-User-Agent`
- `Psu-Referer`
- `Psu-Accept`
- `Psu-Accept-Charset`
- `Psu-Accept-Encoding`
- `Psu-Accept-language`
- `Psu-Geo-Location` as `latitude,longitude` without spaces

If `GET /aspsps` lists `required_psu_headers`, provide all required headers when the PSU is online. Providing only some required headers can produce `PSU_HEADER_NOT_PROVIDED`.

## Core Schemas

`ASPSP`: `{ "name": "Nordea", "country": "FI" }`

`Access`: `valid_until` is required. Optional `accounts`, `balances`, and `transactions` request specific scopes.

`AccountResource`: account identifiers, servicer, holder name/details, usage, account type, currency, credit limit, legal age, postal address, `uid`, `identification_hash`, and `identification_hashes`.

`AmountType`: `{ "currency": "EUR", "amount": "1.23" }`. Treat amounts as decimal strings, not floats.

`GenericIdentification`: `{ "identification": "...", "scheme_name": "IBAN", "issuer": "..." }`.

`Transaction`: amount, creditor/debtor parties and accounts, bank transaction code, credit/debit indicator, status, dates, balance after transaction, reference number, remittance information, exchange rate, note, and optional `transaction_id`.

`PaymentRequestResource`: optional debtor/payment metadata plus required `credit_transfer_transaction` array.

`CreditTransferTransaction`: required `instructed_amount` and `beneficiary`; optional IDs, execution date, reference number, standing order fields, ultimate debtor/creditor, regulatory reporting, and remittance information.

## Enums and Status Values

`Environment`: `SANDBOX`, `PRODUCTION`.

`Service`: `AIS`, `PIS`.

`PSUType`: `business`, `personal`.

`PaymentType`: `BULK_DOMESTIC`, `BULK_DOMESTIC_SE_GIRO`, `BULK_SEPA`, `CROSSBORDER`, `DOMESTIC`, `DOMESTIC_SE_GIRO`, `INST_SEPA`, `INTERNAL`, `SEPA`.

`PaymentStatus`: `ACCC`, `ACCP`, `ACCR`, `ACPT`, `ACSC`, `ACSP`, `ACTC`, `ACWC`, `ACWP`, `CNCL`, `NULL`, `PACR`, `PART`, `PDCR`, `PDNG`, `RCVD`, `RJCR`, `RJCT`.

`SessionStatus`: `AUTHORIZED`, `CANCELLED`, `CLOSED`, `EXPIRED`, `INVALID`, `PENDING_AUTHORIZATION`, `RETURNED_FROM_BANK`, `REVOKED`.

`CreditDebitIndicator`: `CRDT`, `DBIT`.

`BalanceStatus`: `CLAV`, `CLBD`, `FWAV`, `INFO`, `ITAV`, `ITBD`, `OPAV`, `OPBD`, `OTHR`, `PRCD`, `VALU`, `XPCD`.

Common `SchemeName` values: `IBAN`, `BBAN`, `BGNR`, `PGNR`, `CPAN`, `MIBN`, `NIDN`, `SOSE`, `TXID`, `CUST`, `BANK`.

## Error Handling

API errors use:

```json
{
  "message": "Required PSU header is not provided",
  "code": 422,
  "error": "PSU_HEADER_NOT_PROVIDED",
  "detail": "PSU header psuIpAddress is not provided"
}
```

Notable `error` values:

- Auth/session: `AUTHORIZATION_NOT_PROVIDED`, `UNAUTHORIZED_ACCESS`, `UNAUTHORIZED_IP`, `WRONG_AUTHORIZATION_CODE`, `EXPIRED_AUTHORIZATION_CODE`, `ALREADY_AUTHORIZED`, `WRONG_SESSION_STATUS`, `SESSION_DOES_NOT_EXIST`, `EXPIRED_SESSION`, `CLOSED_SESSION`, `REVOKED_SESSION`.
- Redirect/request: `REDIRECT_URI_NOT_ALLOWED`, `WEBHOOK_URI_NOT_ALLOWED`, `WRONG_REQUEST_PARAMETERS`, `WRONG_ASPSP_PROVIDED`, `WRONG_CREDENTIALS_PROVIDED`.
- Accounts/transactions: `ACCOUNT_DOES_NOT_EXIST`, `ASPSP_ACCOUNT_NOT_ACCESSIBLE`, `INVALID_ACCOUNT_ID`, `DATE_FROM_IN_FUTURE`, `DATE_TO_WITHOUT_DATE_FROM`, `WRONG_DATE_INTERVAL`, `WRONG_TRANSACTIONS_PERIOD`, `WRONG_CONTINUATION_KEY`, `TRANSACTION_DOES_NOT_EXIST`.
- ASPSP/limits: `ASPSP_ERROR`, `ASPSP_TIMEOUT`, `ASPSP_RATE_LIMIT_EXCEEDED`, `ASPSP_PSU_ACTION_REQUIRED`, `PSU_HEADER_INVALID`, `PSU_HEADER_NOT_PROVIDED`.
- Payments: `INVALID_PAYMENT`, `PAYMENT_NOT_FOUND`, `PAYMENT_NOT_FINALIZED`, `PAYMENT_LIMIT_EXCEEDED`, `ASPSP_PAYMENT_NOT_ACCESSIBLE`, `UNTRUSTED_PAYMENT_PARTY`.

Implement API wrappers that preserve `error`, `code`, `message`, and `detail`; do not collapse all failures into generic errors.
