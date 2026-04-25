# Enable Banking Sandbox Reference

## Table of Contents

- Sandbox Model
- Single-Tenant TPP IaaS Caveat
- Mock ASPSP
- Known Limitations
- Sandbox Credentials
- Troubleshooting

## Sandbox Model

After registering a sandbox application, Enable Banking provides access to a limited number of ASPSP sandbox/simulation environments.

Enable Banking does not aim to provide broad access to every ASPSP sandbox. Many ASPSP sandbox environments do not accurately simulate live environments, have hard rate limits, cannot redirect end users properly, or only test basic request signing/interoperability.

Sandbox behavior can change without notice. A broken sandbox flow does not necessarily mean the live Enable Banking integration is broken.

Use `GET /aspsps` with sandbox application credentials to discover currently available sandbox ASPSPs and their metadata. If credentials are required for a simulated authentication flow, check the `Sandbox Credentials` section below and the ASPSP metadata returned by the API.

## Single-Tenant TPP IaaS Caveat

If the sandbox application is registered in a single-tenant infrastructure, many ASPSPs may not be available. By default, only Mock ASPSP is configured in a single-tenant sandbox environment.

Prefer the shared Enable Banking sandbox infrastructure for general ASPSP testing. Contact Enable Banking technical support if specific sandbox integrations must be configured in a single-tenant environment.

## Mock ASPSP

Mock ASPSP is controlled through the Enable Banking control panel and simulates API behavior with configurable data.

Use Mock ASPSP for:

- Repeatable AIS authorization testing.
- Stable account, balance, and transaction data.
- Developer demos and local/manual flows.
- Testing account data imported from real-bank exports.

You can export account data from Enable Banking's account information demo UI by choosing JSON format and entering the `FREEEXPORT` code before export. A synthetic realistic data sample is also available from Enable Banking documentation.

Mock ASPSP countries: all countries.

Mock ASPSP credentials: no credentials needed.

## Known Limitations

- Mock ASPSP does not provide payment initiation functionality.
- Mock ASPSP transaction fetches return transactions in batches of 10 with more recent transactions first.
- Batch size and transaction order are not specified by the API and can vary across ASPSPs.
- Filtering does not work in all ASPSP sandboxes.
- Nordea and Handelsbanken are known to support filtering by date.
- Some ASPSP sandboxes can be unstable, disabled, or unsuitable for complete end-to-end simulation.

## Sandbox Credentials

### Aachener Bank

Countries: `DE`

- VR NetKey: `VRK1234567890ALL`
- PIN: `password`
- OTP: `123456`

### Artea

Countries: `LT`

No credentials needed.

### Banco de Sabadell

Countries: `ES`

- Username: `user1`
- Password: `1234`
- OTP: `012345`

### BBVA

Countries: `ES`, `IT`, `PT`, `FR`, `BE`

- Username: `user1`
- Password: `1234`
- OTP: `012345`

### Berliner Volksbank

Countries: `DE`

- VR NetKey: `VRK1234567890ALL`
- PIN: `password`
- OTP: `123456`

### Citadele

Countries: `EE`, `LT`, `LV`

No credentials needed.

### DKB

Countries: `DE`

Credential set 1:

- Username: `aspsp1`
- Password: `aspsp1`
- Notes: Accesses account `DE54500105173424724776`, which has negative balance. Payment initiation attempts from this account fail.

Credential set 2:

- Username: `aspsp4`
- Password: `aspsp4`
- Notes: Accesses four accounts, including `DE52500105173911841934`, which can be used for payment initiation.

### Dortmunder Volksbank

Countries: `DE`

- VR NetKey: `VRK1234567890ALL`
- PIN: `password`
- OTP: `123456`

### German Cooperative Financial Group

Countries: `DE`

These credentials work for brands under the group, such as Raiffeisen-Volksbanks and VR-Banks.

- VR NetKey: `VRK1234567890ALL`
- PIN: `password`
- OTP: `123456`

### Handelsbanken

Countries: `FI`, `NL`, `SE`

No credentials needed.

Known to support filtering by date.

### Landsbankinn

Countries: `IS`

- Username: `LAndSuserb3`
- Password: `PAssWORd`

### LHV Pank

Countries: `EE`

No credentials needed. Select `Sandbox` for the SCA method.

### Mock ASPSP

Countries: all countries.

No credentials needed.

### Nordea

Countries: `DK`, `FI`, `NO`, `SE`

No credentials needed.

Known to support filtering by date.

### Nordea Corporate

Countries: `DK`, `FI`, `NO`, `SE`

- Username: `130474822427`

### Nordea First Card

Countries: `DK`, `FI`, `NO`, `SE`

No credentials needed.

### Oberbank

Countries: `AT`, `DE`, `HU`, `SK`

- Username: `aspsp1`
- Password: `aspsp1`

### OP

Countries: `FI`

- Username: `88888881`

### Rabobank

Countries: `NL`

No credentials needed.

### Raiffeisen Bank

Countries: `RO`

- User ID: `9999999998`
- IBAN: `RO03RZBR0000069999999999`
- Currency Code: `RON`

### Saxo

Countries: `DK`

Create a demo account in the Saxo Bank developer portal to retrieve credentials.

### S-Pankki

Countries: `FI`

- Username: `customera`
- Password: `12345678`

### Swedbank

Countries: `SE`

- Username: `19901111-1111`
- Notes: Same credentials work for affiliated savings banks.

Countries: `LT`, `LV`, `EE`

- Select user profile from the dropdown menu.

### Triodos Bank

Countries: `DE`

- VR NetKey: `VRK1234567890ALL`
- PIN: `password`
- OTP: `123456`

### Unicredit

Countries: `IT`

Credential set 1:

- Username: `ituser1bgk`
- Password: `pwituser1bgk`

Credential set 2:

- Username: `ituser2bgk`
- Password: `pwituser2bgk`

Credential set 3:

- Username: `ituser1corp`
- Password: `pwituser1corp`

### VestjyskBank

Countries: `DK`

No credentials needed.

## Troubleshooting

If sandbox authentication fails, redirect returns an error, or account data cannot be fetched:

1. Re-run `GET /aspsps` with the sandbox app JWT and confirm the ASPSP is still listed.
2. Check whether the ASPSP requires credentials or a specific SCA method.
3. Confirm the redirect URL is registered on the sandbox application.
4. For account data, try Mock ASPSP to separate app/client bugs from ASPSP sandbox instability.
5. For transaction fetches, remove date filters unless using a sandbox known to support filtering.
6. Preserve full Enable Banking error bodies (`message`, `code`, `error`, `detail`) for diagnosis.
7. Treat intermittent ASPSP sandbox failures as expected; they may disappear without code changes.
