---
status: accepted
---

# Claude connector inside webapp

The User wants to tell Claude about an Expense from a phone and have it
recorded while their computer is off. Claude's connectors run in Anthropic's
cloud and call a public HTTPS server that speaks the Model Context Protocol.
Serve that protocol at `/mcp` from the existing `webapp`, authenticated with
the personal tokens of [ADR 0005](0005-public-api-through-webapp.md).

## Considered options

- A separate container behind its own Caddy route would add a fifth public
  service, a second place that handles tokens and manual work on the VM. The
  course fixes four containers and [ADR 0001](0001-webapp-como-unico-punto-de-entrada.md)
  keeps `webapp` as the only entry point.
- The official Python SDK serves ASGI, while `webapp` runs WSGI workers. The
  stateless subset needed for two tools is small, so it is implemented directly
  and checked with the official client.
- OAuth would let other Users connect without copying a token. Claude accepts a
  fixed `Authorization: Bearer` key on individual plans, so OAuth waits until
  the connector is offered beyond personal use.

## Consequences

- No new container, network, port, secret or dependency. Caddy already forwards
  every path of the domain to `webapp`.
- The server speaks revisions 2025-11-25 and 2025-06-18. A client of a later
  revision falls back to them through `initialize`.
- The server issues the `operation_id` that becomes the idempotency key. An
  assistant that invents identifiers could repeat one and lose an Expense.
- The names of Accounts and Categories, and each Expense recorded this way,
  reach Anthropic. Balances do not.
- Anyone holding the token can use its permissions; revoking it cuts the access.
