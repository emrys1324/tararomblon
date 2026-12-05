/* App icon (browser tab, bookmarks, home screen): Super Admin → Settings → App icons. ?app=merchant|rider|admin picks that app's icon (else the customer app's), or the default. */
const { createEnv } = require('./_lib/env');
module.exports = async function handler(req, res) {
  let icon = '';
  const app = ['merchant', 'rider', 'admin'].includes(String((req.query && req.query.app) || '')) ? String(req.query.app) : '';
  try { const st = ((await createEnv().db.kvGet('catalog')) || {}).settings || {}; icon = (app && ((st.appIcons || {})[app] || {}).url) || st.siteIcon || ''; } catch (e) { console.error('icon', e); }
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.writeHead(302, { Location: icon || '/img/icon-192.png' }); res.end();
};
