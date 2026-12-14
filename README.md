# QUANTUM-LOCK

> **Zero-Trust, High-Assurance Multi-Tenant Document Security Platform**

QUANTUM-LOCK is an enterprise multi-tenant document security platform built with **Spring Boot 3.3 (Java 21)**, **React 18 + TypeScript + Tailwind CSS**, **PostgreSQL 16**, **MinIO (S3)**, and **RabbitMQ**. Every document version is protected with envelope encryption (`AES-256-GCM` + RFC 3394 `AESWrap`), strictly partitioned per tenant via server-verified JWT claims, indexed via blind HMAC-SHA256 tokens, and logged to a tamper-evident cryptographic SHA-256 audit chain.

---

## Architecture & Data Flow

1. **Explicit Tenant Authentication & In-Memory Session**
   - Login (`POST /api/v1/auth/login`) requires explicit `tenant`, `username`, and `password`.
   - `JwtService` issues an HS256 JWT carrying `sub`, `tenant`, `uid`, `roles`, `department`, and `device_trust`.
   - `AuthContext` stores tokens strictly in React RAM (never `localStorage` or `sessionStorage`).
   - `JwtAuthenticationFilter` validates Bearer tokens, populates request-scoped `TenantContext`, and clears both `SecurityContext` and `TenantContext` on invalid/expired tokens or request completion.

2. **Envelope Encryption (`AES-256-GCM` + `AESWrap`)**
   - Each document version generates a fresh 256-bit DEK and 96-bit nonce.
   - Plaintext is encrypted with `AES/GCM/NoPadding` bound to AAD = `tenantId|documentId|version`.
   - DEKs are wrapped using `SimulatedKmsService` (`AESWrap`) and zeroized in memory (`Arrays.fill`).

3. **Two-Phase Upload State Machine & Outbox Relay**
   - Uploads transition `PENDING` → `OBJECT_STORED` (MinIO) → `COMMITTED` (PostgreSQL), with compare-and-set recovery via `POST /api/v1/admin/reconcile`.
   - Mutating endpoints require a unique `Idempotency-Key` header with payload digest verification.
   - Domain events write to the `outbox` table inside the commit transaction and relay asynchronously to RabbitMQ using `FOR UPDATE SKIP LOCKED`.

4. **Tamper-Evident Audit Hash Chain**
   - Per-tenant serialized audit events link monotonically from `GENESIS` via `SHA-256(chain_position|tenantId|actor|resource|action|outcome|operationId|policyVersion|timestamp|previousHash)`.

5. **Tenant Onboarding & Platform Governance (`SUPER_ADMIN`)**
   - Prospective tenants submit onboarding requests on the Sign-In / Onboarding flow (`/login` or `/request-credentials`) with real-time duplicate tenant checking (`GET /api/v1/auth/check-tenant`) and non-sensitive public status lookup (`GET /api/v1/credential-requests/status/{id}`).
   - Only `SUPER_ADMIN` (`platform` tenant) can view all requests, inspect notification logs, and approve/reject onboarding; tenant-scoped `ADMIN` users receive `HTTP 403 Forbidden`.

---

## Project Structure

```text
quantum-lock/
├── .github/workflows/        # GitHub Actions (Render Free Tier keep-alive cron)
├── backend/                  # Spring Boot 3.3 + Java 21 API service
│   ├── .mvn/                 # Maven Wrapper config & jar
│   ├── src/
│   │   ├── main/java/com/quantumlock/
│   │   │   ├── admin/        # User lifecycle CRUD & stale-upload reconciliation
│   │   │   ├── audit/        # Per-tenant serialized SHA-256 hash chain & verification
│   │   │   ├── auth/         # JWT auth, SecurityConfig, DataInitializer, repositories
│   │   │   ├── common/       # TenantContext, TenantIsolationAspect, RateLimitingFilter, ProblemDetails
│   │   │   ├── crypto/       # AES-256-GCM + AAD + DEK zeroization
│   │   │   ├── document/     # Two-phase upload, idempotency, MinIO ObjectStoreService
│   │   │   ├── kms/          # KmsService interface & SimulatedKmsService (AESWrap)
│   │   │   ├── outbox/       # OutboxRelay to RabbitMQ with SKIP LOCKED
│   │   │   ├── policy/       # ABAC policies with optimistic locking (409 Conflict)
│   │   │   ├── request/      # Tenant onboarding, uniqueness checks & PlatformEmailService
│   │   │   ├── search/       # Tenant-scoped HMAC-SHA256 blind-index search
│   │   │   └── sharing/      # Time/quota-metered access grants & instant revocation
│   │   └── main/resources/
│   │       ├── application.yml
│   │       ├── application-test.yml
│   │       └── db/migration/ # Flyway migrations V1..V7
│   ├── src/test/             # JUnit 5 unit & slice tests
│   ├── Dockerfile            # Multi-stage Maven + Temurin 21 JRE build
│   ├── mvnw / mvnw.cmd
│   └── pom.xml
├── frontend/                 # React 18 + TypeScript + Vite SPA
│   ├── public/
│   ├── src/
│   │   ├── api/              # Fetch client (never transmits tenant headers) & TS types
│   │   ├── components/       # Layout, OnboardingPanel, UI primitives
│   │   ├── context/          # In-memory AuthContext
│   │   ├── pages/            # 13 role-guarded application views
│   │   └── utils/            # Idempotency-Key helpers
│   ├── Dockerfile            # Multi-stage Node build -> Nginx runtime
│   ├── nginx.conf            # SPA routing & /api reverse proxy (50MB upload limit)
│   └── vercel.json           # Vercel SPA rewrite rules
├── docs/                     # DECISIONS.md, SYSTEM-GUIDE.md, openapi.yaml, presentation.html
├── tests/                    # Python integration suite (run_tests.py) & PowerShell verifier (verify_all_features.ps1)
├── .env.example              # Environment variable template
├── docker-compose.yml        # Full 6-container stack (Postgres, Redis, MinIO, RabbitMQ, App, UI)
└── README.md
```

