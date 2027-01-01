import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';
import {
  computeLureHash,
  getExistingLure,
  recordTriageSighting,
  scrubLureText,
  updateAnalystFeedback,
} from './triageStore.js';

const REGION = process.env.BEDROCK_REGION || process.env.AWS_REGION || 'eu-west-1';
const MODEL_ID = process.env.BEDROCK_MODEL_ID || process.env.MODEL_ID || 'eu.amazon.nova-micro-v1:0';
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || '*';
const MAX_INPUT_CHARS = 1200;

const client = new BedrockRuntimeClient({ region: REGION });

const TYPOLOGY_CATALOG = [
  'REG-01:Cross-Border Investment/Mule',
  'REG-02:Authority Vishing/Remote-Access',
  'REG-03:Bank Safe-Account Smishing',
  'REG-04:Courier/Customs Shortlink',
  'REG-05:Tax Refund/eFiling Impersonation',
  'REG-06:Prepaid Electricity/Municipal Disconnect',
  'REG-07:WhatsApp Task/Advance-Fee Job',
  'REG-08:BEC Invoice Bank-Detail Swap',
  'REG-09:SIM-Swap/Carrier OTP Takeover',
  'REG-10:Fake E-Wallet/Pix Reversal',
  'GLB-01:AI Voice-Clone Emergency',
  'GLB-02:Deepfake Investment Endorsement',
  'GLB-03:Deepfake Executive Video BEC',
  'GLB-04:Deepfake Remote Interview Lure',
].join('|');

const PLAYBOOK_OPTIONS = [
  { id: "REG-01", label: "REG-01 · Cross-Border Investment/Mule" },
  { id: "REG-02", label: "REG-02 · Authority Vishing/Remote-Access" },
  { id: "REG-03", label: "REG-03 · Bank Safe-Account Smishing" },
  { id: "REG-04", label: "REG-04 · Courier/Customs Shortlink" },
  { id: "REG-05", label: "REG-05 · Tax Refund/eFiling Impersonation" },
  { id: "REG-06", label: "REG-06 · Prepaid Electricity/Municipal Disconnect" },
  { id: "REG-07", label: "REG-07 · WhatsApp Task/Advance-Fee Job" },
  { id: "REG-08", label: "REG-08 · BEC Invoice Bank-Detail Swap" },
  { id: "REG-09", label: "REG-09 · SIM-Swap/Carrier OTP Takeover" },
  { id: "REG-10", label: "REG-10 · Fake E-Wallet/Pix Reversal" },
  { id: "GLB-01", label: "GLB-01 · AI Voice-Clone Emergency" },
  { id: "GLB-02", label: "GLB-02 · Deepfake Investment Endorsement" },
  { id: "GLB-03", label: "GLB-03 · Deepfake Executive Video BEC" },
  { id: "GLB-04", label: "GLB-04 · Deepfake Remote Interview Lure" },
];

const SYSTEM_PROMPT = `Scam triage analyst. Match scrubbed message to catalog: ${TYPOLOGY_CATALOG}.
Return ONLY valid JSON (defang URLs as hxxps:// and [.]):
{"matchedCode":"REG-04","matchedTitle":"...","confidence":0.9,"severity":"critical|high|medium","riskScore":0-100,"detectedLanguage":"...","englishTranslation":"...","tactics":["..."],"summary":"1 sentence","defenseAction":"1 concrete step"}`;

function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
    },
    body: JSON.stringify(body),
  };
}

function isThrottlingError(err) {
  const status = err?.$metadata?.httpStatusCode;
  const name = String(err?.name || '');
  const msg = String(err?.message || '').toLowerCase();
  return (
    status === 429 ||
    name === 'ThrottlingException' ||
    name === 'TooManyRequestsException' ||
    msg.includes('too many tokens per day') ||
    msg.includes('throttling')
  );
}

function mapConfidenceTier(confidence) {
  const n = Number(confidence);
  if (Number.isNaN(n)) return 'medium';
  if (n >= 0.8) return 'high';
  if (n >= 0.5) return 'medium';
  return 'low';
}

function buildFallbackVerdict(scrubbedText) {
  const lower = scrubbedText.toLowerCase();
  const isCourier = /courier|customs|parcel|dhl|post|hxxp/.test(lower);
  const isBank = /bank|eft|otp|pin|account|safe/.test(lower);
  return {
    matchedCode: isBank ? 'REG-03' : 'REG-04',
    matchedTitle: isBank
      ? 'Bank Safe-Account Smishing'
      : isCourier
        ? 'Courier/Customs Shortlink'
        : 'Authority Vishing/Remote-Access',
    confidence: 0.55,
    severity: 'high',
    riskScore: 72,
    detectedLanguage: 'en',
    englishTranslation: scrubbedText.slice(0, 240),
    tactics: ['urgency', 'defanged-link-or-callback'],
    summary: 'Quota-throttled fallback verdict generated from deterministic lure heuristics.',
    defenseAction: 'Do not click links or share OTPs; verify via an official out-of-band channel.',
  };
}

