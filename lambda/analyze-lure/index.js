import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';

const REGION = process.env.BEDROCK_REGION || process.env.AWS_REGION || 'eu-west-1';
const MODEL_ID = process.env.BEDROCK_MODEL_ID || 'eu.amazon.nova-micro-v1:0';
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

export const handler = async (event) => {
  const method = event?.requestContext?.http?.method || event?.httpMethod;
  if (method === 'OPTIONS') {
    return jsonResponse(204, {});
  }

  try {
    const payload = event?.body
      ? (typeof event.body === 'string' ? JSON.parse(event.body) : event.body)
      : (event || {});
    const rawText = String(payload.text || '').trim();

    if (!rawText) {
      return jsonResponse(400, { error: 'Missing required "text" field.' });
    }

    const text = rawText.slice(0, MAX_INPUT_CHARS);

    const command = new ConverseCommand({
      modelId: MODEL_ID,
      system: [{ text: SYSTEM_PROMPT }],
      messages: [
        {
          role: 'user',
          content: [{ text }],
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

    return jsonResponse(200, {
      mode: 'live',
      region: REGION,
      modelId: MODEL_ID,
      ...verdict,
    });
  } catch (err) {
    console.error('analyze-lure error:', err);

    if (isThrottlingError(err)) {
      return jsonResponse(429, {
        error: 'Bedrock quota throttled.',
        name: err?.name || 'ThrottlingException',
        message: err?.message || 'Too many tokens per day, please wait before trying again.',
        modelId: MODEL_ID,
        region: REGION,
      });
    }

    return jsonResponse(500, {
      error: 'Failed to analyze lure.',
      name: err?.name || 'Error',
      message: err?.message || String(err),
      modelId: MODEL_ID,
      region: REGION,
    });
  }
};