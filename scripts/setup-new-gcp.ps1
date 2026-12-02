<#
.SYNOPSIS
  Bootstrap and migrate ZeroLens AI Studio deployment to a new Google Cloud account / project.
.DESCRIPTION
  Automates everything required on a fresh GCP account/project before deploying:
    1. Authenticates via `gcloud auth login` (interactive) OR a service-account JSON `-KeyFile`.
    2. Sets active gcloud project & Cloud Run region.
    3. Verifies billing is linked to the project.
    4. Enables required APIs (Cloud Run, Cloud Build, Artifact Registry, IAM, Compute).
    5. Creates the Artifact Registry Docker repository (`zerolens-repo`).
    6. Grants Cloud Build / Compute default service accounts the IAM roles needed to build & push.
    7. Optionally updates default ProjectId in `scripts/deploy-gcp.ps1`, `scripts/deploy-gpu-worker.ps1`,
       `cloudbuild.yaml`, and `cloudbuild.gpu.yaml`.
    8. Optionally triggers `scripts/deploy-gcp.ps1` immediately.

.EXAMPLE
  # Interactive login to a new Google account + setup + deploy:
  .\scripts\setup-new-gcp.ps1 -ProjectId "my-new-gcp-project" -Login -Deploy

.EXAMPLE
  # Using a service account JSON key file from the new GCP project:
  .\scripts\setup-new-gcp.ps1 -KeyFile ".\my-new-project-sa.json" -Deploy
#>
param(
  [string]$ProjectId = "",
  [string]$Region = "us-central1",
  [string]$ServiceName = "zerolens-studio",
  [string]$RepoName = "zerolens-repo",
  [string]$KeyFile = "",
  [string]$PublicUrl = "https://zerolens.in",
  [string]$WsUrl = "wss://zerolens.in",
  [switch]$Login,
  [switch]$SkipUpdateConfigs,
  [switch]$Deploy,
  [switch]$DeployGpuWorker
)

$ErrorActionPreference = "Stop"
if ($PSVersionTable.PSVersion.Major -ge 7) {
  $PSNativeCommandUseErrorActionPreference = $false
}

# Resource attribution header
$env:CLOUDSDK_METRICS_ENVIRONMENT = if ($env:CLOUDSDK_METRICS_ENVIRONMENT) {
  "$($env:CLOUDSDK_METRICS_ENVIRONMENT) datacloud.antigravity"
} else {
  "datacloud.antigravity"
}

# Prefer gcloud.cmd over gcloud.ps1 on Windows so informational stderr notices
# (like "[environment: untagged] Read more to tag: g.co/cloud/project-env-tag.")
# never throw PowerShell NativeCommandError under $ErrorActionPreference = "Stop".
$GcloudCmd = if (Get-Command "gcloud.cmd" -ErrorAction SilentlyContinue) { "gcloud.cmd" } else { "gcloud" }

function Invoke-Gcloud {
  param(
    [Parameter(Mandatory = $true)][string[]]$Arguments,
    [switch]$IgnoreExitCode,
    [switch]$PassThru
  )
  $prevEap = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    $output = & $GcloudCmd @Arguments 2>&1
    $exitCode = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $prevEap
  }

  $cleanLines = @(
    $output |
      ForEach-Object { "$_" } |
      Where-Object { $_ -and ($_ -notmatch '^\[environment:\s*untagged\]') }
  )

  if (-not $IgnoreExitCode -and $exitCode -ne 0) {
    $errMsg = ($cleanLines -join "`n").Trim()
    throw "gcloud $($Arguments[0..([Math]::Min(2, $Arguments.Count - 1))] -join ' ') failed (exit code $exitCode): $errMsg"
  }

  if ($PassThru) {
    return ($cleanLines -join "`n").Trim()
  }
  foreach ($line in $cleanLines) {
    Write-Host $line -ForegroundColor DarkGray
  }
}

$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")

