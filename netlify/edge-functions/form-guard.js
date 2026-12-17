// Form guard: server-side checks for every form submission (POST) on the site.
//
// Runs on Netlify's edge before Netlify Forms stores the submission. It never trusts
// the browser: it enforces size limits, an allow-list of forms and fields, field
// lengths and formats, and a per-IP rate limit. Rejected requests get a short generic
// message and a log line (no personal data) in Netlify's edge-function logs.
//
// If this function itself fails, `onError: "bypass"` lets the request continue to
// Netlify Forms, so a bug here can never take the enquiry form down. Netlify's own
// spam filter (Akismet) and the honeypot still apply in that case.

const MAX_BODY_BYTES = 16 * 1024; // the largest real enquiry is about 5 KB

const SERVICES = [
  '',
  'Rock mechanics / inspections',
  'Ground support / rock bolt testing',
  'Slope stability',
  'Geotechnical investigation',
  'Risk assessment / reporting',
  'Not sure yet',
];

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;
// Control characters other than tab, newline and carriage return
const CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const ONE_LINE_RE = /[\r\n]/;

// Allowed fields per form: [maxLength, required, extra check]
const FORMS = {
  enquiry: {
    name: [100, true, (v) => !ONE_LINE_RE.test(v)],
    company: [120, false, (v) => !ONE_LINE_RE.test(v)],
    email: [254, true, (v) => EMAIL_RE.test(v)],
    phone: [30, false, (v) => !ONE_LINE_RE.test(v)],
    service: [60, false, (v) => SERVICES.includes(v)],
    site: [120, false, (v) => !ONE_LINE_RE.test(v)],
    details: [4000, true, () => true],
  },
  'follow-up': {
    email: [254, true, (v) => EMAIL_RE.test(v)],
    consent: [3, true, (v) => v === 'yes'],
  },
};
// Fields Netlify itself uses, allowed on every form
const SYSTEM_FIELDS = new Set(['form-name', 'bot-field']);

function reject(status, reason) {
  console.log(`[form-guard] rejected ${status}: ${reason}`);
  return new Response(status === 413 ? 'Request too large.' : 'Submission rejected.', {
    status,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export function validate(params) {
  const formName = params.get('form-name');
  const spec = FORMS[formName];
  if (!spec) return 'unknown form';
  for (const key of new Set(params.keys())) {
    if (params.getAll(key).length > 1) return 'duplicate field';
    if (!SYSTEM_FIELDS.has(key) && !(key in spec)) return 'unexpected field';
  }
  for (const [field, [max, required, check]] of Object.entries(spec)) {
    const value = (params.get(field) || '').trim();
    if (!value) {
      if (required) return `missing ${field}`;
      continue;
    }
    if (value.length > max) return `${field} too long`;
    if (CONTROL_RE.test(value)) return `${field} has control characters`;
    if (!check(value)) return `${field} invalid`;
  }
  return null;
}

export default async (request, context) => {
  if (request.method !== 'POST') return; // pages pass straight through

  const type = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (type !== 'application/x-www-form-urlencoded') return reject(415, 'content type');

  const declared = Number(request.headers.get('content-length') || 0);
  if (declared > MAX_BODY_BYTES) return reject(413, 'declared size');

  // Read a copy, so the original request body still reaches Netlify Forms untouched.
  const body = await request.clone().text();
  if (new TextEncoder().encode(body).length > MAX_BODY_BYTES) return reject(413, 'body size');

  let params;
  try { params = new URLSearchParams(body); } catch { return reject(400, 'unparseable'); }

  // Honeypot filled in: a bot. Pretend it worked so it doesn't adapt, but drop it.
  if ((params.get('bot-field') || '').length > 0) {
    console.log('[form-guard] honeypot triggered, dropped');
    return new Response('OK', { status: 200, headers: { 'cache-control': 'no-store' } });
  }

  const problem = validate(params);
  if (problem) return reject(400, problem);

  return context.next();
};

export const config = {
  path: '/*',
  method: ['POST'],
  onError: 'bypass',
  // At most 5 submissions per minute from one IP address (people send 1).
  rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
