# Kartogo

Kartogo is a hyperlocal commerce platform concept for discovering and ordering everyday products from local sellers. The planned catalogue spans snacks, instant food, stationery, grooming products, pickles and spice powders, local specialities, pooja items, furniture and other daily needs.

The repository currently contains a React/TypeScript application built with TanStack Start and Vite, with server-side functions and Cloudflare-oriented deployment configuration.

## Product goals

### Customer experience
- Browse product categories and search the catalogue.
- Manage a cart and proceed through checkout.
- View order status and relevant order history.
- Discover local products and services as enabled by the application.

### Operations and partner workflows
- Maintain catalogue, pricing and inventory information.
- Review and process customer orders.
- Support delivery assignment and order-status updates.
- Keep privileged actions on the server and restrict them by role.

> **Project status:** This project is actively evolving. The feature list describes product goals and documented workflows, not a guarantee that every feature is production-ready. Validate each flow in a non-production environment before launch.

## Technology

- React 19, TypeScript and TanStack Start/Router
- Vite and Cloudflare Vite tooling
- Tailwind CSS
- Supabase/Postgres through Lovable Cloud integration
- Vitest for automated tests
- Capacitor for the optional Android shell and push-notification workflow

See [ARCHITECTURE.md](ARCHITECTURE.md) for important server-side, authentication, inventory and order-lifecycle notes. For Android setup, see [ANDROID.md](ANDROID.md).

## Getting started

### Requirements

- Node.js supported by the project toolchain
- Bun (recommended because the repository includes a Bun lockfile)
- Access to the development environment and any required service configuration

### Install and run

```bash
git clone https://github.com/divya-2003/Kartogo-app.git
cd Kartogo-app
bun install
bun run dev
```

Use the local URL printed by the development server.

### Useful commands

| Command | Purpose |
| --- | --- |
| `bun run dev` | Start the development server |
| `bun run build` | Build the application |
| `bun run preview` | Preview the built application |
| `bun run lint` | Run ESLint |
| `bun run test` | Run the Vitest suite |
| `bun run check:brand` | Run the repository's brand-name check |
| `bun run format` | Format files with Prettier |

Some commands require service credentials or environment variables. Configure these locally or in your deployment provider; do not put production secrets in source control.

## Environment and secret management

- Keep local environment files such as `.env` out of Git.
- Use the exact variable names expected by the source code and deployment configuration.
- Set production secrets in the hosting/provider secret manager.
- Never expose service-role keys, signing secrets, payment credentials, cron secrets or private API keys to browser code.
- Treat any credential previously committed to this public repository as potentially exposed and rotate it with the provider.

A `.env.example` should contain placeholder values only; never copy real credentials into examples, documentation, screenshots or issue reports.

## Security and data protection

Kartogo handles customer, order, location and operational data. Keep authorization checks server-side, follow the documented role and order rules, avoid logging sensitive personal information, and test privileged workflows before release.

For vulnerability reporting, see [SECURITY.md](SECURITY.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development and review guidance. Preserve existing order, inventory, authentication and role-permission safeguards when making changes.

## Repository

Source code: https://github.com/divya-2003/Kartogo-app
