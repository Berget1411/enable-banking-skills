# Enable Banking FAQ and Best Practices

## Table of Contents

- Terms and Commercial Expectations
- Production Activation and Compliance
- Restricted Production Applications
- ASPSP Identity and Metadata
- Account Holders, Balances, and Currency
- Transaction Fetching and Matching
- PSU Headers and Rate Limits
- JWT and Application Authorization
- Sessions and Reauthorization
- User Experience, Language, Widgets, WebViews, and CORS
- Payments and Bulk Payments
- TPP Infrastructure and eIDAS
- Sandbox Credentials
- Implementation Checklist

## Terms and Commercial Expectations

ASPSP means Account Servicing Payment Service Provider. In practice, this refers to banks, credit card companies, or similar financial institutions.

PSU means Payment Service User. This is the end user who authorizes access to account information or authorizes a payment.

Applications can be tested before signing a contract. Enable Banking accounts can access mock and production environments before contract signing, but applications cannot be made public before the contract is signed.

Pricing is volume based and depends on the number of accounts accessed and payments made per month. There is minimum monthly invoicing that includes a quota of accounts and payments. For quotes, contact `info@enablebanking.com`.

Getting started options:

- Use sandbox.
- Link own accounts to a production application in restricted mode.

Enable Banking does not provide data categorization. It does not store, cache, or process data beyond delivering it to the authorized application. For categorization, credit scoring, or similar services, contact Enable Banking for partner recommendations.

## Production Activation and Compliance

Production applications become active after contract signing and KYB completion. They can also be activated in restricted mode by linking own accounts, in which case only linked accounts are accessible.

Production apps relying on Enable Banking authorization require:

- Application description.
- Data protection email.
- Privacy policy URL.
- Terms of service URL.

These fields are required because PSUs must give explicit and informed consent before account data is accessed. The information explains who the PSU shares data with and how the application processes, stores, and uses it.

Users can review and terminate active data-sharing consents at:

```text
https://enablebanking.com/data-sharing-consents/
```

Enable Banking checks and monitors production terms/privacy links and data protection email during activation/unrestriction:

- Links must remain valid and accessible.
- Referenced documents must remain available.
- Data protection email must be active and reachable.

Exceptions:

- Restricted activation by linking accounts: terms/privacy links and data protection email are not checked.
- Dedicated infrastructure for regulated TPPs: terms/privacy links and data protection email are not required because consent handling/legal relations are the TPP's responsibility.

## Restricted Production Applications

Restricted production applications activated by account linking can only fetch data from explicitly linked/whitelisted accounts.

Important behavior:

- Users can complete authorization with any ASPSP.
- Enable Banking compares ASPSP-returned accounts with linked accounts.
- Only linked accounts are returned.
- Unlinked accounts are stripped from the response.
- If no authorized account was previously linked, the API returns an empty account list after successful authorization.

Best practice:

- Link every specific account intended for restricted production testing.
- When diagnosing empty account lists in restricted mode, check linked accounts before changing authorization code.

## ASPSP Identity and Metadata

Enable Banking does not provide or require unique ASPSP IDs.

Use:

- `name + country` to identify an ASPSP.
- `name + country + psu_type + auth_method` to define exact authorization behavior when needed.

`GET /aspsps` returns entries unique by `name + country`.

Rebrands and name changes:

- ASPSP `name` can change when a bank rebrands or merges.
- Reconnect attempts using old `name + country` can fail.
- Dynamically fetch current ASPSPs with `GET /aspsps` before reconnect flows.

If a static identifier is required, combine `name` and `country`. UUID5 over that string is acceptable for an application-local deterministic identifier.

BIC is not a reliable unique ASPSP identifier because:

- Some ASPSPs operate under multiple brands with separate authentication mechanisms.
- Some ASPSPs use multiple BICs by region or PSU type.
- BICs in ASPSP metadata are informational only.

For account-specific BIC, use `account_servicer.bic_fi` in `AccountResource` when provided by the ASPSP.

The ASPSP `beta` flag marks newer integrations until enough traffic has passed through. The flag does not mean the connection is unstable; beta integrations can be used normally.

Most ASPSPs support both business and personal accounts, but there are exceptions. Check ASPSP metadata and supported PSU types rather than assuming both.

## Account Holders, Balances, and Currency

