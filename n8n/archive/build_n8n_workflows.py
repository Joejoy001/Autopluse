#!/usr/bin/env python3
"""Generates the two n8n workflow JSON files for the AutoPulse n8n backend.

Uses n8n's built-in nodes throughout:
  - n8n-nodes-base.openAi      — native AI sentiment/severity scoring (Message a Model)
  - n8n-nodes-base.googleSheets — native Google Sheets logging (Feedback Requests,
                                  Feedback upsert, Alerts)
  - webhook / scheduleTrigger / httpRequest / code / set / if / sendEmail / noOp
"""
import json

BASE = "http://localhost:3000"

# Google Sheet — "AutoPulse - Reputation & Feedback Intelligence Engine"
SHEET_ID = "1Sb7aFm3TlmWrtqGn8DcFXnAoDXv9vnzkdpwBngSqDIM"
NOW_LAGOS = "={{ $now.setZone('Africa/Lagos').toFormat('yyyy-LL-dd HH:mm') }}"

FR_COLS = ["feedbackToken", "jobId", "customerName", "customerEmail", "customerPhone",
           "branchName", "feedbackRequestStatus", "feedbackRequestSentAt",
           "hasSubmittedFeedback", "feedbackUrl"]
FB_COLS = ["id", "jobId", "branchId", "branchName", "customerId", "customerName",
           "customerPhone", "plateNumber", "serviceDone", "message", "sentimentScore",
           "severity", "confidence", "route", "status", "reason", "draftReply", "aiNotes",
           "alertTriggers", "priorNegativeCount", "alertId", "alertStatus", "channel",
           "isDemoCase", "submittedAt", "updatedAt"]
AL_COLS = ["id", "feedbackId", "branchId", "branchName", "customerName", "customerPhone",
           "plateNumber", "serviceDone", "message", "sentimentScore", "severity",
           "confidence", "triggers", "reason", "draftReply", "status", "resolutionNote",
           "resolvedAt", "resolvedBy", "priorComplaints", "feedbackStatus", "channel",
           "isDemoCase", "submittedAt", "createdAt"]


def sheet_schema(cols, match_col=None):
    return [
        {"id": c, "displayName": c, "required": False, "defaultMatch": c == match_col,
         "display": True, "type": "string", "canBeUsedToMatch": True}
        for c in cols
    ]

# ─────────────────────────────────────────────────────────────────────────────
# Workflow 1 — Feedback Request Email
# ─────────────────────────────────────────────────────────────────────────────

w1_normalize_webhook = r"""
const j = $json;
const job = j.job ?? j;
const customer = j.customer ?? {};
const branch = j.branch ?? {};
const name = customer.name ?? j.customerName ?? 'Customer';
return { json: {
  source: 'webhook',
  jobId: job.id ?? j.jobId,
  plateNumber: job.plateNumber ?? j.plateNumber ?? '',
  serviceDone: job.serviceDone ?? j.serviceDone ?? '',
  completedAt: job.completedAt ?? j.completedAt ?? null,
  feedbackToken: job.feedbackToken ?? j.feedbackToken ?? null,
  customerName: name,
  customerFirstName: customer.firstName ?? name.split(' ')[0],
  customerEmail: customer.email ?? j.customerEmail ?? null,
  customerPhone: customer.phone ?? j.customerPhone ?? '',
  branchName: branch.name ?? j.branchName ?? '',
  feedbackUrl: j.feedbackUrl ?? null,
}};
""".strip()

w1_normalize_polled = r"""
const j = $json;
const name = j.customerName ?? 'Customer';
return { json: {
  source: 'poll',
  jobId: j.id ?? j.jobId,
  plateNumber: j.plateNumber ?? '',
  serviceDone: j.serviceDone ?? '',
  completedAt: j.completedAt ?? null,
  feedbackToken: j.feedbackToken ?? null,
  customerName: name,
  customerFirstName: name.split(' ')[0],
  customerEmail: j.customerEmail ?? null,
  customerPhone: j.customerPhone ?? '',
  branchName: j.branchName ?? '',
  feedbackUrl: null,
}};
""".strip()

