# AutoPulse — n8n Backend

The automation layer behind the **Reputation & Feedback Intelligence Engine**. The
website stores and routes everything; n8n does the talking (email) and the thinking
(AI scoring). Nothing is ever sent to a customer automatically — the automation
collects feedback, scores it, routes it, and drafts replies; humans review and send.

## The full loop

```
 ┌──────────────┐  job marked complete   ┌─────────────────────────────┐
 │  Website     │ ──── webhook ─────────▶ │ n8n Workflow 1              │
 │  (Next.js)   │                        │ Feedback Request Email      │
 └──────┬───────┘                        │  → emails customer a link   │
        │                                │  → PATCH feedbackRequest-   │
        │                                │    Status='sent'            │
        │ customer submits               └─────────────────────────────┘
        │ via /feedback/{token}
        │ ──── webhook ─────────────────▶ ┌─────────────────────────────┐
        │                                │ n8n Workflow 2              │
        │                                │ AI Scoring & Alerts         │
        │◀─── POST /api/webhooks/ ───────│  → LLM scores sentiment,    │
        │        n8n/score               │    severity, confidence     │
        │  (app routes + creates alerts) │  → posts score to app       │
        │                                │  → manager alert email      │
        └───────────────────────────────▶│    (repeat / high severity) │
              everything visible on      │  → review nudge email       │
              the management dashboard   │    (low confidence)         │
                                         └─────────────────────────────┘
```

**Routing is done by the app** (`resolveRouteFromAiScore`), never by keywords:

| Condition | Route | What n8n does after posting the score |
|---|---|---|
| confidence < 65 | `needs_human_review` | emails the reviewer a nudge |
| severity ≥ 4, or reason = `botched_job`, or negative **with prior negatives** | `manager_alert` | emails the manager **immediately** |
| negative, first time, lower severity | `private_queue` | nothing (draft reply waits in the queue) |
| positive | `ready_to_post` | nothing (human copies it out later) |

## Files

| File | What it is |
|---|---|
| `autopulse-1-feedback-request.json` | Workflow 1 — sends the feedback request email when a job completes, marks the request sent, and logs it to the Google Sheet |
| `autopulse-2-ai-scoring-alerts.json` | Workflow 2 — scores incoming feedback with the **native OpenAI node**, posts the score to the app, upserts the result into the Google Sheet, sends manager alerts / review nudges (and logs alerts to the sheet) |
| **Google Sheet** — [AutoPulse – Reputation & Feedback Intelligence Engine](https://docs.google.com/spreadsheets/d/1Sb7aFm3TlmWrtqGn8DcFXnAoDXv9vnzkdpwBngSqDIM/edit) | The shared data layer the workflows read & write (see [Google Sheet](#google-sheet--tabs) below) |

All AI and Sheets work uses n8n's **built-in nodes** — `openAi` (Message a Model)
and `googleSheets` (Append / Append-or-Update) — no HTTP workarounds.

## Setup (30 minutes)

### 1. Import

n8n → **Workflows → Import from File** → pick each JSON. Open each workflow and
set every node's credentials (n8n strips credentials from exports, so this is
expected — see below).

### 2. Credentials

| Credential (n8n type) | Used by | Values |
|---|---|---|
| **SMTP** (`Send Email` nodes) | all 4 email nodes | Your SMTP host/port/user/password. Works with Gmail (App Password), Brevo, Mailgun, Resend, Amazon SES — anything that speaks SMTP |
| **OpenAI API** (`AI Sentiment Scoring (OpenAI)`) | Workflow 2 | Your `sk-...` API key. The node's model is `gpt-4o-mini` (change it in the node if you prefer another model your key can access) |
| **Google Sheets OAuth2 API** (3 `…to Sheet` nodes) | both workflows | Sign in with the Google account that owns/edits the spreadsheet above |

### 3. Config nodes

Each workflow has a **Config** node right after the triggers. Edit once:

| Field | Default | Set to |
|---|---|---|
| `appBaseUrl` | `http://localhost:3000` | Your website URL (also update the literal URL inside **Fetch Pending Jobs** / **Fetch Unscored Feedback** — or just Find & Replace `http://localhost:3000`) |
| `senderName` / `senderEmail` | AutoPulse Care Team / care@autopulse.ng | Your from: address (must be allowed by your SMTP provider) |
| `managerEmail` (WF2) | manager@autopulse.ng | Who gets the alerts |
| `reviewerEmail` (WF2) | reviews@autopulse.ng | Who reviews low-confidence items |
| `webhookSecret` (WF2) | *(blank)* | Must match `N8N_WEBHOOK_SECRET` on the website (recommended) |

The AI model lives on the **AI Sentiment Scoring (OpenAI)** node itself
(default `gpt-4o-mini`), and the spreadsheet is fixed on the three
**…to Sheet** nodes (default: the shared AutoPulse sheet linked above) — change
the Document ID there if you use your own copy.

### 4. Website `.env`

```env
PUBLIC_BASE_URL=https://your-website-url        # used in email links
N8N_WEBHOOK_SECRET=same-as-Config-webhookSecret # optional but recommended
N8N_JOB_COMPLETED_WEBHOOK_URL=https://YOUR-N8N/webhook/autopulse-job-completed
N8N_FEEDBACK_WEBHOOK_URL=https://YOUR-N8N/webhook/autopulse-feedback-received
```

