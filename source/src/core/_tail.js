  return {
    icsFeed: icsFeed,
    dailyMails: dailyMails,
    resendEvent: resendEvent, sendMail: sendMail, _tokens: { make: makeToken, check: checkToken, use: useToken },
    handle: async function (action, p) { var h = A[action]; if (!h) err('Unknown action: ' + action); reqBiz = String((p && p.biz) || ''); return await h(p || {}); },
    /* Confirms HitPay payments found by the webhook or the daily check, and expires unpaid online bookings after 60 minutes */
    paymentWebhook: async function (ref) { var xb = await extByRef(ref); if (xb) return await extPaid(xb); var cb = await changeByRef(ref); if (cb) return await changePaid(cb); var bs = (await allBookings()).filter(function (b) { return b.group === ref || b.ref === ref; }); if (bs.length) return await checkHitpay(bs[0].group); return false; },
    reconcile: async function () {
      try { var md = (await merchantsDue()).filter(function (m) { return m.net > 0; }), mk = 'merchantsdue_' + env.today(); if (md.length && !(await env.cache.get(mk))) { await env.cache.put(mk, '1', 86400); var tot = Rules.r2(md.reduce(function (s, m) { return s + m.net; }, 0)); await event('payout', 'Merchant payouts due today: ' + md.map(function (m) { return m.name + ' P' + m.net; }).join(', ') + ' (total P' + tot + '). Download the CSV in Super Admin → Payouts.', ['super'], '', '', ['super'], 'Merchant payouts due today (P' + tot + ')', md.map(function (m) { return m.name + ': P' + m.net + ' (' + m.n + ' transactions) -> ' + (m.bank.bank ? m.bank.bank + ' ' + m.bank.accountNo + ' (' + m.bank.accountName + ')' : 'NO PAYOUT ACCOUNT SAVED'); }).join('\n') + '\n\nOpen Super Admin → Payouts to download the CSV and record the payouts.', ''); } } catch (x) { }
      try { var due = await ridersDue(), dk = 'ridersdue_' + env.today(); if (due.length && !(await env.cache.get(dk))) { await env.cache.put(dk, '1', 86400); await event('payout', 'Rider settlements due: ' + due.map(function (r) { return r.name + (r.net < 0 ? ' owes P' + (-r.net) : ' P' + r.net); }).join(', ') + '. Pay them in Super Admin → Payouts.', ['super'], '', '', ['super'], 'Rider payouts due (' + due.length + ')', due.map(function (r) { return r.name + ': P' + r.net + ' (' + r.n + ' deliveries)'; }).join('\n') + '\n\nRiders are paid every ' + (+settings(await catalog()).riderPayoutDays || 3) + ' days. Open Super Admin → Payouts.', ''); } } catch (x) { }
      /* closed in the last 3 days without payment: a payment may still have gone through (and must be refunded) */
      try { await sweepSched(true); } catch (x) { console.error('sweepSched', x.message); }
      try { var pk = 'docpurge_' + env.today(); if (!(await env.cache.get(pk))) { await env.cache.put(pk, '1', 86400); await purgeOldDocs(); } } catch (x) { console.error('purgeOldDocs', x.message); }   /* license / ID photos 90 days after a booking ends */
      try { await dailyMails(); } catch (x) { console.error('dailyMails', x.message); }
      try { await hpRefresh(true); } catch (x) { console.error('hitpay transfers', x.message); }
      try { await sweepRequests(true); } catch (x) { console.error('sweepRequests', x.message); }
      try { await idAlerts(); } catch (x) { console.error('idAlerts', x.message); }
      var seenL = {}, closed = (await allBookings()).filter(function (b) { return ['Cancelled', 'Rejected', 'Expired'].indexOf(b.status) >= 0 && b.payMethod === 'online' && b.hitpayId && b.payStatus !== 'Paid' && b.payStatus !== 'Refunded' && !b.latePaid && Date.parse(now()) - Date.parse(b.updated) < 3 * 864e5; });
      for (var c = 0; c < closed.length; c++) { if (seenL[closed[c].group]) continue; seenL[closed[c].group] = 1; try { await checkLate(closed[c].group); } catch (x) { console.error('late payment check', x.message); } }
      var seen = {}, list = (await allBookings()).filter(function (b) { return b.status === 'Awaiting Payment' && b.payMethod === 'online'; });
      for (var i = 0; i < list.length; i++) {
        var b = list[i]; if (seen[b.group]) continue; seen[b.group] = 1;
        var paid = b.hitpayId ? await checkHitpay(b.group) : false;
        if (!paid && b.hitpayId && !b.payDeadline && (Date.parse(now()) - Date.parse(b.created)) / 6e4 > Rules.ONLINE_PAY_MIN) {
          var grp = (await allBookings()).filter(function (x) { return x.group === b.group && x.status === 'Awaiting Payment'; });
          for (var j = 0; j < grp.length; j++) await setStatus({ role: 'system', name: 'System', email: '' }, grp[j].ref, 'Expired', 'Unpaid after 60 minutes');
        }
      }
    },
    seedStaff: async function (supers) {
      var list = await staffAll(); if (list.some(function (s) { return s.role === 'super'; })) return;
      for (var i = 0; i < supers.length; i++) { var e = low(supers[i]); if (e) await env.db.put(T.staff, { id: e, email: e, name: '', role: 'super', bizId: '', tokens: [], sessEpoch: Date.parse(now()) }); }
    }
  };
}
/* ===== END CORE ===== */
