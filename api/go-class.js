'use strict';

/**
 * GET /go/class
 *
 * The same hop as /go/discord, for the live class link. It exists so an emailed
 * link can outlive the meeting URL — swap `resources.classLink` and every copy
 * of the message already in someone's inbox follows.
 */

const { PROGRAM } = require('../lib/email');

module.exports = function handler(req, res) {
  const link = (PROGRAM.resources && PROGRAM.resources.classLink) || '';

  if (!link) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Class link not published yet</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#fbf5ec;
font:400 16px/1.6 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#3f3a38;padding:28px}
.box{max-width:420px;text-align:center}h1{font-size:20px;color:#2b1622;margin:0 0 10px}
a{color:#025e46;font-weight:700;text-decoration:none}</style></head><body>
<div class="box"><h1>The class link is not published yet</h1>
<p>Your registrar sends it before session 1. If you need it now, call
<a href="tel:${PROGRAM.school.contacts[0].phoneDial}">${PROGRAM.school.contacts[0].phone}</a>
(${PROGRAM.school.contacts[0].name}) or
<a href="tel:${PROGRAM.school.contacts[1].phoneDial}">${PROGRAM.school.contacts[1].phone}</a>
(${PROGRAM.school.contacts[1].name}).</p></div>
</body></html>`);
    return;
  }

  res.statusCode = 302;
  res.setHeader('Location', link);
  res.setHeader('Cache-Control', 'no-store');
  res.end();
};
