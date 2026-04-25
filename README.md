# Enable Banking Agent Skills

Reusable agent skills for building and troubleshooting Enable Banking integrations.

## Skills

- `enable-banking-api` - Build AIS/PIS API flows, JWT authentication, sessions, account data, payments, and TypeScript/Node clients.
- `enable-banking-quick-start` - Set up a first sandbox application, bearer JWT, AIS flow, and payment flow.
- `enable-banking-sandbox` - Work with sandbox ASPSPs, Mock ASPSP behavior, sandbox credentials, and sandbox limitations.
- `enable-banking-control-panel` - Navigate Control Panel setup, application registration, production activation, request logs, and operational settings.
- `enable-banking-ui-widgets` - Embed Enable Banking consent, ASPSP list, and auth flow browser widgets.
- `enable-banking-faq-best-practices` - Apply FAQ guidance for recurring API, UX, session, payment, and operational edge cases.
- `enable-banking-sweden` - Handle Sweden-specific ASPSPs, BankID, personnummer, Bankgirot, OCR, and Swedish payment behavior.

## Install

List available skills:

```bash
npx skills add <owner>/enable-banking-skills --list
```

Install all skills:

```bash
npx skills add <owner>/enable-banking-skills --all
```

Install a single skill globally for Codex:

```bash
npx skills add <owner>/enable-banking-skills --skill enable-banking-api -g -a codex
```

Replace `<owner>` with the GitHub owner after publishing the repository.

## Security

These skills include public documentation patterns, example request bodies, and sandbox/test credentials where relevant. They do not include private keys, production bearer JWTs, application secrets, or real bank account data.

Treat scripts as code before running them. The `enable-banking-api` skill includes a local JWT helper that reads a private key from a file path or environment variable supplied by the caller.
