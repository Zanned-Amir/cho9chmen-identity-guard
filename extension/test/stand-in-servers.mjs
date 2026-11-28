// Test-only: serves eval/dev pages by Host header (:8099) and a stand-in API with the real response shape (:3000). Never deploy.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const pages = JSON.parse(readFileSync(new URL('../../eval/dev/pages.json', import.meta.url), 'utf8'));
const extra = {
  'chat.example': `<!doctype html><html><head><meta charset="utf-8"><title>Chat (DEMO)</title></head><body style="font-family:Arial;padding:24px;background:#f3f4f6">
<div style="position:fixed;top:8px;right:8px;background:#E5484D;color:#fff;padding:4px 8px;font:700 12px Arial">DEMO · TuniHack test page</div>
<div id="thread" style="max-width:520px;background:#fff;padding:16px;border-radius:12px">
<p><b>Inconnu</b> : Sallem khouya, ghalta mni b3atht code lel numero mte3ek, ab3athhouli 3aychek el code elli jek tawa</p>
<p><b>Inconnu</b> : fissa3 3aychek</p>
<textarea id="msg" rows="2" style="width:100%;margin-top:12px" placeholder="Écrire un message"></textarea></div></body></html>`,
};
createServer((req, res) => {
  const host = (req.headers.host ?? '').split(':')[0];
  if (extra[host]) { res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end(extra[host]); }
  const page = pages.find((p) => new URL(p.url).hostname === host && new URL(p.url).pathname === req.url.split('?')[0])
    ?? pages.find((p) => new URL(p.url).hostname === host);
  if (!page) { res.statusCode = 404; return res.end('no page'); }
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.end(readFileSync(new URL(`../../eval/dev/${page.file}`, import.meta.url)));
}).listen(8099);

const OFFICIAL = { 'betbank.example': 'Banque Exemple de Tunisie (DEMO)', 'dpay.example': 'D-Pay Wallet (DEMO)', 'tunitel.example': 'Tunitel Telecom (DEMO)',
  'baridexpress.example': 'Barid Express (DEMO)', 'sahlapay.example': 'Sahla Pay (DEMO)', 'medinamail.example': 'Medina Mail (DEMO)' };
const KEY = { betbank: 'betbank.example', dpay: 'dpay.example', tunitel: 'tunitel.example', baridexpress: 'baridexpress.example', sahlapay: 'sahlapay.example', medinamail: 'medinamail.example' };
export const calls = [];
const base = (domain) => ({ verdict: 'safe', risk_score: 0, domain, impersonated_brand: null, official_brand: null, official_domains: [], reasons: [], evidence: [], headline: null, explanation: null, allow_override: true, organization_name: null });
// PAGES_ONLY=1: serve only the pages (use the real API on :3000, e.g. for the demo video).
if (!process.env.PAGES_ONLY) createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    res.setHeader('content-type', 'application/json');
    res.setHeader('access-control-allow-origin', '*');
    const send = (data) => res.end(JSON.stringify({ data, server_meta: { success: true } }));
    const json = body ? JSON.parse(body) : {};
    calls.push({ path: req.url, keys: Object.keys(json), screenshot: Boolean(json.screenshot_base64), headers: req.headers['x-guard-enrollment'] ?? null });
    console.log('API', req.method, req.url, Object.keys(json).join(','), json.screenshot_base64 ? `screenshot ${Math.round(json.screenshot_base64.length / 1024)} KB` : '');
    if (req.url.endsWith('/brands')) return send(Object.entries(OFFICIAL).map(([d, n]) => ({ name: n, official_domains: [d], verified: true })));
    const domain = new URL(json.url).hostname;
    const slug = Object.keys(KEY).find((k) => domain.replace(/-/g, '').includes(k));
    if (req.url.endsWith('/check-page')) {
      if (slug) return send({ ...base(domain), action: 'block', verdict: 'scam', source: 'rules', impersonated_brand: OFFICIAL[KEY[slug]], official_domains: [KEY[slug]],
        reasons: [{ code: 'risky_tld', label: 'Unusual domain ending' }, { code: 'brand_lookalike', label: 'Domain imitates' }, { code: 'credential_form_on_lookalike', label: 'Asks for a password' }],
        headline: 'Rod belek!', explanation: `Hedhi mouch page ${OFFICIAL[KEY[slug]]}. El adresse ${domain} mouch mte3hom (el s7i7a: ${KEY[slug]}). Ma tekteb chay houni.` });
      return send({ ...base(domain), action: 'allow', source: 'rules' });
    }
    if (req.url.endsWith('/analyze-page')) {
      // Stand-in for Claude: visual-only clone of BET Bank on an unknown domain.
      if (domain === 'auth-portal-secure.net') return send({ ...base(domain), action: 'block', verdict: 'scam', source: 'ai', impersonated_brand: OFFICIAL['betbank.example'], official_domains: ['betbank.example'],
        reasons: [{ code: 'claim_vs_location', label: '' }, { code: 'ai_signal', label: 'Logo vert « BET » et couleurs de BET Bank, sans jamais écrire son nom' }],
        evidence: ['Logo « BET » en haut à gauche', 'Vert et or de BET Bank'], headline: 'Attention !', explanation: "Cette page copie le design de BET Bank, mais auth-portal-secure.net ne lui appartient pas. N'écris rien ici." });
      return send({ ...base(domain), action: 'allow', source: 'ai' });
    }
    res.statusCode = 404; res.end('{}');
  });
}).listen(3000);
console.log('servers up');
