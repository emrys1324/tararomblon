/* POST /api/resend-webhook — in Resend > Webhooks add https://app.tararomblon.com/api/resend-webhook for the events
   email.delivered, email.bounced, email.complained and email.delivery_delayed, then copy its signing secret into RESEND_WEBHOOK_SECRET.
   It updates the email log (Admin > Email log) and tells Super Admin when an invitation bounces. */
const { createCore } = require('./_lib/shared');
const { createEnv, resendSignatureOk } = require('./_lib/env');

function rawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', c => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const raw = await rawBody(req);
  if (!resendSignatureOk(raw, req.headers || {})) return res.status(401).json({ error: 'Invalid signature' });
  let p = {}; try { p = JSON.parse(raw); } catch (e) { return res.status(400).json({ error: 'Bad JSON' }); }
  try { await createCore(createEnv()).resendEvent(p); return res.status(200).json({ received: true }); }
  catch (e) { console.error('resend-webhook', e); return res.status(500).json({ error: 'Try again' }); }   /* Resend retries non-200 */
};
