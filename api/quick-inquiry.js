'use strict';

const crypto = require('crypto');

let moduleLoadError = null;
let emailLib = null;
try {
  emailLib = require('../lib/email');
} catch (err) {
  moduleLoadError = '../lib/email';
}
const { isValidEmail, clean, getConfig } = emailLib || {};

const SOURCE_EMAIL = 'courseregistration.csda@gmail.com';
const DEFAULT_CATCH_URL = 'https://theterminal-lake.vercel.app/api/catch';
const FORWARD_TIMEOUT_MS = 5000;
const REFERENCE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const REFERENCE_LENGTH = 8;
const MAX_QUESTION = 600;
const MAX_DETAIL = 160;
const WINDOW_MS = 60 * 1000;
const MAX_PER_WINDOW = 6;
const DUPLICATE_WINDOW_MS = 90 * 1000;
const TRACE_TTL_MS = 10 * 60 * 1000;
const TRACE_MAX = 2000;

const CHANNELS = {
  call: {
    reply: 'Call / SMS',
    label: 'Mobile Number',
    wantsPhone: true,
    wantsEmail: false,
    extras: ['time']
  },
  messenger: {
    reply: 'Messenger',
    label: 'Messenger Handle',
    wantsPhone: false,
    wantsEmail: false,
    extras: ['topic']
  },
  whatsapp: {
    reply: 'WhatsApp / Viber',
    label: 'WhatsApp / Viber Number',
    wantsPhone: true,
    wantsEmail: false,
    extras: ['topic']
  },
  email: {
    reply: 'Email',
    label: 'Email Address',
    wantsPhone: false,
    wantsEmail: true,
    extras: ['pack']
  }
};

const TIMES = ['Morning 9–12', 'Afternoon 1–5', 'Evening 6–8'];
const TOPICS = {
  messenger: [
    'Tuition & Discounts',
    'Saturday Schedule',
    'F2F vs. Online',
    'OFW / Abroad Inquiry'
  ],
  whatsapp: ['Tuition & Fees', 'Class Schedule', 'Trial / Assessment', 'Other']
};
const PACKS = ['Send Course Syllabus', 'Send Tuition & Payment Guide'];

const hits = new Map();
const traces = new Map();

function applyCors(req, res, config) {
  const origin = req.headers.origin || '';
  const allowedOrigin = config.allowedOrigin || 'https://saturdaycreators.vercel.app';
  const vercelUrl = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '';
  const previewOrigin =
    ((process.env.VERCEL_ENV === 'preview' || vercelUrl !== '') &&
      /^https:\/\/saturdaycreators-[a-z0-9-]+\.vercel\.app$/.test(origin)) ||
    (vercelUrl !== '' && origin === vercelUrl);
  const permitted = !origin || origin === allowedOrigin || previewOrigin;

  if (origin && permitted) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  return permitted;
}

function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string' && req.body.length) {
    try {
      return JSON.parse(req.body);
    } catch (error) {
      return {};
    }
  }
  return {};
}

