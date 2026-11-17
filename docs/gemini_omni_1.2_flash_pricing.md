# Gemini Omni 1.2 Flash — Cost & Pricing Breakdown (`15s` Video Reference)

> **Model:** `gemini-omni-1.2-flash`  
> **Exchange Rate Baseline:** `$1 USD = ₹96 INR`  
> **ZeroLens Credit Note:** Based on wholesale Google API token rates below (including native synchronized audio at 24 FPS).

---

## 1. Base Token Rates (per 1 Million Tokens)

| Type | Price / 1M Tokens (USD) | Price / 1M Tokens (INR @ ₹96) |
| :--- | :---: | :---: |
| **Input** *(text, image, video, audio)* | **$1.50** | ₹144.00 |
| **Text Output** *(response & reasoning)* | **$9.00** | ₹864.00 |
| **Video Output** *(native video + audio)* | **$12.00** | ₹1,152.00 |

---

## 2. Video Output Rate by Resolution (`15 Seconds` Wholesale Cost)

At **720p (Native)**, Gemini Omni 1.2 Flash generates video output at **5,792 tokens/sec**.

| Resolution | Video Output Tokens / Sec | Tokens for 15s | Video Cost / Sec (USD) | **15s Video Cost (USD)** | **15s Video Cost (INR @ ₹96)** |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **360p** *(Draft)* | ~1,931 tok/s | ~28,965 | ~$0.0232/s | **~$0.35** | **₹33.40** |
| **720p** *(Native)* | **5,792 tok/s** | **86,880** | **$0.0695/s** (~$0.07/s) | **$1.04** ($1.0426) | **₹100.09** |
| **1080p** *(Upsampled)* | ~8,688 tok/s | ~130,320 | ~$0.1043/s | **~$1.56** | **₹150.13** |
| **4K** *(Upsampled)* | ~17,376 tok/s | ~260,640 | ~$0.2085/s | **~$3.13** | **₹300.26** |

---

## 3. Input & Text Reasoning Overhead (Per 15s Generation)

Even with images, prompt text, and reasoning tokens, input + text output adds only **~$0.01** (`~₹1`):

| Component | Typical Tokens | Rate / 1M | Cost (USD) | Cost (INR @ ₹96) |
| :--- | :---: | :---: | :---: | :---: |
| Prompt + 1–2 Reference Images | ~2,000 tokens | $1.50 | $0.0030 | ₹0.29 |
| Optional 15s Reference Video Input | ~4,500 tokens | $1.50 | $0.0068 | ₹0.65 |
| Reasoning / Text Output | ~500 tokens | $9.00 | $0.0045 | ₹0.43 |
| **Total Overhead (Typical)** | — | — | **~$0.01** | **~₹1.00** |

---

## 4. Total 15-Second Cost & Suggested ZeroLens Retail Pricing

*Includes ~$0.01 (`₹1`) typical input/reasoning overhead.*

| Resolution | Wholesale Total (USD) | Wholesale Total (INR @ ₹96) | Suggested Retail (+20% Margin) | Implemented ZeroLens Rate (+30% Margin, 15s) | Implemented Rate / Sec (+30%) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **360p** | ~$0.36 | ₹34.60 | **42 ⚡** (₹42) | **45 ⚡** (₹45) | **3 ⚡/s** |
| **720p** | **~$1.05** | **₹101.00** | **122 ⚡** (₹122) | **135 ⚡** (₹135) | **9 ⚡/s** |
| **1080p** | ~$1.57 | ₹151.00 | **182 ⚡** (₹182) | **210 ⚡** (₹210) | **14 ⚡/s** |
| **4K** | ~$3.14 | ₹301.50 | **362 ⚡** (₹362) | **405 ⚡** (₹405) | **27 ⚡/s** |

### Quick Duration Reference (720p Native — Implemented)
- **5 seconds:** ~$0.35 wholesale (`₹34`) → **45 ⚡** (+30%)
- **10 seconds:** ~$0.70 wholesale (`₹67`) → **90 ⚡** (+30%)
- **15 seconds:** **~$1.05 wholesale (`₹101`)** → **135 ⚡** (+30%)

> *Includes Video Generation, Keyframe Transition, Video Extension (`extend`), Video Edit (`edit`), and UGC Talking-Head/Storyboard/Montage across `/api/omni-i2v`, AI Studio, and UGC Studio.*

