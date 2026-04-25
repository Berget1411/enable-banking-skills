# Enable Banking Sweden Reference

## Table of Contents

- Authentication and SCA
- Major Swedish ASPSPs
- Payment Specifics
- Bankgirot, OCR, and Remittance
- ASPSP-Specific Notes
- Sandbox Availability
- Implementation Checklist

## Authentication and SCA

Major banks operating in Sweden support redirect and decoupled auth flows in their Open Banking interfaces.

The primary SCA method supported by Swedish banks is BankID, Sweden's national e-identification system.

Mobile BankID is the most commonly used BankID variant.

Device behavior:

- Mobile/app device: app-to-app switching is used when Mobile BankID is installed on the same device where authentication starts.
- Desktop: a QR code is shown and the user scans it with Mobile BankID on a mobile device.

Personnummer:

- Swedish Personal Identity Number, commonly called Swedish SSN, is important for user identification.
- Most major Swedish banks support SSN verification through Open Banking APIs as part of authentication.
- With BankID SCA, the TPP can provide the user's SSN to the bank, and the bank uses it in the BankID auth session.

Implementation notes:

- Treat personnummer as sensitive data.
- Avoid logging personnummer, BankID launch URLs, callback codes, or PSU identifiers.
- For mobile app flows, prefer system browser/app-link capable flows over embedded WebViews unless the WebView is configured for external app switching.
- Use `GET /aspsps` to inspect available `auth_methods` and their `approach` values for the selected Swedish ASPSP.

## Major Swedish ASPSPs

The most widely used Swedish ASPSPs, in rough order of significance:

1. Swedbank and Sparbanken.
2. SEB.
3. Handelsbanken.
4. Nordea.
5. Länsförsäkringar Bank.

Use current `GET /aspsps?country=SE` data before presenting reconnect choices, because ASPSP names/brands can change.

## Payment Specifics

Swedish banks support:

- Domestic credit transfers in SEK.
- SEPA Credit Transfers in EUR.

Swedish banks do not support SEPA Instant Credit Transfers through open banking. Most payments are processed as regular SCTs or domestic transfers.

Domestic Swedish account numbers:

- Follow clearing number + account number scheme.
- Must be provided in that format for domestic payments through open banking APIs.

Domestic SEK payments:

- Are the most common.
- Do not support real-time settlement between banks.
- Have strict cut-off times after which payments are not executed.

When initiating Swedish payments:

- Use the ASPSP `payments` metadata from `GET /aspsps?country=SE&service=PIS`.
- Validate supported `payment_type`, currencies, creditor account schemes, debtor-account requirements, reference support, and remittance rules before posting.
- For Nordea, prefer explicitly specifying debtor account where possible to avoid extra SCA steps.

## Bankgirot, OCR, and Remittance

Bankgirot is a proprietary Swedish clearing system used for bill payments.

Bankgirot account numbers differ from domestic bank account numbers.

After Bankgirot settlement, multiple payments can be transferred to the receiver's bank account in batches. In PSD2 AIS data, individual payment details inside those batches can be limited or absent, making original sender identification difficult.

Most Swedish banks support Bankgirot payment initiation through their Open Banking APIs.

Account owners can define whether they accept:

- Only valid OCR.
- Message field.

Enable Banking mapping for Bankgirot payments:

- OCR: use `reference_number`.
- Message: use `remittance_information` in `CreditTransferTransaction`.
- If both OCR and message are supplied and the ASPSP accepts only one, `reference_number` has priority.

## ASPSP-Specific Notes

### American Express

Effective 17 March 2025, American Express decommissioned Account and Transaction APIs in Sweden and Finland.

American Express is no longer available through Enable Banking API in Sweden or Finland.

Access to American Express PSD2 API is restricted to accounts in France. Existing Sweden/Finland connections were revoked.

Reason: American Express determined that customer accounts in EU countries other than France do not qualify as payment accounts under PSD2.

### Danske Bank

Danske Bank provides redirect authentication only.

### Handelsbanken

Handelsbanken provides both redirect and decoupled auth flows.

Supported payments:

- Domestic SEK payments.
- SEPA EUR payments.

Business accounts:

- Users authorizing access to business accounts or initiating business-account payments must have power of attorney for Open Banking services on behalf of the company.
- This can be configured through Handelsbanken online bank.

Sandbox:

- Handelsbanken provides a sandbox suitable for end-to-end testing, including authorization, account information retrieval, and payment initiation.
- It is available through Enable Banking sandbox.
- Use `enable-banking-sandbox` for credentials.