End-user identification:

- In many cases, account holder name is available.
- It may be a company name for business accounts or a person's name for personal accounts.
- Some banks/countries support social security number verification, but this is not universal. Finland is an example where this is not possible; Sweden is an example where it can be possible.

Multiple balances:

- Multiple balance types can be returned for one account.
- Common balance types include `CLBD`, `ITAV`, and `XPCD`.
- Display the balance type appropriate for the product rather than assuming the first balance is the right one.

Missing balances:

- The ASPSP may not provide the balance type the app expects.
- Design UI and sync logic to tolerate missing balance types.

Historic balance:

- Direct historic balance by date is not available because ASPSPs do not provide that API.
- Some ASPSPs provide `balance_after_transaction`.
- To estimate a day's balance, use the last transaction of that day when `balance_after_transaction` is present.

Currency `XXX`:

- `XXX` is a valid ISO 4217 special code for unknown or not applicable currency.
- Common with multi-currency accounts where balances are returned in multiple currencies.
- Also possible when an ASPSP does not provide account currency.
- Treat `XXX` as a valid scenario, not a parsing failure.

## Transaction Fetching and Matching

Continuation keys:

- `GET /accounts/{account_id}/transactions` can return a `continuation_key`.
- If `continuation_key` is not null, repeat the request with the same query parameters plus the continuation key.
- Continue until no continuation key is returned.
- Keep all other GET parameters consistent with the initial request.
- An empty `transactions` list can still come with a continuation key; keep fetching.
- Page size varies by ASPSP, account, and other factors.

Transaction history:

- Many ASPSPs provide at least one year of transactions.
- Some provide two to three years or more.
- Full history is often available only for a short period after initial authorization, commonly around one hour.
- After that, many ASPSPs limit history to the past 90 days.
- Requests before account opening can raise errors.
- Use Control Panel Data Insights to estimate typical history availability for a specific ASPSP, but account type and low traffic can reduce accuracy.

Transaction fetch strategies:

- `strategy=default` or omitted: standard behavior. If requested range is unavailable, API can return `WRONG_TRANSACTIONS_PERIOD`. Use for recent ongoing syncs.
- `strategy=longest`: API tries to find the earliest available transaction and fetch from there. `date_from` is a lower bound/suggestion. `date_to` is ignored. No `WRONG_TRANSACTIONS_PERIOD`; an empty list can be returned. Use for first-time import or full-history backfill.

Transaction identity:

- `entry_reference` is the primary property for matching transactions across retrievals.
- It is available for the majority of ASPSPs, usually for booked (`BOOK`) transactions.
- Some ASPSPs omit or duplicate entry references.
- Pending (`PDNG`) transactions should generally be excluded from matching unless the ASPSP provides stable identifiers that remain unchanged after booking.
- Enable Banking can sometimes generate synthetic entry references on the fly when conditions allow, but it does not store/cache account information.
- `entry_reference` is not globally unique. It is reliable for matching transactions across sessions for accounts with the same identification hashes.

`transaction_id` vs `entry_reference`:

- `entry_reference`: stable matching identifier for transaction lists.
- `transaction_id`: identifier for fetching details with `GET /accounts/{account_id}/transactions/{transaction_id}`.
- `transaction_id` can change when the list is fetched again and must not be used as a stable transaction reference.
- `transaction_id` may be null or omitted when details are unavailable.

Bundled transactions:

- Bundled/batched transactions may appear as one aggregated ledger entry instead of individual payments.
- Bank Open Banking APIs often expose only what is recorded in the bank account ledger.
- Clearing systems such as Swedish Bankgirot can settle multiple invoice payments as one batch entry.
- Do not assume underlying payer-level details are available through the bank API.

## PSU Headers and Rate Limits

PSU headers indicate that an end user is actively using the application during data retrieval.

Use PSU headers when a user triggers a fetch, for example selecting a date range not previously retrieved.

Do not provide PSU headers for background scheduled fetching.

Recommended headers:

- `Psu-Ip-Address`
- `Psu-User-Agent`
- Other available PSU context headers.

`GET /aspsps` returns `required_psu_headers` per ASPSP.

`PSU_HEADER_NOT_PROVIDED` with HTTP 422 happens when some PSU headers are provided but not all required by the ASPSP.

Best practice:

