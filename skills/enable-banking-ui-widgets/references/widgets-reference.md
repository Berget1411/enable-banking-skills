# Enable Banking UI Widgets Reference

## Table of Contents

- Shared Setup
- Terms Consent Widget
- ASPSP Selection Widget
- Auth Flow Widget
- React and TypeScript Notes
- Origin Whitelisting
- Troubleshooting

## Shared Setup

Widgets are registered as custom elements by loading:

```html
<script src="https://tilisy.enablebanking.com/lib/widgets.umd.min.js"></script>
```

The ASPSP selection widget also commonly uses the default stylesheet:

```html
<link href="https://tilisy.enablebanking.com/lib/widgets.css" rel="stylesheet">
```

Supported locale values for widgets that accept `locale`:

```text
DA, EN, ET, FI, FR, LT, LV, NL, NO, PL, RU, SV
```

Use the `sandbox` attribute when the authorization or payment was initiated with an application registered in the sandbox environment.

Use `origin` for custom/dedicated environments. Default origin is:

```text
https://tilisy.enablebanking.com
```

## Terms Consent Widget

Custom element:

```html
<enablebanking-consent
  id="enablebanking-consent"
  authorization="a8bfe9f4-dfdf-4c86-9a94-9db7660bd4bd"
  locale="SV"
  can-cancel
  sandbox></enablebanking-consent>
```

Use this widget to display Enable Banking terms of service and acquire end-user consent before redirecting to Enable Banking authorization.

Use it only when the application relies on Enable Banking accessing ASPSPs as a regulated entity. If the company is a licensed TPP and Enable Banking acts solely as a technical service provider, the terms of service step is skipped during the authorization flow.

Attributes:

- `authorization` required: authorization ID from `POST /auth`.
- `locale` optional: widget language.
- `can-cancel` optional: display a Cancel button.
- `sandbox` optional: sandbox authorization.
- `origin` optional: custom/dedicated environment origin.
- `no-redirect` optional: prevent automatic redirect; the app must redirect after `confirmed`.

Events:

- `error`: error occurred.
- `ready`: widget fully loaded.
- `confirmed`: user confirmed consent.
- `cancelled`: user pressed Cancel.

Plain JS listener:

```html
<script>
  document
    .getElementById("enablebanking-consent")
    .addEventListener("confirmed", function (event) {
      console.log(event);
    });
</script>
```

## ASPSP Selection Widget

Custom element:

```html
<enablebanking-aspsp-list
  id="enablebanking-aspsp-list"
  country="FI"
  psu-type="personal"
  service="AIS"
  sandbox></enablebanking-aspsp-list>
```

Use this widget to present available ASPSPs and let the end user select a bank/financial institution.

Required setup:

```html
<script src="https://tilisy.enablebanking.com/lib/widgets.umd.min.js"></script>
<link href="https://tilisy.enablebanking.com/lib/widgets.css" rel="stylesheet">
```

Attributes:

- `country` required: two-letter country code.
- `psu-type` required: `personal` or `business`.
- `service` required: `AIS` or `PIS`.
- `sandbox` optional: sandbox ASPSP list.
- `no-beta` optional: filter out beta ASPSP integrations.
- `origin` optional: custom/dedicated environment origin.
- `search-term` optional: filter ASPSPs by name.
- `logo-transform` optional: Uploadcare image transformation suffix, for example `-/resize/320x/-/crop/440x340/center/`.

Events:

- `error`: error occurred.
- `ready`: widget fully loaded or ASPSP list updated.
- `selected`: user selected an ASPSP.

Selected event detail example:

```json
{
  "beta": false,
  "country": "SE",
  "name": "Ekeby Sparbank",
  "psuType": "personal",
  "sandbox": true,
  "service": "AIS"
}
```

Typical flow:

1. Render the ASPSP list for `country`, `psu-type`, and `service`.
2. Listen for `selected`.
3. Send selected `name`, `country`, `psuType`, and `service` to the server.
4. Server calls `POST /auth` for AIS or `POST /payments` for PIS.
5. Continue with consent/auth flow widget or redirect based on the chosen UX.

## Auth Flow Widget

Custom element for AIS:

```html
<enablebanking-auth-flow
  id="enablebanking-auth-flow"
  authorization="a8bfe9f4-dfdf-4c86-9a94-9db7660bd4bd"
  locale="SV"
  can-cancel
  sandbox></enablebanking-auth-flow>
```

Custom element for PIS:

