# devops-compose-secret-injection

Patterns for injecting secrets into Docker Compose services **at runtime**,
without hardcoding credentials in compose files, images, or the repository.

## What it demonstrates

Three complementary injection patterns, each suited to a different environment:

| Pattern | File | Best for |
|---------|------|---------|
| `env_file` | `.env` loaded by Compose | Local dev, never committed |
| Environment variable passthrough | `compose.override.yml` | CI/CD, runtime env |
| Docker named secrets | `compose.prod.yml` | Production / Swarm |

A `scripts/audit.sh` script checks that no literal secrets have leaked into
any committed compose file and that placeholder `.env.example` is in sync with
`.env` (if present).

## Repository layout

```
.
├── compose.yml              # base service definitions, env_file + named secrets
├── compose.override.yml     # dev override: env passthrough, relaxed probes
├── compose.prod.yml         # prod overlay: Docker named secrets, strict limits
├── secrets/                 # placeholder secret files (safe values only)
│   ├── db_password.txt.example
│   └── api_key.txt.example
├── app/                     # minimal web service used by the examples
│   └── Dockerfile
├── .env.example             # documents every required env var
├── .dockerignore
├── .gitignore
├── Makefile
└── scripts/
    └── audit.sh             # secret-leak and env-sync checker
```

## Quick start (local dev)

```bash
cp .env.example .env
# Edit .env — fill in your local values; this file is gitignored
make up
```

## Validation

```bash
make audit    # runs scripts/audit.sh — exits non-zero on any leak
make lint     # docker compose config for each overlay
```

`audit.sh` scans for:
- Hardcoded credentials matching common patterns (passwords, tokens, keys)
  inside committed YAML files
- Missing variables in `.env` that `.env.example` requires
- Secret files committed to the repo (they belong in `secrets/*.txt`, which
  is gitignored; only `*.example` files are committed)

## Production (Docker Swarm / named secrets)

```bash
printf 'correct-horse-battery-staple' | docker secret create db_password -
printf 's3cr3t-api-key'              | docker secret create api_key -
docker stack deploy -c compose.yml -c compose.prod.yml myapp
```

Named secrets are mounted read-only at `/run/secrets/<name>` inside the
container. The app reads them from there, never from environment variables,
keeping them out of `docker inspect` output.

## Design decisions

**Why three files instead of one?**  Merging all environments into a single
`compose.yml` with long `--set` chains couples unrelated configuration. A base
file plus per-environment overlays lets each file express only what differs.

**Why `env_file` for dev, named secrets for prod?**  `env_file` values appear
in `docker inspect` and process listings — acceptable on a developer's laptop
where the values are throwaway; unacceptable on a shared host. Named secrets
are mounted as in-memory tmpfs, never leak into inspect output, and rotate
without rebuilding the image.

**Why `.env.example` in the repo?**  It documents the contract (which variables
exist and what they mean) without leaking real values. `audit.sh` enforces
parity so the example never drifts from what the app actually needs.
