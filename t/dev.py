import sys,re,json,threading,functools,http.server,os
from playwright.sync_api import sync_playwright
class H(http.server.SimpleHTTPRequestHandler):
  def log_message(s,*a):pass
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1',8161),functools.partial(H,directory=os.environ.get('SITE','.'))).serve_forever,daemon=True).start()
B='http://localhost:8161/';C={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'}
DV=[('Fold closed',280,653,1),('iPhone SE1',320,568,1),('Fold6 cover',344,882,1),('Galaxy S',360,780,1),('Android small',360,640,1),('iPhone 8',375,667,1),('iPhone 13 mini',375,812,1),('Redmi',393,873,1),('iPhone 15',393,852,1),('iPhone 16 Pro',402,874,1),('Pixel 7',412,915,1),('iPhone 16 Pro Max',440,956,1),('iPhone SE landscape',667,375,1),('iPhone landscape',852,393,1),('Android landscape',915,412,1),('Fold open',673,841,1),('Tab',800,1280,1),('iPad mini',744,1133,1),('iPad',820,1180,1),('iPad landscape',1180,820,1),('iPad Pro 13',1032,1376,1),('Laptop',1280,720,0),('Laptop 2',1536,864,0),('PC',1920,1080,0),('Big screen',2560,1440,0)]
IOS='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
def go(b,eng):
  for n,w,h,m in DV:
    kw=dict(viewport={'width':w,'height':h},locale='ar-EG',timezone_id='Africa/Cairo',service_workers='block')
    if eng!='firefox':kw.update(is_mobile=bool(m),has_touch=bool(m))
    if 'iP' in n:kw['user_agent']=IOS
    cx=b.new_context(**kw)
    def rt(r):
      if r.request.method=='OPTIONS':return r.fulfill(status=204,headers=C)
      if 'rpc/ask_booking' in r.request.url:return r.fulfill(json=1,headers=C)
      if 'rpc/get_inq' in r.request.url:return r.fulfill(json={'state':'waiting','ref':'1234'},headers=C)
      if 'blocked_dates' in r.request.url:return r.fulfill(json=[],headers=C)
      r.abort()
    cx.route(re.compile(r'supabase\.co|google'),rt);g=cx.new_page();er=[];g.on('pageerror',lambda e:er.append(str(e)[:120]));bad=[];st='?'
    for lang in('ar','en'):
      for u in('index.html','chalet.html?id=6931095b-cf36-4240-924e-6efd479fd506','chalet.html?id=415072c3-c243-4699-9192-5e41b73de6fd','village.html','ras-sedr.html','rules.html','admin.html'):
        g.goto(B+u+('&' if '?' in u else '?')+'lang='+lang);g.wait_for_timeout(700)
        o=g.evaluate('document.documentElement.scrollWidth-innerWidth')
        if o>1:bad.append((lang,u[:22],o))
        if u=='index.html':
          v=g.evaluate("(()=>{const r=document.querySelector('article').getBoundingClientRect();const cut=[...document.querySelectorAll('.x-nav span')].filter(e=>e.offsetParent&&e.scrollWidth>e.clientWidth+1).map(e=>e.innerText);return [Math.round(r.top),cut]})()")
          if lang=='ar':top=v[0]
          if v[1]:bad.append(('nav cut',v[1]))
          if lang=='ar':g.screenshot(path=f't/sh/dv_{eng}_{w}x{h}.png')
    try:
      g.goto(B+'chalet.html?lang=ar&id=6931095b-cf36-4240-924e-6efd479fd506');g.wait_for_timeout(800)
      g.locator('button:visible',has_text=re.compile('^احجز')).last.click(timeout=5000);g.wait_for_timeout(900)
      for d in('2026-12-31','2027-01-02'):g.locator(f'[data-day="{d}"]:visible').first.click(timeout=5000);g.wait_for_timeout(250)
      g.locator('button:visible',has_text='كمّل').last.click(timeout=5000);g.wait_for_timeout(600)
      g.locator('[data-gn="4"]:visible').click(timeout=5000);i=g.locator('input:visible');i.nth(i.count()-2).fill('تجربة');i.last.fill('01000000000')
      g.locator('button:visible',has_text='ابعت الطلب').last.click(timeout=5000);g.wait_for_timeout(1000);st='وصل' if g.get_by_text('طلبك وصل').count() else 'NO'
      if w in(280,393,852,820):g.screenshot(path=f't/sh/dvb_{eng}_{w}x{h}.png')
    except Exception as e:g.screenshot(path=f't/sh/dvf_{w}x{h}.png');st='FAIL '+str(e)[:160].replace('\n',' ')
    print(eng,n,w,'| first card',top,'of',h,'| problems',bad,er[:2],'| booking',st,flush=True);cx.close()
with sync_playwright() as p:
  e=sys.argv[1]
  b=p.chromium.launch(executable_path='/usr/bin/google-chrome') if e=='chromium' else getattr(p,e).launch()
  print(e,b.version,flush=True);go(b,e);b.close()