# 1. Authenticate
if ($KeyFile) {
  if (-not (Test-Path $KeyFile)) {
    throw "KeyFile not found: $KeyFile"
  }
  $ResolvedKey = (Resolve-Path $KeyFile).Path
  $saJson = Get-Content $ResolvedKey -Raw | ConvertFrom-Json
  if (-not $ProjectId -and $saJson.project_id) {
    $ProjectId = $saJson.project_id
  }
  Write-Host ">>> Activating service account $($saJson.client_email) ..." -ForegroundColor Cyan
  Invoke-Gcloud -Arguments @("auth", "activate-service-account", "--key-file=$ResolvedKey", "--quiet")
} elseif ($Login) {
  Write-Host ">>> Opening browser for gcloud auth login (sign in with your NEW Google Cloud account) ..." -ForegroundColor Cyan
  $prevEap = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  & $GcloudCmd auth login
  $loginExit = $LASTEXITCODE
  $ErrorActionPreference = $prevEap
  if ($loginExit -ne 0) { throw "gcloud auth login failed" }
}

if (-not $ProjectId) {
  Write-Host "`nAvailable projects on current account:" -ForegroundColor Yellow
  Invoke-Gcloud -Arguments @("projects", "list", "--format=table(projectId,name,projectNumber)") -IgnoreExitCode
  $ProjectId = (Read-Host "`nEnter the NEW GCP Project ID to deploy to").Trim()
  if (-not $ProjectId) { throw "ProjectId is required." }
}

# 2. Set active project & region
Write-Host "`n>>> Setting active gcloud project=$ProjectId, region=$Region ..." -ForegroundColor Cyan
Invoke-Gcloud -Arguments @("config", "set", "project", $ProjectId, "--quiet")
Invoke-Gcloud -Arguments @("config", "set", "run/region", $Region, "--quiet")

# 3. Verify billing
Write-Host ">>> Checking billing status for $ProjectId ..." -ForegroundColor Cyan
$billingEnabled = Invoke-Gcloud -Arguments @("billing", "projects", "describe", $ProjectId, "--format=value(billingEnabled)", "--quiet") -IgnoreExitCode -PassThru
if ($billingEnabled -notmatch "True") {
  Write-Warning "Billing may NOT be enabled on '$ProjectId' (or current account lacks billing.projects.get)."
  Write-Warning "Cloud Build & Cloud Run require an active billing account:"
  Write-Warning "  https://console.cloud.google.com/billing/linkedaccount?project=$ProjectId"
} else {
  Write-Host "    Billing is active on '$ProjectId'." -ForegroundColor Green
}

# 4. Enable required APIs
Write-Host ">>> Enabling required GCP APIs (Cloud Run, Cloud Build, Artifact Registry, IAM, Compute) ..." -ForegroundColor Cyan
Invoke-Gcloud -Arguments @(
  "services", "enable",
  "run.googleapis.com",
  "cloudbuild.googleapis.com",
  "artifactregistry.googleapis.com",
  "iam.googleapis.com",
  "compute.googleapis.com",
  "--project=$ProjectId",
  "--quiet"
)

# 5. Create Artifact Registry Docker repository if missing
Write-Host ">>> Ensuring Artifact Registry repo '$RepoName' exists in $Region ..." -ForegroundColor Cyan
$prevEap = $ErrorActionPreference
$ErrorActionPreference = "Continue"
$null = & $GcloudCmd artifacts repositories describe $RepoName --project=$ProjectId --location=$Region --quiet 2>&1
$repoExists = ($LASTEXITCODE -eq 0)
$ErrorActionPreference = $prevEap

if (-not $repoExists) {
  Invoke-Gcloud -Arguments @(
    "artifacts", "repositories", "create", $RepoName,
    "--project=$ProjectId",
    "--repository-format=docker",
    "--location=$Region",
    "--description=ZeroLens AI Studio container images",
    "--quiet"
  )
  Write-Host "    Created Artifact Registry repo: $Region-docker.pkg.dev/$ProjectId/$RepoName" -ForegroundColor Green
} else {
  Write-Host "    Artifact Registry repo '$RepoName' already exists." -ForegroundColor Green
}