function clientIp(req) {
  return (
    (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    (req.socket && req.socket.remoteAddress) ||
    'unknown'
  );
}

function prune(now) {
  if (hits.size > TRACE_MAX) {
    for (const [key, entry] of hits) {
      if (now - entry.start > WINDOW_MS) hits.delete(key);
    }
  }
  if (traces.size > TRACE_MAX) {
    for (const [key, at] of traces) {
      if (now - at > TRACE_TTL_MS) traces.delete(key);
    }
  }
}

function rateLimited(ip, now) {
  const entry = hits.get(ip);
  if (!entry || now - entry.start > WINDOW_MS) {
    hits.set(ip, { start: now, count: 1 });
    prune(now);
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_PER_WINDOW;
}

function duplicateKey(input) {
  return crypto
    .createHash('sha1')
    .update(
      [input.channel, input.name, input.phone, input.email, input.handle, input.question]
        .join('|')
        .toLowerCase()
    )
    .digest('hex');
}

function seenRecently(key, now) {
  const at = traces.get(key);
  if (at && now - at < DUPLICATE_WINDOW_MS) return true;
  traces.set(key, now);
  prune(now);
  return false;
}

function referenceId() {
  let body = '';
  for (let i = 0; i < REFERENCE_LENGTH; i += 1) {
    body += REFERENCE_ALPHABET[crypto.randomInt(REFERENCE_ALPHABET.length)];
  }
  return `SC-2027-${body}`;
}

function flatten(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function onlyAllowed(value, allowed) {
  const picked = flatten(value);
  return allowed.includes(picked) ? picked : '';
}

function resolveCatchUrl() {
  const raw = String(process.env.TERMINAL_CATCH_URL || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .trim();
  const candidates = [raw, DEFAULT_CATCH_URL];

  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const parsed = new URL(candidate);
      const host = parsed.hostname.toLowerCase();
      const usable =
        parsed.protocol === 'https:' &&
        /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) &&
        !['http', 'https'].includes(host) &&
        parsed.pathname.length > 1;
      if (usable) return parsed.toString();
    } catch (error) {
      continue;
    }
  }
  return DEFAULT_CATCH_URL;
}

function channelDetail(input, channel) {
  const parts = [];

  if (channel.wantsPhone) parts.push(input.phone);
  if (channel.wantsEmail) parts.push(input.email);
  if (input.channel === 'messenger') parts.push(input.handle || 'Not provided');
  if (input.time) parts.push(`Best time: ${input.time}`);
  if (input.topic) parts.push(`Topic: ${input.topic}`);
  if (input.pack.length) parts.push(`Info pack: ${input.pack.join(', ')}`);
  if (input.channel === 'email' && !input.pack.length) parts.push('Info pack: None');

  return clean(parts.filter(Boolean).join(' · '), MAX_DETAIL);
}

function buildPayload(input, reference) {
  const channel = CHANNELS[input.channel];
  const detail = channelDetail(input, channel);
  const phone = channel.wantsPhone ? input.phone : '';
  const email = channel.wantsEmail ? input.email : '';

  return {
    app_id: 'saturdaycreators',
    app_source: 'Saturday Creators',
    source_email: SOURCE_EMAIL,
    submission_type: 'Inquiry',
    reference_id: reference,
    client_name: input.name,
    parent: input.name,
    parentName: input.name,
    client_phone: phone,
    phone: phone,
    parentPhone: phone,
    client_email: email,
    email: email,
    parentEmail: email,
    program: 'Quick Inquiry',
    plan: '',
    promo: '',
    term: 'Quick Inquiry (Website)',
    notes:
      `[QUICK INQUIRY • Website] • Preferred Reply: ${channel.reply}` +
      ` • ${channel.label}: ${detail} — Question: ${input.question}`
  };
}

function readChoices(body) {
  const raw = Array.isArray(body.pack) ? body.pack : [body.pack];
  return raw.map((item) => flatten(item)).filter((item) => PACKS.includes(item));
}

function validate(body) {
  const channelKey = flatten(body.channel).toLowerCase();
  const errors = {};

  if (!CHANNELS[channelKey]) {
    errors.channel = 'Please choose how you would like us to reply.';
    return { channelKey: '', errors, input: null };
  }

  const channel = CHANNELS[channelKey];
  const input = {
    channel: channelKey,
    name: clean(body.name, 80),
    phone: clean(body.phone, 30),
    email: clean(body.email, 254),
    handle: clean(body.handle, MAX_DETAIL),
    question: clean(body.question, MAX_QUESTION),
    time: onlyAllowed(body.time, TIMES),
    topic: onlyAllowed(body.topic, TOPICS[channelKey] || []),
    pack: readChoices(body)
  };

  if (input.name.length < 2) errors.name = 'Please tell us your name.';
  if (input.question.length < 5) errors.question = 'Please add a line about what you need.';

  if (channel.wantsPhone && input.phone.replace(/\D/g, '').length < 7) {
    errors.phone = 'Please enter a number a registrar can reach.';
  }
  if (input.phone && !channel.wantsPhone) input.phone = '';

  if (channel.wantsEmail && !isValidEmail(input.email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!channel.wantsEmail) input.email = '';
  if (channelKey !== 'messenger') input.handle = '';
  if (channelKey !== 'call') input.time = '';

  return { channelKey, errors, input };
}

function briefError(text) {
  return flatten(text).slice(0, 180);
}

async function handleQuickInquiry(req, res) {
  if (moduleLoadError) {
    res.status(502).json({
      ok: false,
      error: `Could not complete submission (ERR_MODULE_LOAD: ${moduleLoadError})`,
      code: 'ERR_MODULE_LOAD',
      module: moduleLoadError
    });
    return;
  }
  const config = getConfig();

  if (!applyCors(req, res, config)) {
    res.status(403).json({ ok: false, error: 'Origin not allowed' });
    return;
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  const now = Date.now();

  if (rateLimited(clientIp(req), now)) {
    res.status(429).json({
      ok: false,
      error: 'Too many inquiries from this device. Please wait a minute and try again.'
    });
    return;
  }

  const body = readBody(req);

  if (clean(body.website, 100)) {
    res.status(200).json({ ok: true, reference: referenceId(), silent: true });
    return;
  }

  const { errors, input } = validate(body);

  if (Object.keys(errors).length) {
    res.status(400).json({ ok: false, error: 'Please check the highlighted fields.', fields: errors });
    return;
  }

  if (seenRecently(duplicateKey(input), now)) {
    res.status(429).json({
      ok: false,
      duplicate: true,
      error: 'That inquiry is already with a registrar — no need to send it twice.'
    });
    return;
  }

  const reference = referenceId();
  const payload = buildPayload(input, reference);

  console.log('[quick-inquiry] received', {
    reference,
    channel: input.channel,
    hasPhone: Boolean(payload.phone),
    hasEmail: Boolean(payload.email)
  });

  if (process.env.NODE_ENV === 'test' || process.env.VERCEL_ENV !== 'production') {
    res.status(200).json({ ok: true, reference, delivered: false });
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FORWARD_TIMEOUT_MS);

  try {
    const terminalRes = await fetch(resolveCatchUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    if (!terminalRes.ok) {
      const detail = briefError(await terminalRes.text());
      console.error('[quick-inquiry] terminal rejected', {
        reference,
        status: terminalRes.status,
        detail
      });
      res.status(502).json({
        ok: false,
        reference,
        error: 'We could not deliver that just now. Please try again in a moment.'
      });
      return;
    }

    res.status(200).json({ ok: true, reference, delivered: true });
  } catch (error) {
    console.error('[quick-inquiry] terminal unreachable', {
      reference,
      message: briefError(error && error.message)
    });
    res.status(502).json({
      ok: false,
      reference,
      error: 'We could not deliver that just now. Please try again in a moment.'
    });
  } finally {
    clearTimeout(timer);
  }
}

module.exports = async function handler(req, res) {
  try {
    await handleQuickInquiry(req, res);
  } catch (err) {
    console.error('[quick-inquiry] unhandled error', {
      error: err && err.message ? err.message : String(err)
    });
    if (!res.headersSent && !res.writableEnded) {
      res.status(502).json({
        ok: false,
        error: 'Could not complete submission (ERR_QI_FAILED)',
        code: 'ERR_QI_FAILED'
      });
    }
  }
};

module.exports.buildPayload = buildPayload;
module.exports.resolveCatchUrl = resolveCatchUrl;
module.exports.referenceId = referenceId;
module.exports.validate = validate;
module.exports.CHANNELS = CHANNELS;