- Online/user-triggered fetch: provide all required PSU headers and as many available PSU headers as possible.
- Background fetch: provide none.
- Do not send partial required PSU header sets.

HTTP 429:

- Usually comes with `ASPSP_RATE_LIMIT_EXCEEDED`.
- The target ASPSP is refusing more requests.
- Common during background fetching; many ASPSPs limit background fetches to around four times per day.
- If rate-limited in background mode, wait and continue after about 6 hours. There is no bypass.

## JWT and Application Authorization

Authorization tokens must be generated using the application's RSA private key.

Token validity:

- Set by the app when encoding the JWT.
- Maximum TTL is 86400 seconds (24 hours).
- Tokens with longer TTL are rejected.
- A new token can be generated for every API request.

JWTs identify the application, not an end user.

One application JWT can access all account-information sessions and payments initiated by that application, across users. Never share JWTs with end users.

## Sessions and Reauthorization

AIS session validity is set by `access.valid_until` in `POST /auth`.

Maximum `valid_until` is dictated by the ASPSP and returned as `maximum_consent_validity` in `GET /aspsps`. For most ASPSPs this corresponds to 180 days.

No separate consent refresh process exists. Client apps track session validity and initiate a new authorization flow when the session reaches its validity end.

Enable Banking abstracts ASPSP access-token refresh internally during data fetches where needed.

Best practice:

- Persist `valid_until`.
- Notify PSUs before session expiry and prompt reauthorization.
- Still handle early expiry.

`EXPIRED_SESSION` can occur even when `valid_until` is in the future.

Common causes:

- Sandbox ASPSP does not support session validity.
- ASPSP does not support multiple authorization sessions for one PSU, so a new session expires a previous one.
- ASPSP requires end-user action, such as yearly KYC.
- ASPSP does not support seamless migration between old and new certificates.

Handling:

- Base logic on `error === "EXPIRED_SESSION"`, not only HTTP 401.
- Prompt the user to complete a new authorization.
- `GET /sessions/{session_id}` can check status before fetching account data, but expiry can still be detected during the fetch itself.

Authorization completion:

- After the end user completes authorization, they are redirected to the callback URL.
- For AIS, the callback query contains `code`.
- Pass `code` to the API request completing authorization.
- Always verify `state`.

Decoupled authentication:

- Supported for ASPSPs that expose decoupled authentication methods.
- Check `auth_methods[].approach` from `GET /aspsps`.

## User Experience, Language, Widgets, WebViews, and CORS

Language selection priority:

1. Explicit app language/locale: `language` in `POST /auth` or `POST /payments`, widget `locale`, or `locale=XX` URL parameter.
2. User selection in browser local storage key `selected-language`.
3. Previous use in local storage key `last-locale`.
4. Country-specific default based on ASPSP country and browser preferred languages.
5. Global default: English for default Enable Banking infrastructure, configurable for dedicated TPP infrastructure.

To enforce language:

- API: pass lowercase two-letter `language` in `POST /auth` or `POST /payments`.
- Widgets: set uppercase `locale` attribute.
- URL: append `locale=XX`.

Terms of service page:

- Shown before ASPSP authentication when the app relies on Enable Banking as regulated entity.
- Helps ensure PSUs understand and accept Enable Banking terms.
- To smooth UX, use the terms consent UI widget after `POST /auth`; if confirmed in-widget, the terms page is skipped at authorization URL.
- If the company is a licensed TPP and Enable Banking acts only as technical service provider, present the TPP's own terms; Enable Banking terms/privacy do not apply and the terms step is skipped in the dedicated environment.

Iframes:

- Do not run Enable Banking authorization flow in an iframe.
- Cross-origin iframes are blocked by browsers unless headers permit them.
- Enable Banking does not set headers to allow this, and ASPSP authentication pages would also fail.
- Use the terms consent widget or auth flow widget for embeddable pre-ASPSP steps.

Mobile WebViews and SCA apps:

- SCA app switching can fail inside WebViews due to blocked deep links, universal links, JavaScript redirects, or provider WebView bans.
- MitID is an example of a provider that stopped supporting WebViews.
- Prefer opening authorization URLs in the system browser, such as Safari or Chrome.
- If WebView is unavoidable, configure external intents/deep links, external redirects, cookies, and state continuity.
- Callback pages should be able to switch back to the app because the SCA app may return users to a browser instead of the original app.