# 6. Grant IAM roles to Cloud Build / Compute Engine default service accounts
Write-Host ">>> Ensuring Cloud Build service accounts have Artifact Registry & Logging permissions ..." -ForegroundColor Cyan
$projectNumber = Invoke-Gcloud -Arguments @("projects", "describe", $ProjectId, "--format=value(projectNumber)", "--quiet") -IgnoreExitCode -PassThru
if ($projectNumber -match '^\d+$') {
  $computeSa = "${projectNumber}-compute@developer.gserviceaccount.com"
  $cloudBuildSa = "${projectNumber}@cloudbuild.gserviceaccount.com"
  $roles = @(
    "roles/artifactregistry.writer",
    "roles/logging.logWriter",
    "roles/storage.admin"
  )
  foreach ($sa in @($computeSa, $cloudBuildSa)) {
    foreach ($role in $roles) {
      $null = Invoke-Gcloud -Arguments @(
        "projects", "add-iam-policy-binding", $ProjectId,
        "--member=serviceAccount:$sa",
        "--role=$role",
        "--condition=None",
        "--quiet"
      ) -IgnoreExitCode -PassThru
    }
  }
}

# 7. Update default ProjectId in repo deployment files
if (-not $SkipUpdateConfigs) {
  Write-Host ">>> Updating default GCP ProjectId to '$ProjectId' in deployment configs ..." -ForegroundColor Cyan
  $filesToUpdate = @(
    (Join-Path $RepoRoot "scripts\deploy-gcp.ps1"),
    (Join-Path $RepoRoot "scripts\deploy-gpu-worker.ps1"),
    (Join-Path $RepoRoot "cloudbuild.yaml"),
    (Join-Path $RepoRoot "cloudbuild.gpu.yaml")
  )
  foreach ($f in $filesToUpdate) {
    if (-not (Test-Path $f)) { continue }
    $content = Get-Content $f -Raw
    $updated = $content
    $updated = [regex]::Replace($updated, '(\[string\]\$ProjectId\s*=\s*")[^"]+(")', "`$1$ProjectId`$2")
    $updated = [regex]::Replace($updated, '([a-z0-9-]+-docker\.pkg\.dev/)[^/]+(/zerolens-repo/)', "`$1$ProjectId`$2")
    if ($updated -ne $content) {
      Set-Content -Path $f -Value $updated -NoNewline
      Write-Host "    Updated $(Split-Path $f -Leaf)" -ForegroundColor Green
    }
  }
}

Write-Host "`n============================================================" -ForegroundColor Green
Write-Host "New GCP project '$ProjectId' is ready for ZeroLens AI Studio!" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green

# 8. Optionally deploy immediately
if ($Deploy) {
  Write-Host "`n>>> Launching deploy-gcp.ps1 for $ProjectId ..." -ForegroundColor Cyan
  & (Join-Path $PSScriptRoot "deploy-gcp.ps1") `
    -ProjectId $ProjectId `
    -Region $Region `
    -ServiceName $ServiceName `
    -RepoName $RepoName `
    -PublicUrl $PublicUrl `
    -WsUrl $WsUrl
}

if ($DeployGpuWorker) {
  Write-Host "`n>>> Launching deploy-gpu-worker.ps1 for $ProjectId ..." -ForegroundColor Cyan
  & (Join-Path $PSScriptRoot "deploy-gpu-worker.ps1") `
    -ProjectId $ProjectId `
    -Region $Region `
    -RepoName $RepoName
}

if (-not $Deploy) {
  Write-Host "`nNext step - run deployment:" -ForegroundColor Yellow
  Write-Host "  .\scripts\deploy-gcp.ps1 -ProjectId `"$ProjectId`"" -ForegroundColor White
}
Write-Host "`nReminder: After deploy finishes, point your domain (zerolens.in) / Cloudflare DNS or Cloud Run domain mapping to the new Cloud Run service URL." -ForegroundColor Yellow
