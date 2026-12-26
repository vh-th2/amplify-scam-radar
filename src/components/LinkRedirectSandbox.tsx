import { useMemo, useState } from 'react';

interface RedirectHop {
  step: number;
  url: string;
  status: number | string;
  note: string;
}

interface FixtureChain {
  id: string;
  label: string;
  inputUrl: string;
  hops: RedirectHop[];
}

interface ProxyHop {
  step: number;
  url?: string;
  defangedUrl: string;
  status: number | string;
  note: string;
}

interface ProxyInspectResponse {
  // Live vigil-hop-proxy contract
  finalStatus?: number;
  hopCount?: number;
  chain?: string[];
  // Optional/legacy shapes if a caller passes them
  hops?: ProxyHop[];
  flags?: string[];
  truncated?: boolean;
  enrichment?: { status: 'skipped' | 'cached' | 'ok' };
  error?: string;
  message?: string;
}

const DEFAULT_HOP_PROXY_URL =
  'https://0hzm7fg1he.execute-api.af-south-1.amazonaws.com/hop';

const HOP_PROXY_URL = (
  import.meta.env.VITE_HOP_PROXY_URL ?? ''
).trim() || DEFAULT_HOP_PROXY_URL;

const FIXTURE_CHAINS: FixtureChain[] = [
 {
    id: 'bank-otp-smish',
    label: 'Bank alert SMS -> OTP harvest portal',
    inputUrl: 'https://za-secure-alert.example/auth',
    hops: [
      { step: 1, url: 'https://za-secure-alert.example/auth', status: 302, note: 'Smishing lure domain' },
      { step: 2, url: 'https://sso-verify-relay[.]example/session', status: 307, note: 'Redirector gate' },
      { step: 3, url: 'https://otp-confirm-portal[.]example/login', status: 200, note: 'Credential/OTP harvest lure (fixture)' },
    ],
  },
  {
    id: 'whatsapp-task-scam',
    label: 'WhatsApp job offer -> upfront deposit desk',
    inputUrl: 'https://wa-daily-tasks.example/join',
    hops: [
      { step: 1, url: 'https://wa-daily-tasks.example/join', status: 302, note: 'Invite shortlink bounce' },
      { step: 2, url: 'https://vip-bonus-topup[.]example/deposit', status: 200, note: 'Upfront fee lure (fixture)' },
    ],
  },
  {
    id: 'meter-disconnect',
    label: 'Pre-paid meter warning -> fake payment link',
    inputUrl: 'https://meter-reconnect-za.example/token',
    hops: [
      { step: 1, url: 'https://meter-reconnect-za.example/token', status: 301, note: 'Urgency SMS redirect' },
      { step: 2, url: 'https://instant-eft-clone[.]example/pay', status: 200, note: 'Card/EFT harvest page (fixture)' },
    ],
  },
  {
    id: 'qr-parking-fine',
    label: 'QR parking sticker -> card capture',
    inputUrl: 'https://city-park-qr.example/882',
    hops: [
      { step: 1, url: 'https://city-park-qr.example/882', status: 302, note: 'QR target obscures final URL' },
      { step: 2, url: 'https://fine-settle-portal[.]example/card', status: 200, note: 'Card capture lure (fixture)' },
    ],
  },
  {
    id: 'crypto-seed-sync',
    label: 'Wallet migration alert -> seed-phrase trap',
    inputUrl: 'https://node-wallet-sync.example/restore',
    hops: [
      { step: 1, url: 'https://node-wallet-sync.example/restore', status: 302, note: 'Lookalike support email' },
      { step: 2, url: 'https://wallet-auth-bridge[.]example/verify', status: 307, note: 'Multi-hop obfuscation' },
      { step: 3, url: 'https://seed-phrase-collect[.]example/import', status: 200, note: 'Recovery phrase trap (fixture)' },
    ],
  },
];

const SHORTENERS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly', 'shorturl.at', 'rb.gy', 'cutt.ly',
]);

