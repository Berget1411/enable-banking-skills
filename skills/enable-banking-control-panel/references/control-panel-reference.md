# Enable Banking Control Panel Reference

## Table of Contents

- Signup
- API Applications
- Registering an Application
- Production Activation
- Application Context Menu
- Editing Applications
- Request Logs
- Application Statistics
- Sharing Application Access
- ASPSP Status
- Data Insights
- Mock ASPSPs
- User Profile and MFA
- Troubleshooting

## Signup

Authentication page:

```text
https://enablebanking.com/sign-in/
```

Steps:

1. Visit the authentication page.
2. Enter an email address. New accounts are created automatically on first sign-in.
3. Follow the one-time authentication link sent by email.
4. After authentication, the user is redirected to their Control Panel profile.

## API Applications

The API applications area lets users create, edit, inspect, share, and remove applications created by them or shared with them.

Use the top menu of the Control Panel to open API applications.

## Registering an Application

Registration steps:

1. Open API applications in the Control Panel.
2. Choose environment: `Sandbox` or `Production`.
3. Choose infrastructure when available:
   - Default/shared infrastructure relying on Enable Banking authorization.
   - Dedicated infrastructure for authorized TPPs.
   - This option is hidden if dedicated infrastructure is not available to the user.
4. Choose key method:
   - Generate key in browser: browser creates the private key and public key. The private key is saved directly to the local machine and is not transmitted.
   - Provide key: generate the private key externally, for example with OpenSSL, and provide the public key.
5. Provide application details.
6. Press `Register`.

After registration, the application receives an ID in UUID format.

If the browser generated the private key, it is saved to the downloads folder. The filename matches the assigned application ID, for example:

```text
aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.pem
```

Required details by context:

- Sandbox environment: application name and redirect URLs.
- Dedicated infrastructure registration: application name and redirect URLs.
- Production environment relying on Enable Banking authorization: application name, redirect URLs, application description, data protection email, privacy policy URL, and terms of service URL.

Production application descriptions can be visible to end users during consent.

Redirect URLs are URLs whitelisted for returning end users after they complete account-information authorization or confirm a payment.

## Production Activation

Production applications can be activated in two ways.

### Unrestricted Mode

Full activation requires manual review by Enable Banking personnel.

Review can include:

- Application name.
- Application description.
- Privacy policy.
- Terms of service.
- Contract verification.
- Know-Your-Customer completion.
- Billing account association.

### Restricted Mode

Account-linking activation allows internal testing by linking the user's own bank accounts.

In restricted mode:

- Users can go through the authorization flow.
- Data retrieval is limited to whitelisted linked accounts.
- Use the guide on whitelisting own accounts for setup.

### Authorized TPP Note

Applications registered on dedicated infrastructure are activated automatically without manual support review if the Control Panel user registering the application has MFA enabled.

## Application Context Menu

Use the context menu for quick app actions. It is opened from the three dots near the application name.

Actions include:

- View requests.
- View statistics.
- Edit application.
- Share with other users.
- Remove application.

## Editing Applications

Steps:

1. Open Control Panel dashboard.
2. Navigate to API applications.
3. Find the application.
4. Open the context menu.
5. Edit desired details.
6. Press `Save`.

## Request Logs

Request logs show API request history for applications.

Access:

1. Open API applications.
2. Open the application's context menu.
3. Select `Requests`.

Filters:

- Response code.
- Date.
- Country.
- ASPSP.
- Session ID.
- Account ID.
- Authorization ID.

Clicking a request shows details useful for related searches or support escalation.

Request details:

| Field | Meaning |
| --- | --- |
| Request ID | Distinct request ID. |
| ASPSP country and brand | Two-letter country code and ASPSP name. |
| Session ID | Unique ID assigned to a session. |
| Account ID | ID assigned for the account the user is accessing. |
| Account hash | Hash for the account the user is accessing. |
| ASPSP requests | Request details for ASPSP interactions. |
| Timestamp | Request date and time. |
| PSU type | Personal or business account access attempt. |
| Authorization ID | ID assigned to calls involving authorization. |
| Session status | Status returned for the last request. |

When asking Enable Banking support for help, include the most relevant request details rather than only an application-side error message.

## Application Statistics

Statistics are available per ASPSP accessed by the application.

Metrics:

- Total number of sessions: active sessions accessing account information during the selected period.
- Authorized accounts and sessions: accounts and sessions authorized during the selected period.
- Unique accounts accessed: total unique accounts accessed during the selected period.
- Total initiated payments: number of payments initiated by the application.
- Successful payments: payments that reached `ACSC` or `ACCC`.
- Unique Payment Services Users (PSUs): users for whom the application initiated account-information access or payments.

Columns can be ordered to make relevant information easier to find.

## Sharing Application Access

Application access can be shared with another user who has an Enable Banking account.

Steps:

1. Open the application's context menu.
2. Choose sharing.
3. Add the recipient email used for Enable Banking registration.

If MFA is enabled on the sharing account, recipients must also enable MFA before accessing the shared application.

## ASPSP Status

ASPSP status indicates financial institution availability based on statistics.

ASPSPs are sorted by country. Clicking a country loads data for available ASPSPs and 30 days of history.

Status values:

| Value | Displayed when |
| --- | --- |
| no problems detected | Over 90% of requests are successful. |
| possible problems | Between 89% and 50% of requests are successful. |
| major disruption | Under 50% of requests are successful. |

Monitoring algorithms include authorization success rates. This helps detect cases where data retrieval works but authorization fails.

Use ASPSP status when deciding whether an issue is likely application-specific or bank/API availability-related.

## Data Insights

Data Insights shows available and missing ASPSP data based on statistics from the Enable Banking API.

Data is presented as:

- Field name.
- Field type, such as array, string, or object.
- Example response values.
- Presence percentage showing how often the field is populated.

Use Data Insights to assess whether an ASPSP reliably returns fields before building product assumptions around them.

## Mock ASPSPs

Mock ASPSPs are simulated financial institutions used for testing.

For detailed sandbox and Mock ASPSP behavior, use the project skill `enable-banking-sandbox`.

## User Profile and MFA

Control Panel user accounts support Multi-Factor Authentication.

Enable MFA:

1. Log in to Enable Banking.
2. Open the Profile tab.
3. Register a phone number to receive verification codes.

MFA is required for consistent security when sharing applications if the sharing user has MFA enabled.

For dedicated-infrastructure authorized TPP applications, MFA can also affect automatic production activation.

## Troubleshooting

Use Control Panel checks for these cases:

- API returns unauthorized or app-scoped access errors: verify application ID, environment, activation state, service availability, and app sharing.
- Redirect fails: verify registered redirect URLs and, for widgets, allowed widget origins.
- Production app cannot retrieve data: check whether it is unrestricted, restricted to linked accounts, pending review, or missing contractual/KYC/billing setup.
- Sandbox app differs from production: confirm environment and use `enable-banking-sandbox`.
- User cannot access shared app: verify recipient email and MFA requirements.
- Suspected bank outage: check ASPSP status and request logs before changing code.
- Support escalation: include request ID, ASPSP country/brand, session ID, account ID/hash, authorization ID, timestamp, PSU type, and session status.
