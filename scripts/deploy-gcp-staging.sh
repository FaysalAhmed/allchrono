#!/usr/bin/env bash
# ==============================================================================
# AllChrono GCP Free Tier & Staging Provisioning Script
# ==============================================================================
# This script provisions GCP infrastructure (Cloud Run, Artifact Registry,
# Secret Manager) optimized for the GCP Free Tier ($0 - $15/month).
# ==============================================================================

set -euo pipefail

# Default configuration variables
REGION="${GCP_REGION:-us-central1}"
REPOSITORY_NAME="allchrono-repo"
BACKEND_SERVICE_NAME="allchrono-backend-staging"
FRONTEND_SERVICE_NAME="allchrono-frontend-staging"

echo "🚀 AllChrono GCP Staging Provisioning Script"
echo "--------------------------------------------------------"

# 1. Verify gcloud CLI is installed
if ! command -v gcloud &> /dev/null; then
  echo "❌ Error: gcloud CLI is not installed. Please install gcloud CLI first:"
  echo "   https://cloud.google.com/sdk/docs/install"
  exit 1
fi

# 2. Check GCP Project configuration
PROJECT_ID="$(gcloud config get-value project 2>/dev/null || true)"
if [ -z "$PROJECT_ID" ]; then
  echo "❌ Error: No active GCP project set in gcloud CLI."
  echo "   Please set your project using: gcloud config set project YOUR_PROJECT_ID"
  exit 1
fi

echo "📌 Active GCP Project: $PROJECT_ID"
echo "📌 Target Region:     $REGION"
echo ""

# 3. Enable Required GCP APIs
echo "📦 Step 1/6: Enabling required GCP APIs..."
gcloud services enable \
  run.googleapis.com \
  artifactregistry.googleapis.com \
  secretmanager.googleapis.com \
  cloudbuild.googleapis.com \
  --project="$PROJECT_ID"

# 4. Create Artifact Registry Repository (if not exists)
echo "📦 Step 2/6: Ensuring Artifact Registry repository exists..."
if ! gcloud artifacts repositories describe "$REPOSITORY_NAME" --location="$REGION" --project="$PROJECT_ID" &>/dev/null; then
  gcloud artifacts repositories create "$REPOSITORY_NAME" \
    --repository-format=docker \
    --location="$REGION" \
    --description="AllChrono Staging Container Repository" \
    --project="$PROJECT_ID"
  echo "✅ Created Artifact Registry repository: $REPOSITORY_NAME"
else
  echo "ℹ️ Artifact Registry repository '$REPOSITORY_NAME' already exists."
fi

# 5. Configure Authentication for Docker / Cloud Build
echo "🔐 Step 3/6: Configuring Docker authentication for Artifact Registry..."
gcloud auth configure-docker "${REGION}-docker.pkg.dev" --quiet

IMAGE_BACKEND="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPOSITORY_NAME}/backend:staging"
IMAGE_FRONTEND="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPOSITORY_NAME}/frontend:staging"

# 6. Build and Push Backend Container Image
echo "🔨 Step 4/6: Building and pushing Backend container image..."
gcloud builds submit --tag "$IMAGE_BACKEND" ./backend --project="$PROJECT_ID"

# 7. Build and Push Frontend Container Image
echo "🔨 Step 5/6: Building and pushing Frontend container image..."
gcloud builds submit --tag "$IMAGE_FRONTEND" ./frontend --project="$PROJECT_ID"

# 8. Deploy Services to Cloud Run (Configured for Free Tier Limits)
echo "🚀 Step 6/6: Deploying Backend & Frontend to Cloud Run (Free Tier Limits)..."

# Deploy Backend
gcloud run deploy "$BACKEND_SERVICE_NAME" \
  --image="$IMAGE_BACKEND" \
  --region="$REGION" \
  --platform=managed \
  --allow-unauthenticated \
  --memory=512Mi \
  --cpu=1 \
  --min-instances=0 \
  --max-instances=2 \
  --port=3001 \
  --set-env-vars="NODE_ENV=production,PORT=3001" \
  --project="$PROJECT_ID"

BACKEND_URL="$(gcloud run services describe "$BACKEND_SERVICE_NAME" --region="$REGION" --project="$PROJECT_ID" --format='value(status.url)')"
echo "✅ Backend deployed successfully at: $BACKEND_URL"

# Deploy Frontend
gcloud run deploy "$FRONTEND_SERVICE_NAME" \
  --image="$IMAGE_FRONTEND" \
  --region="$REGION" \
  --platform=managed \
  --allow-unauthenticated \
  --memory=512Mi \
  --cpu=1 \
  --min-instances=0 \
  --max-instances=2 \
  --port=3000 \
  --set-env-vars="NODE_ENV=production,NEXT_PUBLIC_API_URL=$BACKEND_URL" \
  --project="$PROJECT_ID"

FRONTEND_URL="$(gcloud run services describe "$FRONTEND_SERVICE_NAME" --region="$REGION" --project="$PROJECT_ID" --format='value(status.url)')"

echo ""
echo "🎉 Provisioning Complete!"
echo "--------------------------------------------------------"
echo "🌐 Frontend URL: $FRONTEND_URL"
echo "⚡ Backend API:  $BACKEND_URL"
echo "--------------------------------------------------------"
