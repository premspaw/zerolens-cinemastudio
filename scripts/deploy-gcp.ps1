<#
.SYNOPSIS
  Build and deploy ZeroLens AI Studio to Google Cloud Run (new-zerolens-api).
.DESCRIPTION
  1. Reads local .env to extract VITE_* build args and production endpoints.
  2. Builds the Docker image via Cloud Build and pushes to Artifact Registry.
  3. Deploys the image while preserving existing Cloud Run settings by default.
     Pass -ApplyLocalRuntimeConfig to apply local env and scaling settings too.
#>
param(
  [string]$ProjectId = "zerolensai",
  [string]$Region = "us-central1",
  [string]$ServiceName = "zerolens-studio",
  [string]$RepoName = "zerolens-repo",
  [string]$PublicUrl = "https://zerolens.in",
  [string]$WsUrl = "wss://zerolens.in",
  [int]$MaxInstances = 5,
  [int]$MinInstances = 0,
  [string]$Cpu = "2",
  [string]$Memory = "2Gi",
  [switch]$ApplyLocalRuntimeConfig,
  [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"
if ($PSVersionTable.PSVersion.Major -ge 7) {
  $PSNativeCommandUseErrorActionPreference = $false
}
$GcloudCmd = if (Get-Command "gcloud.cmd" -ErrorAction SilentlyContinue) { "gcloud.cmd" } else { "gcloud" }

# Ensure DAK/resource attribution header if running via CLI
$env:CLOUDSDK_METRICS_ENVIRONMENT = if ($env:CLOUDSDK_METRICS_ENVIRONMENT) {
  "$($env:CLOUDSDK_METRICS_ENVIRONMENT) datacloud.antigravity"
} else {
  "datacloud.antigravity"
}

$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$EnvFile = Join-Path $RepoRoot ".env"
if (-not (Test-Path $EnvFile)) {
  throw "Missing .env file at $EnvFile"
}

# Parse .env and optional .env.local safely (supports quoted values and values with '=' or ',')
$envMap = [ordered]@{}
$EnvFiles = @($EnvFile)
$EnvLocalFile = Join-Path $RepoRoot ".env.local"
if (Test-Path $EnvLocalFile) { $EnvFiles += $EnvLocalFile }

foreach ($currentEnvFile in $EnvFiles) {
  foreach ($rawLine in Get-Content $currentEnvFile) {
    $line = $rawLine.Trim()
    if (-not $line -or $line.StartsWith("#")) { continue }
    $eqIdx = $line.IndexOf("=")
    if ($eqIdx -lt 1) { continue }
    $key = $line.Substring(0, $eqIdx).Trim()
    $val = $line.Substring($eqIdx + 1).Trim()
    if (($val.StartsWith('"') -and $val.EndsWith('"')) -or ($val.StartsWith("'") -and $val.EndsWith("'"))) {
      if ($val.Length -ge 2) { $val = $val.Substring(1, $val.Length - 2) }
    }
    # Never pass Cloud Run reserved PORT or local Windows credential paths
    if ($key -in @("PORT", "GOOGLE_APPLICATION_CREDENTIALS")) { continue }
    $envMap[$key] = $val
  }
}

# Production overrides
$envMap["NODE_ENV"] = "production"
$envMap["PUBLIC_APP_URL"] = $PublicUrl
$envMap["VITE_API_URL"] = $PublicUrl
$envMap["VITE_WS_URL"] = $WsUrl
$envMap["VITE_MOBILE_RECORD_ORIGIN"] = $PublicUrl
if (-not $envMap.Contains("EDITS_QUEUE_CONCURRENCY")) { $envMap["EDITS_QUEUE_CONCURRENCY"] = "2" }
if (-not $envMap.Contains("PIPELINE_B_CONCURRENCY")) { $envMap["PIPELINE_B_CONCURRENCY"] = "2" }
if (-not $envMap.Contains("RENDER_TABS")) { $envMap["RENDER_TABS"] = "2" }
if (-not $envMap.Contains("FFMPEG_THREADS")) { $envMap["FFMPEG_THREADS"] = "2" }
# Cloud Run uses --session-affinity + R2 persistence; disable BullMQ Redis connections by default
# so multi-instance Cloud Run + Railway never exhaust free/starter Redis max-client limits.
if (-not $envMap.Contains("DISABLE_REDIS_QUEUES")) { $envMap["DISABLE_REDIS_QUEUES"] = "1" }

$ImageTag = "$Region-docker.pkg.dev/$ProjectId/$RepoName/${ServiceName}:latest"

if (-not $SkipBuild) {
  Write-Host ">>> Submitting Cloud Build for $ImageTag ..." -ForegroundColor Cyan
  $viteSupaUrl = if ($envMap.Contains("VITE_SUPABASE_URL")) { $envMap["VITE_SUPABASE_URL"] } else { "" }
  $viteSupaKey = if ($envMap.Contains("VITE_SUPABASE_ANON_KEY")) { $envMap["VITE_SUPABASE_ANON_KEY"] } else { "" }

  $subs = @(
    "_IMAGE=$ImageTag",
    "_VITE_API_URL=$PublicUrl",
    "_VITE_WS_URL=$WsUrl",
    "_VITE_SUPABASE_URL=$viteSupaUrl",
    "_VITE_SUPABASE_ANON_KEY=$viteSupaKey",
    "_VITE_MOBILE_RECORD_ORIGIN=$PublicUrl"
  ) -join ","

  Push-Location $RepoRoot
  try {
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    & $GcloudCmd builds submit --project=$ProjectId --config=cloudbuild.yaml --substitutions=$subs --quiet .
    $buildExit = $LASTEXITCODE
    $ErrorActionPreference = $prevEap
    if ($buildExit -ne 0) { throw "Cloud Build failed with exit code $buildExit" }
  } finally {
    Pop-Location
  }
}

if ($ApplyLocalRuntimeConfig) {
  # Write temporary YAML env-vars file (handles commas, spaces, quotes safely)
  $tmpEnvYaml = Join-Path ([System.IO.Path]::GetTempPath()) ("zerolens-cloudrun-env-" + [guid]::NewGuid().ToString("N") + ".yaml")
  try {
    $yamlLines = New-Object System.Collections.Generic.List[string]
    foreach ($k in $envMap.Keys) {
      $v = [string]$envMap[$k]
      $escaped = $v.Replace('\', '\\').Replace('"', '\"')
      $yamlLines.Add("${k}: `"${escaped}`"")
    }
    [System.IO.File]::WriteAllLines($tmpEnvYaml, $yamlLines, (New-Object System.Text.UTF8Encoding($false)))

    Write-Host ">>> Deploying $ServiceName and applying local runtime settings to Cloud Run ($Region) ..." -ForegroundColor Cyan
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    & $GcloudCmd run deploy $ServiceName `
      --project=$ProjectId `
      --region=$Region `
      --image=$ImageTag `
      --platform=managed `
      --execution-environment=gen2 `
      --cpu=$Cpu `
      --memory=$Memory `
      --cpu-boost `
      --cpu-throttling `
      --timeout=900 `
      --concurrency=40 `
      --min-instances=$MinInstances `
      --max-instances=$MaxInstances `
      --session-affinity `
      --no-invoker-iam-check `
      --env-vars-file=$tmpEnvYaml `
      --quiet
    $deployExit = $LASTEXITCODE
    $ErrorActionPreference = $prevEap

    if ($deployExit -ne 0) { throw "Cloud Run deploy failed with exit code $deployExit" }
  } finally {
    if (Test-Path $tmpEnvYaml) { Remove-Item $tmpEnvYaml -Force -ErrorAction SilentlyContinue }
  }
} else {
  Write-Host ">>> Deploying image only; preserving existing Cloud Run settings ..." -ForegroundColor Cyan
  $prevEap = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  & $GcloudCmd run deploy $ServiceName `
    --project=$ProjectId `
    --region=$Region `
    --image=$ImageTag `
    --platform=managed `
    --quiet
  $deployExit = $LASTEXITCODE
  $ErrorActionPreference = $prevEap

  if ($deployExit -ne 0) { throw "Cloud Run deploy failed with exit code $deployExit" }
}

$prevEap = $ErrorActionPreference
$ErrorActionPreference = "Continue"
$serviceUrl = (& $GcloudCmd run services describe $ServiceName --project=$ProjectId --region=$Region --format="value(status.url)" --quiet | Select-Object -Last 1)
$ErrorActionPreference = $prevEap
Write-Host ">>> Deployed successfully: $serviceUrl" -ForegroundColor Green
Write-Host ">>> Health check: $serviceUrl/api/health" -ForegroundColor Green
