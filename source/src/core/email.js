  /* ===================== Email service (Resend) + secure one-time links =====================
     Every email goes out through env.mail with: a branded HTML version (navy #13305a) next to the plain text,
     reply-to for merchant support, an idempotency key when the caller gives one, and a line in the email log.
     Templates: application_received, needs_info, invitation, rejected, password_reset, listing_live (and plain notices). */
  var MAIL_NAVY = '#13305a', MAIL_CORAL = '#ee7a35', SUPPORT_EMAIL = 'mjvservicesopc@gmail.com';
  function mailEsc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function mailLink(s) { return mailEsc(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:' + MAIL_CORAL + '">$1</a>'); }
  /* the shared layout: header bar, title, paragraphs, one big button, small print */
  function mailLayout(o) {
    var paras = (o.paras || []).filter(Boolean).map(function (p) { return '<p style="margin:0 0 14px;font-size:16px;line-height:1.55;color:#1d2b45">' + mailLink(p).replace(/\n/g, '<br>') + '</p>'; }).join('');
    var list = (o.list || []).length ? '<ol style="margin:0 0 16px;padding-left:20px;font-size:15px;line-height:1.6;color:#1d2b45">' + o.list.map(function (x) { return '<li>' + mailEsc(x) + '</li>'; }).join('') + '</ol>' : '';
    var btn = o.button ? '<table role="presentation" cellspacing="0" cellpadding="0" style="margin:6px 0 20px"><tr><td style="border-radius:12px;background:' + MAIL_CORAL + '"><a href="' + mailEsc(o.button.url) + '" style="display:inline-block;padding:14px 26px;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px">' + mailEsc(o.button.label) + '</a></td></tr></table>'
      + '<p style="margin:0 0 16px;font-size:13px;color:#6b7280">Button not working? Copy this link: <br><a href="' + mailEsc(o.button.url) + '" style="color:' + MAIL_CORAL + ';word-break:break-all">' + mailEsc(o.button.url) + '</a></p>' : '';
    var after = (o.after || []).filter(Boolean).map(function (p) { return '<p style="margin:0 0 10px;font-size:14px;line-height:1.5;color:#4b5563">' + mailLink(p) + '</p>'; }).join('');
    return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + mailEsc(o.title) + '</title></head>'
      + '<body style="margin:0;padding:0;background:#f6f3ee;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif">'
      + '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f6f3ee"><tr><td align="center" style="padding:20px 12px">'
      + '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">'
      + '<tr><td style="background:' + MAIL_NAVY + ';padding:18px 24px;color:#ffffff;font-size:20px;font-weight:700;letter-spacing:.2px">Tara Romblon</td></tr>'
      + '<tr><td style="padding:26px 24px 10px"><h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:' + MAIL_NAVY + '">' + mailEsc(o.title) + '</h1>' + paras + list + btn + after + '</td></tr>'
      + '<tr><td style="padding:14px 24px 22px;border-top:1px solid #eee;font-size:12px;line-height:1.5;color:#6b7280">Questions? Reply to this email or write to <a href="mailto:' + SUPPORT_EMAIL + '" style="color:' + MAIL_CORAL + '">' + SUPPORT_EMAIL + '</a>.<br>Tara Romblon · Beyond Tech Solutions · Romblon, Philippines</td></tr>'
      + '</table></td></tr></table></body></html>';
  }
  function mailText(o) {
    return [o.title, ''].concat((o.paras || []).filter(Boolean), (o.list || []).length ? o.list.map(function (x, i) { return (i + 1) + '. ' + x; }) : [], o.button ? ['', o.button.label + ': ' + o.button.url] : [], (o.after || []).length ? [''].concat(o.after.filter(Boolean)) : [],
      ['', 'Questions? Reply to this email or write to ' + SUPPORT_EMAIL + '.', 'Tara Romblon']).join('\n');
  }
  var CAT_LABEL = { stay: 'Stays', food: 'Food', rental: 'Vehicle rentals', tour: 'Things to do' };
  var MAIL_TPL = {
    application_received: function (d) { return { subject: 'We received your application - ' + d.businessName, title: 'Application received!', paras: ['Hi ' + (d.name || '') + ',', 'Thanks for applying to list ' + d.businessName + ' (' + (CAT_LABEL[d.category] || d.category) + ') on Tara Romblon. We review applications within 1-2 business days and will email you at ' + d.email + '.', 'Your reference number: ' + d.ref], button: d.statusUrl ? { label: 'Check application status', url: d.statusUrl } : null }; },
    needs_info: function (d) { return { subject: 'Action needed: your Tara Romblon application ' + d.ref, title: 'We need a little more information', paras: ['Hi ' + (d.name || '') + ',', 'Thanks for applying with ' + d.businessName + '. Before we can approve it, please update the following:'], list: d.items || [], after: [d.note ? 'Note from our team: ' + d.note : '', 'Only these items can be changed. Everything else you sent is kept.'], button: { label: 'Update my application', url: d.url } }; },
    invitation: function (d) { return { subject: "You're approved! Welcome to Tara Romblon 🎉", title: 'Welcome to Tara Romblon, ' + (d.name || '') + '!', paras: [d.businessName + ' is approved to list ' + (CAT_LABEL[d.category] || d.category) + ' on Tara Romblon.', 'What happens next:'], list: ['Accept your invitation and create your password', 'Set up your listing (about 15 minutes)', 'We check it and your listing goes live'], button: { label: 'Accept invitation', url: d.url }, after: ['This link works once and expires in 7 days (' + d.expires + '). If it expires, you can ask for a new one from the link.', d.terms || ''] }; },
    rejected: function (d) { return { subject: 'Your Tara Romblon application ' + d.ref, title: 'About your application', paras: ['Hi ' + (d.name || '') + ',', 'Thank you for your interest in listing ' + d.businessName + ' on Tara Romblon. We are not able to approve the application at this time.', 'Reason: ' + d.reason, d.canReapply ? 'You are welcome to apply again once this is resolved.' : 'Please reply to this email if you have questions.'], button: d.canReapply && d.url ? { label: 'Apply again', url: d.url } : null }; },
    password_reset: function (d) { return { subject: 'Reset your Tara Romblon password', title: 'Reset your password', paras: ['Hi ' + (d.name || '') + ',', 'We received a request to reset the password for ' + d.email + '. Tap the button to choose a new one.'], button: { label: 'Choose a new password', url: d.url }, after: ['This link works once and expires in 1 hour. If you did not ask for this, you can ignore this email: your password stays the same.'] }; },
    listing_live: function (d) { return { subject: 'Your listing is live: ' + d.listing, title: 'Your listing is live! 🎉', paras: ['Hi ' + (d.name || '') + ',', d.listing + ' is approved and travellers can now find and book it on Tara Romblon.'], button: d.url ? { label: 'Open your Merchant Hub', url: d.url } : null }; },
    guide_confirm: function (d) { return { subject: 'Your arrival guide: ' + d.stay, title: 'Getting ready for ' + d.stay, paras: ['Hi ' + (d.name || '') + ',', 'Your stay is confirmed (check-in ' + d.checkin + '). Your arrival guide is in your booking: directions, the house manual and what to do at check-out.', 'Check-in instructions open on ' + d.release + '.'], button: d.url ? { label: 'Open my booking', url: d.url } : null }; },
    guide_release: function (d) { return { subject: 'Check-in details for ' + d.stay, title: 'Your check-in details are ready', paras: ['Hi ' + (d.name || '') + ',', 'Check-in at ' + d.stay + ' is on ' + d.checkin + '. How to get in, the Wi-Fi and the caretaker\'s number are in your booking.'], button: d.url ? { label: 'See check-in details', url: d.url } : null }; },
    guide_checkout: function (d) { return { subject: 'Check-out today: ' + d.stay, title: 'Check-out today by ' + (d.checkoutTime || 'noon'), paras: ['Hi ' + (d.name || '') + ',', 'We hope you enjoyed ' + d.stay + '. Before you leave:'], list: d.items || [], after: ['Have a safe trip home!'], button: d.url ? { label: 'Open my booking', url: d.url } : null }; },
    category_added: function (d) { return { subject: 'Approved: ' + d.businessName + ' can now list ' + (CAT_LABEL[d.category] || d.category), title: 'You can now list ' + (CAT_LABEL[d.category] || d.category) + '!', paras: ['Hi ' + (d.name || '') + ',', d.businessName + ' is approved to list ' + (CAT_LABEL[d.category] || d.category) + ' on Tara Romblon. Set up your first listing: it takes about 15 minutes, and we check it before it goes live.', d.ref ? 'Reference: ' + d.ref : ''], button: { label: 'Set up my listing', url: d.url } }; },
    listing_changes: function (d) { return { subject: 'Changes needed: ' + d.listing, title: 'A few changes before going live', paras: ['Hi ' + (d.name || '') + ',', 'We checked ' + d.listing + '. Please update:'], list: d.items || [], after: ['Your answers are saved: open the link, change what is needed, and send it again.'], button: d.url ? { label: 'Fix my listing', url: d.url } : null }; }
  };
  /* a notice that is only text (the many existing in-app emails): same branded layout */
  function mailFromText(subject, text) { var parts = String(text || '').split(/\n\n+/), last = parts.length > 1 && /^(Open|Review|Sign in|Pay here)/i.test(parts[parts.length - 1]) ? parts.pop() : '';
    var url = (/(https?:\/\/\S+)/.exec(last) || [])[1]; return { title: subject, paras: parts, button: url ? { label: (/^([^:]+):/.exec(last) || [, 'Open'])[1].trim().slice(0, 40), url: url } : null, after: url ? [] : [last] }; }
  /* the email log (newest first, last 500): what was sent, to whom, and what Resend says happened to it */
  async function mailLog(e) { var L = (await env.db.kvGet('emaillog')) || []; L.unshift(e); await env.db.kvPut('emaillog', L.slice(0, 500)); }
  async function mailLogUpdate(id, f) { var L = (await env.db.kvGet('emaillog')) || [], hit = null; L.forEach(function (e) { if (e.resendId && e.resendId === id) { Object.assign(e, f); hit = e; } }); if (hit) await env.db.kvPut('emaillog', L); return hit; }
  /* send one templated email. key: idempotency key for this event (a second call with the same key is not sent again) */
  async function sendMail(template, to, data, key) {
    var T0 = MAIL_TPL[template]; if (!T0) throw new Error('Unknown email template ' + template);
    var o = T0(data || {}), subject = o.subject;
    if (key) { var L = (await env.db.kvGet('emaillog')) || [], prev = L.filter(function (e) { return e.key === key && e.status !== 'failed'; })[0]; if (prev) return prev; }
    return rawSend(to, subject, mailText(o), mailLayout(o), { template: template, key: key || '', ref: (data && data.ref) || '' });
  }
  var envMail0 = env.mail;
  async function rawSend(to, subject, text, html, meta) {
    var e = { id: env.uuid().slice(0, 12), at: now(), to: low(to), subject: String(subject).slice(0, 200), template: meta.template || 'notice', key: meta.key || '', ref: meta.ref || '', status: 'sent', resendId: '' };
    try { var r = await envMail0(to, subject, text, { html: html, key: meta.key || undefined, replyTo: SUPPORT_EMAIL }); if (r && r.skipped) e.status = 'skipped'; else e.resendId = (r && r.id) || ''; }
    catch (x) { e.status = 'failed'; e.error = String(x.message || x).slice(0, 200); }
    if (env.demo && env.inbox) env.inbox({ at: e.at, to: e.to, subject: subject, text: text, html: html });
    await mailLog(e); return e;
  }
  /* every existing env.mail(to, subject, text) call now goes out branded, with reply-to, and is logged */
  env.mail = async function (to, subject, text) { var o = mailFromText(subject, text); var e = await rawSend(to, subject, text, mailLayout(o), { template: 'notice' }); if (e.status === 'failed') throw new Error(e.error); return e; };

  /* ---------- one-time links (invitation, password reset): random token in the link, only its SHA-256 hash is stored ---------- */
  function randToken() { var a = ''; for (var i = 0; i < 2; i++) a += env.uuid().replace(/-/g, ''); return a; }   /* 2 random UUIDs = 244 random bits */
  async function makeToken(kind, email, extra, hours) {
    var raw = randToken(), h = await env.sha256(raw), T = (await env.db.kvGet('tokens')) || {}, t0 = Date.now();
    Object.keys(T).forEach(function (k) { var r = T[k]; if (Date.parse(r.exp) < t0 - 30 * 864e5) delete T[k]; if (r.kind === kind && r.email === low(email) && r.status === 'pending') r.status = 'revoked'; });   /* a new link replaces older ones */
    T[h] = Object.assign({ kind: kind, email: low(email), status: 'pending', created: now(), exp: new Date(t0 + (hours || 168) * 36e5).toISOString() }, extra || {});
    await env.db.kvPut('tokens', T); return { token: raw, exp: T[h].exp };
  }
  /* state: valid | expired | used | revoked | invalid (the record is only returned for valid / expired / used) */
  async function checkToken(kind, raw) {
    if (!/^[a-f0-9]{40,80}$/.test(String(raw || ''))) return { state: 'invalid' };
    var h = await env.sha256(raw), T = (await env.db.kvGet('tokens')) || {}, r = T[h];
    if (!r || r.kind !== kind) return { state: 'invalid' };
    if (r.status === 'used') return { state: 'used', rec: r, hash: h }; if (r.status === 'revoked') return { state: 'revoked', rec: r, hash: h };
    if (Date.parse(r.exp) < Date.now()) return { state: 'expired', rec: r, hash: h };
    return { state: 'valid', rec: r, hash: h };
  }
  async function useToken(hash) { var T = (await env.db.kvGet('tokens')) || {}; if (T[hash]) { T[hash].status = 'used'; T[hash].used = now(); await env.db.kvPut('tokens', T); } }

  /* Resend webhook (delivered / bounced / complained): update the log; a bounced invitation alerts Super Admin */
  async function resendEvent(evt) {
    var type = String((evt && evt.type) || ''), d = (evt && evt.data) || {}, id = d.email_id || d.id || ''; if (!id) return null;
    var st = { 'email.delivered': 'delivered', 'email.bounced': 'bounced', 'email.complained': 'complained', 'email.delivery_delayed': 'delayed', 'email.opened': 'opened', 'email.clicked': 'clicked' }[type]; if (!st) return null;
    var e = await mailLogUpdate(id, st === 'opened' || st === 'clicked' ? { opened: now() } : { status: st, statusAt: now() });
    if (e && (st === 'bounced' || st === 'complained')) await event('email', (e.template === 'invitation' ? 'Invitation bounced, check the email address: ' : 'Email ' + st + ': ') + e.to + ' (' + e.subject + ')', ['super'], e.ref || '', '', [], '', '');
    return e;
  }
  A.adminEmailLog = async function (p) { await auth(p.token, 'super'); var L = (await env.db.kvGet('emaillog')) || [], q = low(p.q || ''); return { emails: L.filter(function (e) { return !q || (e.to + ' ' + e.subject + ' ' + e.ref).toLowerCase().indexOf(q) >= 0; }).slice(0, Math.min(500, +p.limit || 200)) }; };