### Länsförsäkringar Bank

Länsförsäkringar Bank provides redirect and decoupled auth flows.

SCA:

- Both auth flows use BankID.
- End-user SSN is required before authorization can be initiated.
- For business account AIS or business-account payment initiation, business ID is also required.

Supported payments:

- SEK.
- EUR.

### Nordea

In Sweden, Nordea provides redirect and decoupled auth flows.

Payment debtor account:

- Swedish Nordea users must specify a debtor account when initiating a payment.
- If debtor account is not specified, additional SCA steps may be required.
- When initiating payment without debtor account, Nordea requires double SCA: first to fetch account list, second to authorize selected payment.

Business brands/systems:

- `Nordea`: for Nordea Business, mostly SME customers.
- `Nordea Corporate`: for Nordea Corporate Netbank, mainly larger companies.
- `Nordea First Card`: for Nordea First Card business payment cards.

Implementation notes:

- Present the correct Nordea brand based on the user's bank system.
- Do not collapse Nordea/Nordea Corporate/Nordea First Card into a single ASPSP option in business flows.
- Prefer debtor-account selection before payment creation when possible.

Sandbox:

- Nordea provides a sandbox suitable for end-to-end testing, including authorization, account data, and payment initiation.
- Sandbox is also available for Nordea Corporate and Nordea First Card.
- Use `enable-banking-sandbox` for credentials.

### SEB

SEB provides redirect and decoupled auth flows.

Use current ASPSP metadata to determine required auth credentials and service support.

### Swedbank

Swedbank and the Savings Banks in the Swedbank Group provide redirect and decoupled auth flows.

Account holder name:

- Swedbank makes account holder name available only right after authorization.
- It is available in the `POST /sessions` response that completes authorization.
- It is not available later through `GET /accounts/{account_id}/details`.
- Persist holder name from the session authorization response if the product needs it.

Historic transactions:

- Swedbank uses different mechanisms for recent transactions under 90 days and historic transactions older than 90 days.
- Recent transactions are more detailed, fetch within seconds, and are available at any time after authorization.
- Historic transactions are restricted.

Historic transaction limitations:

- Less detailed information.
- Multiple fields omitted.
- `entry_reference` is missing.
- Retrieval can take up to several minutes.
- Enable Banking can return an empty transaction list with a non-null `continuation_key`.
- Continue calling `/accounts/{account_id}/transactions` with the continuation key until all transactions are returned.
- Very long requested periods over 3 years can fail because the bank may not prepare data within a reasonable timeframe.

Payment specifics:

- Swedbank allows Bankgiro payments only to creditor accounts that the PSU has added to their recipient list.
- With redirect authorization, the user may add recipients during payment initiation in the bank UI.
- A payment is considered duplicate when these fields are identical: payment type, date, amount, debit account, credit account, and remittance information (OCR/message).
- Duplicate payments are rejected.

Sandbox:

- Swedbank provides a sandbox suitable for end-to-end testing, including authorization, account information retrieval, and payment initiation.
- It is available through Enable Banking sandbox.
- Use `enable-banking-sandbox` for credentials.

## Sandbox Availability

Swedish ASPSPs with notable sandbox availability through Enable Banking:

- Handelsbanken: authorization, account information, payment initiation.
- Nordea: authorization, account information, payment initiation.
- Nordea Corporate: available.
- Nordea First Card: available.
- Swedbank: authorization, account information, payment initiation.

Always verify current availability with sandbox `GET /aspsps?country=SE`, because sandbox integrations can be unstable or disabled.

## Implementation Checklist

- Use `country=SE` when querying Swedish ASPSPs.
- Refresh ASPSP names before reconnect flows.
- Inspect `auth_methods` for redirect/decoupled support.
- Collect personnummer only when required and handle it as sensitive data.
- For Länsförsäkringar business flows, collect business ID when needed.
- For Handelsbanken business flows, inform users they may need Open Banking power of attorney.
- Keep Nordea brand choices distinct for business users.
- For Nordea PIS, specify debtor account when possible.
- For Bankgirot, map OCR to `reference_number` and message to `remittance_information`.
- Handle batch-settled Bankgirot AIS transactions without expecting original sender details.
- For Swedbank, persist account holder name from `POST /sessions` if needed later.
- For Swedbank historic transactions, keep polling continuation keys even through empty pages and do not require `entry_reference`.
- Reject or warn on duplicate Swedbank payment attempts when type, date, amount, debit account, credit account, and OCR/message match.
- Do not offer SEPA Instant Credit Transfer as a Swedish open banking payment option.
