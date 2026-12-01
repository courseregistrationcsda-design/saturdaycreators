'use strict';

/**
 * GET /go/discord
 *
 * The Discord invite in the email is wrapped in this hop so the link can be
 * changed or revoked without editing a message that has already been sent.
 * Move the invite in `data/program.js` and every future email follows; old
 * emails still land here and pick up the new destination.
 *
 * `?from=email|site` only labels the log line — it never changes the target.
 */

const { PROGRAM } = require('../lib/email');

module.exports = function handler(req, res) {
  const invite = (PROGRAM.resources && PROGRAM.resources.discord) || '';

  if (!invite) {
    /* No invite configured. Say so plainly rather than 404ing into nothing. */
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Discord invite not ready</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#fbf5ec;
font:400 16px/1.6 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#3f3a38;padding:28px}
.box{max-width:420px;text-align:center}h1{font-size:20px;color:#2b1622;margin:0 0 10px}
a{color:#025e46;font-weight:700;text-decoration:none}</style></head><body>
<div class="box"><h1>The class server is not open yet</h1>
<p>Your registrar will send the invite before session 1. If you need it sooner, call
<a href="tel:${PROGRAM.school.contacts[0].phoneDial}">${PROGRAM.school.contacts[0].phone}</a>
(${PROGRAM.school.contacts[0].name}) or
<a href="tel:${PROGRAM.school.contacts[1].phoneDial}">${PROGRAM.school.contacts[1].phone}</a>
(${PROGRAM.school.contacts[1].name}).</p></div>
</body></html>`);
    return;
  }

  console.log('[go-discord] redirect', { from: req.query ? req.query.from : undefined });
  res.statusCode = 302;
  res.setHeader('Location', invite);
  res.setHeader('Cache-Control', 'no-store');
  res.end();
};
