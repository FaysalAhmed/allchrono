# Docker Compose Project Isolation & Port Allocation

## Overview

To allow multiple agent instances and developer test suites to run simultaneously without resource collisions, AllChrono supports dynamic project naming and host port bindings via `docker compose`.

## Project Isolation (`-p` / `--project-name`)

Always supply a custom project flag when starting containers:

```bash
docker compose -p allchrono_env_$(date +%s) up --build -d
```

Using custom project names prevents Docker from trying to overwrite existing networks, volumes, or container names associated with default project environments.

## Dynamic Port Binding

Override environment variables when executing `docker compose up` to bind to unallocated host ports:

```bash
POSTGRES_PORT=5435 BACKEND_PORT=3015 FRONTEND_PORT=3005 docker compose -p allchrono_env_1 up --build -d
```

### Environment Variables

| Variable | Default Port | Description |
| :--- | :---: | :--- |
| `POSTGRES_PORT` | `5432` | Host port mapped to container PostgreSQL (5432) |
| `BACKEND_PORT` | `3001` | Host port mapped to NestJS API service (3001) |
| `FRONTEND_PORT` | `3000` | Host port mapped to Next.js Frontend service (3000) |

## Seeding & Executing Commands in Isolated Containers

Target the specific project name when executing container commands:

```bash
docker compose -p allchrono_env_1 exec backend npm run seed
docker compose -p allchrono_env_1 exec backend npm run test
```