w1_compose_email = r"""
const j = $json;
const base = (j.appBaseUrl || 'http://localhost:3000').replace(/\/+$/, '');
const link = j.feedbackUrl || (base + '/feedback/' + j.feedbackToken);
const subject = 'How was your visit, ' + j.customerFirstName + '?';
const body = [
  '<!doctype html><html><body style="margin:0;padding:0;background:#f4f6f8;font-family:Arial,Helvetica,sans-serif;">',
  '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f8;padding:24px;">',
  '<tr><td align="center">',
  '<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;">',
  '<tr><td style="background:#111827;padding:20px 28px;">',
  '<span style="color:#f59e0b;font-size:20px;font-weight:bold;">&#9889; AutoPulse</span>',
  '<span style="color:#9ca3af;font-size:12px;margin-left:8px;">Car Care &middot; Ikeja &middot; Lekki &middot; Surulere</span>',
  '</td></tr>',
  '<tr><td style="padding:28px;">',
  '<h2 style="margin:0 0 12px;color:#111827;font-size:20px;">Hi ' + j.customerFirstName + ', how did we do?</h2>',
  '<p style="margin:0 0 14px;color:#374151;font-size:15px;line-height:1.6;">',
  'Thanks for trusting us with your <strong>' + (j.serviceDone || 'recent service') + '</strong>',
  (j.plateNumber ? ' (vehicle: <strong>' + j.plateNumber + '</strong>)' : ''),
  ' at our <strong>' + (j.branchName || 'AutoPulse') + '</strong> branch.</p>',
  '<p style="margin:0 0 22px;color:#374151;font-size:15px;line-height:1.6;">',
  'Could you spare 30 seconds to tell us how your visit went? Your feedback goes straight to the team that looked after your car.</p>',
  '<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#f59e0b;border-radius:8px;">',
  '<a href="' + link + '" style="display:inline-block;padding:13px 26px;color:#111827;font-size:15px;font-weight:bold;text-decoration:none;">Share my feedback &rarr;</a>',
  '</td></tr></table>',
  '<p style="margin:22px 0 0;color:#6b7280;font-size:12px;line-height:1.6;">',
  'The link is personal to this visit and takes less than a minute.<br>',
  'If the button does not work, copy and paste this link into your browser:<br>',
  '<span style="color:#2563eb;word-break:break-all;">' + link + '</span></p>',
  '</td></tr>',
  '<tr><td style="background:#f9fafb;padding:16px 28px;border-top:1px solid #e5e7eb;">',
  '<p style="margin:0;color:#9ca3af;font-size:11px;line-height:1.6;">',
  'You are receiving this because your vehicle was recently serviced at AutoPulse. ',
  'We never share your details. &mdash; AutoPulse Customer Care</p>',
  '</td></tr>',
  '</table></td></tr></table></body></html>'
].join('');
return { json: { ...j, feedbackLink: link, emailSubject: subject, emailBody: body } };
""".strip()

