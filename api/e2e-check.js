/**
 * One-time end-to-end check for the no-secret Terminal contract.
 *
 * GET /api/e2e-check?nonce=… — posts the exact forward body (app_id +
 * source_email auth, no x-terminal-key) to The Terminal's /api/catch and
 * returns the upstream status + body. Nonce-gated via E2E_CHECK_NONCE;
 * never echoes any secret. Transient — removed after the check runs.
 */
module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false });
  }

  const nonce = String((req.query && req.query.nonce) || '');
  if (!process.env.E2E_CHECK_NONCE || nonce !== process.env.E2E_CHECK_NONCE) {
    return res.status(404).json({ ok: false, error: 'Not found' });
  }

  const url =
    process.env.TERMINAL_CATCH_URL || 'https://theterminal-lake.vercel.app/api/catch';

  try {
    const upstream = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        app_id: 'saturdaycreators',
        source_email: 'courseregistration.csda@gmail.com',
        full_name: 'E2E connectivity check (safe to delete)',
        email: 'e2e-check@example.com',
        phone: '09000000000',
        program: 'Creative Digital Arts Program — Bookreative Edition',
        message: 'Automated e2e connectivity check — safe to delete.',
        studentName: 'E2E',
        planId: 'single',
        total: 0,
        notes: 'Automated e2e row from saturdaycreators — safe to delete.',
        reference: 'E2E-CHECK',
        submission_type: 'enrollment',
        test: true,
        at: new Date().toISOString()
      })
    });
    const text = await upstream.text();
    return res.status(200).json({
      ok: true,
      target: new URL(url).host,
      upstream_status: upstream.status,
      upstream_body: text.slice(0, 500)
    });
  } catch (err) {
    return res.status(200).json({
      ok: false,
      error: (err && err.message) || String(err)
    });
  }
};
