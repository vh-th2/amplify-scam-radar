import * as dns from 'node:dns/promises';
import * as net from 'node:net';

export interface ProxyEvent {
  queryStringParameters?: Record<string, string | undefined> | null;
  body?: string | null;
  headers?: Record<string, string | undefined> | null;
}

export interface ProxyResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

const MAX_URL_LENGTH = 2048;
const FETCH_TIMEOUT_MS = 5000;
const MAX_REDIRECT_HOPS = 5;

const SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'ow.ly',
  'goo.gl',
  'is.gd',
  'buff.ly',
  'rb.gy',
  'cutt.ly',
]);

const REDIRECT_PARAMS = new Set([
  'url',
  'u',
  'next',
  'redirect',
  'redirect_to',
  'redirect_uri',
  'redirect_url',
  'return',
  'return_url',
  'dest',
  'destination',
  'target',
  'rurl',
  'go',
  'to',
]);

export function defangUrl(raw: string): string {
  return raw
    .replace(/^https?:\/\//i, (match) => match.toLowerCase().replace('http', 'hxxp'))
    .replace(/\./g, '[.]');
}

export function collectUrlFlags(parsed: URL, flags: Set<string>, depth = 0): void {
  const host = parsed.hostname.toLowerCase();
  if (SHORTENERS.has(host)) flags.add('Known URL shortener');
  if (host.startsWith('xn--') || parsed.href.toLowerCase().includes('xn--')) {
    flags.add('Punycode / IDN homoglyph');
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) flags.add('IP-literal host');
  if (host.split('.').length >= 4) flags.add('Deep subdomain chain');
  if (/\/redirect\/\d+/i.test(parsed.pathname)) flags.add('Path-based redirect chain');

  if (depth >= 2) return;

  parsed.searchParams.forEach((value, key) => {
    const param = key.toLowerCase();
    if (!REDIRECT_PARAMS.has(param)) return;

    flags.add(`Redirect query parameter (${param})`);
    try {
      const decoded = decodeURIComponent(value).trim();
      if (!decoded) return;
      const target = new URL(/^https?:\/\//i.test(decoded) ? decoded : `https://${decoded}`);
      if (target.protocol === 'http:' || target.protocol === 'https:') {
        collectUrlFlags(target, flags, depth + 1);
      }
    } catch {
      flags.add(`Encoded/unparsed redirect target in ?${param}`);
    }
  });
}

function isBlockedIp(address: string): boolean {
  const version = net.isIP(address);
  if (version === 4) {
    const parts = address.split('.').map((n) => Number(n));
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
    return false;
  }
  if (version === 6) {
    const normalized = address.toLowerCase();
    return (
      normalized === '::' ||
      normalized === '::1' ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      normalized.startsWith('fe80:')
    );
  }
  return true;
}

async function assertSafeHost(hostname: string): Promise<void> {
  const clean = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!clean || clean === 'localhost' || clean.endsWith('.local') || clean.endsWith('.internal')) {
    throw new Error('Blocked local or internal hostname');
  }
  if (net.isIP(clean) !== 0) {
    if (isBlockedIp(clean)) throw new Error('Blocked IP literal');
    return;
  }
  const records = await dns.lookup(clean, { all: true });
  if (!records.length || records.some((r) => isBlockedIp(r.address))) {
    throw new Error('Hostname resolved to blocked or private IP');
  }
}

function parseInputUrl(rawInput: string): URL {
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) {
    throw new Error('URL is missing or exceeds maximum length');
  }
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const parsed = new URL(normalized);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS URLs are permitted');
  }
  return parsed;
}

function jsonResponse(statusCode: number, payload: unknown): ProxyResponse {
  return {
    statusCode,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
    body: JSON.stringify(payload),
  };
}

export async function handler(event: ProxyEvent): Promise<ProxyResponse> {
  let rawUrl = event.queryStringParameters?.url ?? '';
  if (!rawUrl && event.body) {
    try {
      const parsedBody = JSON.parse(event.body) as { url?: unknown };
      if (typeof parsedBody.url === 'string') rawUrl = parsedBody.url;
    } catch {
      return jsonResponse(400, { error: 'Invalid JSON request body' });
    }
  }

  let currentUrl: URL;
  try {
    currentUrl = parseInputUrl(rawUrl);
  } catch (err) {
    return jsonResponse(400, { error: (err as Error).message });
  }

  const flags = new Set<string>();
  const chain: string[] = [];

  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
    try {
      await assertSafeHost(currentUrl.hostname);
    } catch (err) {
      return jsonResponse(403, {
        error: (err as Error).message,
        defangedInput: defangUrl(currentUrl.toString()),
      });
    }

    collectUrlFlags(currentUrl, flags);
    chain.push(defangUrl(currentUrl.toString()));

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    let res: Response;
    try {
      res = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: { 'user-agent': 'vigil-hop-proxy/0.1' },
      });
    } catch {
      clearTimeout(timer);
      return jsonResponse(502, { error: 'Upstream request failed or timed out', chain });
    } finally {
      clearTimeout(timer);
    }

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) break;
      try {
        currentUrl = new URL(location, currentUrl);
      } catch {
        flags.add('Invalid redirect Location header');
        break;
      }
      continue;
    }

    return jsonResponse(200, {
      finalStatus: res.status,
      hopCount: chain.length,
      chain,
      flags: Array.from(flags),
    });
  }

  flags.add('Redirect hop limit reached');
  return jsonResponse(200, {
    finalStatus: 302,
    hopCount: chain.length,
    chain,
    flags: Array.from(flags),
  });
}