wf1 = {
    "name": "AutoPulse \u2013 1 \u00b7 Feedback Request Email",
    "nodes": [
        {
            "parameters": {"httpMethod": "POST", "path": "autopulse-job-completed",
                           "responseMode": "onReceived", "options": {}},
            "id": "w1n1", "name": "Job Completed Webhook",
            "type": "n8n-nodes-base.webhook", "typeVersion": 2,
            "position": [-1120, -160], "webhookId": "autopulse-job-completed",
        },
        {
            "parameters": {"rule": {"interval": [{"field": "minutes", "minutesInterval": 3}]}},
            "id": "w1n2", "name": "Poll Fallback (every 3 min)",
            "type": "n8n-nodes-base.scheduleTrigger", "typeVersion": 1.2,
            "position": [-1120, 140],
        },
        {
            "parameters": {
                "url": BASE + "/api/jobs",
                "sendQuery": True,
                "queryParameters": {"parameters": [
                    {"name": "jobStatus", "value": "completed"},
                    {"name": "requestStatus", "value": "pending"},
                    {"name": "limit", "value": "50"},
                ]},
                "sendHeaders": True,
                "headerParameters": {"parameters": [{"name": "x-demo-role", "value": "head_office"}]},
                "options": {},
            },
            "id": "w1n3", "name": "Fetch Pending Jobs",
            "type": "n8n-nodes-base.httpRequest", "typeVersion": 4.2,
            "position": [-880, 140],
        },
        {
            "parameters": {"mode": "runOnceForEachItem", "jsCode": w1_normalize_webhook},
            "id": "w1n4", "name": "Normalize Webhook Job",
            "type": "n8n-nodes-base.code", "typeVersion": 2,
            "position": [-880, -160],
        },
        {
            "parameters": {"mode": "runOnceForEachItem", "jsCode": w1_normalize_polled},
            "id": "w1n5", "name": "Normalize Polled Job",
            "type": "n8n-nodes-base.code", "typeVersion": 2,
            "position": [-640, 140],
        },
        {
            "parameters": {
                "assignments": {"assignments": [
                    {"id": "c1", "name": "appBaseUrl", "value": BASE, "type": "string"},
                    {"id": "c2", "name": "senderName", "value": "AutoPulse Care Team", "type": "string"},
                    {"id": "c3", "name": "senderEmail", "value": "care@autopulse.ng", "type": "string"},
                ]},
                "includeOtherFields": True,
                "options": {},
            },
            "id": "w1n6", "name": "Config",
            "type": "n8n-nodes-base.set", "typeVersion": 3.4,
            "position": [-400, -20],
        },
        {
            "parameters": {"mode": "runOnceForEachItem", "jsCode": w1_compose_email},
            "id": "w1n7", "name": "Compose Request Email",
            "type": "n8n-nodes-base.code", "typeVersion": 2,
            "position": [-160, -20],
        },
        {
            "parameters": {
                "conditions": {
                    "options": {"caseSensitive": True, "leftValue": "", "typeValidation": "loose", "version": 2},
                    "combinator": "and",
                    "conditions": [{"id": "if1c", "leftValue": "={{ $json.customerEmail }}",
                                    "rightValue": "", "operator": {"type": "string", "operation": "isNotEmpty"}}],
                },
                "options": {},
            },
            "id": "w1n8", "name": "Has Customer Email?",
            "type": "n8n-nodes-base.if", "typeVersion": 2.2,
            "position": [80, -20],
        },
        {
            "parameters": {
                "fromEmail": "={{ $json.senderName }} <{{ $json.senderEmail }}>",
                "toEmail": "={{ $json.customerEmail }}",
                "subject": "={{ $json.emailSubject }}",
                "emailFormat": "html",
                "html": "={{ $json.emailBody }}",
                "options": {},
            },
            "id": "w1n9", "name": "Send Feedback Request Email",
            "type": "n8n-nodes-base.sendEmail", "typeVersion": 2.1,
            "position": [320, -140],
        },
        {
            "parameters": {
                "method": "PATCH",
                "url": "={{ $('Config').item.json.appBaseUrl }}/api/jobs/{{ $('Config').item.json.jobId }}",
                "sendHeaders": True,
                "headerParameters": {"parameters": [{"name": "x-demo-role", "value": "head_office"}]},
                "sendBody": True,
                "specifyBody": "json",
                "jsonBody": "={{ JSON.stringify({ feedbackRequestStatus: 'sent' }) }}",
                "options": {},
            },
            "id": "w1n10", "name": "Mark Request Sent",
            "type": "n8n-nodes-base.httpRequest", "typeVersion": 4.2,
            "position": [560, -140],
        },
        {
            "parameters": {
                "operation": "append",
                "documentId": {"__rl": True, "value": SHEET_ID, "mode": "id"},
                "sheetName": {"__rl": True, "value": "Feedback Requests", "mode": "name"},
                "columns": {
                    "mappingMode": "defineBelow",
                    "value": {
                        "feedbackToken": "={{ $('Compose Request Email').item.json.feedbackToken }}",
                        "jobId": "={{ $('Compose Request Email').item.json.jobId }}",
                        "customerName": "={{ $('Compose Request Email').item.json.customerName }}",
                        "customerEmail": "={{ $('Compose Request Email').item.json.customerEmail }}",
                        "customerPhone": "={{ $('Compose Request Email').item.json.customerPhone }}",
                        "branchName": "={{ $('Compose Request Email').item.json.branchName }}",
                        "feedbackRequestStatus": "sent",
                        "feedbackRequestSentAt": NOW_LAGOS,
                        "hasSubmittedFeedback": "FALSE",
                        "feedbackUrl": "={{ $('Compose Request Email').item.json.feedbackLink }}",
                    },
                    "matchingColumns": [],
                    "schema": sheet_schema(FR_COLS),
                },
                "options": {},
            },
            "id": "w1n12", "name": "Log Request to Sheet (Feedback Requests)",
            "type": "n8n-nodes-base.googleSheets", "typeVersion": 4.5,
            "position": [800, -140],
        },
        {
            "parameters": {},
            "id": "w1n11", "name": "No Email On File (skip \u2013 share manually)",
            "type": "n8n-nodes-base.noOp", "typeVersion": 1,
            "position": [320, 120],
        },
    ],
    "connections": {
        "Job Completed Webhook": {"main": [[{"node": "Normalize Webhook Job", "type": "main", "index": 0}]]},
        "Poll Fallback (every 3 min)": {"main": [[{"node": "Fetch Pending Jobs", "type": "main", "index": 0}]]},
        "Fetch Pending Jobs": {"main": [[{"node": "Normalize Polled Job", "type": "main", "index": 0}]]},
        "Normalize Webhook Job": {"main": [[{"node": "Config", "type": "main", "index": 0}]]},
        "Normalize Polled Job": {"main": [[{"node": "Config", "type": "main", "index": 0}]]},
        "Config": {"main": [[{"node": "Compose Request Email", "type": "main", "index": 0}]]},
        "Compose Request Email": {"main": [[{"node": "Has Customer Email?", "type": "main", "index": 0}]]},
        "Has Customer Email?": {"main": [
            [{"node": "Send Feedback Request Email", "type": "main", "index": 0}],
            [{"node": "No Email On File (skip \u2013 share manually)", "type": "main", "index": 0}],
        ]},
        "Send Feedback Request Email": {"main": [[{"node": "Mark Request Sent", "type": "main", "index": 0}]]},
        "Mark Request Sent": {"main": [[{"node": "Log Request to Sheet (Feedback Requests)", "type": "main", "index": 0}]]},
    },
    "settings": {"executionOrder": "v1"},
    "pinData": {},
}

# ─────────────────────────────────────────────────────────────────────────────
# Workflow 2 — AI Scoring, Routing & Manager Alerts
# ─────────────────────────────────────────────────────────────────────────────

w2_normalize_webhook = r"""
const j = $json;
const fb = j.feedback ?? j;
const job = j.job ?? {};
const customer = j.customer ?? {};
const branch = j.branch ?? {};
const name = customer.name ?? j.customerName ?? 'Customer';
return { json: {
  source: 'webhook',
  feedbackId: fb.id ?? j.feedbackId,
  jobId: job.id ?? j.jobId ?? '',
  branchId: branch.id ?? j.branchId ?? '',
  customerId: customer.id ?? j.customerId ?? '',
  channel: fb.channel ?? j.channel ?? 'form',
  message: fb.message ?? j.message ?? '',
  customerName: name,
  customerFirstName: customer.firstName ?? name.split(' ')[0],
  customerEmail: customer.email ?? j.customerEmail ?? null,
  customerPhone: customer.phone ?? j.customerPhone ?? '',
  branchName: branch.name ?? j.branchName ?? '',
  plateNumber: job.plateNumber ?? j.plateNumber ?? '',
  serviceDone: job.serviceDone ?? j.serviceDone ?? '',
  jobCompletedAt: job.completedAt ?? j.jobCompletedAt ?? null,
  submittedAt: j.sentAt ?? j.submittedAt ?? null,
}};
""".strip()

