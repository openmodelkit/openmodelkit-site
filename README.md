# Open Model Kit Website

Source code for [openmodelkit.org](https://openmodelkit.org), the documentation and landing site for [Open Model Kit](https://github.com/openmodelkit/openmodelkit).

Built with [Astro](https://astro.build) and deployed as static assets on Cloudflare Workers.

## Documentation content

The specification and documentation pages are **not** stored in this repository. At build time, `scripts/fetch-docs.mjs` fetches them from [openmodelkit/openmodelkit](https://github.com/openmodelkit/openmodelkit) into `.omk-source/` (controlled by `OMK_REF`, defaulting to `main`).

To propose changes to the specification or documentation text, open an issue or pull request in [`openmodelkit/openmodelkit`](https://github.com/openmodelkit/openmodelkit).

## Development

Requires Node.js and `pnpm`.

```sh
pnpm install

# Fetch docs from GitHub and start the dev server
pnpm dev

# Develop against a local sibling checkout (../openmodelkit)
pnpm dev:local

# Production build + internal link check
pnpm build
```

You can also point to any local checkout or git ref:

```sh
OMK_SOURCE=/path/to/openmodelkit pnpm build
OMK_REF=v0.1.0 pnpm build
```

## Deployment

Set `CLOUDFLARE_ACCOUNT_ID` in your environment (or log in with a single-account Wrangler session), then run:

```sh
pnpm deploy       # Main site (openmodelkit.org)
pnpm deploy:www   # www.openmodelkit.org -> openmodelkit.org redirect Worker
```

## License

Licensed under the Apache License, Version 2.0 — see [LICENSE](LICENSE) and [NOTICE](NOTICE).
