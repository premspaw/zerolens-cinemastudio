# Oracle Cloud Always Free Resources — ZeroLens Reference & Sizing Guide

Saved from official Oracle Cloud Infrastructure (OCI) Always Free documentation for ZeroLens deployment & worker sizing.

---

## 1. Exact Always Free Quotas (Home Region Only)

| Resource Category | Always Free Allowance | ZeroLens Allocation Recommendation |
| :--- | :--- | :--- |
| **Ampere A1 Compute (`VM.Standard.A1.Flex` — ARM64)** | **1,500 OCPU hours + 9,000 GB hours / month** (= **2 OCPUs + 12 GB RAM** running 24/7 in 1 instance, or 2 instances × 1 OCPU / 6 GB RAM) | **1 instance (2 OCPUs, 12 GB RAM, ~100 GB boot volume)** dedicated to ZeroLens Render Worker + API (or Worker-only) with `EDITS_QUEUE_CONCURRENCY=2`, `RENDER_TABS=2`, `FFMPEG_THREADS=2` |
| **AMD Micro Compute (`VM.Standard.E2.1.Micro` — x86_64)** | Up to **2 instances** (1/8 OCPU, 1 GB RAM each) | Optional lightweight uptime monitor / reverse proxy / Redis / bastion |
| **Block Volume Storage** | **200 GB total** (combined boot + block volumes; min 47 GB / default 50 GB per boot volume) + **5 volume backups** | `100 GB` for the Ampere A1 instance + `50 GB × 2` if using the two AMD Micro instances (`= 200 GB` exact) |
| **Outbound Data Transfer** | **10 TB / month** | Plenty for API + video rendering; keep Cloudflare R2 in front for global CDN caching |
| **Networking & Load Balancing** | **2 VCNs**, **1 Flexible Load Balancer (10 Mbps)**, **1 Network Load Balancer** | Prefer **Network Load Balancer** (no 10 Mbps cap) or direct Cloudflare proxy / Cloudflare Tunnel |
| **Object & Archive Storage** | **20 GB** | Keep primary media in **Cloudflare R2** (`zerolensbucket-cdn`) |
| **Databases** | **2 Autonomous AI Databases**, **MySQL HeatWave (50 GB + 50 GB backup)**, **NoSQL (3 tables × 25 GB, 133M r/w per mo)** | Optional future analytics / archival |
| **Security, Certs & Email** | **5 CAs / 150 certs**, **20 HSM key versions / 150 Vault secrets**, **3,000 emails/mo**, **Bastion (free)** | Use OCI Vault or `.env` for keys; OCI Email Delivery for transactional alerts |

---

## 2. Critical Operational Rules from Oracle's Spec

### A. Home Region Requirement
- Always Free Compute and Block Volumes **must** be provisioned in the tenancy's **Home Region** (except South Korea North / Chuncheon for A1). Volumes created outside the home region are billed at standard rates.

### B. 7-Day Idle Instance Reclamation Rule (`< 20%` Rule)
Oracle may reclaim an Always Free instance if, over a **7-day window**, **all** of the following are true:
1. **CPU utilization (95th percentile) < 20%**
2. **Network utilization < 20%**
3. **Memory utilization < 20%** *(applies to `VM.Standard.A1.Flex` ARM shapes)*

**How ZeroLens Prevents Reclamation:**
- Upgrading the tenancy to **Pay As You Go (PAYG)** with **Compartment Quotas** pinned to the Always Free limits (`2 OCPUs`, `12 GB RAM`, `200 GB Block Volume`) prevents Free-Tier reclamation and resolves `"out of host capacity"` errors while keeping the bill at **$0** as long as usage stays inside the quota.
- Keeping Redis + Node + periodic Template House health/warmth checks resident naturally maintains >20% memory utilization on a 12 GB A1 instance or periodic 95th-percentile CPU activity.

### C. Tuned ZeroLens Environment Variables for 2 OCPU / 12 GB RAM (`VM.Standard.A1.Flex`)
These defaults are already configured in [`Dockerfile`](file:///c:/Users/Hemanth/Documents/zerolens/SANDBOX-AI-STUDIO/Dockerfile), [`editsQueue.js`](file:///c:/Users/Hemanth/Documents/zerolens/SANDBOX-AI-STUDIO/server/lib/editsQueue.js), and [`clayPipelineRenderer.js`](file:///c:/Users/Hemanth/Documents/zerolens/SANDBOX-AI-STUDIO/server/routes/clayPipelineRenderer.js):
```env
NODE_ENV=production
REELS_FFMPEG_PATH=/usr/bin/ffmpeg
REELS_FFPROBE_PATH=/usr/bin/ffprobe
EDITS_QUEUE_CONCURRENCY=2
EDITS_QUEUE_MAX_WAITING=24
PIPELINE_B_CONCURRENCY=2
RENDER_TABS=2
FFMPEG_THREADS=2
BROWSER_IDLE_CLOSE_MS=90000
```

---

## 3. Full Verbatim Oracle Always Free Summary (Reference Copy)

- **Compute**:
  - **Micro instances (AMD)**: Up to 2 `VM.Standard.E2.1.Micro` instances.
  - **OCI Ampere A1 Compute (Arm)**: First **1,500 OCPU hours** and **9,000 GB hours** per month free (`VM.Standard.A1.Flex`), equivalent to **2 OCPUs and 12 GB memory** 24/7 for Always Free tenancies (1 instance with 2 OCPUs or 2 instances with 1 OCPU each).
  - Minimum boot volume size: **47 GB** per instance (default 50 GB).
- **Block Volume**: **200 GB** total (boot + block volumes combined) + **5 volume backups** in the home region.
- **Object Storage**: **20 GB** total.
- **Outbound Data Transfer**: **10 TB per month**.
- **Load Balancing**: 1 Flexible Load Balancer (10 Mbps) + 1 Network Load Balancer.
- **Networking**: Up to 2 VCNs, 50 Site-to-Site VPN IPSec connections, 10 GB/month OCI Logging (including VCN Flow Logs).
- **Observability & Email**: 500M monitoring ingestion points, 1B retrieval points, 1M HTTPS notifications, 1,000 email notifications, 3,000 outbound emails/month, 1,000 APM tracing events + 10 synthetic monitor runs/hour.