w2_normalize_polled = r"""
const j = $json;
const name = j.customerName ?? 'Customer';
return { json: {
  source: 'poll',
  feedbackId: j.id ?? j.feedbackId,
  jobId: j.jobId ?? '',
  branchId: j.branchId ?? '',
  customerId: j.customerId ?? '',
  channel: j.channel ?? 'form',
  message: j.message ?? '',
  customerName: name,
  customerFirstName: name.split(' ')[0],
  customerEmail: j.customerEmail ?? null,
  customerPhone: j.customerPhone ?? '',
  branchName: j.branchName ?? '',
  plateNumber: j.plateNumber ?? '',
  serviceDone: j.serviceDone ?? '',
  jobCompletedAt: j.jobCompletedAt ?? null,
  submittedAt: j.submittedAt ?? null,
}};
""".strip()

w2_build_ai = r"""
const j = $json;
const system = [
  'You are the feedback-scoring engine for AutoPulse, a car-care and auto-repair chain in Lagos, Nigeria (branches: Ikeja, Lekki, Surulere).',
  '',
  'You receive one piece of customer feedback about a completed repair job. Read what the customer ACTUALLY wrote and score it. Never use keyword matching \u2014 a mild "it was fine, a bit slow" and a furious "you people ruined my car" must score very differently even though both are negative.',
  '',
  'Return ONLY a JSON object with exactly these fields:',
  '{',
  '  "sentimentScore": <integer -100..100>,',
  '  "severity": <integer 1..5>,',
  '  "confidence": <integer 0..100>,',
  '  "reason": <"delay" | "botched_job" | "staff_attitude" | "price" | "customer_service" | null>,',
  '  "draftReply": <string | null>,',
  '  "aiNotes": <string | null>',
  '}',
  '',
  'Field meanings:',
  '- sentimentScore: how positive or negative the actual words are. -100 = furious, 0 = neutral or mixed, +100 = delighted.',
  '- severity: how serious the problem is. 1 = trivial nit, 3 = real inconvenience, 5 = dangerous or botched work.',
  '- confidence: how confidently this message can be understood and scored. If the text is ambiguous, garbled, or not really feedback, set this BELOW 65 so a human reviews it.',
  '- reason: the main complaint theme. Use null when the feedback is positive or has no complaint.',
  '',
  'draftReply rules (negative feedback only \u2014 always null when sentimentScore >= 0):',
  '- Empathetic and professional, addressed to that specific customer.',
  '- References what they ACTUALLY complained about \u2014 the specifics of their message, not just their name.',
  '- A brief apology plus a concrete offer to make it right (a call-back, re-inspection, or rework at the branch).',
  '- Never blame the customer, never make excuses, never promise refunds or discounts.',
  '- 60\u2013140 words, signed exactly: AutoPulse Customer Care',
  '- This is only a DRAFT for a human teammate to review and send manually \u2014 it is never sent automatically.',
  '',
  'aiNotes rules: 1\u20132 sentences for the internal team: what stood out and the suggested next step (mention severity drivers, safety risk, or repeat frustration).',
].join('\n');

const user = JSON.stringify({
  customerName: j.customerName,
  branch: j.branchName,
  vehiclePlate: j.plateNumber,
  serviceDone: j.serviceDone,
  jobCompletedAt: j.jobCompletedAt,
  feedbackSubmittedAt: j.submittedAt,
  feedbackMessage: j.message,
});

return { json: { ...j, aiSystemPrompt: system, aiUserPrompt: user } };
""".strip()

w2_parse_ai = r"""
const ctx = $('Build AI Request').item.json;
let raw = {};
try {
  // Native OpenAI node (Message a Model) returns the reply in message.content.
  const content = ($json.message && $json.message.content)
    || ($json.choices && $json.choices[0] && $json.choices[0].message && $json.choices[0].message.content)
    || '{}';
  raw = JSON.parse(content);
} catch (e) {
  raw = {};
}
function clampInt(v, min, max, dflt) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return dflt;
  return Math.max(min, Math.min(max, n));
}
const sentimentScore = clampInt(raw.sentimentScore, -100, 100, 0);
const severity = clampInt(raw.severity, 1, 5, 3);
// A parse failure yields confidence 0 -> the app routes it to needs_human_review.
const confidence = clampInt(raw.confidence, 0, 100, 0);
const REASONS = ['delay', 'botched_job', 'staff_attitude', 'price', 'customer_service'];
const reason = REASONS.indexOf(raw.reason) >= 0 ? raw.reason : null;
let draftReply = (typeof raw.draftReply === 'string' && raw.draftReply.trim()) ? raw.draftReply.trim().slice(0, 4000) : null;
if (sentimentScore >= 0) draftReply = null;
const aiNotes = (typeof raw.aiNotes === 'string' && raw.aiNotes.trim()) ? raw.aiNotes.trim().slice(0, 2000) : null;

return { json: {
  feedbackId: ctx.feedbackId,
  jobId: ctx.jobId,
  branchId: ctx.branchId,
  customerId: ctx.customerId,
  channel: ctx.channel,
  submittedAt: ctx.submittedAt,
  message: ctx.message,
  sentimentScore, severity, confidence, reason, draftReply, aiNotes,
  customerName: ctx.customerName,
  customerFirstName: ctx.customerFirstName,
  customerEmail: ctx.customerEmail,
  customerPhone: ctx.customerPhone,
  branchName: ctx.branchName,
  plateNumber: ctx.plateNumber,
  serviceDone: ctx.serviceDone,
  appBaseUrl: ctx.appBaseUrl,
  webhookSecret: ctx.webhookSecret,
  managerEmail: ctx.managerEmail,
  reviewerEmail: ctx.reviewerEmail,
  senderName: ctx.senderName,
  senderEmail: ctx.senderEmail,
}};
""".strip()

