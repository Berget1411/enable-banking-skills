# Enable Banking Quick Start Reference

## Table of Contents

- Signup
- Register Sandbox Application
- Create JWT
- Base Headers
- Account Information Flow
- Payment Initiation Flow
- Next Steps
- Common Quick-Start Pitfalls

## Signup

Control Panel authentication page:

```text
https://enablebanking.com/sign-in/
```

Steps:

1. Visit the authentication page.
2. Enter an email address. New accounts are automatically created on first sign-in.
3. Follow the one-time authentication link sent to email.
4. After authentication, the user is redirected to the Control Panel profile.

## Register Sandbox Application

Steps:

1. Open API applications from the Control Panel top menu.
2. Fill out `Add a new application`.
3. Keep `Sandbox` environment.
4. Keep the default option for browser creation of the application's private key.
5. Enter application name. This name is shown to end users during account-sharing authorization or payment confirmation.
6. Enter redirect URLs whitelisted for returning end users after AIS authorization or payment confirmation.
7. Press `Register`.

Result:

- Browser generates a private key and saves it to downloads.
- The private key filename is the new application ID, for example `aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.pem`.
- The application ID is used as JWT `kid`.

Do not commit the downloaded private key.

## Create JWT

JWTs are signed using RS256 and the private key downloaded during registration.

Payload:

```json
{
  "iss": "enablebanking.com",
  "aud": "api.enablebanking.com",
  "iat": 1601456603,
  "exp": 1601460203
}
```

Header:

```json
{
  "kid": "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  "alg": "RS256",
  "typ": "JWT"
}
```

Python example:

```py
from datetime import datetime
import jwt as pyjwt

application_id = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"
private_key = open(f"{application_id}.pem", "rb").read()

iat = int(datetime.now().timestamp())
jwt = pyjwt.encode(
    {
        "iss": "enablebanking.com",
        "aud": "api.enablebanking.com",
        "iat": iat,
        "exp": iat + 3600,
    },
    private_key,
    algorithm="RS256",
    headers={"kid": application_id},
)
```

Node helper from sibling skill:

```bash
node .agents/skills/enable-banking-api/scripts/create-jwt.mjs \
  --app-id "$ENABLE_BANKING_APP_ID" \
  --private-key ~/Downloads/$ENABLE_BANKING_APP_ID.pem
```

## Base Headers

Send the Authorization header with every Enable Banking API request:

```py
base_headers = {
    "Authorization": f"Bearer {jwt}",
}
```

For JSON bodies also send `Content-Type: application/json` if the HTTP client does not set it automatically.

## Account Information Flow

### 1. List ASPSPs

```py
import requests
from pprint import pprint

r = requests.get(
    "https://api.enablebanking.com/aspsps?country=FI",
    headers=base_headers,
)
r.raise_for_status()

print("Available ASPSPs:")
pprint(r.json()["aspsps"])
```

Choose an ASPSP from the returned list.

### 2. Start Authorization

```py
from datetime import datetime, timedelta, timezone
import uuid

state = str(uuid.uuid4())
body = {
    "access": {
        "valid_until": (
            datetime.now(timezone.utc) + timedelta(days=10)
        ).isoformat()
    },
    "aspsp": {
        "name": "Nordea",
        "country": "FI",
    },
    "state": state,
    "redirect_url": "https://example.com/redirect",
    "psu_type": "personal",
}

r = requests.post(
    "https://api.enablebanking.com/auth",
    json=body,
    headers=base_headers,
)
r.raise_for_status()
auth_url = r.json()["url"]

print(f"To authenticate open URL {auth_url}")
```

The response contains a redirect URL. Redirect the PSU to it.

After authorization, the PSU is redirected to `redirect_url` with a `code` query parameter. Verify `state` before using the `code`.

### 3. Authorize Session

```py
code = "<code from callback query string>"

r = requests.post(
    "https://api.enablebanking.com/sessions",
    json={"code": code},
    headers=base_headers,
)
r.raise_for_status()
session = r.json()

print("New user session has been created:")
pprint(session)
```

The session response includes `session_id` and authorized accounts.

### 4. Fetch Balances

```py
account_uid = session["accounts"][0]["uid"]

r = requests.get(
    f"https://api.enablebanking.com/accounts/{account_uid}/balances",
    headers=base_headers,
)
r.raise_for_status()

print("Balances:")
pprint(r.json())
```

### 5. Fetch Transactions

```py
r = requests.get(
    f"https://api.enablebanking.com/accounts/{account_uid}/transactions",
    headers=base_headers,
)
r.raise_for_status()
resp_data = r.json()

print("Transactions:")
pprint(resp_data["transactions"])
```

For production-grade syncing, keep fetching while `continuation_key` is present.

## Payment Initiation Flow

Payment initiation is available in sandbox for newly registered apps. Production PIS requires the right licensing/activation.

### 1. Create Payment

```py
body = {
    "payment_type": "SEPA",
    "payment_request": {
        "credit_transfer_transaction": [
            {
                "beneficiary": {
                    "creditor_account": {
                        "scheme_name": "IBAN",
                        "identification": "FI7473834510057469",
                    },
                    "creditor": {
                        "name": "Test",
                    },
                },
                "instructed_amount": {
                    "amount": "2.00",
                    "currency": "EUR",
                },
                "reference_number": "123",
            }
        ],
    },
    "aspsp": {
        "name": "Nordea",
        "country": "FI",
    },
    "state": "123e4567-e89b-12d3-a456-426614174000",
    "redirect_url": "https://example.com/redirect",
    "psu_type": "personal",
}

r = requests.post(
    "https://api.enablebanking.com/payments",
    json=body,
    headers=base_headers,
)
r.raise_for_status()
payment = r.json()
```

The response includes a redirect URL. Redirect the PSU to `payment["url"]`.

Sandbox example credentials from the quick-start source:

```text
customera / 12345678
```

Use `enable-banking-sandbox` for the broader sandbox credential matrix.

### 2. Check Payment Status

```py
payment_id = payment["payment_id"]

r = requests.get(
    f"https://api.enablebanking.com/payments/{payment_id}",
    headers=base_headers,
)
r.raise_for_status()

print("Payment status:")
pprint(r.json())
```

This request can be called multiple times to check status. In a real app, use `final_status` and payment status values rather than assuming the redirect means the payment settled.

## Next Steps

- Read the API reference for endpoint parameters and schemas.
- Check code samples and Postman collections in Enable Banking's GitHub repository.
- Use the Control Panel to manage applications, configure redirect/widget origins, and monitor activity.
- Use sandbox and restricted production access for testing with own bank accounts.

Sample code:

```text
https://github.com/enablebanking/enablebanking-api-samples/blob/master/python_example/account_information.py
https://github.com/enablebanking/enablebanking-api-samples/blob/master/python_example/payment_initiation.py
```

## Common Quick-Start Pitfalls

- Missing comma or invalid JSON in copied request bodies.
- Using production app ID with sandbox assumptions, or vice versa.
- Forgetting to register the redirect URL exactly.
- Losing the downloaded private key after browser-generated registration.
- Using the private key in frontend code.
- Not verifying `state` on redirect callback.
- Treating account `uid` as globally permanent instead of session-scoped.
- Assuming payment redirect completion means funds settled.
- Not handling `continuation_key` for transactions.
