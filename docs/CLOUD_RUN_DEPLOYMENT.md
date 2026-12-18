# Cloud Run Deployment Runbook

Use this guide to deploy the current local ZeroLens Studio source to the existing Cloud Run service.

## Target

| Setting | Value |
| --- | --- |
| Project | `zerolensai` |
| Region | `us-central1` |
| Service | `zerolens-studio` |
| Artifact Registry image | `us-central1-docker.pkg.dev/zerolensai/zerolens-repo/zerolens-studio:latest` |
| Source staging bucket | `gs://zerolensai_cloudbuild` |

## Deploy from the local project

Run deployment from Windows PowerShell in the project folder. Cloud Shell has a separate filesystem and separate gcloud credentials; it does not automatically contain the edits in this local checkout.

```powershell
cd C:\Users\Hemanth\Documents\zerolens\SANDBOX-AI-STUDIO
gcloud auth list --filter=status:ACTIVE --format="value(account)"
gcloud config set project zerolensai
gcloud config get-value project
```

Confirm the active account is `support@zerolens.in` and the project is `zerolensai`. If the account is already active, do not run `gcloud auth login` again. Sign-in only authenticates the account; it does not grant IAM permissions.

Start a code deployment:

```powershell
.\scripts\deploy-gcp.ps1 -ProjectId "zerolensai" -Region "us-central1"
```

By default, the script builds and pushes a new image, then deploys that image while preserving the existing Cloud Run runtime settings and environment variables. It reads `.env` and optional `.env.local` locally for the frontend build values; those files are excluded from the uploaded source archive. The Vite build values are passed to Cloud Build as build substitutions.

The script submits the current source tree needed to build a complete container image. It does not upload only a Git diff. `.gcloudignore` excludes local environment files, credentials, temporary folders, and `cloudrun-source-*.zip`, so the downloaded source ZIP is not part of the build upload.

The last source submission reported 2,826 files and 238.8 MiB before compression. The terminal may be quiet while that archive uploads; wait for the `Created [...]` line before expecting a Cloud Build ID or build logs.

Use `-ApplyLocalRuntimeConfig` only when you intentionally want to apply the local env file and the script's CPU, memory, scaling, timeout, session-affinity, and invoker settings. The `--env-vars-file` option replaces the service's existing environment variables, so it is not needed for a code-only release.

## IAM needed

These roles belong to the human who runs `gcloud` (`support@zerolens.in`). Roles granted to a service account do not grant the same permissions to this user.

| Scope | Role | Purpose |
| --- | --- | --- |
| Project | `roles/cloudbuild.builds.editor` | Submit builds |
| Project | `roles/serviceusage.serviceUsageConsumer` | Run Cloud Build commands |
| Project | `roles/storage.bucketViewer` | Inspect/list the source bucket |
| `gs://zerolensai_cloudbuild` bucket | `roles/storage.objectCreator` | Upload the source archive |
| Project | `roles/run.admin` | Deploy a Cloud Run revision |
| Runtime service account | `roles/iam.serviceAccountUser` | Let the deployer use the service's runtime identity, when required |

If the user cannot read or change IAM policy, a project owner or Project IAM Admin must grant these roles. For example, the project and bucket grants are:

```powershell
gcloud projects add-iam-policy-binding zerolensai --member="user:support@zerolens.in" --role="roles/cloudbuild.builds.editor"
gcloud projects add-iam-policy-binding zerolensai --member="user:support@zerolens.in" --role="roles/serviceusage.serviceUsageConsumer"
gcloud projects add-iam-policy-binding zerolensai --member="user:support@zerolens.in" --role="roles/storage.bucketViewer"
gcloud projects add-iam-policy-binding zerolensai --member="user:support@zerolens.in" --role="roles/run.admin"
gcloud storage buckets add-iam-policy-binding gs://zerolensai_cloudbuild --member="user:support@zerolens.in" --role="roles/storage.objectCreator"
```

The grants must be on the named user for local `gcloud` commands. A `Storage Admin` or `Artifact Registry Writer` role on the Compute Engine default service account applies to that service account; it does not grant the same permissions to `support@zerolens.in`.

The project admin should grant `roles/iam.serviceAccountUser` on the specific runtime service account shown in the Cloud Run service settings. The Cloud Build execution service account also needs permission to push to the Artifact Registry repository; check its `roles/artifactregistry.writer` binding if the build fails while pushing the image.

## Watch the build and deploy

The output `Creating temporary archive...` and `Uploading tarball...` means the local source is being staged. The transfer can take a few minutes. Keep the terminal open. A Cloud Build job has not been submitted until `gcloud` prints a `Created [...]` line with a build ID.

After a build ID appears, Cloud Build runs remotely. If local `gcloud` reports a DNS/network error while polling `cloudbuild.googleapis.com`, the remote build may still continue. Do not submit the same build again. Check its state with:

```powershell
gcloud builds describe BUILD_ID --project=zerolensai --region=global --format="value(status)"
```

If the CLI cannot reach Google APIs, open the Cloud Build console URL printed beside the build ID.

- `WORKING` or `QUEUED`: wait for the build to finish.
- `SUCCESS`: if the original script stopped before deployment, deploy the image that was just built without rebuilding:

  ```powershell
  .\scripts\deploy-gcp.ps1 -ProjectId "zerolensai" -Region "us-central1" -SkipBuild
  ```

- `FAILURE`: open the build logs and fix the first failing step. Do not deploy a failed build.

`-SkipBuild` uses the `:latest` image tag. Use it only after the intended build reports `SUCCESS`.

## Verify the deployed revision

After the script reports success, inspect the ready revision, URL, and image:

```powershell
gcloud run services describe zerolens-studio --project=zerolensai --region=us-central1 --format="value(status.latestReadyRevisionName,status.url,spec.template.spec.containers[0].image)"
```

Then check the health endpoint using the service URL returned above:

```powershell
$serviceUrl = gcloud run services describe zerolens-studio --project=zerolensai --region=us-central1 --format="value(status.url)"
Invoke-RestMethod "$serviceUrl/api/health"
```

## Common errors

| Error | Meaning and next step |
| --- | --- |
| `forbidden from accessing bucket [zerolensai_cloudbuild]` | The submitting user lacks staging bucket or Service Usage access. Ask the project IAM admin to grant the roles above. |
| `getIamPolicy ... caller does not have permission` | The current user cannot inspect project IAM; an owner or Project IAM Admin must check/grant access. |
| `gcloud crashed ... NameResolutionError ... cloudbuild.googleapis.com` after a build ID was printed | The local CLI lost network/DNS while polling. Check the existing build ID; do not resubmit. |
| No build ID and upload remains at `Uploading tarball` | The source upload has not completed. Wait; if it exits, use the final error to diagnose before retrying. |
| OAuth `redirect_uri_mismatch` or `Missing required parameter: scope` | Check `gcloud auth list` first. If the expected account is already active, do not relogin. Authentication errors do not change IAM permissions. |

Never paste verification codes, access tokens, service-account keys, or `.env` values into chat or build logs.

## Google Cloud references

- [Configure access to Cloud Build resources](https://docs.cloud.google.com/build/docs/securing-builds/configure-access-to-resources)
- [Submit a build using the CLI or API](https://docs.cloud.google.com/build/docs/running-builds/submit-build-via-cli-api)
- [Cloud Run environment-variable behavior](https://docs.cloud.google.com/run/docs/configuring/services/environment-variables)
- [Authenticate the gcloud CLI](https://docs.cloud.google.com/sdk/docs/authenticate)