function defangUrl(raw: string): string {
  return raw
    .replace(/^https?:\/\//i, (m) => m.toLowerCase().replace('http', 'hxxp'))
    .replace(/\./g, '[.]');
}

const REDIRECT_PARAMS = [
  'url', 'redirect', 'redirect_to', 'redirect_uri', 'next', 'target',
  'dest', 'destination', 'r', 'u', 'return', 'return_url', 'continue', 'go',
];

function inspectRedirectParams(parsed: URL, outerHost: string): string[] {
  const findings: string[] = [];
  for (const [key, value] of parsed.searchParams.entries()) {
    const paramName = key.toLowerCase();
    if (!REDIRECT_PARAMS.includes(paramName)) continue;
    findings.push(`Redirect query parameter (${paramName})`);
    try {
      const decoded = decodeURIComponent(value).trim();
      const target = new URL(decoded.startsWith('http') ? decoded : `https://${decoded}`);
      const targetHost = target.hostname.toLowerCase();
      if (targetHost && targetHost !== outerHost && !targetHost.endsWith(`.${outerHost}`)) {
        findings.push(`Cross-origin redirect target (${targetHost})`);
      }
    } catch {
      findings.push(`Encoded/unparsed redirect target in ?${paramName}`);
    }
  }
  return Array.from(new Set(findings));
}

function analyzeUrlClientSide(rawInput: string) {
  const trimmed = rawInput.trim();
  const flags: string[] = [];
  let host = '';
  let valid = false;

  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    host = parsed.hostname.toLowerCase();
    valid = true;

    if (SHORTENERS.has(host)) flags.push('Known URL shortener');
    if (host.startsWith('xn--') || parsed.href.includes('xn--')) flags.push('Punycode / IDN homoglyph');
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) flags.push('IP-literal host');
    if (parsed.username || parsed.password) flags.push('Embedded credentials in URL');
    if (host.split('.').length >= 4) flags.push('Deep subdomain chain');
    if (/\/redirect\/\d+/i.test(parsed.pathname)) flags.push('Path-based redirect chain');
    flags.push(...inspectRedirectParams(parsed, host));
  } catch {
    flags.push('Malformed or incomplete URL');
  }

  return { valid, host, defanged: trimmed ? defangUrl(trimmed) : '', flags };
}

function normalizeProxyHops(data: ProxyInspectResponse): ProxyHop[] {
  if (Array.isArray(data.hops) && data.hops.length > 0) {
    return data.hops;
  }
  if (!Array.isArray(data.chain)) return [];
  const lastIndex = data.chain.length - 1;
  return data.chain.map((defangedUrl, idx) => ({
    step: idx + 1,
    defangedUrl,
    status: idx === lastIndex && typeof data.finalStatus === 'number' ? data.finalStatus : 'hop',
    note: idx === lastIndex ? 'Final destination' : 'Redirect hop',
  }));
}

interface LinkRedirectSandboxProps {
  initialUrl?: string;
}

