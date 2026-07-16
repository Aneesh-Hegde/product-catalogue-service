# System Design

## Goal

Run three versions (v1.0, v1.1, v2.0) of a product catalogue microservice
side-by-side on one Kubernetes cluster, each independently scalable, routed by
URL path, and deployed through an automated pipeline.

## Why namespace-per-version

Kubernetes namespaces give free isolation for names, resource quotas, and RBAC
without needing separate clusters. Since each version's Deployment/Service/HPA
share the same object *name* (`product-catalogue`), putting each version in its
own namespace avoids name collisions and lets `kubectl apply -f k8s/v1.1/` be a
single, self-contained operation — nothing in `v1.1`'s manifests can accidentally
overwrite `v1`'s.

The trade-off: no built-in service mesh-level traffic splitting between versions
(e.g. canary percentages). That's out of scope here since routing is by explicit
URL path (`/v1`, `/v1.1`, `/v2`), not weighted traffic — a natural fit for an
Ingress path-router rather than something like Istio's `VirtualService`.

## Container design

Multi-stage Dockerfile:
- **Build stage** (`node:22-alpine`): installs all deps (incl. dev, for tests)
  and copies source.
- **Runtime stage**: fresh `node:22-alpine` layer, `npm install --omit=dev` only
  — keeps the final image free of devDependencies and build tooling. Runs as a
  non-root `app` user. `HEALTHCHECK` hits `/health` so `docker ps` and orchestrators
  can see container health without extra tooling.

Alpine is used for image size; if native modules were needed here they'd force a
switch to `-slim` Debian-based images instead (Alpine's musl libc breaks some
native addons), but this service has none.

## Kubernetes resource choices

- **Deployment**, not a bare Pod/ReplicaSet: gives rolling updates and
  self-healing for free.
- **`resources.requests`/`limits`** set on every container: without requests the
  scheduler can't bin-pack sanely; without limits a single misbehaving pod can
  starve its node. Values here are deliberately small (this is a stateless JSON
  API with no heavy compute) — `50m`/`64Mi` request, `200m`/`128Mi` limit.
- **Readiness vs liveness probes**: readiness gates traffic (so a pod that's
  still booting doesn't get requests before Express is listening); liveness
  restarts a pod that's wedged. Both hit `/health`, with readiness checking
  sooner (`initialDelaySeconds: 3`) since Express boots fast.
- **HorizontalPodAutoscaler**: scales 2→6 replicas on 70% average CPU
  utilization. Requires a metrics-server installed in the cluster
  (`minikube addons enable metrics-server` locally).
- **Ingress** (NGINX ingress controller): path-based routing,
  `rewrite-target` strips the `/v1`, `/v1.1`, `/v2` prefix before it reaches the
  container, so the same app code (which only knows about `/health`,
  `/products`, `/products/search`) works unmodified behind any prefix.

## CI/CD design

Two triggers, two purposes:
- **Every push/PR to `main`**: run the test suite only. Fast feedback, no deploy
  side effects — this is the gate that should block a bad merge.
- **Every semver tag (`v*.*.*`)**: full pipeline — test → build & push the Docker
  image tagged with that exact version → patch the matching `k8s/<version>/deployment.yaml`
  with the freshly-pushed image → `kubectl apply` it → wait for rollout → smoke-test `/health`
  from inside the cluster.

Tying deploys to tags (not to every commit on `main`) means "what's running in
each namespace" always corresponds to a named, reproducible release — you can
always answer "what code is `v1.1` running" by checking out that tag.

## What I'd change for a real production system

- Swap the in-memory product list for a real datastore (Postgres) with a
  migration story, and add a `readinessProbe` that also checks DB connectivity.
- Move from Ingress path-rewriting to a service mesh (Istio, since that's
  already in my stack) if I needed weighted canary rollout between versions
  instead of hard path-based routing.
- Add NetworkPolicies restricting which namespaces can talk to which, and RBAC
  scoping the CI/CD service account to only the namespaces it deploys into.
- Add TLS via cert-manager + Let's Encrypt on the Ingress instead of running
  plain HTTP.