Restart the website after changing `.env`. With these unset, the website behaves
exactly as before and the workflows' **poll fallbacks** (every 3 minutes) still
pick work up — the webhooks just make it instant.

> **n8n Cloud:** use the production webhook URLs shown in each Webhook node.
> **Self-hosted:** `http://localhost:5678/webhook/...` locally, or your public
> n8n URL. The app must be able to reach n8n (and vice-versa) over HTTP.

### 5. Activate

Toggle both workflows **Active**. Done — the loop is live.

## Smoke test (5 minutes)

1. Complete a job on the dashboard (Jobs → Complete Job) with a real email you control.
   → Within seconds: customer email arrives with the feedback link; job shows **Request sent**.
2. Open the link, submit: *"Great job, the car drives perfectly now!"*
   → Workflow 2 scores it → route `ready_to_post` on the dashboard. No email (as designed).
3. Complete another job, submit: *"You ruined my brake pads and wasted my whole day."*
   → Route `manager_alert` → manager email lands with the complaint + AI-drafted reply.
4. Submit for the **same customer** again (any mild complaint): *"Bit slow today."*
   → `manager_alert` with **Repeat complaint** trigger — escalated despite being mild.
5. Submit gibberish: *"asdf qwerty ????"*
   → `needs_human_review` → reviewer nudge email.

## The three demo cases (for the capstone video)

| Case | How to trigger | Expected behaviour |
|---|---|---|
| ✅ Positive | Submit a glowing message | `ready_to_post`, sits in the queue for a human to publish later |
| ⚠️ First-time negative | New customer, mild/complaining message | `private_queue` + AI draft reply waiting for review |
| 🔁 Repeat negative | Same customer (same phone), second complaint | `manager_alert` with `repeat_complaint` trigger + immediate manager email |

Screenshots for submission: each workflow's canvas (showing trigger → email →
AI → webhook), the manager alert email, and the dashboard queues/alerts.

## How the pieces talk (API contract)

| Direction | Endpoint | Payload |
|---|---|---|
| app → n8n (job done) | `N8N_JOB_COMPLETED_WEBHOOK_URL` | `{ event, job{id,plateNumber,serviceDone,feedbackToken}, customer{...}, branch{...}, feedbackUrl }` |
| app → n8n (feedback) | `N8N_FEEDBACK_WEBHOOK_URL` | `{ event, feedback{id,message}, job{...}, customer{...}, branch{...}, feedbackUrl }` |
| n8n → app (send request) | `PATCH /api/jobs/{id}` | `{ "feedbackRequestStatus": "sent" }`, header `x-demo-role: head_office` |
| n8n → app (AI score) | `POST /api/webhooks/n8n/score` | `{ feedbackId, sentimentScore, severity, confidence, reason, draftReply, aiNotes }`, header `x-webhook-secret` |
| n8n → app (poll) | `GET /api/jobs?jobStatus=completed&requestStatus=pending` · `GET /api/feedback?route=waiting_for_score` | header `x-demo-role: head_office` |

## Google Sheet — Tabs

The spreadsheet mirrors the website's data model, and the workflows keep two of
the tabs live:

| Tab | Rows | Written by | Purpose |
|---|---|---|---|
| **Branches** | 3 branches | — (seeded) | Ikeja / Lekki / Surulere + managers |
| **Customers** | 30 customers | — (seeded) | incl. `phoneNormalized` used for the repeat-complaint check |
| **Jobs** | 40 jobs | — (seeded/website) | full job lifecycle incl. `feedbackRequestStatus` + `feedbackToken` |
| **Feedback** | 30 scored items | **WF2 · Upsert Score to Sheet** | AI scores (`sentimentScore`, `severity`, `confidence`), `route`, triggers, draft replies — upserted by `id`, so re-runs never duplicate |
| **Alerts** | manager alerts | **WF2 · Log Alert to Sheet** | one row per manager-alert email sent (severity / botched / repeat) |
| **Feedback Requests** | request log | **WF1 · Log Request to Sheet** | one row per feedback-request email (token + URL + timestamp) |

Header rows are frozen and bold. The website remains the source of truth (its
database); the sheet is the shareable operations log + the data source you can
pivot for the capstone report.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `401` on Post Score to App | `webhookSecret` in Config ≠ `N8N_WEBHOOK_SECRET` on the website (or one side is blank) |
| Emails not arriving | Check the Send Email node credentials + that `senderEmail` is allowed by your SMTP provider; look at the execution log |
| AI node errors | Open the **AI Sentiment Scoring (OpenAI)** node and re-select the **OpenAI API** credential; confirm your key can use `gpt-4o-mini` |
| Sheet nodes fail | Re-select the **Google Sheets OAuth2** credential on the `…to Sheet` nodes, and confirm your account can edit the spreadsheet |
| Webhooks fire but poll misses | Normal — poll is a safety net every 3 min; nothing to fix |
| Customer has no email | The job stays `pending` on the dashboard — share the link manually (the dashboard shows the copy button) |
| Repeat complaint not escalating | The repeat check matches customers by **phone number** — use the same phone for the second job |
