# Product Catalogue Microservice — Containerization, Versioning & K8s Deployment

Node.js/Express REST API for a product catalogue, built to demonstrate an
end-to-end microservice lifecycle: containerization, semantic-versioned releases,
scalable Kubernetes deployment, and CI/CD.

## Versions

| Version | Branch merged from    | Tag     | Endpoints                                   |
|---------|------------------------|---------|----------------------------------------------|
| v1.0    | `main` (initial)        | v1.0.0  | `/health`, `/products`                       |
| v1.1    | `feature/search`        | v1.1.0  | + `/products/search?q=`                      |
| v2.0    | `feature/enhanced-search`| v2.0.0 | `/products/search` w/ query params + errors  |

See `CHANGELOG.md` for the detail on each release.

## Running locally

```bash
npm install
npm start        # listens on :3000
npm test         # runs node:test + supertest
```

## Docker

```bash
docker build -t product-catalogue:v1.0.0 .
docker run -p 3000:3000 product-catalogue:v1.0.0
curl http://localhost:3000/health
```

The Dockerfile is a multi-stage build on `node:22-alpine`: the build stage installs
all deps and copies source, the runtime stage re-installs **prod-only** deps into a
fresh slim layer, runs as a non-root `app` user, and defines a container
`HEALTHCHECK` against `/health`.

## Kubernetes deployment

Manifests live under `k8s/<version>/`, one namespace per version, so v1.0, v1.1 and
v2.0 can all run side-by-side on the same cluster:

```bash
kubectl apply -f k8s/v1/
kubectl apply -f k8s/v1.1/
kubectl apply -f k8s/v2/
```

Each version folder contains: `namespace.yaml`, `deployment.yaml` (CPU/memory
requests+limits set), `service.yaml`, `hpa.yaml` (HorizontalPodAutoscaler), and
`ingress.yaml` (routes `/v1`, `/v1.1`, `/v2` respectively to that version's Service).

See `SYSTEM_DESIGN.md` for the full architecture rationale.

### Deploying locally with Minikube (step by step)

```bash
minikube start
minikube addons enable ingress          # for the Ingress resources
minikube addons enable metrics-server   # for the HPA to have CPU metrics to read

# Build the image directly into Minikube's Docker daemon so you don't need a registry:
eval $(minikube docker-env)
docker build -t <registry>/product-catalogue:v1.0.0 .

kubectl apply -f k8s/v1/
kubectl get pods -n catalogue-v1 -w        # wait for Running/Ready

# Exercise it:
minikube service product-catalogue -n catalogue-v1 --url
# or, via the Ingress:
echo "$(minikube ip) v1.local" | sudo tee -a /etc/hosts   # optional, if using host-based routing
curl http://$(minikube ip)/v1/health
```

Repeat with `k8s/v1.1/` and `k8s/v2/` (rebuilding the image with the matching tag
first) to run all three versions concurrently in their own namespaces.

To remove a version: `kubectl delete namespace catalogue-v1` (deletes everything
in it — Deployment, Service, HPA, Ingress — in one shot).

## CI/CD

`.github/workflows/ci-cd.yaml`:

1. **On every push/PR to `main`**: install deps, run `npm test`. This is the gate —
   nothing deploys from this trigger.
2. **On every tag matching `v*.*.*`** (i.e. `v1.0.0`, `v1.1.0`, `v2.0.0`):
   run tests → build the Docker image → push to Docker Hub tagged with that exact
   version and `latest` → patch the matching `k8s/<version>/deployment.yaml` with
   the pushed image reference → `kubectl apply` it → wait for rollout →
   smoke-test `/health` from inside the cluster.

### One-time setup to make the pipeline runnable

In the GitHub repo, under **Settings → Secrets and variables → Actions**, add:

| Secret | Value |
|---|---|
| `DOCKERHUB_USERNAME` | your Docker Hub username |
| `DOCKERHUB_TOKEN` | a Docker Hub access token (Account Settings → Security) |
| `KUBE_CONFIG_DATA` | `cat ~/.kube/config \| base64 -w0` — your cluster's kubeconfig, base64-encoded |

Then push a tag to trigger a real deploy:

```bash
git push origin main
git push origin v1.0.0 v1.1.0 v2.0.0
```

## Logging & monitoring

- **Container logs**: `kubectl logs -n catalogue-v1 -l app=product-catalogue -f`.
  Express logs requests to stdout, which is the standard Kubernetes-native pattern
  (no in-container log files to manage).
- **Metrics**: the HPA already relies on `metrics-server` for CPU. For real
  observability beyond autoscaling signals, point Prometheus at the cluster
  (`kube-prometheus-stack` Helm chart is the common path) and scrape each
  namespace's pods; Grafana dashboards on top of that. This mirrors a standard
  Prometheus/Grafana setup — add a `/metrics` endpoint (e.g. via `prom-client`)
  to the service if you want custom app-level metrics beyond CPU/memory.
- **Health**: `/health` is what both the container `HEALTHCHECK` and the k8s
  readiness/liveness probes hit — one source of truth for "is this pod alive."
