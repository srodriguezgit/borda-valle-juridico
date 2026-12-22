const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const project = __dirname;
const profile = fs.mkdtempSync(path.join(process.env.TEMP, 'borda-cdp-'));
const chrome = cp.spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new','--no-first-run','--no-sandbox','--disable-gpu','--disable-extensions','--allow-file-access-from-files','--remote-debugging-pipe','--user-data-dir='+profile,'about:blank'], {stdio:['ignore','ignore','pipe','pipe','pipe'],windowsHide:true});
const sleep = ms => new Promise(r => setTimeout(r,ms));
const assert = (condition, message) => { if (!condition) throw Error(message); console.log('PASS', message); };
(async () => {
  try {
    let id=0, buffer=''; const pending=new Map(), errors=[];
    chrome.stdio[4].on('data', data => { buffer+=data.toString();let i;while((i=buffer.indexOf('\0'))!==-1){const m=JSON.parse(buffer.slice(0,i));buffer=buffer.slice(i+1);if(m.id&&pending.has(m.id)){const [ok,err]=pending.get(m.id);pending.delete(m.id);m.error?err(m.error):ok(m.result);}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);}});
    const raw=(method,params={},sessionId)=>new Promise((res,rej)=>{const n=++id;pending.set(n,[res,rej]);chrome.stdio[3].write(JSON.stringify({id:n,method,params,...(sessionId?{sessionId}:{})})+'\0');setTimeout(()=>{if(pending.delete(n))rej(Error('Timeout '+method))},12000).unref()});
    const {targetId}=await raw('Target.createTarget',{url:'about:blank'});
    const {sessionId}=await raw('Target.attachToTarget',{targetId,flatten:true});
    const send=(method,params={})=>raw(method,params,sessionId);
    const evaluate=async expression=>{const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(result.exceptionDetails)throw Error(result.exceptionDetails.text);return result.result.value;};
    await send('Page.enable'); await send('Runtime.enable');
    if (process.argv[2]==='convert') {
      const source=process.argv[3] || 'team-source.png';
      const target=process.argv[4] || 'team.webp';
      const src=fs.readFileSync(path.join(project,source));
      const result=await evaluate(`(async()=>{const img=new Image();img.src='data:image/png;base64,${src.toString('base64')}';await img.decode();const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;canvas.getContext('2d').drawImage(img,0,0);return {width:canvas.width,height:canvas.height,data:canvas.toDataURL('image/webp',0.83).split(',')[1]}})()`);
      const img=Buffer.from(result.data,'base64');fs.writeFileSync(path.join(project,'public/images',target),img);console.log({width:result.width,height:result.height,original:src.length,optimized:img.length});return;
    }
    const url=process.argv[2] || require('node:url').pathToFileURL(path.join(project,'dist/index.html')).href;
    const output=path.join(project,'qa-output');fs.mkdirSync(output,{recursive:true});
    const screenshot=async name=>{const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(output,name+'.png'),Buffer.from(shot.data,'base64'));};
    for(const w of [320,375,390,520,521,768,860,861,1024,1440,1536]) {
      const h=w===1536?696:w<=860?844:900;
      await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<=860});
      await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
      await send('Page.navigate',{url});await sleep(550);
      const info=await evaluate(`({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,img:document.querySelector('.hero-image').naturalWidth,hero:Math.round(document.querySelector('.hero').getBoundingClientRect().height),overflow:[...document.querySelectorAll('main *')].filter(x=>x.getBoundingClientRect().right>innerWidth+2&&getComputedStyle(x).position!=='absolute').map(x=>x.tagName+'.'+x.className).slice(0,8)})`);
      assert(info.scrollWidth<=w && info.img>0 && !info.overflow.length, 'Viewport '+w+'px '+JSON.stringify(info));
      if(w===1536){const r=await evaluate(`(()=>{const hero=document.querySelector('.hero').getBoundingClientRect();const button=document.querySelector('.hero-content .button').getBoundingClientRect();const bottom=document.querySelector('.hero-bottom').getBoundingClientRect();return {hero:hero.height,button:button.bottom,bottom:bottom.top,height:innerHeight}})()`);assert(r.hero<=r.height&&r.button<r.bottom,'Short desktop hero fits '+JSON.stringify(r));} if([320,390,861,1440,1536].includes(w)) await screenshot(w+'-hero');
      if(w===390||w===1440){for(const section of ['estudio','servicios','metodologia','experiencias','contacto']){await evaluate(`document.querySelector('#${section}').scrollIntoView({behavior:'instant'})`);await sleep(250);if(section==='estudio'){assert(await evaluate(`document.querySelector('.about-photo img').naturalWidth>0`),'About photograph loads');}await screenshot(w+'-'+section);}}
      if(w===390||w===1440){for(const id of ['name','email','interest','message']){await evaluate(`document.querySelector('#${id}').focus()`);await sleep(80);const focus=await evaluate(`(()=>{const el=document.querySelector('#${id}');const s=getComputedStyle(el);return {outline:s.outlineStyle,bottom:s.borderBottomColor,shadow:s.boxShadow,focused:document.activeElement===el}})()`);assert(focus.outline==='none'&&focus.shadow!=='none'&&focus.bottom==='rgb(52, 67, 49)','underlined focus '+id+' at '+w+'px '+JSON.stringify(focus));}await evaluate(`document.querySelector('#message').scrollIntoView({block:'center',behavior:'instant'})`);await sleep(150);await screenshot(w+'-focused-form');await evaluate(`document.activeElement.blur()`);}
      if(w===390){await evaluate(`scrollTo(0,0);document.querySelector('.menu-toggle').click()`);assert(await evaluate(`!document.querySelector('.mobile-nav').hidden && document.querySelector('.menu-toggle').getAttribute('aria-expanded')==='true'`),'mobile menu opens');await screenshot('390-menu');await evaluate(`document.querySelector('#mobile-nav a').click()`);assert(await evaluate(`document.querySelector('.mobile-nav').hidden`),'mobile menu closes on navigation');await evaluate(`document.querySelectorAll('.service-item summary')[1].click()`);await sleep(250);assert(await evaluate(`document.querySelectorAll('.service-item[open]').length===1 && document.querySelectorAll('.service-item')[1].open`),'service accordion switches');await evaluate(`document.querySelector('[data-review-next]').click()`);await sleep(250);assert(await evaluate(`document.querySelector('#review-name').textContent==='Diego M.'`),'review carousel changes');await evaluate(`document.querySelector('#name').value='Prueba';document.querySelector('#email').value='prueba@example.com';document.querySelector('#interest').selectedIndex=1;document.querySelector('#message').value='Consulta de prueba';document.querySelector('#contact-form button').click()`);assert(await evaluate(`!document.querySelector('#form-feedback').hidden`),'demo form validates and shows feedback');}
    }
    assert(!errors.length, 'No JavaScript exceptions: '+JSON.stringify(errors));
  } finally { chrome.kill(); }
})().catch(error=>{console.error(error);process.exitCode=1});