w2_merge = r"""
const ctx = $('Parse AI Score').item.json;
const resp = $json;
return { json: {
  ...ctx,
  route: resp.route ?? null,
  triggers: resp.triggers ?? [],
  scoreApplied: resp.ok === true,
}};
""".strip()

w2_compose_alert = r"""
const j = $json;
const LABELS = {
  high_severity: 'High severity',
  botched_job: 'Botched job',
  repeat_complaint: 'Repeat complaint \u2014 this customer has complained before',
};
const triggerText = (j.triggers || []).map(function (t) { return LABELS[t] || t; }).join(' \u00b7 ') || 'n/a';
const reasonText = j.reason ? String(j.reason).replace(/_/g, ' ') : 'not categorized';
const base = (j.appBaseUrl || '').replace(/\/+$/, '');
const dashboardLink = base + '/alerts';
const sentimentText = (j.sentimentScore > 0 ? '+' : '') + j.sentimentScore;
const subject = '[AutoPulse ALERT] ' + (j.branchName || 'Branch') + ' \u2014 ' + triggerText;
const rows = [
  ['Branch', j.branchName || ''],
  ['Customer', j.customerName + (j.customerPhone ? ' \u00b7 ' + j.customerPhone : '')],
  ['Vehicle / service', (j.plateNumber || 'n/a') + ' \u00b7 ' + (j.serviceDone || '')],
  ['Sentiment / severity', sentimentText + ' / ' + j.severity + ' (confidence ' + j.confidence + '%)'],
  ['Reason', reasonText],
  ['Alert triggers', triggerText],
];
let body = [
  '<!doctype html><html><body style="margin:0;padding:0;background:#f4f6f8;font-family:Arial,Helvetica,sans-serif;">',
  '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f8;padding:24px;">',
  '<tr><td align="center">',
  '<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;">',
  '<tr><td style="background:#991b1b;padding:18px 26px;">',
  '<span style="color:#ffffff;font-size:16px;font-bold:bold;font-weight:bold;">&#9888; Manager alert \u2014 action needed</span>',
  '</td></tr>',
  '<tr><td style="padding:26px;">',
  '<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;">',
].join('');
for (const r of rows) {
  body += '<tr><td style="padding:6px 0;color:#6b7280;font-size:12px;width:150px;vertical-align:top;">' + r[0] + '</td>' +
          '<td style="padding:6px 0;color:#111827;font-size:14px;font-weight:bold;">' + r[1] + '</td></tr>';
}
body += [
  '</table>',
  '<div style="background:#fef2f2;border-left:4px solid #dc2626;border-radius:0 8px 8px 0;padding:12px 14px;margin:18px 0;">',
  '<div style="color:#991b1b;font-size:11px;font-weight:bold;text-transform:uppercase;margin-bottom:6px;">What the customer said</div>',
  '<div style="color:#374151;font-size:14px;line-height:1.6;">&ldquo;' + String(j.message || '').replace(/</g, '&lt;') + '&rdquo;</div>',
  '</div>',
].join('');
if (j.draftReply) {
  body += [
    '<div style="background:#f0f9ff;border-left:4px solid #2563eb;border-radius:0 8px 8px 0;padding:12px 14px;margin:0 0 18px;">',
    '<div style="color:#1e40af;font-size:11px;font-weight:bold;text-transform:uppercase;margin-bottom:6px;">AI-drafted reply (review before sending \u2014 never sent automatically)</div>',
    '<div style="color:#374151;font-size:13px;line-height:1.6;white-space:pre-wrap;">' + String(j.draftReply).replace(/</g, '&lt;') + '</div>',
    '</div>',
  ].join('');
}
if (j.aiNotes) {
  body += '<p style="margin:0 0 16px;color:#6b7280;font-size:12px;line-height:1.6;"><strong>AI notes:</strong> ' + String(j.aiNotes).replace(/</g, '&lt;') + '</p>';
}
body += [
  '<a href="' + dashboardLink + '" style="display:inline-block;background:#111827;color:#ffffff;padding:12px 22px;border-radius:8px;font-size:14px;font-weight:bold;text-decoration:none;">Open on the dashboard &rarr;</a>',
  '</td></tr>',
  '<tr><td style="background:#f9fafb;padding:14px 26px;border-top:1px solid #e5e7eb;">',
  '<p style="margin:0;color:#9ca3af;font-size:11px;">Sent automatically by the AutoPulse n8n workflow \u00b7 Nothing is sent to the customer without a human.</p>',
  '</td></tr></table></td></tr></table></body></html>',
].join('');
return { json: { ...j, emailSubject: subject, emailBody: body } };
""".strip()

