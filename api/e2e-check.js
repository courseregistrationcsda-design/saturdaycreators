/**
 * One-time end-to-end connectivity check for the Terminal forward.
 *
 * GET /api/e2e-check?nonce=… — posts the exact forward contract to The
 * Terminal's /api/catch using this deployment's own TERMINAL_* env, and
 * returns the upstream status + body so the result is observable from
 * outside the sandbox. Nonce-gated (E2E_CHECK_NONCE env): without the
 * nonce it 404s like any unknown path, and it never echoes the key.
 *
 * Transient by design — removed right after the check runs.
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
  const key = process.env.TERMINAL_INGEST_KEY || '';

  try {
    const upstream = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-terminal-key': key
      },
      body: JSON.stringify({
        reference_id: 'E2E-CHECK',
        app_source: 'saturdaycreators',
        submission_type: 'enrollment',
        client_name: 'E2E connectivity check (safe to delete)',
        client_email: 'e2e-check@example.com',
        client_phone: '09000000000',
        registrar_notes: 'Automated e2e row from saturdaycreators — safe to delete.',
        raw_payload: {
          test: true,
          note: 'saturdaycreators e2e connectivity check',
          at: new Date().toISOString()
        }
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
      target: (function () { try { return new URL(url).host; } catch { return 'invalid-url'; } })(),
      error: (err && err.message) || String(err)
    });
  }
};
