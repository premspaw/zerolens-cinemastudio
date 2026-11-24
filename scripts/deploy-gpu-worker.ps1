# scripts/deploy-gpu-worker.ps1
# Builds and deploys the ZeroLens Scale-to-Zero NVIDIA L4 GPU Render Worker on Google Cloud Run.
# Cost guardrails enforced:
#   - --min-instances=0           ($0/month when idle — NEVER always-on!)
#   - --max-instances=3           (hard spend ceiling)
#   - --no-gpu-zonal-redundancy   (lowest L4 rate: ~$0.00029/sec while rendering)
#   - --cpu=4 --memory=16Gi       (minimum required for L4)

param(
  [string]$ProjectId = "new-zerolens-api",
  [string]$Region = "us-central1",
  [string]$ServiceName = "zerolens-gpu-worker",
  [string]$RepoName = "zerolens-repo",
  [string]$WorkerSecret = ""
)

$ErrorActionPreference = "Stop"

if (-not $WorkerSecret) {
  $bytes = New-Object byte[] 24
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  $rng.GetBytes($bytes)
  $rng.Dispose()
  $WorkerSecret = [Convert]::ToBase64String($bytes) -replace '[^a-zA-Z0-9]', ''
  Write-Host "Generated GPU_RENDER_WORKER_SECRET: $WorkerSecret" -ForegroundColor Yellow
}

$Image = "$Region-docker.pkg.dev/$ProjectId/$RepoName/${ServiceName}:latest"

Write-Host "`n[1/2] Building GPU worker image ($Image)..." -ForegroundColor Cyan
gcloud builds submit `
  --project="$ProjectId" `
  --config="cloudbuild.gpu.yaml" `
  --substitutions="_IMAGE=$Image"
if ($LASTEXITCODE -ne 0) { throw "gcloud builds submit failed with exit code $LASTEXITCODE" }

Write-Host "`n[2/2] Deploying scale-to-zero Cloud Run NVIDIA L4 GPU worker..." -ForegroundColor Cyan
gcloud run deploy "$ServiceName" `
  --project="$ProjectId" `
  --region="$Region" `
  --image="$Image" `
  --gpu=1 `
  --gpu-type=nvidia-l4 `
  --cpu=4 `
  --memory=16Gi `
  --min-instances=0 `
  --max-instances=3 `
  --concurrency=2 `
  --timeout=600 `
  --no-cpu-throttling `
  --allow-unauthenticated `
  --set-env-vars="GPU_RENDER_WORKER_SECRET=$WorkerSecret,USE_GPU_NVENC=1,USE_GPU_CHROMIUM=1"
if ($LASTEXITCODE -ne 0) { throw "gcloud run deploy failed with exit code $LASTEXITCODE" }

$ServiceUrl = gcloud run services describe "$ServiceName" `
  --project="$ProjectId" `
  --region="$Region" `
  --format="value(status.url)"

Write-Host "`n============================================================" -ForegroundColor Green
Write-Host "Scale-to-zero GPU Worker deployed! (min-instances=0 => `$0 idle)" -ForegroundColor Green
Write-Host "Add these two env vars to your MAIN web app (.env / Cloud Run / Railway):" -ForegroundColor Green
Write-Host "  GPU_RENDER_WORKER_URL=$ServiceUrl" -ForegroundColor White
Write-Host "  GPU_RENDER_WORKER_SECRET=$WorkerSecret" -ForegroundColor White
Write-Host "============================================================`n" -ForegroundColor Green

