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

const FIXTURE_CHAINS: FixtureChain[] = [
  {
    id: 'parcel-shorturl',
    label: 'Parcel SMS shortener -> lookalike courier',
    inputUrl: 'https://shorturl.at/ghSty',
    hops: [
      { step: 1, url: 'https://shorturl.at/ghSty', status: 302, note: 'Public URL shortener' },
      { step: 2, url: 'https://courier-pay-za[.]example/fee', status: 200, note: 'Brand-lookalike portal (fixture)' },
    ],
  },
  {
    id: 'recovery-redirect',
    label: 'Recovery agent -> cloned support domain',
    inputUrl: 'https://bit.ly/3xClaimDemo',
    hops: [
      { step: 1, url: 'https://bit.ly/3xClaimDemo', status: 301, note: 'Redirect hop' },
      { step: 2, url: 'https://refund-desk-verify[.]example/login', status: 200, note: 'Credential harvest lure (fixture)' },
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

interface LinkRedirectSandboxProps {
  initialUrl?: string;
}

export function LinkRedirectSandbox({ initialUrl = '' }: LinkRedirectSandboxProps) {
  const [urlInput, setUrlInput] = useState<string>(initialUrl || FIXTURE_CHAINS[0].inputUrl);
  const [mode, setMode] = useState<'fixture' | 'proxy'>('fixture');
  const [proxyNotice, setProxyNotice] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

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

  function handleInspect() {
    if (mode === 'fixture') {
      setProxyNotice('');
      return;
    }
    setProxyNotice('Live proxy endpoint is not connected yet. Use Fixture mode for offline demo chains.');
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
          <button type="button" className={mode === 'fixture' ? 'btn-secondary' : 'btn-ghost'} onClick={() => { setMode('fixture'); setProxyNotice(''); }}>
            Fixture mode
          </button>
          <button type="button" className={mode === 'proxy' ? 'btn-secondary' : 'btn-ghost'} onClick={() => setMode('proxy')}>
            Proxy mode
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
        <input type="search" value={urlInput} onChange={(e) => setUrlInput(e.target.value)} placeholder="Paste a URL (e.g. https://shorturl.at/ghSty)" style={{ flex: '1 1 280px' }} />
        <button type="button" className="btn-secondary" onClick={handleInspect}>Inspect hops</button>
        <button type="button" className="btn-ghost" onClick={handleCopyDefanged}>{copied ? 'Defanged copied!' : 'Copy defanged'}</button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.75rem' }}>
        {FIXTURE_CHAINS.map((chain) => (
          <button key={chain.id} type="button" className="btn-ghost" onClick={() => { setUrlInput(chain.inputUrl); setProxyNotice(''); }}>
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
          {proxyNotice && <p style={{ margin: '0.5rem 0', color: 'var(--badge-med)' }}>{proxyNotice}</p>}
          {mode === 'fixture' && matchedFixture && (
            <div style={{ marginTop: '0.65rem' }}>
              <strong style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                Simulated redirect chain ({matchedFixture.label}):
              </strong>
              <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.25rem' }}>
                {matchedFixture.hops.map((hop) => (
                  <li key={hop.step}>
                    Hop {hop.step} (<code>{hop.status}</code>): <code>{hop.url}</code> - {hop.note}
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