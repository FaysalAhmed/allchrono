# GCP Free Tier & Staging Deployment Guide

## Overview
This guide documents automated provisioning and deployment for **AllChrono** (NestJS Backend + Next.js Frontend + PostgreSQL Database) on **Google Cloud Platform (GCP)** tuned specifically for **Free Tier ($0 – $15/month)** and staging environments.

---

## 1. Free Tier Optimization Strategy

To remain within GCP's Free Tier limits:
- **Cloud Run Compute**:
  - `min-instances: 0` (Scales to zero when idle so you pay **$0** when no traffic is being served).
  - `max-instances: 2` (Prevents runaway costs during unexpected traffic spikes).
  - `memory: 512Mi` / `cpu: 1` (Remains well within monthly 180,000 vCPU-seconds and 360,000 GiB-seconds free quota).
- **PostgreSQL Database (Option A - Primary Standard)**:
  - **100% Free Serverless PostgreSQL**: Uses [Neon.tech](https://neon.tech) or [Supabase](https://supabase.com) free tier ($0/mo for 0.5 GB storage + auto-suspend compute).
  - Credentials stored securely in GCP Secret Manager (`DATABASE_URL`) and mounted directly to Cloud Run.
- **Container Registry**: Artifact Registry (`us-central1` or `us-east1`) with 5 GB free monthly storage.

---

## 2. Automated Provisioning Script

The automated script [`scripts/deploy-gcp-staging.sh`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/scripts/deploy-gcp-staging.sh) performs the following steps:
1. Verifies `gcloud` CLI installation and active GCP project configuration.
2. Enables required GCP APIs (`run.googleapis.com`, `artifactregistry.googleapis.com`, `secretmanager.googleapis.com`, `cloudbuild.googleapis.com`).
3. Creates a dedicated Docker Artifact Registry repository (`allchrono-repo`).
4. Builds and pushes production container images for NestJS Backend and Next.js Frontend via Cloud Build.
5. Deploys Backend and Frontend services to Cloud Run with Free Tier parameters.
6. Automatically injects `NEXT_PUBLIC_API_URL` into the frontend deployment.

### How to Run the Provisioning Script

```bash
# 1. Authenticate with gcloud CLI
gcloud auth login
gcloud config set project YOUR_GCP_PROJECT_ID

# 2. Execute the staging deployment script
./scripts/deploy-gcp-staging.sh
```

---

## 3. Database & Secrets Setup

### 3.1 Provisioning Free Serverless Postgres (Neon / Supabase)
1. Create a free database on [Neon.tech](https://neon.tech).
2. Copy the connection string: `postgresql://allchrono:<password>@ep-xxx.us-east-1.aws.neon.tech/allchrono?sslmode=require`
3. Run migrations and seed data against the database:
   ```bash
   DATABASE_URL="your-connection-string" npx prisma migrate deploy --schema=./backend/prisma/schema.prisma
   DATABASE_URL="your-connection-string" npm --prefix ./backend run seed
   ```

### 3.2 Setting Secret Manager Secrets
```bash
# Set DATABASE_URL secret
gcloud secrets create DATABASE_URL --replication-policy="automatic"
echo -n "postgresql://allchrono:pass@host:5432/allchrono" | gcloud secrets versions add DATABASE_URL --data-file=-

# Set JWT_SECRET
gcloud secrets create JWT_SECRET --replication-policy="automatic"
echo -n "super-secret-jwt-key" | gcloud secrets versions add JWT_SECRET --data-file=-

# Set PASSPORT_SIGNER_PRIVATE_KEY
gcloud secrets create PASSPORT_SIGNER_PRIVATE_KEY --replication-policy="automatic"
cat path/to/private.key | gcloud secrets versions add PASSPORT_SIGNER_PRIVATE_KEY --data-file=-
```

---

## 4. Maintenance & Monitoring

- **View Logs**: `gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=allchrono-backend-staging" --limit 50`
- **Check Cloud Run Status**: `gcloud run services list`
