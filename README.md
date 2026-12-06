# Ticketing DevOps Lab

An independently maintained delivery, reliability and observability lab derived
from [amkh3780/Ticketing-Microservices](https://github.com/amkh3780/Ticketing-Microservices),
which extends [SRayen/Ticketing-Microservices](https://github.com/SRayen/Ticketing-Microservices).
The original ticketing application, UI, architecture images and course credits
are attributed below. This lab's additions focus on reproducible CI, isolated
failure rehearsals, OpenTelemetry, dashboards and alert verification.

[![CI](https://github.com/amkh3780/Ticketing-DevOps-Lab/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/amkh3780/Ticketing-DevOps-Lab/actions/workflows/ci.yml)
[![Reliability](https://github.com/amkh3780/Ticketing-DevOps-Lab/actions/workflows/reliability.yml/badge.svg?branch=master)](https://github.com/amkh3780/Ticketing-DevOps-Lab/actions/workflows/reliability.yml)
[![Observability](https://github.com/amkh3780/Ticketing-DevOps-Lab/actions/workflows/observability.yml/badge.svg?branch=master)](https://github.com/amkh3780/Ticketing-DevOps-Lab/actions/workflows/observability.yml)

## Actual service infrastructure evidence

The [actual auth/MongoDB gallery](docs/evidence/real-auth/README.md) records real
application signup/signin traffic, a controlled database outage, a firing
Prometheus alert, verified recovery and a synthetic database backup/restore.
The lab uses disposable Compose resources and fresh file-mounted signing material.

![Real auth database outage and verified recovery](docs/evidence/real-auth/images/recovered.png)

[Reproduce the experiment](tools/real-auth/README.md) ·
[Publication security](SECURITY.md) ·
[Production dependency audit](docs/evidence/real-auth/dependency-audit-summary.json)

These are small, fixed-rate synthetic application experiments on a temporary
runner. They do not measure production capacity, Kubernetes ingress availability
or authenticated browser-session behavior.

## Earlier measured scenarios

Open the [scenario gallery](docs/evidence/scenario-gallery.md) for the actual
healthy, degraded, recovery and Collector-outage captures, their safe query
snapshots and the scope of each experiment.

![Measured HTTP latency in two independent auth/MongoDB rehearsals](docs/evidence/images/reliability-http-latency.png)

The local and hosted Kind/k6 runs each made **63 HTTP requests**, passed **62/62
functional checks** and verified rollout undo plus database recovery. The
[original hosted run](https://github.com/amkh3780/Ticketing-Microservices/actions/runs/47512501068)
remains linked to its measured source in the original fork. These are
small synthetic auth/MongoDB rehearsals through a direct pod tunnel. They do not
measure whole-system capacity, Service/Ingress failover or production availability.

![Actual Grafana capture of the local healthy middleware demo](docs/evidence/images/dashboard-healthy.png)

The Grafana images use a separate **synthetic middleware harness** to make
controlled errors and latency visible. They do not depict the deployed auth
application or its database. See the [observability guide](docs/AUTH_OBSERVABILITY.md),
[reliability rehearsal](tools/reliability/README.md),
[CI and rollback runbook](docs/CI_AND_ROLLBACK.md), and
[contribution workflow](CONTRIBUTING.md).

Workflow badges report this lab's branch checks; they are not deployment evidence.
The source commits and source-file hashes recorded with earlier measurements are
preserved as captured rather than relabelled with this repository's gallery commit.

<details>
<summary>Original upstream application reference and course credits</summary>

## Original application reference

The application description, architecture and original UI examples below are
inherited context from the upstream project. The measured lab evidence is linked
above and in the scenario gallery.

<div align="center">
  <code><img width="100" src="https://user-images.githubusercontent.com/25181517/183890598-19a0ac2d-e88a-4005-a8df-1ee36782fde1.png" alt="TypeScript" title="TypeScript"/></code>
  <code><img width="100" src="https://user-images.githubusercontent.com/25181517/183859966-a3462d8d-1bc7-4880-b353-e2cbed900ed6.png" alt="Express" title="Express"/></code>
	<code><img width="100" src="https://github.com/marwin1991/profile-technology-icons/assets/136815194/5f8c622c-c217-4649-b0a9-7e0ee24bd704" alt="Next.js" title="Next.js"/></code>
  <code><img width="100" src="https://user-images.githubusercontent.com/25181517/183898054-b3d693d4-dafb-4808-a509-bab54cf5de34.png" alt="Bootstrap" title="Bootstrap"/></code>
	<code><img width="100" src="https://user-images.githubusercontent.com/25181517/187955005-f4ca6f1a-e727-497b-b81b-93fb9726268e.png" alt="Jest" title="Jest"/></code>
	<code><img width="100" src="https://user-images.githubusercontent.com/25181517/182884894-d3fa6ee0-f2b4-4960-9961-64740f533f2a.png" alt="redis" title="redis"/></code>
	<code><img width="100" src="https://user-images.githubusercontent.com/25181517/182884177-d48a8579-2cd0-447a-b9a6-ffc7cb02560e.png" alt="mongoDB" title="mongoDB"/></code>
  <code><img width="100" src="https://user-images.githubusercontent.com/25181517/117207330-263ba280-adf4-11eb-9b97-0ac5b40bc3be.png" alt="Docker" title="Docker"/></code>
	<code><img width="100" src="https://user-images.githubusercontent.com/25181517/182534006-037f08b5-8e7b-4e5f-96b6-5d2a5558fa85.png" alt="Kubernetes" title="Kubernetes"/></code>
<code><img width="120" src="https://user-images.githubusercontent.com/25181517/183868728-b2e11072-00a5-47e2-8a4e-4ebbb2b8c554.png" alt="CI/CD" title="CI/CD"/></code>
<img src="https://miro.medium.com/v2/resize:fit:1400/format:webp/1*ebK75QCh_mXBRx6VQjcebg.png" alt="Logo" data-canonical-src="https://nats.io/img/logo.png" style="width: 30%">
</div>

### 📑 Table of Contents
- [📝 Introduction](#introduction)
- [📘 Description](#description)
- [🧩 Features](#features)
- [🚀 Environment Variables](#environment-varaibles)
- [🏗️ Architecture](#architecture)
- [⏹️ Development](#development)
- [🎬 Screenshots](#screenshots)

## 📘 Introduction <a name="introduction"></a>

 **This is a web application that allows users to reserve and purchase tickets to events.**

## 📘 Description <a name="description"></a>


The Ticketing App Microservices Backend is a Node.js Typescript-based **Backend** (a very simple Next.js front-end is made just for demonstration and testing purposes) that leverages **microservices architecture** to provide a scalable and resilient user experience. It is composed of several microservices, each with a specific responsibility, including:

* ➡️ **Auth**: Handles authentication and authorization.
* ➡️ **Expiration**: Uses the Bull package to set expiration times for tickets and delay events by 15 minutes after order creation.
* ➡️ **Common**: A shared npm package that provides interfaces for events.
* ➡️ **Order**: Handles order creation and cancellation, and fires events to notify other services.
* ➡️ **Payment**: Handles payment processing using Stripe.
* ➡️ **Ticket**: Handles ticket creation and updates.
  
⭐ To facilitate communication between services, the Ticket App Microservices Backend uses **NATS Streaming Server**, a lightweight messaging service built on top of NATS.

🌟 The code is written in **Typescript**, which uses interfaces, classes, and generators to ensure a well-organized and maintainable codebase.

🌟 ☸ **Kubernetes** is used to create deployments for each service and its database, as well as to build ingress and set up the NATS Streaming service.

💥 The Ticketing App Microservices Backend is a reliable and efficient solution for ticket app needs. It leverages **Mongoose version numbers** to resolve **concurrency issues** between **services**.

## Features 🧩 <a name="features"></a>

This app has the following functionalities:

* ✔ Sign in/up
* ✔ Add a ticket to the marketplace (seller)
* ✔ Add ticket to cart (buyer) and mark it 'reserved' for 15 min
* ✔ Make an Order
* ✔ Checkout & pay for order

## Environment Variables 🔑  <a name="environment-varaibles"></a>

 `JWT_KEY` : string, JSON web token secret <string> (Example: JwtKey)

`STRIPE_KEY`: your stripe API key to handle the payment 

## Development	<a name="development"></a>

To manage all the Docker containers inside the Kubernetes cluster and simplify development workflow the project uses Skaffold.

To run the app in development environment, make sure Docker, Kubernetes and Skaffold are installed on your local machine.

Before running the app environment variables inside the Kubernetes cluster must be set. Execute commands below to set these environment variables:

```bash
# kubectl create secret generic stripe-secret --from-literal=STRIPE_KEY=<your_stripe_key>

# kubectl create secret generic jwt-secret --from-literal=JWT_KEY=<your_jwt_key>
```

Be sure to expose the ingress-nginx-controller with:

```bash
# kubectl expose deployment ingress-nginx-contoller --target-port=80 --type=NodePort -n kube-system
```

👉 Start the app with `skaffold dev`.

🔍 [Skaffold ](https://skaffold.dev/) handles the workflow for **building**, **pushing** and **deploying** your application, allowing you to focus on what matters most: **writing code**.


##  Original upstream architecture 🏗️🔨 <a name="architecture"></a>

This diagram is inherited from SRayen’s original application; it is not a measured
architecture capture from the scoped auth/MongoDB lab.

![architecture](https://github.com/SRayen/Ticketing-Microservices/assets/13922445/702adccc-3fb4-4410-acd1-957d639ef7f4)

##  Original upstream screenshots 🎬 <a name="screenshots"></a>

These deployment, UI and payment images are preserved upstream examples from
[SRayen/Ticketing-Microservices](https://github.com/SRayen/Ticketing-Microservices).
They are not screenshots of this lab’s current runtime. Current measured captures
are in the [scenario gallery](docs/evidence/scenario-gallery.md).

### <ins>Deployments</ins>:
![deployments](https://github.com/SRayen/Ticketing-Microservices/assets/13922445/e8b5fb9e-c042-4a1b-ad27-354cd2e77792)

### <ins>SignUp</ins>:
![SignUp](https://github.com/SRayen/Ticketing-Microservices/assets/13922445/24e87bba-7af6-49da-bcfd-84c78c3cdf25)

### <ins>Tickets</ins>:
![Tickets](https://github.com/SRayen/Ticketing-Microservices/assets/13922445/3b187359-8ad3-4b51-8786-c83745abc58a)

### <ins>Purchase Ticket</ins>:
![Purchase Ticket](https://github.com/SRayen/Ticketing-Microservices/assets/13922445/1ebc80eb-661e-429f-be4b-b4bfaa881f86)

### <ins>Orders</ins>:
![orders](https://github.com/SRayen/Ticketing-Microservices/assets/13922445/a289bd53-fc73-4ea5-b71f-5fe10bb8ae93)

### <ins>Microservices logs</ins>:
![logs](https://github.com/SRayen/Ticketing-Microservices/assets/13922445/3df3fc8e-d2d5-4d58-8ec6-eddb7ff97854)

### <ins>Stripe Payments</ins>:
![stripe_payments](https://github.com/SRayen/Ticketing-Microservices/assets/13922445/533b9e7c-ebd5-4c09-94f7-72f650dd04b5)

## Original course acknowledgement

The upstream project credits [Stephen Grider](https://www.linkedin.com/in/stephengrider/)
and his [Microservices with Node JS and React course](https://www.udemy.com/course/microservices-with-node-js-and-react/).
That application and teaching attribution remains part of this derived lab. The
new lab work is documented through its own issues, commits, checks and measured
scenarios.

</details>

## Running in CI / KIND

The full-application CI overlay is retained for development reference. It uses
dummy secrets, ephemeral storage and no TLS; it is separate from the executed
[scoped auth/MongoDB reliability rehearsal](tools/reliability/README.md). Apply it
only to an explicitly selected disposable cluster, after reviewing the manifests:

```bash
# Apply CI-friendly manifests (no TLS, emptyDir storage)
kubectl kustomize infra/k8s-ci > /tmp/ticketing-ci.yaml
# Supply the exact disposable context and namespace when applying; never rely on
# an implicit current context.
```

Notes:
- TLS is disabled in the CI overlay; do not use in prod.
- PVCs are removed in favor of emptyDir for KIND/CI; data is ephemeral.
- Secrets use deterministic dummy values in `infra/k8s-ci/ci-secrets.yaml`; never use these in production.
- Services still expect NATS/Mongo/Redis auth per the manifests.

GitHub Actions CI (`.github/workflows/ci.yml`) runs locked installs, builds and service tests using Node 22. It also checks the base and canonical CI overlay manifest contracts. See [the CI and rollback runbook](docs/CI_AND_ROLLBACK.md) for commands and validation limits.
