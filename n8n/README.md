# AutoPulse n8n Workflows — Team's 4-Workflow Setup (adjusted)

The four workflows in this folder are the team's own builds, adjusted per group review.
They drive the full loop: feedback requests → AI scoring & routing → email-reply intake →
error alerts. The website is **AutoPulse** (this repo) and the backend sheet is
**Feedback_Engine_Sheet** (https://docs.google.com/spreadsheets/d/1c4VnhXhk3LWlP6aIF3rvIo0IGeDd1bgSTiJ-sHJ5058).

## The 4 workflows

1. **1_Send_Feedback_Requests.json** — triggers instantly when the website marks a job
   complete (webhook `autopulse-job-completed`), emails the customer a feedback link, and
   logs to Requests Log. The manual **"Catch Up Now (manual)"** button re-scans for any
   missed job (recovery only). Both paths share the same filtering: real email, completed
   job, and completed after `goLiveFrom` (Config) so demo/old jobs are never emailed.
2. **2_Score_and_Route_Feedback.json** — every minute: picks up new feedback, AI
   (Claude Haiku) scores sentiment/severity/confidence and drafts replies, posts scores to
   the website (private drafts for negative, auto-post for positive), then routes:
   manager alerts → Managers lookup → email + Alerts Log; **"Needs Review?"** emails a
   nudge for low-confidence cases instead of leaving them stuck.
3. **3_Email_Reply_Intake.json** — watches the customer-service inbox for replies to
   feedback emails and records them back to the website as feedback replies
   (channel `email`), logging to Email Replies Log.
4. **4_Error_Alerts.json** — if any of workflows 1–3 fail, emails a detailed alert to
   `alertEmail` (Config) and logs to Errors Log.

## Import & connect (once)

1. n8n → Workflows → **Import from File** → import all 4 JSONs.
2. Add credentials and attach them:
   - **Gmail** (the customer-service inbox) on every Gmail node in all 4 workflows.
   - **Anthropic API** ×3 on the LangChain nodes of workflow 2 (Scoring Chain LLM,
     Draft Reply Chain LLM, Auto-Fix Expression Model).
   - **Google Sheets** on every Google Sheets node (the Feedback_Engine_Sheet doc).
   - **Header Auth** on the "Score Feedback" HTTP node in workflow 2 — header name
     `x-webhook-secret`, value `dev-webhook-secret-change-me`.
3. Open workflows 1–3 → Settings → **Error Workflow: 4 Error Alerts** (save once after
   import; n8n sometimes re-assigns ids on import).
4. Workflow 1 → open "Receive Job Completed Webhook" → copy the production webhook URL
   and put it in the website env as `N8N_JOB_COMPLETED_WEBHOOK_URL` (required — without
   it, mark-complete cannot fire the email; the Catch Up button is the backup).
5. Keep **workflow 2 active** — it polls every minute (self-contained, no website cron
   needed).

## Config tab (Feedback_Engine_Sheet)

| key | value | purpose |
| --- | --- | --- |
| siteUrl | the deployed website URL | links in emails |
| testEmail | your inbox | where test emails go |
| testMode | TRUE / FALSE | TRUE = every email goes to testEmail (safe demo) |
| fallbackEmail | backup address | review nudges + alert fallback |
| goLiveFrom | UTC timestamp | only jobs completed after this are emailed |
| alertEmail | owner inbox | workflow 4 failure alerts |

## Demo support

- **Demo Script** tab has the sample customer messages, expected routes, and account
  credentials for the live demo; **run_test_jobs.py** (repo root) recreates the full
  positive / first-time-negative / repeat-negative job paths on the website before demos.
- Test all four workflows end-to-end with `test_loop.py` (repo root) before presenting.

## What the group review changed (in these files)

- Workflow 1 trigger: scheduled poll → website webhook (instant emails) + manual catch-up
  button; token carried on the job (no per-request API call).
- Workflow 2: "Needs Review?" emails a nudge for low-confidence feedback.
- Workflow 3: email replies are recorded on the website with channel `email`.
- Workflow 4: alert recipient moved to `alertEmail` in Config (no hard-coded address).
- All workflows: wired to the Error Alerts workflow; names/ids aligned to this folder.

*(The earlier standalone autopulse-1/2 builds are parked in `archive/`.)*
