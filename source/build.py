import os, shutil, re
LIVEHEAD='<link rel="icon" href="/api/icon"><link rel="apple-touch-icon" href="/api/icon"><link rel="manifest" href="/manifest.webmanifest"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Tara Romblon">'
B=os.path.dirname(os.path.abspath(__file__))+'/'
d=B+'src/'; srv=B+'server/'; o=B+'out/'
for x in ('preview','vercel','supabase'): shutil.rmtree(o+x, ignore_errors=True)
R=lambda f:open(d+f).read()
css=R('fonts/fonts.css')+R('style.css');   # self-hosted fonts first
pricing=R('pricing.js');rules=R('rules.js')+'\n'+R('policy.js')+'\n'+R('listings.js')+'\n'+R('ledger.js')
# server logic: one createCore() assembled from per-module files (src/core/): shared helpers, then each module's actions
CORE_PARTS=['_head.js','shared.js','email.js','apply.js','settings.js','guide.js','weather.js','reviews.js','customer.js','merchant.js','rider.js','admin.js','_tail.js']
core=''.join(R('core/'+f) for f in CORE_PARTS)
# every build gets an id: open pages compare it with the server's and reload themselves after a deploy
import time
BUILD=time.strftime('%Y%m%d%H%M%S')
core=core.replace("'/*BUILD*/'", repr(BUILD))
common=R('common_head.js')+'\n'+R('common_api.js')+'\n'+R('common_ui.js')+'\n'+R('ux.js')+'\n'+R('legal.js')
common=common.replace("'/*BUILD*/'", repr(BUILD))
APIDEMO="  apiUrl: '',"; APILIVE="  apiUrl: '/api',"
assert APIDEMO in common
# the staff apps start only after every part of their script has loaded: starting earlier (from a saved copy) hit hub code not loaded yet and stopped before refreshing
START="\n;initPortal();\n"
QR=R('vendor_qrcode.js')
PAGES=[('template.html','/*QR*/\n'+R('strings_customer.js')+'\n'+R('app_body.js'),'index.html','',''),
       ('portal_template.html',R('finance_ui.js')+'\n'+R('components.js')+'\n'+R('admin_catalog.js')+'\n'+R('admin.js')+'\n'+R('admin_hub.js')+'\n'+R('admin_ux.js')+START,'admin.html','Tara Romblon — Super Admin','SUPER ADMIN'),
       ('portal_template.html',R('finance_ui.js')+'\n'+R('components.js')+'\n'+R('merchant.js')+'\n'+R('i18n.js')+'\n'+R('onboard_engine.js')+'\n'+R('onboard_stays.js')+'\n'+R('onboard_rentals.js')+'\n'+R('onboard_tours.js')+'\n'+R('onboard_food.js')+'\n'+R('merchant_manage_fil.js')+'\n'+R('merchant_manage.js')+'\n'+R('merchant_apply.js')+'\n'+R('merchant_hub.js')+'\n'+R('merchant_hub_rent.js')+'\n'+R('merchant_hub_tour.js')+START,'merchant.html','Tara Romblon — Merchant','MERCHANT'),
       ('portal_template.html',R('rider.js')+START,'rider.html','Tara Romblon — Rider','RIDER')]
# Live pages carry only what they use (Phase 7 speed):
#  - the server code (createCore) runs in the browser only in demo mode; live pages keep its two shared values
#  - the QR code library is a separate file (/qr.js), loaded the first time a ticket is opened
#  - scripts and styles are minified with esbuild when it is installed (npm i -g esbuild); otherwise left as they are
CORE_SPLIT='function createCore(env) {'
assert CORE_SPLIT in core
CORE_LIVE=core[:core.index(CORE_SPLIT)]
import subprocess
ESB=shutil.which('esbuild')
if not ESB: print('note: esbuild not found, live pages are not minified (npm i -g esbuild)')
_mc={}
def M(code, loader='js'):
    if not ESB: return code
    if (loader,code) in _mc: return _mc[(loader,code)]
    r=subprocess.run([ESB,'--minify','--loader='+loader,'--log-level=error','--charset=utf8'],input=code.encode(),capture_output=True)
    if r.returncode: raise SystemExit('esbuild failed: '+r.stderr.decode()[:500])
    _mc[(loader,code)]=r.stdout.decode().rstrip('\n'); return _mc[(loader,code)]
def page(tpl,app,title,role,live):
    c=common.replace(APIDEMO,APILIVE) if live else common
    app=app.replace('/*QR*/', '' if live else QR)
    t0=R(tpl)
    if not live:
        return t0.replace('/*CSS*/',css).replace('/*PRICING*/',pricing).replace('/*RULES*/',rules).replace('/*CORE*/',core).replace('/*APP*/',c+'\n'+app).replace('/*TITLE*/',title).replace('/*ROLE*/',role)
    t0=re.sub(r'<link rel="icon"[^>]*>', LIVEHEAD if tpl=='template.html' else LIVEHEAD.replace('/manifest.webmanifest','/api/manifest?app='+{'SUPER ADMIN':'admin','MERCHANT':'merchant','RIDER':'rider'}[role]).replace('content="Tara Romblon"','content="TR '+{'SUPER ADMIN':'Admin','MERCHANT':'Merchant','RIDER':'Rider'}[role]+'"').replace('href="/api/icon"','href="/api/icon?app='+{'SUPER ADMIN':'admin','MERCHANT':'merchant','RIDER':'rider'}[role]+'"'), t0, count=1)
    return t0.replace('/*CSS*/',M(css,'css')).replace('/*PRICING*/',M(pricing)).replace('/*RULES*/',M(rules)).replace('/*CORE*/',M(CORE_LIVE)).replace('/*APP*/',M(c+'\n'+app)).replace('/*TITLE*/',title).replace('/*ROLE*/',role)
for folder,live in (('preview',False),('vercel',True)):
    os.makedirs(o+folder,exist_ok=True)
    for tpl,app,out,title,role in PAGES:
        t=page(tpl,app,title,role,live); open(o+folder+'/'+out,'w').write(t); print(folder,out,len(t))
# component gallery (Phase 2): preview only, never deployed
open(o+'preview/components.html','w').write(page('portal_template.html', R('finance_ui.js')+'\n'+R('components.js')+'\n'+R('components_demo.js'), 'Tara Romblon — Components', 'COMPONENTS', False))
# Vercel project: static pages + api functions + config
V=o+'vercel/'
shutil.copytree(srv+'api',V+'api')
for dd in (V, o+'preview/'): shutil.copytree(d+'fonts', dd+'fonts', ignore=shutil.ignore_patterns('*.css'))   # self-hosted font files (SIL OFL)
for f in ('vercel.json','package.json','.env.example'): shutil.copy(srv+f,V+f)
for f in os.listdir(srv+'static'): shutil.copy(srv+'static/'+f,V+f)
open(V+'qr.js','w').write(M(QR))   # loaded on demand by tourTicket()
open(V+'api/_lib/shared.js','w').write('/* GENERATED by build.py from src/pricing.js, src/rules.js and src/core/*.js. Edit those, not this. */\n'+pricing+'\n'+rules+'\n'+core+'\nmodule.exports = { createCore, Pricing, Rules, Policy, Listings, Ledger, DEFAULT_SETTINGS };\n')
os.makedirs(o+'supabase',exist_ok=True); shutil.copy(srv+'supabase/schema.sql',o+'supabase/schema.sql')
print('ok')
