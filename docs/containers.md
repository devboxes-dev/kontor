# Kontor as containers in this workspace

On 27 December 2026 we tried the `container-trial` branch (commit `c93fd7a`) in this workspace. We ran `sh trial/steps.sh` from the repository root, once per subcommand, without changing the script.

## What worked

- **`images` (as root through `devboxes_change_system`)** built `localhost/kontor:latest` from the Dockerfile (`build exit 0`), pulled `postgres:17-alpine`, and created the `db`, `api` and `migrate` containers (`db from exit 0`, `api from exit 0`, `migrate from exit 0`).
- **`start` (as root through `devboxes_change_system`)** started PostgreSQL (`db after 8 s`, `database system is ready to accept connections`), ran the migration (`migrate by name exit 0`) and started the API (`api listening on port 3000`).
- **`check` (as the workspace user through the shell tool)** reached the API: `GET /health` returned `{"ok":true} 200`, `POST /customers` returned `201` with the new customer, and `GET /customers` returned `200` with that customer in the list.

## What didn't

- **`check` and `stop` as the workspace user** printed this non-fatal warning at the start because `/tmp/trial-logs` is owned by root:

  ```
  chmod: changing permissions of '/tmp/trial-logs': Operation not permitted
  ```

- **`stop` (first as the workspace user, then as root through `devboxes_change_system`)** reported `kill exit 0` and `gone after 15 s` for both `api` and `db`, but each container's log ended with:

  ```
  subprocess exited on killed
  subprocess exited with status 1
  Error: exit status 1
  ```

  The listeners were gone afterwards, but the containers did not shut down cleanly.

- **The second `check` (as the workspace user after `stop`)** failed for all three requests because the API was no longer listening:

  ```
  curl: (7) Failed to connect to localhost:3000 after 0 ms: Could not connect to server
   000
  ```

- **`force` (as root through `devboxes_change_system`)** found no matching `buildah`, `postgres` or `apps/api` processes to kill, so `kill -KILL` was called with an empty PID list:

  ```
  kill: usage: kill [-s sigspec | -n signum | -sigspec] pid | jobspec ... or kill -l [sigspec]
  ```

  It printed `kill exit 2`. The stored container data still took `877` MB (`du -sm /tmp/containers` printed `877	/tmp/containers`).