async function safeRecordSighting(params) {
  try {
    return await recordTriageSighting(params);
  } catch (err) {
    console.error('DynamoDB sighting write failed:', err);
    return {
      lureHash: computeLureHash(params.rawText),
      deduplicated: false,
      sightingCount: 1,
    };
  }
}

export const handler = async (event) => {
  const method = event?.requestContext?.http?.method || event?.httpMethod;
  if (method === 'OPTIONS') {
    return jsonResponse(204, {});
  }

  try {
    const payload = event?.body
      ? (typeof event.body === 'string' ? JSON.parse(event.body) : event.body)
      : (event || {});

    // 1. Analyst feedback route
    if (payload?.action === 'feedback') {
      const lureHash = String(payload.lure_hash || '').trim();
      if (!lureHash) {
        return jsonResponse(400, { error: 'Missing required "lure_hash" field.' });
      }
      try {
        const record = await updateAnalystFeedback({
          lureHash,
          status: payload.status,
          overridePlaybookId: payload.override_playbook_id,
          notes: payload.notes,
        });
        return jsonResponse(200, { ok: true, record });
      } catch (err) {
        const statusCode =
          err?.name === 'ConditionalCheckFailedException'
            ? 404
            : String(err?.message || '').startsWith('Invalid analyst status')
              ? 400
              : 500;
        return jsonResponse(statusCode, {
          ok: false,
          error: err?.message || 'Failed to update analyst feedback.',
          code: err?.name || err?.Code || 'Error',
        });
      }
    }

    // 2. Standard lure triage route
    const rawText = String(payload.text || '').trim();
    if (!rawText) {
      return jsonResponse(400, { error: 'Missing required "text" field.' });
    }

    const boundedText = rawText.slice(0, MAX_INPUT_CHARS);
    const scrubbedText = scrubLureText(boundedText);
    const lureHash = computeLureHash(scrubbedText);

    // Optional cache hit before spending Bedrock tokens
    let cachedItem = null;
    try {
      const existing = await getExistingLure(lureHash);
      cachedItem = existing.item;
    } catch (err) {
      console.error('DynamoDB lookup failed:', err);
    }

    try {
      const command = new ConverseCommand({
        modelId: MODEL_ID,
        system: [{ text: SYSTEM_PROMPT }],
        messages: [
          {
            role: 'user',
            content: [{ text: scrubbedText }],
          },
        ],
        inferenceConfig: {
          maxTokens: 320,
          temperature: 0.1,
        },
      });

      const response = await client.send(command);
      const modelText =
        response.output?.message?.content
          ?.map((part) => part?.text || '')
          .join('\n')
          .trim() || '';

      const stripped = modelText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/```$/i, '')
        .trim();

      const firstBrace = stripped.indexOf('{');
      const lastBrace = stripped.lastIndexOf('}');
      if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
        throw new Error(`Model did not return a JSON object: ${stripped.slice(0, 160)}`);
      }

      const verdict = JSON.parse(stripped.slice(firstBrace, lastBrace + 1));
      const dedup = await safeRecordSighting({
        rawText: scrubbedText,
        verdictMode: 'live',
        modelId: MODEL_ID,
        playbookId: verdict.matchedCode || 'REG-04',
        confidenceTier: mapConfidenceTier(verdict.confidence),
      });

      return jsonResponse(200, {
        mode: 'live',
        region: REGION,
        modelId: MODEL_ID,
        lure_hash: lureHash,
        deduplicated: dedup.deduplicated,
        sighting_count: dedup.sightingCount,
        analyst_status: cachedItem?.analyst_status || 'unreviewed',
        ...verdict,
      });
    } catch (bedrockErr) {
      console.error('analyze-lure Bedrock error:', bedrockErr);

      if (isThrottlingError(bedrockErr)) {
        const fallbackVerdict = buildFallbackVerdict(scrubbedText);
        const dedup = await safeRecordSighting({
          rawText: scrubbedText,
          verdictMode: 'fixture-fallback',
          modelId: MODEL_ID,
          playbookId: fallbackVerdict.matchedCode,
          confidenceTier: mapConfidenceTier(fallbackVerdict.confidence),
        });

        return jsonResponse(429, {
          mode: 'fixture-fallback',
          error: 'Bedrock quota throttled.',
          name: bedrockErr?.name || 'ThrottlingException',
          message: bedrockErr?.message || 'Too many tokens per day, please wait before trying again.',
          modelId: MODEL_ID,
          region: REGION,
          lure_hash: lureHash,
          deduplicated: dedup.deduplicated,
          sighting_count: dedup.sightingCount,
          analyst_status: cachedItem?.analyst_status || 'unreviewed',
          ...fallbackVerdict,
        });
      }

      return jsonResponse(500, {
        error: 'Failed to analyze lure.',
        name: bedrockErr?.name || 'Error',
        message: bedrockErr?.message || String(bedrockErr),
        modelId: MODEL_ID,
        region: REGION,
        lure_hash: lureHash,
      });
    }
  } catch (err) {
    console.error('analyze-lure request error:', err);
    return jsonResponse(400, {
      error: 'Invalid request payload.',
      message: err?.message || String(err),
    });
  }
};