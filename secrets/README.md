# secrets/

This directory holds **placeholder** `.example` files only.

Real secret files (`*.txt`) are gitignored. To set up for local dev:

```bash
cp secrets/db_password.txt.example secrets/db_password.txt
cp secrets/api_key.txt.example     secrets/api_key.txt
# Edit each file and replace the placeholder with a real (throwaway) value.
```

The compose base file mounts these files as named secrets. The application
reads `/run/secrets/db_password` and `/run/secrets/api_key` at startup.

For production, create Docker Swarm secrets instead (see compose.prod.yml).