Widget CORS errors:

Likely causes:

- Page origin is not whitelisted for the application.
- Widget `sandbox` attribute does not match the app environment.

Fix:

1. Open Control Panel API applications.
2. Edit the application.
3. Add the page origin to `Allowed widget origins`.
4. Save.
5. Ensure `sandbox` is present only for sandbox app flows.

## ASPSP_ERROR Retry Guidance

`ASPSP_ERROR` is returned when an interaction with an ASPSP fails during account details, transactions, balances, or payment status retrieval.

It represents uncategorized ASPSP-side failures such as maintenance windows or ASPSP bugs.

Recommended retry schedule:

- Retry after 1 minute.
- Retry after 1 hour.
- Retry after 2 hours.
- Retry after 4 hours.

If errors persist, manually review the issue and inspect Control Panel request logs for extra details.

## Payments and Bulk Payments

Payment status:

- `GET /payments/{payment_id}` returns `final_status`.
- `GET /aspsps?service=PIS` includes final statuses for each payment type.
- Final successful statuses can include `ACSC` and `ACCC`.
- A final/success status does not by itself guarantee funds will be credited to the creditor account; the application must decide based on status and business context.

Bulk payments:

- Use payment types with `BULK_` prefix.
- Include multiple `CreditTransferTransaction` entries in the payment request.
- Authorization flow is the same as for single payments.
- After authorization, call `GET /payments/{payment_id}` to get transaction IDs in `CreditTransferTransactionDetails`.
- Poll each transaction with `GET /payments/{payment_id}/transactions/{transaction_id}` until final status is reached.

## TPP Infrastructure and eIDAS

Licensed TPPs can use Enable Banking API under their own license.

In that mode:

- Enable Banking uses the TPP's eIDAS certificates, QWAC and QSealC, to connect to ASPSPs on behalf of the TPP.
- Enable Banking acts as a technical service provider.
- A dedicated single-tenant environment is used.
- The TPP's domain handles PSU redirects, making Enable Banking invisible to PSUs.

Support for future TPP authorization:

- Enable Banking can help demonstrate secure/compliant infrastructure to an NCA.
- It provides technical and operational risk documentation useful for PSD2, GDPR, and DORA readiness.

Operational risk:

- TPPs still need their own operational risk management framework.
- Enable Banking documentation can be adapted for infrastructure security, incident response, business continuity, and related areas.

Private eIDAS keys:

- TPPs do not need to share private eIDAS certificate keys with Enable Banking.
- Instead, use the Enable Banking eIDAS broker microservice for cryptographic signing and mTLS to ASPSPs.
- Source/prebuilt Docker image: `https://github.com/enablebanking/open_banking_eidas_broker`
- Enable Banking-managed private keys are possible only with an additional contract.

## Sandbox Credentials

Sandbox credentials are documented on the Sandbox Credentials page. In this project, use the `enable-banking-sandbox` skill for ASPSP-specific sandbox credentials and Mock ASPSP limitations.

## Implementation Checklist

- Refresh ASPSPs before reconnecting users.
- Store ASPSP identity as `name + country`; include `psu_type` and `auth_method` when relevant.
- Store money as decimal strings or carefully normalized minor units, not JavaScript floats.
- Support multiple balances and missing balance types.
- Treat `XXX` currency as valid.
- Implement transaction pagination until continuation key is absent.
- Match transactions with `entry_reference` plus account identification hashes where available.
- Do not match stable transaction identity on `transaction_id`.
- Implement `strategy=longest` for first import/backfill and default strategy for recent syncs.
- Send all required PSU headers for user-triggered fetches, none for background fetches.
- Back off background fetches on `ASPSP_RATE_LIMIT_EXCEEDED`.
- Generate server-side JWTs with TTL <= 86400 seconds.
- Never expose app JWTs or private keys to users.
- Track `valid_until`, notify users before expiry, and handle early `EXPIRED_SESSION`.
- Avoid iframes; prefer system browser for mobile SCA flows.
- Whitelist widget origins and match widget `sandbox` to app environment.
- Retry `ASPSP_ERROR` with increasing intervals and inspect Control Panel request logs.
- Use `final_status` and payment status metadata, not callback return alone, for payment decisions.