w2_compose_review = r"""
const j = $json;
const base = (j.appBaseUrl || '').replace(/\/+$/, '');
const subject = '[AutoPulse] Feedback needs a human look \u2014 ' + (j.branchName || 'branch');
const body = [
  '<!doctype html><html><body style="margin:0;padding:0;background:#f4f6f8;font-family:Arial,Helvetica,sans-serif;">',
  '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f8;padding:24px;">',
  '<tr><td align="center">',
  '<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;">',
  '<tr><td style="background:#92400e;padding:18px 26px;">',
  '<span style="color:#ffffff;font-size:15px;font-weight:bold;">&#128269; Feedback needs a human look</span>',
  '</td></tr>',
  '<tr><td style="padding:26px;">',
  '<p style="margin:0 0 14px;color:#374151;font-size:14px;line-height:1.6;">',
  'The AI could not confidently score this feedback (confidence ' + j.confidence + '%), so it was flagged for human review instead of being routed automatically.</p>',
  '<div style="background:#fffbeb;border-left:4px solid #f59e0b;border-radius:0 8px 8px 0;padding:12px 14px;margin:0 0 18px;">',
  '<div style="color:#92400e;font-size:11px;font-weight:bold;text-transform:uppercase;margin-bottom:6px;">Customer message</div>',
  '<div style="color:#374151;font-size:14px;line-height:1.6;">&ldquo;' + String(j.message || '').replace(/</g, '&lt;') + '&rdquo;</div>',
  '</div>',
  '<a href="' + base + '/review" style="display:inline-block;background:#111827;color:#ffffff;padding:12px 22px;border-radius:8px;font-size:14px;font-weight:bold;text-decoration:none;">Review it now &rarr;</a>',
  '</td></tr></table></td></tr></table></body></html>',
].join('');
return { json: { ...j, emailSubject: subject, emailBody: body } };
""".strip()

