/* ===== CORE BACKEND — one implementation, used by demo mode (browser) and by the Vercel + Supabase API ===== */
var DEFAULT_SETTINGS = {
  aiSearch: true, aiDailyLimit: 1000, autoIdCheck: true, autoRefundFood: true,
  requireIdVerification: true, idUploadAtCheckout: 'optional', proofUpload: 'required', transferEnabled: true,
  transferInstructions: 'Send your payment to GCash 0917 000 0000 (Beyond Tech Solutions) or BPI 0000-0000-00 (Beyond Tech Solutions), then upload a screenshot of your receipt.',
  riderSharePct: 100, codCashTo: 'rider', codMinCompleted: 3, codMax: 500, riderPayoutDays: 3, riderDispatch: true, dispatchKm: 5, dispatchWidenMin: 3, dispatchAlertMin: 15, dispatchMerchantSec: 30, prepMin: 15, adsNeedApproval: true, adsPerStore: 3, email: { customers: true, merchants: true, admins: true, riders: true },
  /* Stays and Things to do show "Coming soon" until a Super Admin opens them in Settings */
  staysLive: false, toursLive: false
};
/* env (all methods may return a value or a Promise):
   db.all(table) · db.get(table, id) · db.byToken(table, token) (optional) · db.put(table, obj) · db.tail(table, n) · db.replaceAll(table, list) · db.kvGet(key) · db.kvPut(key, value)
   cache.get(key) · cache.put(key, value, seconds) · cache.remove(key)
   files.save(dataUrl, name, isPrivate) -> {id, url} · files.read(id) -> url or data URL
   hitpay.create({amount, ref, email, name, phone, purpose, handoff}) -> {id, url} | null · hitpay.refund(requestId, amount) -> {id, status, amount} · hitpay.status(id) -> 'completed' | other
   loyverse (optional): find(token, email, phone) -> customer | null · save(token, customer) -> customer · list(token, resource) -> [] · customer(token, id)
   mail(to, subject, body) · now() · today() · uuid() · demo · defaultCatalog · siteUrl · notifyEmail */
var BUILD_ID = '/*BUILD*/';
function createCore(env) {
  /* every catalog save also stamps "catver", so open pages can tell (cheaply) that listings, prices or settings changed */
  if (env.db && env.db.kvPut && !env.db._catver) {
    var kvPut0 = env.db.kvPut.bind(env.db); env.db._catver = true;
    env.db.kvPut = async function (k, v) { var r = await kvPut0(k, v); if (k === 'catalog') { try { await kvPut0('catver', String(Date.now())); } catch (x) { } } return r; };
  }