export function LinkRedirectSandbox({ initialUrl = '' }: LinkRedirectSandboxProps) {
  const [urlInput, setUrlInput] = useState<string>(initialUrl || FIXTURE_CHAINS[0].inputUrl);
  const [mode, setMode] = useState<'fixture' | 'proxy'>('fixture');
  const [proxyNotice, setProxyNotice] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  const [isInspecting, setIsInspecting] = useState<boolean>(false);
  const [proxyHops, setProxyHops] = useState<ProxyHop[]>([]);
  const [proxyFlags, setProxyFlags] = useState<string[]>([]);
  const [proxyTruncated, setProxyTruncated] = useState<boolean>(false);

  const analysis = useMemo(() => analyzeUrlClientSide(urlInput), [urlInput]);

  const matchedFixture = useMemo(() => {
    const clean = urlInput.trim().toLowerCase();
    return (
      FIXTURE_CHAINS.find((f) => f.inputUrl.toLowerCase() === clean) ??
      (analysis.flags.includes('Known URL shortener') ? FIXTURE_CHAINS[0] : null)
    );
  }, [urlInput, analysis.flags]);

  async function handleCopyDefanged() {
    if (!analysis.defanged) return;
    try {
      await navigator.clipboard.writeText(analysis.defanged);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  async function handleInspect() {
    if (mode === 'fixture') {
      setProxyNotice('');
      setProxyHops([]);
      setProxyFlags([]);
      setProxyTruncated(false);
      return;
    }

    if (!HOP_PROXY_URL) {
      setProxyHops([]);
      setProxyFlags([]);
      setProxyTruncated(false);
      setProxyNotice(
        'Live proxy endpoint is not connected yet. Set VITE_HOP_PROXY_URL or use Fixture mode for offline demo chains.',
      );
      return;
    }

    const trimmedUrl = urlInput.trim();
    if (!trimmedUrl) {
      setProxyNotice('Enter a URL before requesting a proxy hop trace.');
      return;
    }

    setIsInspecting(true);
    setProxyNotice('');

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 12000);

    try {
      const endpoint = new URL(HOP_PROXY_URL);
      endpoint.searchParams.set('url', trimmedUrl);

      const res = await fetch(endpoint.toString(), {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: controller.signal,
      });

      const data = (await res.json()) as ProxyInspectResponse;
      if (!res.ok) {
        setProxyHops([]);
        setProxyFlags([]);
        setProxyNotice(data.error ?? data.message ?? `Proxy rejected request (HTTP ${res.status}).`);
        return;
      }

      setProxyHops(normalizeProxyHops(data));
      setProxyFlags(Array.isArray(data.flags) ? data.flags : []);
      setProxyTruncated(Boolean(data.truncated));
    } catch (err) {
      setProxyHops([]);
      setProxyFlags([]);
      setProxyNotice(
        err instanceof DOMException && err.name === 'AbortError'
          ? 'Proxy request timed out after 12s.'
          : 'Unable to reach the hop proxy. Verify CORS allowlist and endpoint URL.',
      );
    } finally {
      window.clearTimeout(timeoutId);
      setIsInspecting(false);
    }
  }

  return (
    <section
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 10,
        padding: '1.25rem',
        marginTop: '1.5rem',
      }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
        <h2 style={{ margin: 0 }}>Link &amp; Redirect Inspector (No Live Frame)</h2>
        <div style={{ display: 'flex', gap: '0.4rem' }}>
          <button
            type="button"
            className={mode === 'fixture' ? 'btn-secondary' : 'btn-ghost'}
            onClick={() => {
              setMode('fixture');
              setProxyNotice('');
            }}
          >
            Fixture mode
          </button>
          <button
            type="button"
            className={mode === 'proxy' ? 'btn-secondary' : 'btn-ghost'}
            onClick={() => setMode('proxy')}
          >
            Proxy mode
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
        <input
          type="search"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="Paste a URL (e.g. https://shorturl.at/ghSty)"
          style={{ flex: '1 1 280px' }}
        />
        <button
          type="button"
          className="btn-secondary"
          disabled={isInspecting}
          onClick={() => void handleInspect()}
        >
          {isInspecting ? 'Inspecting...' : 'Inspect hops'}
        </button>
        <button type="button" className="btn-ghost" onClick={() => void handleCopyDefanged()}>
          {copied ? 'Defanged copied!' : 'Copy defanged'}
        </button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.75rem' }}>
        {FIXTURE_CHAINS.map((chain) => (
          <button
            key={chain.id}
            type="button"
            className="btn-ghost"
            onClick={() => {
              setUrlInput(chain.inputUrl);
              setProxyNotice('');
            }}
          >
            Sample: {chain.label}
          </button>
        ))}
      </div>

      {urlInput.trim() && (
        <div style={{ fontSize: '0.9rem' }}>
          <p style={{ margin: '0.25rem 0' }}>
            <strong>Defanged URL:</strong> <code>{analysis.defanged}</code>
          </p>
          <div className="badge-row" style={{ margin: '0.5rem 0' }}>
            {analysis.flags.length > 0 ? (
              analysis.flags.map((flag) => (
                <span key={flag} className="badge badge-risk">{flag}</span>
              ))
            ) : (
              <span className="badge badge-high">No structural anomalies</span>
            )}
          </div>
          {proxyNotice && (
            <p style={{ margin: '0.5rem 0', color: 'var(--badge-med)' }}>{proxyNotice}</p>
          )}

          {mode === 'proxy' && proxyHops.length > 0 && (
            <div style={{ marginTop: '0.65rem' }}>
              <strong style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                Serverless redirect trace{proxyTruncated ? ' (truncated at hop/guard limit)' : ''}:
              </strong>
              <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.25rem' }}>
                {proxyHops.map((hop) => (
                  <li key={hop.step}>
                    Hop {hop.step} (<code>{hop.status}</code>): <code>{hop.defangedUrl}</code> -{' '}
                    {hop.note}
                  </li>
                ))}
              </ul>
              {proxyFlags.length > 0 && (
                <div className="badge-row" style={{ marginTop: '0.5rem' }}>
                  {proxyFlags.map((flag) => (
                    <span key={flag} className="badge badge-risk">
                      {flag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
          {mode === 'fixture' && matchedFixture && (
            <div style={{ marginTop: '0.65rem' }}>
              <strong style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                Simulated redirect chain ({matchedFixture.label}):
              </strong>
              <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.25rem' }}>
                {matchedFixture.hops.map((hop) => (
                  <li key={hop.step}>
                   Hop {hop.step} ({hop.status}): <code>{hop.url}</code>
                   {hop.note ? <span> — {hop.note}</span> : null}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}