wf2 = {
    "name": "AutoPulse \u2013 2 \u00b7 AI Scoring, Routing & Manager Alerts",
    "nodes": [
        {
            "parameters": {"httpMethod": "POST", "path": "autopulse-feedback-received",
                           "responseMode": "onReceived", "options": {}},
            "id": "w2n1", "name": "Feedback Received Webhook",
            "type": "n8n-nodes-base.webhook", "typeVersion": 2,
            "position": [-1300, -160], "webhookId": "autopulse-feedback-received",
        },
        {
            "parameters": {"rule": {"interval": [{"field": "minutes", "minutesInterval": 3}]}},
            "id": "w2n2", "name": "Poll Fallback (every 3 min)",
            "type": "n8n-nodes-base.scheduleTrigger", "typeVersion": 1.2,
            "position": [-1300, 140],
        },
        {
            "parameters": {
                "url": BASE + "/api/feedback",
                "sendQuery": True,
                "queryParameters": {"parameters": [
                    {"name": "route", "value": "waiting_for_score"},
                    {"name": "limit", "value": "20"},
                ]},
                "sendHeaders": True,
                "headerParameters": {"parameters": [{"name": "x-demo-role", "value": "head_office"}]},
                "options": {},
            },
            "id": "w2n3", "name": "Fetch Unscored Feedback",
            "type": "n8n-nodes-base.httpRequest", "typeVersion": 4.2,
            "position": [-1060, 140],
        },
        {
            "parameters": {"mode": "runOnceForEachItem", "jsCode": w2_normalize_webhook},
            "id": "w2n4", "name": "Normalize Webhook Feedback",
            "type": "n8n-nodes-base.code", "typeVersion": 2,
            "position": [-1060, -160],
        },
        {
            "parameters": {"mode": "runOnceForEachItem", "jsCode": w2_normalize_polled},
            "id": "w2n5", "name": "Normalize Polled Feedback",
            "type": "n8n-nodes-base.code", "typeVersion": 2,
            "position": [-820, 140],
        },
        {
            "parameters": {
                "assignments": {"assignments": [
                    {"id": "d1", "name": "appBaseUrl", "value": BASE, "type": "string"},
                    {"id": "d4", "name": "managerEmail", "value": "manager@autopulse.ng", "type": "string"},
                    {"id": "d5", "name": "reviewerEmail", "value": "reviews@autopulse.ng", "type": "string"},
                    {"id": "d6", "name": "senderName", "value": "AutoPulse Reputation Engine", "type": "string"},
                    {"id": "d7", "name": "senderEmail", "value": "care@autopulse.ng", "type": "string"},
                    {"id": "d8", "name": "webhookSecret", "value": "", "type": "string"},
                ]},
                "includeOtherFields": True,
                "options": {},
            },
            "id": "w2n6", "name": "Config",
            "type": "n8n-nodes-base.set", "typeVersion": 3.4,
            "position": [-580, -20],
        },
        {
            "parameters": {"mode": "runOnceForEachItem", "jsCode": w2_build_ai},
            "id": "w2n7", "name": "Build AI Request",
            "type": "n8n-nodes-base.code", "typeVersion": 2,
            "position": [-340, -20],
        },
        {
            "parameters": {
                "resource": "text",
                "operation": "message",
                "modelId": {"__rl": True, "value": "gpt-4o-mini", "mode": "id"},
                "messages": {
                    "values": [
                        {"role": "system", "content": "={{ $json.aiSystemPrompt }}"},
                        {"role": "user", "content": "={{ $json.aiUserPrompt }}"},
                    ],
                },
                "options": {},
            },
            "id": "w2n8", "name": "AI Sentiment Scoring (OpenAI)",
            "type": "n8n-nodes-base.openAi", "typeVersion": 1.8,
            "position": [-100, -20],
        },
        {
            "parameters": {"mode": "runOnceForEachItem", "jsCode": w2_parse_ai},
            "id": "w2n9", "name": "Parse AI Score",
            "type": "n8n-nodes-base.code", "typeVersion": 2,
            "position": [140, -20],
        },
        {
            "parameters": {
                "method": "POST",
                "url": "={{ $json.appBaseUrl }}/api/webhooks/n8n/score",
                "sendHeaders": True,
                "headerParameters": {"parameters": [{"name": "x-webhook-secret", "value": "={{ $json.webhookSecret }}"}]},
                "sendBody": True,
                "specifyBody": "json",
                "jsonBody": "={{ JSON.stringify({ feedbackId: $json.feedbackId, sentimentScore: $json.sentimentScore, severity: $json.severity, confidence: $json.confidence, reason: $json.reason, draftReply: $json.draftReply, aiNotes: $json.aiNotes }) }}",
                "options": {},
            },
            "id": "w2n10", "name": "Post Score to App",
            "type": "n8n-nodes-base.httpRequest", "typeVersion": 4.2,
            "position": [380, -20],
        },
        {
            "parameters": {"mode": "runOnceForEachItem", "jsCode": w2_merge},
            "id": "w2n11", "name": "Merge Route Result",
            "type": "n8n-nodes-base.code", "typeVersion": 2,
            "position": [620, -20],
        },
        {
            "parameters": {
                "conditions": {
                    "options": {"caseSensitive": True, "leftValue": "", "typeValidation": "loose", "version": 2},
                    "combinator": "and",
                    "conditions": [{"id": "if2c", "leftValue": "={{ $json.route }}",
                                    "rightValue": "manager_alert", "operator": {"type": "string", "operation": "equals"}}],
                },
                "options": {},
            },
            "id": "w2n12", "name": "Manager Alert?",
            "type": "n8n-nodes-base.if", "typeVersion": 2.2,
            "position": [860, -20],
        },
        {
            "parameters": {"mode": "runOnceForEachItem", "jsCode": w2_compose_alert},
            "id": "w2n13", "name": "Compose Manager Alert Email",
            "type": "n8n-nodes-base.code", "typeVersion": 2,
            "position": [1100, -140],
        },
        {
            "parameters": {
                "fromEmail": "={{ $json.senderName }} <{{ $json.senderEmail }}>",
                "toEmail": "={{ $json.managerEmail }}",
                "subject": "={{ $json.emailSubject }}",
                "emailFormat": "html",
                "html": "={{ $json.emailBody }}",
                "options": {},
            },
            "id": "w2n14", "name": "Send Manager Alert Email",
            "type": "n8n-nodes-base.sendEmail", "typeVersion": 2.1,
            "position": [1340, -140],
        },
        {
            "parameters": {
                "conditions": {
                    "options": {"caseSensitive": True, "leftValue": "", "typeValidation": "loose", "version": 2},
                    "combinator": "and",
                    "conditions": [{"id": "if3c", "leftValue": "={{ $json.route }}",
                                    "rightValue": "needs_human_review", "operator": {"type": "string", "operation": "equals"}}],
                },
                "options": {},
            },
            "id": "w2n15", "name": "Needs Human Review?",
            "type": "n8n-nodes-base.if", "typeVersion": 2.2,
            "position": [860, 180],
        },
        {
            "parameters": {"mode": "runOnceForEachItem", "jsCode": w2_compose_review},
            "id": "w2n16", "name": "Compose Review Nudge Email",
            "type": "n8n-nodes-base.code", "typeVersion": 2,
            "position": [1100, 120],
        },
        {
            "parameters": {
                "fromEmail": "={{ $json.senderName }} <{{ $json.senderEmail }}>",
                "toEmail": "={{ $json.reviewerEmail }}",
                "subject": "={{ $json.emailSubject }}",
                "emailFormat": "html",
                "html": "={{ $json.emailBody }}",
                "options": {},
            },
            "id": "w2n17", "name": "Send Review Nudge Email",
            "type": "n8n-nodes-base.sendEmail", "typeVersion": 2.1,
            "position": [1340, 120],
        },
        {
            "parameters": {
                "operation": "appendOrUpdate",
                "documentId": {"__rl": True, "value": SHEET_ID, "mode": "id"},
                "sheetName": {"__rl": True, "value": "Feedback", "mode": "name"},
                "columns": {
                    "mappingMode": "defineBelow",
                    "value": {
                        "id": "={{ $json.feedbackId }}",
                        "jobId": "={{ $json.jobId }}",
                        "branchId": "={{ $json.branchId }}",
                        "branchName": "={{ $json.branchName }}",
                        "customerId": "={{ $json.customerId }}",
                        "customerName": "={{ $json.customerName }}",
                        "customerPhone": "={{ $json.customerPhone }}",
                        "plateNumber": "={{ $json.plateNumber }}",
                        "serviceDone": "={{ $json.serviceDone }}",
                        "message": "={{ $json.message }}",
                        "sentimentScore": "={{ $json.sentimentScore }}",
                        "severity": "={{ $json.severity }}",
                        "confidence": "={{ $json.confidence }}",
                        "route": "={{ $json.route }}",
                        "reason": "={{ $json.reason }}",
                        "draftReply": "={{ $json.draftReply }}",
                        "aiNotes": "={{ $json.aiNotes }}",
                        "alertTriggers": "={{ ($json.triggers || []).join(',') }}",
                        "channel": "={{ $json.channel }}",
                        "submittedAt": "={{ $json.submittedAt }}",
                    },
                    "matchingColumns": ["id"],
                    "schema": sheet_schema(FB_COLS, match_col="id"),
                },
                "options": {},
            },
            "id": "w2n18", "name": "Upsert Score to Sheet (Feedback)",
            "type": "n8n-nodes-base.googleSheets", "typeVersion": 4.5,
            "position": [740, -20],
        },
        {
            "parameters": {
                "operation": "append",
                "documentId": {"__rl": True, "value": SHEET_ID, "mode": "id"},
                "sheetName": {"__rl": True, "value": "Alerts", "mode": "name"},
                "columns": {
                    "mappingMode": "defineBelow",
                    "value": {
                        "feedbackId": "={{ $json.feedbackId }}",
                        "branchId": "={{ $json.branchId }}",
                        "branchName": "={{ $json.branchName }}",
                        "customerName": "={{ $json.customerName }}",
                        "customerPhone": "={{ $json.customerPhone }}",
                        "plateNumber": "={{ $json.plateNumber }}",
                        "serviceDone": "={{ $json.serviceDone }}",
                        "message": "={{ $json.message }}",
                        "sentimentScore": "={{ $json.sentimentScore }}",
                        "severity": "={{ $json.severity }}",
                        "confidence": "={{ $json.confidence }}",
                        "triggers": "={{ ($json.triggers || []).join(',') }}",
                        "reason": "={{ $json.reason }}",
                        "draftReply": "={{ $json.draftReply }}",
                        "status": "open",
                        "channel": "={{ $json.channel }}",
                        "submittedAt": "={{ $json.submittedAt }}",
                        "createdAt": NOW_LAGOS,
                    },
                    "matchingColumns": [],
                    "schema": sheet_schema(AL_COLS),
                },
                "options": {},
            },
            "id": "w2n19", "name": "Log Alert to Sheet (Alerts)",
            "type": "n8n-nodes-base.googleSheets", "typeVersion": 4.5,
            "position": [1580, -140],
        },
    ],
    "connections": {
        "Feedback Received Webhook": {"main": [[{"node": "Normalize Webhook Feedback", "type": "main", "index": 0}]]},
        "Poll Fallback (every 3 min)": {"main": [[{"node": "Fetch Unscored Feedback", "type": "main", "index": 0}]]},
        "Fetch Unscored Feedback": {"main": [[{"node": "Normalize Polled Feedback", "type": "main", "index": 0}]]},
        "Normalize Webhook Feedback": {"main": [[{"node": "Config", "type": "main", "index": 0}]]},
        "Normalize Polled Feedback": {"main": [[{"node": "Config", "type": "main", "index": 0}]]},
        "Config": {"main": [[{"node": "Build AI Request", "type": "main", "index": 0}]]},
        "Build AI Request": {"main": [[{"node": "AI Sentiment Scoring (OpenAI)", "type": "main", "index": 0}]]},
        "AI Sentiment Scoring (OpenAI)": {"main": [[{"node": "Parse AI Score", "type": "main", "index": 0}]]},
        "Parse AI Score": {"main": [[{"node": "Post Score to App", "type": "main", "index": 0}]]},
        "Post Score to App": {"main": [[{"node": "Merge Route Result", "type": "main", "index": 0}]]},
        "Merge Route Result": {"main": [[{"node": "Upsert Score to Sheet (Feedback)", "type": "main", "index": 0}]]},
        "Upsert Score to Sheet (Feedback)": {"main": [[{"node": "Manager Alert?", "type": "main", "index": 0}]]},
        "Manager Alert?": {"main": [
            [{"node": "Compose Manager Alert Email", "type": "main", "index": 0}],
            [{"node": "Needs Human Review?", "type": "main", "index": 0}],
        ]},
        "Compose Manager Alert Email": {"main": [[{"node": "Send Manager Alert Email", "type": "main", "index": 0}]]},
        "Send Manager Alert Email": {"main": [[{"node": "Log Alert to Sheet (Alerts)", "type": "main", "index": 0}]]},
        "Needs Human Review?": {"main": [
            [{"node": "Compose Review Nudge Email", "type": "main", "index": 0}],
            [],
        ]},
        "Compose Review Nudge Email": {"main": [[{"node": "Send Review Nudge Email", "type": "main", "index": 0}]]},
    },
    "settings": {"executionOrder": "v1"},
    "pinData": {},
}

import os
os.makedirs("/home/user/Autopluse/n8n", exist_ok=True)
for wf, path in [
    (wf1, "/home/user/Autopluse/n8n/autopulse-1-feedback-request.json"),
    (wf2, "/home/user/Autopluse/n8n/autopulse-2-ai-scoring-alerts.json"),
]:
    with open(path, "w") as f:
        json.dump(wf, f, indent=2, ensure_ascii=False)
    print("wrote", path, "-", len(wf["nodes"]), "nodes")