---

## Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://localhost:5434/quantumlock?options=-c%20timezone=UTC` | PostgreSQL 16 JDBC URL |
| `SPRING_DATASOURCE_USERNAME` / `PASSWORD` | `qluser` / `qlpass` | Database credentials |
| `MINIO_ENDPOINT` / `BUCKET` | `http://localhost:9000` / `quantum-lock-docs` | S3 / MinIO endpoint & bucket |
| `MINIO_ACCESS_KEY` / `SECRET_KEY` | `minioadmin` / `minioadmin` | MinIO object store credentials |
| `SPRING_RABBITMQ_HOST` / `PORT` | `localhost` / `5672` | RabbitMQ broker connection |
| `SPRING_REDIS_HOST` / `PORT` | `localhost` / `6379` | Redis host & port |
| `JWT_SECRET` | *(dev 256-bit default)* | HS256 signing key (replace with strong 256-bit secret in production) |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173,http://localhost:3000` | Comma-separated allowed browser origins |
| `PLATFORM_MAIL` / `PLATFORM_BASE_URL` | `chavandipak0606@gmail.com` / `http://localhost:5173` | Platform admin recipient and deep-link base URL |
| `SMTP_HOST` / `SMTP_PORT` | `smtp-relay.brevo.com` / `587` | Free-tier Brevo (300/day) or Gmail SMTP host & port |
| `SMTP_USER` / `SMTP_PASS` | *(empty)* | Optional SMTP credentials (when empty, notifications still persist to DB outbox) |
| `VITE_API_BASE_URL` | *(empty — same-origin proxy)* | Frontend API origin for split deployments (e.g. Vercel + Render) |
| `PORT` | `8080` | HTTP port injected automatically by Render / Railway |

---

## Demo Credentials

All seeded demo accounts share password **`password123`** (for local exploration only — do not expose shared defaults in production):

| Tenant | Username | Role | Purpose |
| :--- | :--- | :--- | :--- |
| `tenant-alpha` | `admin` | `ADMIN` | Full tenant admin: documents, sharing, policies, KEK rotation, user management |
| `tenant-alpha` | `user1` | `USER` | Standard user: upload, search, share documents |
| `tenant-alpha` | `user2` | `USER` | Recipient user: test quota-metered shared downloads & revocation |
| `tenant-alpha` | `auditor` | `AUDITOR` | Compliance officer: inspect & verify cryptographic SHA-256 audit chain |
| `tenant-beta` | `admin` | `ADMIN` | Isolated second organization admin (verifies cross-tenant isolation) |
| `tenant-gamma` | `admin` | `ADMIN` | Isolated third organization admin |
| `platform` | `superadmin` | `SUPER_ADMIN` | Platform governance owner: review onboarding requests & provision tenants |

---

## Local Setup, Run & Testing

### Option 1: Docker Compose (Recommended)
```bash
cp .env.example .env
docker compose up --build
```
- **Frontend UI:** `http://localhost:3000`
- **Backend API:** `http://localhost:8080`
- **Swagger UI:** `http://localhost:8080/swagger-ui.html`
- **MinIO Console:** `http://localhost:9001` | **RabbitMQ Management:** `http://localhost:15672`

### Option 2: Run Locally for Development
1. **Start infrastructure services:**
   ```bash
   docker compose up postgres redis minio rabbitmq -d
   ```
2. **Start Backend (Java 21+):**
   ```powershell
   cd backend
   .\mvnw.cmd spring-boot:run
   ```
3. **Start Frontend (Node 20+):**
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:5173`.

### Running Tests & Builds
- **Backend JUnit 5 Unit Tests:**
  ```powershell
  cd backend
  .\mvnw.cmd test
  ```
- **Frontend Unit Tests (Vitest) & Production Build:**
  ```powershell
  cd frontend
  npm run test
  npm run build
  ```
- **End-to-End Integration Suite (requires running backend + infrastructure):**
  ```powershell
  python tests/run_tests.py
  ```

---

## Deploying to Render (Backend) + Vercel (Frontend)

- **Backend (Render Web Service — Docker):**
  - Set **Root Directory** to `backend` (uses `backend/Dockerfile` with `-Xms64m -Xmx300m -XX:MaxMetaspaceSize=160m`).
  - Set **Health Check Path** to `/api/v1/health`.
  - Configure PostgreSQL (`SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`), S3-compatible object store (`MINIO_ENDPOINT`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, `MINIO_BUCKET`), RabbitMQ (`SPRING_RABBITMQ_*`), `JWT_SECRET`, `CORS_ALLOWED_ORIGINS` (your Vercel URL), `PLATFORM_BASE_URL`, and optional SMTP (`SMTP_USER`, `SMTP_PASS`).
- **Frontend (Vercel):**
  - Set **Root Directory** to `frontend` and set `VITE_API_BASE_URL` to your Render service URL.
- **Keep-Alive Cron (Render Free Tier):**
  - `.github/workflows/render-keepalive.yml` pings `vars.RENDER_HEALTH_URL` every 10 minutes (`*/10 * * * *`).
  - Add a GitHub Repository Variable named `RENDER_HEALTH_URL` set to `https://<your-render-service>.onrender.com/api/v1/health`.