```html
<enablebanking-auth-flow
  id="enablebanking-auth-flow"
  payment="497f6eca-6276-4993-bfeb-53cbbbba6f08"
  locale="EN"
  sandbox></enablebanking-auth-flow>
```

Use this widget to perform interactions necessary for account information authorization or payment initiation from a web page hosted by the application. It can redirect directly to ASPSPs when needed, bypassing redirect to `tilisy.enablebanking.com` or a custom domain in dedicated single-tenant environments.

Attributes:

- `authorization` conditional: authorization ID from `POST /auth`; use for AIS.
- `payment` conditional: payment ID from `POST /payments`; use for PIS.
- `locale` optional: widget language.
- `sandbox` optional: sandbox authorization/payment.
- `origin` optional: custom/dedicated environment origin.

Provide either `authorization` or `payment` depending on the flow.

Events:

- `error`: error occurred.
- `ready`: widget fully loaded.
- `ais-loaded`: AIS authorization session is established.
- `pis-loaded`: PIS authorization session is established.

Plain JS listener:

```html
<script>
  document
    .getElementById("enablebanking-auth-flow")
    .addEventListener("ready", function () {
      console.log("Auth flow widget is loaded");
    });
</script>
```

The auth flow widget includes default CSS that can be overridden.

## React and TypeScript Notes

Load the widget script once, usually in the app shell or a route component effect:

```tsx
function loadEnableBankingWidgets() {
  const existing = document.querySelector(
    'script[src="https://tilisy.enablebanking.com/lib/widgets.umd.min.js"]',
  );
  if (existing) return;

  const script = document.createElement("script");
  script.src = "https://tilisy.enablebanking.com/lib/widgets.umd.min.js";
  script.async = true;
  document.head.appendChild(script);
}
```

Attach listeners with refs:

```tsx
const ref = useRef<HTMLElement | null>(null);

useEffect(() => {
  const element = ref.current;
  if (!element) return;

  const onSelected = (event: Event) => {
    const detail = (event as CustomEvent).detail;
    console.log(detail);
  };

  element.addEventListener("selected", onSelected);
  return () => element.removeEventListener("selected", onSelected);
}, []);
```

Add JSX typings if TypeScript does not recognize the custom elements:

```ts
declare namespace JSX {
  interface IntrinsicElements {
    "enablebanking-consent": React.DetailedHTMLProps<
      React.HTMLAttributes<HTMLElement>,
      HTMLElement
    > & {
      authorization?: string;
      locale?: string;
      sandbox?: boolean;
      "can-cancel"?: boolean;
      origin?: string;
      "no-redirect"?: boolean;
    };
    "enablebanking-aspsp-list": React.DetailedHTMLProps<
      React.HTMLAttributes<HTMLElement>,
      HTMLElement
    > & {
      country?: string;
      "psu-type"?: "personal" | "business";
      service?: "AIS" | "PIS";
      sandbox?: boolean;
      "no-beta"?: boolean;
      origin?: string;
      "search-term"?: string;
      "logo-transform"?: string;
    };
    "enablebanking-auth-flow": React.DetailedHTMLProps<
      React.HTMLAttributes<HTMLElement>,
      HTMLElement
    > & {
      authorization?: string;
      payment?: string;
      locale?: string;
      sandbox?: boolean;
      origin?: string;
    };
  }
}
```

## Origin Whitelisting

Terms consent and auth flow widgets can be used only on websites with origins whitelisted for the application used to initiate authorization.

Whitelist origins in the Enable Banking control panel:

1. Go to `https://enablebanking.com/cp/applications`.
2. Choose Edit from the context menu for the application.
3. Enter origins into `Allowed widget origins`.
4. Save.

Use exact origins, including scheme and port for local development, for example:

```text
http://localhost:3000
https://app.example.com
```

## Troubleshooting

- Widget never loads: confirm the script URL is loaded once and not blocked by CSP/ad blockers.
- Origin error: confirm the current page origin is in `Allowed widget origins`.
- Sandbox authorization fails: confirm the widget has `sandbox` and the authorization/payment was created by a sandbox app.
- Wrong environment: do not mix sandbox authorization IDs with production widgets or production app config.
- ASPSP list is empty: check `country`, `psu-type`, `service`, `sandbox`, and `no-beta`; also verify the sandbox/production app has access to that service.
- No redirect after consent: remove `no-redirect` or handle `confirmed` and redirect manually.
- React event handler not firing: use `addEventListener` on the custom element ref rather than React synthetic event props.
