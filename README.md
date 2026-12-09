# VakeelVoice — Autonomous Refund Negotiator & Banking Chargeback Agent

**Theme:** Finance (Autonomous Banking Agents) & AI for India  
**Model:** `gemini-2.5-flash` via official `@google/genai` SDK (Zero mocked/hardcoded AI responses)

VakeelVoice is an end-to-end autonomous Indian consumer and banking dispute agent. It guides users from multimodal invoice ingestion through live voice negotiation with stubborn merchant support desks, forensic bank statement auditing, and automated filing-ready Bank Chargeback & RBI Integrated Ombudsman escalation PDFs.

---

## 4 Live Gemini-Powered Stages

1. **Stage 1 — Multimodal Invoice & Dispute Extractor (`/api/extract-invoice`, Live Gemini Call #1)**
   - Accepts PDF, PNG, JPG, or WEBP invoices/receipts (plus a built-in client-side generator that creates a real Indian Tax Invoice PDF and sends actual PDF bytes to Gemini).
   - Extracts Merchant Name, Transaction Date, Order ID, UPI/Payment UTR Reference, Disputed Amount (INR), Payment Method, and maps exact Indian consumer/RBI guidelines (e.g., RBI Circular `DPSS.CO.PD No.629/02.01.014/2019-20`, Consumer Protection (E-Commerce) Rules 2020, RB-IOS 2021).

2. **Stage 2 — Autonomous Live Voice & Chat Support Negotiator (`/api/negotiate` & `/api/draft-nodal-email`, Live Gemini Calls #2 & #3)**
   - Interactive **Live Support Call Arena** using the browser **Web Speech API** (`SpeechRecognition` + `speechSynthesis` TTS) and quick roleplay prompts.
   - Navigates IVRs, counters stall tactics ("store credit only", "wait 45 days") with RBI/Consumer law citations, and extracts **Ticket ID**, **Confirmed Refund Amount**, and **SLA Days**.
   - Optional **Twilio Voice PSTN Webhook** at `/api/twilio/voice` to connect live phone calls directly to Gemini 2.5 Flash.
   - Automatically drafts a formal timestamped statutory confirmation email to the merchant's **Nodal Officer** locking in the Ticket ID and SLA.

3. **Stage 3 — Live Bank/UPI Statement Reconciliation (`/api/reconcile-statement`, Live Gemini Call #4)**
   - Scans uploaded Bank/UPI Statement PDFs line-by-line (includes downloadable sample HDFC Bank statement PDFs for testing both missing-refund and credited-refund flows).
   - Outputs structured JSON: `refund_found`, `matching_transactions`, `scanned_transaction_count`, `sla_deadline_date`, `penalty_eligible_days`, `estimated_rbi_compensation_inr`, and `discrepancy_summary`.

4. **Stage 4 — Forced Bank Chargeback & RBI Ombudsman Escalation (`/api/generate-legal-docs`, Live Gemini Call #5)**
   - Triggered when `refund_found` is `false`.
   - Generates two complete, downloadable legal PDFs (`jspdf`):
     1. **Bank Chargeback Dispute Application** (addressed to the issuing bank's Dispute & Chargeback Cell with Order ID, UTR, Ticket ID, transcript evidence, and Nodal email proof).
     2. **RBI Integrated Ombudsman / NPCI Dispute Notice** (citing RBI's **₹100/day** delayed-reversal compensation mandate under Circular `DPSS.CO.PD No.629/02.01.014/2019-20`).

5. **Live Gemini API Reasoning Logs Panel**
   - Every live API call displays model ID (`gemini-2.5-flash`), latency, token breakdown (input / output / thought tokens), Gemini's thinking & reasoning trace, decision summary, and JSON payload preview.

---

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Set your Gemini API key in .env
# GEMINI_API_KEY=your_api_key_here

# 3. Start local server on port 8080
npm run dev
```

Open `http://localhost:8080`.

---

## Google Cloud Run Deployment (`PORT=8080`)

Ensure you have the Google Cloud CLI (`gcloud`) installed and authenticated, and set your project ID and Gemini API key.

### Option A: Deploy directly from source (recommended)

```bash
export PROJECT_ID="your-gcp-project-id"
export REGION="asia-south1"
export GEMINI_API_KEY="your-gemini-api-key"

gcloud config set project "$PROJECT_ID"

gcloud run deploy vakeel-voice \
  --source . \
  --region "$REGION" \
  --platform managed \
  --allow-unauthenticated \
  --port 8080 \
  --memory 1Gi \
  --cpu 1 \
  --set-env-vars "GEMINI_API_KEY=${GEMINI_API_KEY}"
```

### Option B: Build container with Cloud Build & deploy

```bash
export PROJECT_ID="your-gcp-project-id"
export REGION="asia-south1"
export IMAGE="gcr.io/${PROJECT_ID}/vakeel-voice:latest"

gcloud builds submit --tag "$IMAGE" .

gcloud run deploy vakeel-voice \
  --image "$IMAGE" \
  --region "$REGION" \
  --platform managed \
  --allow-unauthenticated \
  --port 8080 \
  --memory 1Gi \
  --set-env-vars "GEMINI_API_KEY=${GEMINI_API_KEY}"
```

Verify health endpoint once deployed:

```bash
curl https://<your-cloud-run-service-url>/api/health
```
