'use strict';

const path = require('path');

process.env.NODE_ENV = 'test';
delete process.env.VERCEL_ENV;

const ROOT = path.join(__dirname, '..');
const handler = require(path.join(ROOT, 'api/quick-inquiry.js'));

let passed = 0;
let failed = 0;

function check(name, ok, detail) {
  if (ok) {
    passed += 1;
    console.log(`  \x1b[32m✓\x1b[0m ${name}`);
    return;
  }
  failed += 1;
  console.log(`  \x1b[31m✗ ${name}\x1b[0m`);
  if (detail !== undefined) console.log(`      ${JSON.stringify(detail)}`);
}

function makeRes() {
  const res = {
    statusCode: 0,
    body: null,
    headers: {},
    ended: false,
    setHeader(key, value) {
      this.headers[key] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    end() {
      this.ended = true;
      return this;
    }
  };
  return res;
}

async function run(body, options) {
  const opts = options || {};
  const req = {
    method: opts.method || 'POST',
    headers: Object.assign({ 'x-forwarded-for': opts.ip || '203.0.113.' + (opts.seq || 1) }, opts.headers),
    socket: { remoteAddress: '127.0.0.1' },
    body
  };
  const res = makeRes();
  await handler(req, res);
  return res;
}

function freshIp() {
  freshIp.n = (freshIp.n || 0) + 1;
  return '198.51.100.' + freshIp.n;
}

const BASE = {
  name: 'Maria Dela Cruz',
  question: 'Is Term 2 open to a Grade 5 student?'
};

let probes = 0;
function uniq(extra) {
  probes += 1;
  return Object.assign({}, BASE, extra || {}, {
    question: BASE.question + ' Probe ' + probes + '.'
  });
}

(async function main() {
  console.log('\nquick-inquiry — handler contract\n');

  const callRes = await run(
    uniq({ channel: 'call', phone: '0956 123 4567', time: 'Morning 9–12' }),
    { ip: freshIp() }
  );
  check('call channel answers 200 with a reference', callRes.statusCode === 200 && !!callRes.body.reference, callRes);
  check('call channel does not forward under NODE_ENV=test', callRes.body.delivered === false, callRes.body);
  check(
    'reference matches SC-2027-<8 uppercase alphanumerics>',
    /^SC-2027-[A-Z0-9]{8}$/.test(callRes.body.reference),
    callRes.body.reference
  );

  const callInput = {
    channel: 'call',
    name: BASE.name,
    phone: '0956 123 4567',
    email: '',
    handle: '',
    question: BASE.question,
    time: 'Morning 9–12',
    topic: '',
    pack: []
  };
  const callPayload = handler.buildPayload(callInput, 'SC-2027-ABC12345');
  check(
    'call notes are byte-exact',
    callPayload.notes ===
      '[QUICK INQUIRY • Website] • Preferred Reply: Call / SMS • Mobile Number: 0956 123 4567 · Best time: Morning 9–12 — Question: Is Term 2 open to a Grade 5 student?',
    callPayload.notes
  );
  check('call payload keeps the fixed envelope',
    callPayload.app_id === 'saturdaycreators' &&
      callPayload.app_source === 'Saturday Creators' &&
      callPayload.source_email === 'courseregistration.csda@gmail.com' &&
      callPayload.submission_type === 'Inquiry' &&
      callPayload.program === 'Quick Inquiry' &&
      callPayload.plan === '' &&
      callPayload.promo === '' &&
      callPayload.term === 'Quick Inquiry (Website)',
    callPayload);
  check('call payload names the visitor three ways',
    callPayload.client_name === BASE.name && callPayload.parent === BASE.name && callPayload.parentName === BASE.name);
  check('call payload phones are identical and emails empty',
    callPayload.client_phone === '0956 123 4567' &&
      callPayload.phone === '0956 123 4567' &&
      callPayload.parentPhone === '0956 123 4567' &&
      callPayload.client_email === '' &&
      callPayload.email === '' &&
      callPayload.parentEmail === '');

  const messengerInput = {
    channel: 'messenger',
    name: 'Alex Reyes',
    phone: '',
    email: '',
    handle: '@alex.r',
    question: 'Do you run a Saturday morning class?',
    time: '',
    topic: 'Saturday Schedule',
    pack: []
  };
  const messengerPayload = handler.buildPayload(messengerInput, 'SC-2027-MES12345');
  check(
    'messenger notes are byte-exact',
    messengerPayload.notes ===
      '[QUICK INQUIRY • Website] • Preferred Reply: Messenger • Messenger Handle: @alex.r · Topic: Saturday Schedule — Question: Do you run a Saturday morning class?',
    messengerPayload.notes
  );
  check('messenger payload sends no phone and no email',
    messengerPayload.phone === '' && messengerPayload.email === '' && messengerPayload.client_email === '');

  const messengerBlank = handler.buildPayload(
    Object.assign({}, messengerInput, { handle: '' }),
    'SC-2027-MES00000'
  );
  check('an omitted messenger handle reads Not provided in notes only',
    /Messenger Handle: Not provided/.test(messengerBlank.notes) && messengerBlank.email === '',
    messengerBlank.notes);

  const whatsappInput = {
      channel: 'whatsapp',
      name: 'Kim Tan',
      phone: '+63 917 000 1234',
      email: '',
      handle: '',
      question: 'How much is a term for two children?',
      time: '',
      topic: 'Tuition & Fees',
      pack: []
  };
  const whatsappPayload = handler.buildPayload(whatsappInput, 'SC-2027-WAT12345');
  check(
    'whatsapp notes are byte-exact',
    whatsappPayload.notes ===
      '[QUICK INQUIRY • Website] • Preferred Reply: WhatsApp / Viber • WhatsApp / Viber Number: +63 917 000 1234 · Topic: Tuition & Fees — Question: How much is a term for two children?',
    whatsappPayload.notes
  );

  const emailInput = {
    channel: 'email',
    name: 'Pat Lim',
    phone: '',
    email: 'pat@example.com',
    handle: '',
    question: 'Please send the syllabus and the payment guide.',
    time: '',
    topic: '',
    pack: ['Send Course Syllabus', 'Send Tuition & Payment Guide']
  };
  const emailPayload = handler.buildPayload(emailInput, 'SC-2027-EMA12345');
  check(
    'email notes are byte-exact',
    emailPayload.notes ===
      '[QUICK INQUIRY • Website] • Preferred Reply: Email • Email Address: pat@example.com · Info pack: Send Course Syllabus, Send Tuition & Payment Guide — Question: Please send the syllabus and the payment guide.',
    emailPayload.notes
  );
  check('email payload carries the address in all three keys',
    emailPayload.email === 'pat@example.com' &&
      emailPayload.client_email === 'pat@example.com' &&
      emailPayload.parentEmail === 'pat@example.com' &&
      emailPayload.phone === '');

  const emailNoPack = handler.buildPayload(
    Object.assign({}, emailInput, { pack: [] }),
    'SC-2027-EMA00000'
  );
  check('no info pack is stated, never guessed', /Info pack: None/.test(emailNoPack.notes), emailNoPack.notes);
  check('no payload ever says Not provided in an email field',
    [callPayload, messengerPayload, whatsappPayload, emailPayload].every(
      (p) => p.email !== 'Not provided' && p.client_email !== 'Not provided' && p.parentEmail !== 'Not provided'
    ));

  const honeypot = await run(uniq({ channel: 'call', phone: '0956 123 4567', website: 'http://spam.example' }), {
    ip: freshIp()
  });
  check('honeypot still returns 200', honeypot.statusCode === 200 && honeypot.body.ok === true, honeypot.body);
  check('honeypot is flagged silent and undelivered', honeypot.body.silent === true && honeypot.body.delivered !== true, honeypot.body);

  const missing = await run({ channel: 'email', name: 'X' }, { ip: freshIp() });
  check('missing fields return 400 with a field map',
    missing.statusCode === 400 && !!missing.body.fields && !!missing.body.fields.email && !!missing.body.fields.question,
    missing.body);

  const badChannel = await run(Object.assign({}, BASE, { channel: 'carrier-pigeon' }), { ip: freshIp() });
  check('unknown channel is rejected', badChannel.statusCode === 400 && !!badChannel.body.fields.channel, badChannel.body);

  const method = await run({}, { ip: freshIp(), method: 'GET' });
  check('GET is refused with Allow', method.statusCode === 405 && method.headers.Allow === 'POST, OPTIONS', method.headers);

  let forwarded = null;
  global.fetch = async (url, init) => {
    forwarded = { url: String(url), init };
    return { ok: true, status: 201, text: async () => '{"ok":true}', json: async () => ({ ok: true }) };
  };

  process.env.NODE_ENV = 'development';
  process.env.VERCEL_ENV = 'production';
  process.env.TERMINAL_CATCH_URL = '  "https://terminal.example/api/catch"  ';

  const live = await run(uniq({ channel: 'call', phone: '0956 123 4567' }), { ip: freshIp() });
  check('a live request forwards', live.statusCode === 200 && live.body.delivered === true, live.body);
  check('quoted + padded TERMINAL_CATCH_URL is trimmed to a usable URL',
    !!forwarded && forwarded.url === 'https://terminal.example/api/catch', forwarded && forwarded.url);
  check('no secret header is sent upstream',
    !!forwarded &&
      Object.keys(forwarded.init.headers).join(',') === 'Content-Type' &&
      forwarded.init.headers['Content-Type'] === 'application/json',
    forwarded && forwarded.init.headers);
  check('the abort signal is attached', !!forwarded && !!forwarded.init.signal);
  check('the forwarded notes match the response reference',
    !!forwarded && JSON.parse(forwarded.init.body).reference_id === live.body.reference,
    forwarded && JSON.parse(forwarded.init.body).reference_id);

  process.env.TERMINAL_CATCH_URL = 'not a url at all';
  forwarded = null;
  await run(uniq({ channel: 'call', phone: '0956 123 4567' }), { ip: freshIp() });
  check('a malformed TERMINAL_CATCH_URL falls back to the real receiver',
    !!forwarded && forwarded.url === 'https://theterminal-lake.vercel.app/api/catch', forwarded && forwarded.url);

  process.env.TERMINAL_CATCH_URL = 'http://terminal.example/api/catch';
  forwarded = null;
  await run(uniq({ channel: 'call', phone: '0956 123 4567' }), { ip: freshIp() });
  check('a non-https TERMINAL_CATCH_URL falls back too',
    !!forwarded && forwarded.url === 'https://theterminal-lake.vercel.app/api/catch', forwarded && forwarded.url);

  process.env.TERMINAL_CATCH_URL = 'https://http/api/catch';
  forwarded = null;
  await run(uniq({ channel: 'call', phone: '0956 123 4567' }), { ip: freshIp() });
  check('a host that is only a scheme word is rejected',
    !!forwarded && forwarded.url === 'https://theterminal-lake.vercel.app/api/catch', forwarded && forwarded.url);

  global.fetch = async () => ({
    ok: false,
    status: 403,
    statusText: 'Forbidden',
    text: async () => '{"error":"source email not approved"}'
  });
  const rejected = await run(uniq({ channel: 'call', phone: '0956 123 4567' }), { ip: freshIp() });
  check('an upstream rejection returns a generic 502',
    rejected.statusCode === 502 && rejected.body.error === 'We could not deliver that just now. Please try again in a moment.', rejected.body);

  global.fetch = async () => {
    throw new Error('fetch failed');
  };
  const unreachable = await run(uniq({ channel: 'call', phone: '0956 123 4567' }), { ip: freshIp() });
  check('a transport failure returns a generic 502',
    unreachable.statusCode === 502 && unreachable.body.error === 'We could not deliver that just now. Please try again in a moment.', unreachable.body);
  check('no credential or env value leaks into the visitor-facing error',
    !/SMTP|TOKEN|KEY|service|sk_/i.test(JSON.stringify(unreachable.body)), unreachable.body);

  process.env.NODE_ENV = 'test';
  delete process.env.VERCEL_ENV;
  global.fetch = async () => {
    throw new Error('the test run must never reach the network');
  };
  const isolated = await run(uniq({ channel: 'call', phone: '0956 123 4567' }), { ip: freshIp() });
  check('NODE_ENV=test never touches the network', isolated.statusCode === 200 && isolated.body.delivered === false, isolated.body);

  const dupeIp = freshIp();
  const dupe = { name: 'Dana Quo', channel: 'call', phone: '0956 222 3333', question: 'What time do Saturday classes start?' };
  const first = await run(dupe, { ip: dupeIp });
  const second = await run(dupe, { ip: dupeIp });
  check('a repeat inside the short window is refused',
    first.statusCode === 200 && second.statusCode === 429 && second.body.duplicate === true,
    { first: first.statusCode, second: second.statusCode });

  const burstIp = freshIp();
  let statuses = [];
  for (let i = 0; i < 8; i += 1) {
    const res = await run(
      Object.assign({}, BASE, { channel: 'call', phone: '0956 123 4567', question: `Different question number ${i} here.` }),
      { ip: burstIp }
    );
    statuses.push(res.statusCode);
  }
  check('per-IP rate limiting engages (6/min)', statuses.filter((s) => s === 429).length >= 1, statuses);

  const html = require('fs').readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const front = require('fs').readFileSync(path.join(ROOT, 'assets/js/app.js'), 'utf8');
  check('four channel panels ship in the page',
    ['call', 'messenger', 'whatsapp', 'email'].every((c) => html.includes('data-qi-panel="' + c + '"')),
    (html.match(/data-qi-panel="/g) || []).length);
  check('every channel has a native deep link',
    /tel:\+639565977279/.test(front) &&
      /https:\/\/wa\.me\/639565977279/.test(front) &&
      /viber:\/\/chat\?number=%2B639565977279/.test(front) &&
      /sms:\+639565977279/.test(front) &&
      /P\.school\.messenger/.test(front));
  const apiSrc = require('fs').readFileSync(path.join(ROOT, 'api/quick-inquiry.js'), 'utf8');
  check('the registrar inbox, not a form field, is the Terminal source_email',
    apiSrc.includes("const SOURCE_EMAIL = 'courseregistration.csda@gmail.com';") &&
      /source_email: SOURCE_EMAIL/.test(apiSrc) &&
      !/source_email/.test(html) &&
      !/courseregistration/.test(html));

  const shapes = [handler.referenceId(), handler.referenceId()];
  check('references are unique per call', shapes[0] !== shapes[1], shapes);
  check('resolveCatchUrl defaults with no env set',
    handler.resolveCatchUrl() === 'https://theterminal-lake.vercel.app/api/catch');

  console.log('');
  if (failed) {
    console.log(`\x1b[31m${failed} of ${passed + failed} quick-inquiry checks failed.\x1b[0m\n`);
    process.exit(1);
  }
  console.log(`\x1b[32mAll ${passed} quick-inquiry checks passed.\x1b[0m  Notes, guards and the catch URL hold.\n`);
})().catch((error) => {
  console.error('quick-inquiry suite crashed:', error && error.stack);
  process.exit(1);
});
