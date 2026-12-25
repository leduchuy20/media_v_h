// Test trên Chromium giả lập điện thoại. Chạy: node tests/test.mjs <thư mục video tạo bằng tests/tao-video.py> [thư mục node_modules có hls.js, video.js@8, plyr, shaka-player]
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(process.env.PW_DIR ? process.env.PW_DIR + '/x.js' : import.meta.url);
const { chromium } = require('playwright');
const GOC = path.resolve(import.meta.dirname, '..'), TV = process.argv[2], TVIEN = process.argv[3], ANH = process.env.ANH;
const CSP = "default-src 'self'; script-src 'nonce-abc'; style-src 'nonce-abc'; media-src 'self'; require-trusted-types-for 'script'";
// Giả trang kiểu YouTube: CSP chặt, trang liên tục đặt lại style của video, có lớp điều khiển riêng, cha có transform
const TRANG = `<!DOCTYPE html><html><head><meta name=viewport content="width=device-width"><title>Trang thử</title>
<style nonce=abc>body{margin:0}.vo{transform:translateZ(0);position:relative;height:220px;overflow:hidden}.vo>div{position:absolute;top:0;left:0;width:100%}.dk{position:absolute;z-index:9999;bottom:0;color:red;background:#fff}</style></head>
<body><div class=vo><div class=ch><video src=/a.webm muted playsinline></video><span class=dk>DK GOC</span></div></div><p>noi dung</p>
<script nonce=abc>const v=document.querySelector('video');window.cham=0;document.querySelector('.vo').addEventListener('click',()=>window.cham++);
setInterval(()=>{v.style.width='390px';v.style.height='220px';v.style.left='0px';v.style.top='-3px'},100);v.play()</script></body></html>`;
// Trang tự can thiệp vào hướng xoay
const X_KHUNG = '<div id=pl style="height:200px"><div class=media><video id=m src=/a.webm muted autoplay playsinline style="width:400px;height:200px"></video></div></div>';
const KHAC = {
  '/dai': '<video id=m src=/d.webm muted playsinline style="width:400px;height:200px"></video>',
  '/nham': '<div class="top-banner ads"><video id=q src=/c.webm muted loop autoplay playsinline style="width:844px;height:200px"></video></div><div class=phim><video id=m src=/a.webm playsinline style="width:400px;height:180px"></video></div>',
  '/nham2': '<div><video id=q src=/c.webm muted loop autoplay playsinline style="width:844px;height:200px"></video></div><div class=phim><video id=m src=/a.webm playsinline style="width:300px;height:170px"></video></div>',
  '/doi': '<div class=mot><video id=m src=/a.webm playsinline style="width:400px;height:180px"></video></div><div class=hai><video id=h src=/b.webm playsinline style="width:400px;height:180px"></video></div>',
  // Như JW Player 8: màn hình xoay ngang lúc đang phát thì trang tự đưa khung của nó lên toàn màn hình
  '/jw': '<div id=jw style="position:relative;height:220px"><div class=wrap><div class=media style="height:220px"><video id=m src=/a.webm muted autoplay playsinline style="width:400px;height:200px"></video></div><div class=dk style="position:absolute;bottom:0;color:red;background:#fff">DK JW</div><div class=jw-captions style="position:absolute;bottom:20px"></div></div></div><script>window.goiJW=0;let k=0;setInterval(()=>{document.querySelector(".jw-captions").innerHTML="<div><span>Câu  thứ "+(++k%2?"nhất":"hai")+"</span></div><div>dòng dưới</div>"},700);const v=document.querySelector("video");screen.orientation.addEventListener("change",()=>{goiJW++;if(!v.paused)document.getElementById("jw").requestFullscreen()})</script>',
  // Phụ đề trang tự vẽ: mỗi câu 3 giây, nghỉ 0,5 giây cuối
  '/ve': '<div style="height:200px"><video id=m src=/b.webm muted playsinline style="width:400px;height:200px"></video><div class=vjs-text-track-display></div></div><script>const v=document.querySelector("video"),o=document.querySelector(".vjs-text-track-display");(function f(){const t=v.currentTime,x=t%3<2.5?"Câu số "+Math.floor(t/3):"";if(o.textContent!==x)o.textContent=x;requestAnimationFrame(f)})()</script>',
  '/track': '<video id=m src=/b.webm muted playsinline style="width:400px;height:200px"></video><script>const k=document.querySelector("video").addTextTrack("subtitles","Anh","en");k.mode="hidden";for(let i=0;i<10;i++)k.addCue(new VTTCue(i*4,i*4+3,"T"+i))</script>',
  // A: quảng cáo bật tab khi chạm (popunder), nghe ở nhiều kiểu
  '/pop': '<script>window.D={};for(const [n,o] of [["document",document],["window",window]])for(const t of ["click","pointerdown","pointerup","mousedown","touchstart","touchend"])for(const c of [true,false])o.addEventListener(t,()=>{const k=t+(c?" capture":" bubble")+" "+n;D[k]=(D[k]||0)+1},c)</script><div class=phim><video id=m src=/d.webm muted autoplay playsinline style="width:640px;height:200px"></video></div>',
  // B: quảng cáo giữa phim bằng thẻ video riêng, mốc 60 giây, tua qua mốc là chạy
  '/giua': '<div id=pl style="position:relative;height:200px"><div class=media><video id=m src=/d.webm muted autoplay playsinline style="width:640px;height:200px"></video></div></div><script>{const v=document.querySelector("#m");let xong=0;v.addEventListener("timeupdate",()=>{if(!xong&&v.currentTime>=60){xong=1;v.pause();const o=document.createElement("div");o.className="ad-container";o.style="position:absolute;inset:0;z-index:99";const q=document.createElement("video");q.id="q";q.src="/c.webm";q.muted=true;q.playsInline=true;q.style="width:640px;height:200px";const b=document.createElement("button");b.id="bo";b.textContent="Bỏ qua";b.style="position:absolute;right:0;bottom:0";const het=()=>{o.remove();v.play()};b.onclick=het;q.onended=het;o.append(q,b);document.getElementById("pl").append(o);q.play()}})}</script>',
  // C: quảng cáo thay nguồn trong cùng thẻ video, chặn tua khi đang quảng cáo
  '/cung': '<div id=pl style="position:relative;height:200px"><div class=media><video id=m src=/d.webm muted autoplay playsinline style="width:640px;height:200px"></video></div></div><script>{const v=document.querySelector("#m");let xong=0,t0=0;v.addEventListener("timeupdate",()=>{if(!xong&&v.currentTime>=60){xong=1;t0=v.currentTime;v.src="/c.webm";v.play();const b=document.createElement("button");b.id="bo";b.textContent="Bỏ qua";b.style="position:absolute;right:0;bottom:0;z-index:99";document.getElementById("pl").append(b);const het=()=>{b.remove();v.onended=null;v.src="/d.webm";v.onloadedmetadata=()=>{v.onloadedmetadata=null;v.currentTime=t0;v.play()}};b.onclick=het;v.onended=het}})}</script>',
  // Chất lượng: mỗi trang một thư viện phát, biến đều giấu trong hàm như web thật
  '/cl-hls': '<video id=m muted playsinline style="width:640px;height:200px"></video><script src=/lib/hls.js/dist/hls.min.js></script><script>{const v=document.querySelector("video"),h=new Hls({maxBufferLength:6});h.loadSource("/hls/m.m3u8");h.attachMedia(v);v.play()}</script>',
  '/cl-mot': '<video id=m muted playsinline style="width:640px;height:200px"></video><script src=/lib/hls.js/dist/hls.min.js></script><script>{const h=new Hls();h.loadSource("/hls/mot.m3u8");h.attachMedia(document.querySelector("video"));document.querySelector("video").play()}</script>',
  '/cl-dau': '<video id=m muted playsinline style="width:640px;height:200px"></video><script src=/lib/hls.js/dist/hls.min.js></script><script>var trinh={hls:new Hls({maxBufferLength:6})};trinh.hls.loadSource("/hls/m.m3u8");trinh.hls.attachMedia(document.querySelector("video"));document.querySelector("video").play()</script>',
  '/cl-jw': '<div id=jw style="height:200px"><video id=m muted playsinline style="width:640px;height:200px"></video></div><script src=/lib/hls.js/dist/hls.min.js></script><script>{const H=Hls;delete window.Hls;const v=document.querySelector("video"),h=new H({maxBufferLength:6});let k=0;h.loadSource("/hls/m.m3u8");h.attachMedia(v);v.play();window.jwplayer=i=>i?{}:{getContainer:()=>document.getElementById("jw"),getQualityLevels:()=>h.levels.length?[{label:"Auto"},...h.levels.map((l,i)=>({i,label:l.height+"p",width:l.width,height:l.height,bitrate:l.bitrate})).reverse()]:[],getCurrentQuality:()=>k,setCurrentQuality(x){k=x;h.nextLevel=x?3-x:-1}}}</script>',
  '/cl-vjs': '<video id=m class=video-js muted playsinline style="width:640px;height:200px"></video><script src=/lib/video.js/dist/video.min.js></script><script>{const p=videojs("m",{html5:{vhs:{overrideNative:true}}});p.src({src:"/hls/m.m3u8",type:"application/x-mpegURL"});p.muted(true);p.play()}</script>',
  '/cl-shaka': '<video id=m muted playsinline style="width:640px;height:200px"></video><script src=/lib/shaka-player/dist/shaka-player.compiled.js></script><script>(async()=>{const v=document.querySelector("video"),p=new shaka.Player();await p.attach(v);p.configure({streaming:{bufferingGoal:6,preferNativeHls:false}});await p.load("/hls/m.m3u8");v.play()})()</script>',
  '/cl-plyr': '<link rel=stylesheet href=/lib/plyr/dist/plyr.css><video id=m muted playsinline style="width:640px;height:200px"><source src=/a.webm type=video/webm size=720><source src=/b.webm type=video/webm size=360></video><script src=/lib/plyr/dist/plyr.min.js></script><script>new Plyr("#m",{iconUrl:"/x.svg",loadSprite:false,blankVideo:"",quality:{default:720,options:[720,360]}});document.querySelector("video").play()</script>',
  // Phần đệm mức thấp còn dài phía trước, ước tính mạng thấp: hls.js giữ hết phần đó khi đổi mức
  '/cl-ket': '<video id=m muted playsinline style="width:640px;height:200px"></video><script src=/lib/hls.js/dist/hls.min.js></script><script>{const v=document.querySelector("video"),h=new Hls({startLevel:0,maxBufferLength:40});Object.defineProperty(h,"bandwidthEstimate",{get:()=>40000});h.on("hlsManifestParsed",()=>{h.loadLevel=0});h.on("hlsFragBuffered",(e,d)=>{if(d.frag.sn===5&&h.manualLevel===0)h.loadLevel=1});h.loadSource("/hls/m.m3u8");h.attachMedia(v);v.play()}</script>',
  // JW Player bỏ qua lần chọn đầu, chọn lại mới ăn
  '/cl-jwket': '<div id=jw style="height:200px"><video id=m src=/a.webm muted autoplay playsinline style="width:640px;height:200px"></video></div><script>window.goi=0;window.jwplayer=i=>i?{}:{getContainer:()=>document.getElementById("jw"),getQualityLevels:()=>[{label:"Auto"},{label:"1080p",height:1080,width:1920},{label:"240p",height:240,width:426}],getCurrentQuality:()=>goi?1:2,setCurrentQuality:i=>{goi++;if(goi===2){const v=document.querySelector("video");Object.defineProperty(v,"videoWidth",{value:1920,configurable:true});Object.defineProperty(v,"videoHeight",{value:1080,configurable:true})}}}</script>',
  // video.js: trang tự động đã chọn sẵn mức cao nhất nhưng phía trước còn đệm mức thấp
  '/cl-vjsket': '<video id=m class=video-js muted playsinline style="width:640px;height:200px"></video><script src=/lib/video.js/dist/video.min.js></script><script>{const p=videojs("m",{html5:{vhs:{overrideNative:true,limitRenditionByPlayerDimensions:false}}});p.src({src:"/hls/m.m3u8",type:"application/x-mpegURL"});p.muted(true);p.play();window.sanSang=0;p.one("loadedmetadata",()=>{const k=p.tech(true).vhs;k.representations().forEach(r=>r.enabled(r.height===144));setTimeout(()=>{const d=k.playlistController_,m=d.main().playlists;m.forEach(x=>delete x.disabled);d.switchMedia_(m.find(x=>x.attributes.RESOLUTION.height===720),"abr");setTimeout(()=>{sanSang=1},400)},5000)})}</script>',
  '/cl-may': '<video id=m src=/hls/m.m3u8 muted autoplay playsinline style="width:640px;height:200px"></video>',
  '/cl-yt': '<div class=html5-video-player><video id=m src=/a.webm muted autoplay playsinline style="width:640px;height:200px"></video></div><script>{let q="auto";Object.assign(document.querySelector(".html5-video-player"),{getAvailableQualityData:()=>[{qualityLabel:"1080p Premium",quality:"hd1080",isPlayable:false},{qualityLabel:"720p60",quality:"hd720",isPlayable:true},{qualityLabel:"360p",quality:"medium",isPlayable:true}],getPreferredQuality:()=>q,setPlaybackQualityRange(a,b){q=a;window.goiYT=[a,b]}})}</script>',
  // Băng thông, mạng chậm, máy chủ ngắt: từ mảnh thứ 5 trở đi máy chủ trở chứng theo tên thư mục
  ...Object.fromEntries(['hls', 'hls403', 'hlstreo', 'hlscham'].map(k => ['/ng-' + k, `<video id=m muted playsinline style="width:640px;height:200px"></video><script src=/lib/hls.js/dist/hls.min.js></script><script>{const v=document.querySelector("video"),h=new Hls({maxBufferLength:6});h.loadSource("/${k}/mot.m3u8");h.attachMedia(v);v.play()}</script>`])),
  '/x-thuong': X_KHUNG,
  '/x-nha': X_KHUNG + '<script>document.addEventListener("fullscreenchange",()=>setTimeout(()=>screen.orientation.unlock(),500))</script>',
  '/x-nhaxoay': X_KHUNG + '<script>addEventListener("resize",()=>{if(screen.orientation.type.startsWith("land"))setTimeout(()=>screen.orientation.unlock(),50)})</script>',
  '/x-khoadoc': X_KHUNG + '<script>document.addEventListener("fullscreenchange",()=>setTimeout(()=>screen.orientation.lock("portrait").catch(()=>{}),400))</script>',
  '/x-gianh': X_KHUNG + '<script>{const pl=document.querySelector("#pl");addEventListener("resize",()=>{if(screen.orientation.type.startsWith("land"))pl.requestFullscreen().catch(()=>{})});document.addEventListener("fullscreenchange",()=>{document.fullscreenElement===pl?screen.orientation.lock("landscape"):screen.orientation.unlock()})}</script>',
  '/x-thoat': X_KHUNG + '<script>addEventListener("resize",()=>{if(document.fullscreenElement)document.exitFullscreen()})</script>',
  '/x-khungkhac': X_KHUNG + '<script></script>',
  '/x-cham': '<div id=pl style="height:200px"><video id=m muted playsinline style="width:400px;height:200px"></video></div>',
  '/khoa': '<video id=m src=/a.webm muted autoplay playsinline style="width:400px;height:200px"></video><script>const v=document.querySelector("video");let x=0;v.addEventListener("timeupdate",()=>{if(!v.seeking&&v.currentTime<x+2)x=Math.max(x,v.currentTime)});v.addEventListener("seeking",()=>{if(v.currentTime>x+2)v.currentTime=x});v.addEventListener("ratechange",()=>{if(v.playbackRate!==1)v.playbackRate=1})</script>',
  '/hong': '<video id=m src=/a.webm muted autoplay playsinline style="width:400px;height:200px"></video>',
  '/chua': '<video style="width:400px;height:200px"></video>'
};
const khac = http.createServer((q, r) => phucVu(q, r)), sv = http.createServer((q, r) => phucVu(q, r));
let byteGui = 0;
function phucVu(q, r) {
  let u = q.url.split('?')[0]; const tro = /^\/hls(403|treo|cham)\//.exec(u);
  if (tro) {
    u = u.replace(tro[0], '/hls/');
    if (parseInt(path.basename(u)) >= 5) {
      if (tro[1] === '403') { r.writeHead(403); return r.end(); }
      if (tro[1] === 'treo') return;
      const b = fs.readFileSync(path.join(TV, u)); r.writeHead(200, { 'content-type': 'video/mp4', 'content-length': b.length });
      let i = 0; const nh = setInterval(() => { r.write(b.subarray(i, i += 700)); if (i >= b.length) { clearInterval(nh); r.end(); } }, 300); r.on('close', () => clearInterval(nh)); return;
    }
  }
  if (/\.(m4s|mp4)$/.test(u)) try { byteGui += fs.statSync(path.join(TV, u)).size; } catch (e) {}
  if (u === '/yt') { r.writeHead(200, { 'content-type': 'text/html', 'content-security-policy': CSP }); return r.end(TRANG); }
  if (KHAC[u]) { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return r.end('<!DOCTYPE html><meta name=viewport content="width=device-width"><title>Trang thử</title><body style="margin:0">' + KHAC[u]); }
  if (u === '/nhung') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(`<body style="margin:0"><iframe src="http://127.0.0.1:${khac.address().port}/yt" style="width:100%;height:400px;border:0"></iframe>`); }
  const f = u.startsWith('/lib/') ? path.join(TVIEN || '/khong-co', u.slice(5)) : u.startsWith('/hls/') ? path.join(TV, u) : u === '/may' ? path.join(GOC, 'phat-file.html') : path.join(TV, path.basename(u));
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  const b = fs.readFileSync(f), m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ''), loai = f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.m3u8') ? 'application/vnd.apple.mpegurl' : /\.(m4s|mp4)$/.test(f) ? 'video/mp4' : f.endsWith('html') ? 'text/html; charset=utf-8' : 'video/webm';
  if (m) { const a = +m[1], z = m[2] ? +m[2] : b.length - 1; r.writeHead(206, { 'content-type': loai, 'accept-ranges': 'bytes', 'content-range': `bytes ${a}-${z}/${b.length}`, 'content-length': z - a + 1 }); return r.end(b.subarray(a, z + 1)); }
  r.writeHead(200, { 'content-type': loai, 'accept-ranges': 'bytes', 'content-length': b.length }); r.end(b);
}
await new Promise(k => sv.listen(0, k)); await new Promise(k => khac.listen(0, k));
const G = 'http://127.0.0.1:' + sv.address().port;
let hong = 0; const dung = (ten, ok, them = '') => { if (!ok) hong++; console.log((ok ? 'ĐẠT  ' : 'HỎNG ') + ten + (them !== '' ? '  [' + them + ']' : '')); };
const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const cx = await br.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const cho = ms => new Promise(k => setTimeout(k, ms));
const userscript = fs.readFileSync(path.join(GOC, 'trinh-phat.user.js'), 'utf8');

// Điện thoại giả đang cầm dọc: lock / unlock đổi hướng sau 300 ms, thoát fullscreen thì tự nhả khoá như Chrome Android
const MAY_XOAY = `(()=>{ if (window!==top) return; let khoa=null, huong='portrait-primary', hen=0; const O=ScreenOrientation.prototype; window.nk=[];
 const ap=()=>{clearTimeout(hen);hen=setTimeout(()=>{const m=khoa&&khoa.startsWith('landscape')?'landscape-primary':'portrait-primary';if(m!==huong){huong=m;nk.push(m.split('-')[0]);screen.orientation.dispatchEvent(new Event('change'));dispatchEvent(new Event('orientationchange'));dispatchEvent(new Event('resize'))}},300)};
 Object.defineProperty(O,'type',{configurable:true,get:()=>huong});
 O.lock=function(k){if(!document.fullscreenElement)return Promise.reject(new DOMException('x','SecurityError'));khoa=k;ap();return Promise.resolve()};
 O.unlock=function(){khoa=null;ap()};
 document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement){khoa=null;ap()}},true);})();`;
// Người dùng bấm Back: trình duyệt tự thoát, không qua lệnh exitFullscreen của trang (lệnh đó đang bị giữ lại)
const thoatThat = p => p.evaluate(() => { const f = document.createElement('iframe'); (document.body || document.documentElement).append(f); const g = f.contentWindow.Document.prototype.exitFullscreen; return g.call(document).finally(() => f.remove()); });
async function trang(url, us, truoc) {
  const p = await cx.newPage(); p.loi = [];
  if (truoc) await p.addInitScript(truoc);
  if (us === 'som') await p.addInitScript(userscript);
  p.on('pageerror', e => p.loi.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.loi.push(m.text()); });
  await p.goto(G + url); await p.evaluate(() => localStorage.clear()).catch(() => {}); await cho(500);
  if (us === true) await p.evaluate(userscript);
  const c = await cx.newCDPSession(p);
  const cham = (type, ds) => c.send('Input.dispatchTouchEvent', { type, touchPoints: ds.map(([x, y], id) => ({ x, y, id })) });
  p.cham = async (x, y) => { await cham('touchStart', [[x, y]]); await cham('touchEnd', []); };
  p.vuot = async (x1, y1, x2, y2) => { await cham('touchStart', [[x1, y1]]); for (let i = 1; i <= 8; i++) { await cham('touchMove', [[x1 + (x2 - x1) * i / 8, y1 + (y2 - y1) * i / 8]]); await cho(15); } await cham('touchEnd', []); };
  p.giu = async (x, y, ms, f) => { await cham('touchStart', [[x, y]]); await cho(ms); const k = await f(); await cham('touchEnd', []); return k; };
  p.xoe = async () => { await cham('touchStart', [[380, 110], [460, 110]]); for (let i = 1; i < 8; i++) await cham('touchMove', [[380 - i * 15, 110], [460 + i * 15, 110]]); await cham('touchEnd', []); };
  p.V = f => p.evaluate(`(()=>{const v=document.querySelector('video');return ${f}})()`);
  p.L = s => p.locator('tp-lop ' + s);
  return p;
}

// 1. Userscript trên trang CSP chặt
let p = await trang('/yt', true);
await cho(300);
dung('Nút tròn hiện khi có video', await p.locator('tp-nut .noi').isVisible());
if (ANH) await p.screenshot({ path: ANH + '/1-nut.png' });
await p.locator('tp-nut .noi').tap(); await cho(700);
dung('Vào toàn màn hình', await p.evaluate(() => !!document.fullscreenElement));
await cho(300);
let r = await p.V('JSON.stringify(v.getBoundingClientRect())').then(JSON.parse);
dung('Video phủ kín dù trang đặt lại style', r.x === 0 && r.y === 0 && r.width === 844 && r.height === 390, [r.x, r.y, r.width, r.height]);
dung('Điều khiển gốc bị che', await p.evaluate(() => { const k = document.querySelector('.dk').getBoundingClientRect(); return document.elementFromPoint(k.x + 5, k.y + 5).tagName; }) === 'TP-LOP');
if (ANH) await p.screenshot({ path: ANH + '/2-dieukhien.png' });
await cho(3300); dung('Điều khiển tự ẩn khi đang phát', await p.L('.duoi').evaluate(e => e.classList.contains('an')));
let t = await p.V('v.currentTime');
await p.cham(750, 200); await cho(90); await p.cham(750, 200); await cho(120); await p.cham(750, 200); await cho(300);
let t2 = await p.V('v.currentTime'); dung('Chạm hai lần rồi thêm một lần bên phải: +20 giây', Math.abs(t2 - t - 20) < 2, (t2 - t).toFixed(1));
await cho(900); await p.cham(80, 200); await cho(90); await p.cham(80, 200); await cho(300);
let t3 = await p.V('v.currentTime'); dung('Chạm hai lần bên trái: −10 giây', Math.abs(t3 - t2 + 9) < 2, (t3 - t2).toFixed(1));
await cho(800); await p.cham(422, 200); await cho(90); await p.cham(422, 200); await cho(300);
dung('Chạm hai lần ở giữa: dừng', await p.V('v.paused'));
t = await p.V('v.currentTime'); await p.vuot(300, 110, 511, 115); await cho(400); t2 = await p.V('v.currentTime');
dung('Vuốt ngang 1/4 màn hình tua khoảng 1/4 của 60 giây (trừ đoạn nhận cử chỉ)', Math.abs(t2 - t - 13.1) < 1, (t2 - t).toFixed(1));
await p.vuot(100, 100, 100, 230); await cho(100); dung('Vuốt dọc trái giảm độ sáng', (await p.evaluate(() => __trinhPhat.trangThai.sang)) < 0.8);
await p.V('v.muted=false'); await p.V('v.volume=1'); await p.vuot(760, 100, 760, 230); await cho(100); let am = await p.V('v.volume'); dung('Vuốt dọc phải giảm âm lượng', am < 0.8 && am > 0.2, am.toFixed(2));
await p.V('v.muted=true'); await p.xoe(); await cho(150); dung('Xoè hai ngón: lấp đầy', await p.V('getComputedStyle(v).objectFit') === 'cover');
await p.V('v.play().then(()=>1)'); await cho(200);
let toc = await p.giu(422, 110, 700, () => p.V('v.playbackRate')); await cho(100);
dung('Giữ tay phát 2x, thả về 1x', toc === 2 && await p.V('v.playbackRate') === 1, toc);
const moUI = async () => { if (await p.L('.duoi').evaluate(e => e.classList.contains('an'))) { await cho(700); await p.cham(422, 60); await cho(500); } };
await moUI(); await p.L('[aria-label="Tốc độ phát"]').tap(); await p.L('[data-x="1.5"]').tap();
if (ANH) await p.screenshot({ path: ANH + '/3-tocdo.png' });
await p.V('v.playbackRate=1'); await cho(200); dung('Chọn 1,5x và giữ nguyên khi trang đặt lại', await p.V('v.playbackRate') === 1.5);
await p.L('[aria-label="Đóng bảng"]').tap();
await p.V('(v.currentTime=20,1)'); await cho(300); await moUI(); await p.L('[aria-label="Lặp đoạn A-B"]').tap(); await cho(1200); await p.L('[aria-label="Lặp đoạn A-B"]').tap(); await cho(2200);
t = await p.V('v.currentTime'); dung('Lặp A-B giữ trong đoạn', t > 19.5 && t < 24, t.toFixed(1));
await moUI(); await p.L('[aria-label="Lặp đoạn A-B"]').tap();
// phụ đề
const srt = '1\r\n00:00:00,000 --> 00:01:00,000\r\n<i>Xin chào</i>, đây là phụ đề\r\ntiếng Việt\r\n\r\n2\r\n00:01:00,500 --> 00:01:02,000\r\nhết\r\n';
await p.L('[aria-label="Phụ đề"]').tap();
await p.L('input[type=file]').setInputFiles({ name: 'phim.srt', mimeType: 'application/x-subrip', buffer: Buffer.from(srt) }); await cho(500);
dung('Nạp và hiện phụ đề .srt', await p.L('.pd').textContent() === 'Xin chào, đây là phụ đề\ntiếng Việt');
if (ANH) await p.screenshot({ path: ANH + '/4-phude.png' });
await moUI(); await p.L('[aria-label="Phụ đề"]').tap(); if (ANH) await p.screenshot({ path: ANH + '/5-bangpd.png' });
await p.L('[aria-label="Đóng bảng"]').tap(); await cho(100);
dung('Đọc UTF-16', await p.evaluate(() => { const s = 'Tiếng Việt', b = new Uint8Array(2 + s.length * 2); b[0] = 255; b[1] = 254; [...s].forEach((c, i) => { b[2 + i * 2] = c.charCodeAt(0) & 255; b[3 + i * 2] = c.charCodeAt(0) >> 8; }); return __trinhPhat.giaiMa(b.buffer).replace('\uFEFF', '') === s; }));
// khoá
await moUI(); await p.L('[aria-label="Khoá màn hình"]').tap(); t = await p.V('v.currentTime'); await cho(400); await p.vuot(300, 200, 600, 200); await cho(300);
t2 = await p.V('v.currentTime'); dung('Khoá: vuốt không tua', t2 - t < 3, (t2 - t).toFixed(1));
if (!await p.L('.mo').isVisible()) { await p.cham(422, 200); await cho(450); } await p.L('.mo').tap(); await cho(200);
dung('Chạm không lọt xuống trang', await p.evaluate(() => window.cham) === 0);
await moUI(); await p.L('[aria-label="Đóng trình phát"]').tap(); await cho(500);
dung('Đóng: trả trang về như cũ', await p.evaluate(() => !document.fullscreenElement && !document.querySelector('tp-lop,[data-tp-video],[data-tp-khung]') && document.querySelector('video').getBoundingClientRect().height === 220));
dung('Nút tròn hiện lại', await p.locator('tp-nut .noi').isVisible());
await p.locator('tp-nut .noi').tap(); await cho(600); await thoatThat(p); await cho(500);
dung('Phím Back của Android (thoát fullscreen) cũng đóng', await p.locator('tp-lop').count() === 0);
await p.setViewportSize({ width: 390, height: 844 }); await cho(200); await p.locator('tp-nut .noi').tap(); await cho(700);
if (ANH) await p.screenshot({ path: ANH + '/6-doc.png' });
dung('Màn hình dọc: không nút nào tràn mép', await p.L('.hang').evaluateAll(hs => hs.every(h => [...h.querySelectorAll('button:not([hidden])')].every(b => { const r = b.getBoundingClientRect(); return !r.width || (r.left >= 0 && r.right <= innerWidth); }))));
dung('Không lỗi console / CSP', p.loi.length === 0, p.loi.join(' | ')); await p.close();

// 2. Bookmarklet chạy như dấu trang
p = await trang('/yt', false);
const bm = fs.readFileSync(path.join(GOC, 'bookmarklet.txt'), 'utf8');
const c2 = await cx.newCDPSession(p); await c2.send('Page.navigate', { url: bm }).catch(e => console.log('  navigate:', e.message)); await cho(700);
const quaCSP = await p.locator('tp-nut').count() > 0; console.log('  (bookmarklet qua CDP trên trang CSP chặt: ' + (quaCSP ? 'chạy' : 'không chạy') + ')');
await p.goto(G + '/may'); 
const giaiBM = decodeURIComponent(bm.slice('javascript:'.length)); await p.goto(G + '/yt'); await cho(300); await p.evaluate(giaiBM); await cho(300);
dung('Mã bookmarklet giải ra chạy đúng', await p.locator('tp-nut .noi.goi').count() === 1); await p.evaluate(giaiBM);
dung('Chạy lần hai không tạo nút trùng', await p.locator('tp-nut').count() === 1); await p.close();
// 3. Khung nhúng khác nguồn
p = await trang('/nhung', false); await p.evaluate(giaiBM); await cho(300);
dung('Bookmarklet báo video nằm trong khung nhúng', /khung nhúng/.test(await p.locator('tp-nut .tin').textContent()));
await p.locator('tp-nut .tin button').tap(); await p.waitForURL('**/yt'); dung('Mở riêng được khung nhúng', true); await p.close();
p = await trang('/nhung', false); const fr = p.frames()[1]; await fr.evaluate(userscript); await cho(300); await fr.locator('tp-nut .noi').tap(); await cho(600);
dung('Userscript trong khung không cho fullscreen: phủ kín khung', await fr.evaluate(() => { const r = document.querySelector('video').getBoundingClientRect(); return document.querySelector('[data-tp-khung]').getAttribute('data-tp-khung') === 'phu' && r.width === innerWidth && r.height === innerHeight; })); await p.close();

// 3b. Bản 0.2: chọn đúng video, đổi video, báo lý do
const mo = async (p, giu) => { const o = await p.locator('tp-nut .noi').boundingBox(), x = o.x + 24, y = o.y + 24; giu ? await p.giu(x, y, 750, async () => 0) : await p.cham(x, y); await cho(800); };
const dangXem = p => p.evaluate(() => { const t = __trinhPhat.trangThai; return t.mo ? t.v.id : ''; });
p = await trang('/nham', true); await cho(300); await mo(p); dung('Quảng cáo to đang chạy, phim nhỏ đang dừng: chọn phim', await dangXem(p) === 'm'); await p.close();
p = await trang('/nham2', true); await cho(300); await mo(p); dung('Quảng cáo không mang tên ads: vẫn chọn phim', await dangXem(p) === 'm');
await p.L('[aria-label="Đổi video hoặc báo lỗi"]').tap(); await cho(200);
if (ANH) await p.screenshot({ path: ANH + '/9-doivideo.png' });
dung('Danh sách trong trình phát đủ 2 video, đánh dấu cái đang xem', await p.L('.vd').count() === 2 && await p.L('.vd[aria-current=true]').count() === 1);
await p.L('.vd[aria-current=false]').tap(); await cho(900);
dung('Bấm video khác thì đổi, vẫn toàn màn hình', await dangXem(p) === 'q' && await p.evaluate(() => !!document.fullscreenElement && document.querySelectorAll('[data-tp-video]').length === 1), JSON.stringify([await dangXem(p), await p.evaluate(() => [document.fullscreenElement && document.fullscreenElement.outerHTML.slice(0, 60), document.querySelectorAll('[data-tp-video]').length, __trinhPhat.thongTin().split('\n').pop()])]));
await p.evaluate(() => __trinhPhat.dong()); await cho(400); await p.reload(); await cho(400); await p.evaluate(userscript); await cho(300); await mo(p);
dung('Tải lại trang: nhớ lựa chọn', await dangXem(p) === 'q'); await p.evaluate(() => __trinhPhat.dong()); await cho(400);
await mo(p, true); dung('Giữ nút tròn: mở danh sách, không mở nhầm trình phát', await p.locator('tp-nut .to').isVisible() && await dangXem(p) === '');
if (ANH) await p.screenshot({ path: ANH + '/10-danhsach.png' });
await p.locator('tp-nut .dai', { hasText: 'Quên' }).tap(); await cho(200); await p.locator('tp-nut .to [aria-label="Đóng danh sách"]').tap(); await cho(200); await mo(p);
dung('Quên lựa chọn: về lại phim', await dangXem(p) === 'm', await dangXem(p));
dung('Không lỗi console', p.loi.length === 0, p.loi.join(' | ')); await p.close();
p = await trang('/doi', true); await cho(400); await mo(p); dung('Hai video ngang nhau: hỏi thay vì đoán', await p.locator('tp-nut .to').isVisible() && await dangXem(p) === '');
await p.locator('tp-nut .vd').nth(1).tap(); await cho(900); dung('Chọn xong thì mở và phát', (await dangXem(p)) !== '' && await p.evaluate(() => !__trinhPhat.trangThai.v.paused)); await p.close();
p = await trang('/khoa', true); await cho(400); await mo(p);
await p.evaluate(() => { const t = __trinhPhat; window.b = []; new MutationObserver(() => window.b.push(document.querySelector('tp-lop').shadowRoot.querySelector('.bao').textContent)).observe(document.querySelector('tp-lop').shadowRoot, { subtree: true, childList: true, characterData: true }); });
await p.cham(750, 100); await cho(90); await p.cham(750, 100); await cho(1300); dung('Trang khoá tua: báo lý do', await p.evaluate(() => b.includes('Trang này không cho tua tới đoạn đó.')));
if (await p.L('.duoi').evaluate(e => e.classList.contains('an'))) { await p.cham(422, 100); await cho(500); } await p.L('[aria-label="Tốc độ phát"]').tap(); await p.L('[data-x="2"]').tap(); await cho(700);
dung('Trang khoá tốc độ: nhường và báo, không giằng co', await p.evaluate(() => b.some(x => /tự giữ tốc độ/.test(x)) && __trinhPhat.trangThai.tocDo === 1)); 
await p.evaluate(() => { document.querySelector('video').remove(); }); await cho(600);
dung('Trang gỡ video: đóng gọn và báo', /thay video/.test(await p.locator('tp-nut .tin').textContent()) && await p.locator('tp-lop').count() === 0); await p.close();
p = await trang('/hong', true); await cho(400); await mo(p); await p.evaluate(() => { document.querySelector('video').src = '/khongco.mp4?token=bimat'; }); await cho(900);
const tb = await p.L('.bao').textContent(); dung('Link hỏng: báo lý do', /Không tải được video/.test(tb));
if (ANH) await p.screenshot({ path: ANH + '/11-loi.png' });
const tt = await p.evaluate(() => __trinhPhat.thongTin()); console.log(tt.replace(/^/gm, '    ')); dung('Thông tin báo lỗi không lộ địa chỉ', !/token|khongco/.test(tt) && /lỗi 4/.test(tt)); await p.close();
p = await trang('/chua', false); await p.evaluate(giaiBM); await cho(200); dung('Video chưa tải: hướng dẫn bấm phát', /chưa tải/.test(await p.locator('tp-nut .tin').textContent())); await p.close();
p = await trang('/nham2', true); await p.setViewportSize({ width: 390, height: 844 }); await cho(300); await mo(p);
dung('Màn hình dọc: thanh trên không tràn', await p.L('.tren').evaluate(h => [...h.querySelectorAll('button')].every(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }))); await p.close();

// 3c. Bản 0.3: vuốt trên nút, xem tiếp, nhớ tốc độ, ẩn nút
p = await trang('/dai', true); await cho(300); await mo(p); await p.V('(v.pause(),1)'); await cho(300);
const nutTua = await p.L('.giua [aria-label="Tới 10 giây"]').boundingBox(), nx = nutTua.x + 27, ny = nutTua.y + 27;
t = await p.V('v.currentTime'); await p.vuot(nx, ny, nx + 211, ny); await cho(500); t2 = await p.V('v.currentTime');
dung('Vuốt bắt đầu trên nút: tua theo tay, không bấm nhầm nút', Math.abs(t2 - t - 26.3) < 1.5 && await p.V('v.paused'), (t2 - t).toFixed(1));
await cho(300); await p.cham(nx, ny); await cho(400); t3 = await p.V('v.currentTime'); dung('Chạm gọn trên nút vẫn là bấm nút', Math.abs(t3 - t2 - 10) < 1, (t3 - t2).toFixed(1));
await p.cham(422, 195); await cho(500); dung('Nút phát vẫn chạy', !await p.V('v.paused'));
await p.V('(v.currentTime=200,1)'); await cho(300); await p.L('[aria-label="Tốc độ phát"]').evaluate(b => b.click()); await p.L('[data-x="1.5"]').tap(); await cho(200);
await p.evaluate(() => __trinhPhat.dong()); await cho(300);
await p.goto(G + '/dai?utm_source=x&t=5'); await cho(300); await p.evaluate(userscript); await cho(200); await mo(p);
dung('Mở lại trang: mời xem tiếp', /^Xem tiếp từ 3:2\d$/.test(await p.L('.tiep:not(.qc)').textContent()) && await p.L('.tiep:not(.qc)').isVisible(), await p.L('.tiep:not(.qc)').textContent());
dung('Nhớ tốc độ 1,5x', await p.V('v.playbackRate') === 1.5);
if (ANH) await p.screenshot({ path: ANH + '/12-tiep.png' });
await p.L('.tiep:not(.qc)').tap(); await cho(500); t = await p.V('v.currentTime'); dung('Bấm là nhảy tới chỗ cũ', t >= 199 && t < 206, t.toFixed(1));
await p.V('(v.currentTime=v.duration-5,1)'); await cho(300); await p.evaluate(() => __trinhPhat.dong()); await cho(200);
dung('Xem gần hết thì quên chỗ cũ', await p.evaluate(() => localStorage.getItem('tp.web')) === '{}');
await p.goto(G + '/dai?v=khac'); await cho(300); await p.evaluate(userscript); await cho(200); await mo(p); dung('Trang video khác: không mời nhầm', !await p.L('.tiep:not(.qc)').isVisible());
await p.evaluate(() => __trinhPhat.dong()); await cho(400); await mo(p, true); await p.locator('tp-nut .dai', { hasText: 'Ẩn nút tròn' }).tap(); await cho(300);
dung('Ẩn nút tròn, có báo cách mở lại', !await p.locator('tp-nut .noi').isVisible() && /ba ngón/.test(await p.locator('tp-nut .tin').textContent()));
if (ANH) await p.screenshot({ path: ANH + '/13-an.png' });
await p.reload(); await cho(300); await p.evaluate(userscript); await cho(1300); dung('Tải lại vẫn ẩn', !await p.locator('tp-nut .noi').isVisible());
const c3 = await cx.newCDPSession(p); await c3.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [[300, 250, 0], [380, 250, 1], [460, 250, 2]].map(([x, y, id]) => ({ x, y, id })) }); await cho(80); await c3.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await cho(300);
dung('Chạm ba ngón gọi lại danh sách', await p.locator('tp-nut .to').isVisible()); await p.locator('tp-nut .dai', { hasText: 'Hiện lại' }).tap(); await cho(200);
await p.reload(); await cho(300); await p.evaluate(userscript); await cho(300); dung('Hiện lại thì giữ sau khi tải lại', await p.locator('tp-nut .noi').isVisible());
dung('Không lỗi console', p.loi.length === 0, p.loi.join(' | ')); await p.close();

// 3d. Trang tự giành toàn màn hình (JW Player)
const tren = p => p.evaluate(() => document.elementFromPoint(innerWidth / 2, 100).tagName);
p = await trang('/jw', true); await cho(400); await mo(p);
await p.evaluate(() => screen.orientation.dispatchEvent(new Event('change'))); await cho(600);
dung('Xoay màn hình: trang không giành được toàn màn hình', await tren(p) === 'TP-LOP' && await p.evaluate(() => document.fullscreenElement && document.fullscreenElement.className) === 'media', await tren(p) + ' ' + await p.evaluate(() => goiJW));
await p.evaluate(() => document.getElementById('jw').requestFullscreen()); await cho(700);
dung('Trang vẫn cố giành bằng cách khác: trả lại trình phát của mình', await tren(p) === 'TP-LOP' && await dangXem(p) === 'm', await tren(p));
const pd1 = await p.L('.pd').textContent(); await cho(900); const pd2 = await p.L('.pd').textContent();
dung('Phụ đề do trang tự vẽ hiện trong trình phát và đổi theo câu', /^Câu thứ (nhất|hai)\ndòng dưới$/.test(pd1) && /^Câu thứ/.test(pd2), pd1.replace('\n', ' / '));
if (ANH) await p.screenshot({ path: ANH + '/14-pdtrang.png' });
const muc = (p, chu) => p.locator('tp-lop .dai').filter({ hasText: chu }), chuPD = p => p.L('.pd').textContent();
const moPD = async p => { if (!await p.L('.bang').isVisible()) { await p.L('[aria-label="Phụ đề"]').evaluate(b => b.click()); await cho(200); } };
await moPD(p); await muc(p, 'Tắt phụ đề').tap(); await cho(400);
dung('Tắt được phụ đề của trang', await chuPD(p) === '' && await p.L('.gach').count() === 1);
if (ANH) await p.screenshot({ path: ANH + '/17-tatpd.png' });
await p.L('input[type=file]').setInputFiles({ name: 'rieng.srt', mimeType: '', buffer: Buffer.from(srt) }); await cho(500);
dung('Mở file riêng thì file riêng được ưu tiên', /^Xin chào/.test(await p.L('.pd').textContent()));
await moPD(p); if (ANH) await p.screenshot({ path: ANH + '/18-nguonpd.png' });
await muc(p, 'Phụ đề của trang').tap(); await cho(400); const n1 = await chuPD(p); await muc(p, 'File: rieng.srt').tap(); await cho(300); const n2 = await chuPD(p);
dung('Đổi qua lại giữa file và phụ đề của trang', /^Câu thứ/.test(n1) && /^Xin chào/.test(n2), n1.replace('\n', ' / '));
await muc(p, 'Tắt phụ đề').tap(); await cho(900); dung('Đang có file mà tắt: phụ đề của trang không hiện thay', await chuPD(p) === '');
await muc(p, 'Hiện phụ đề').tap(); await cho(300); dung('Bật lại thì hiện đúng file cũ', /^Xin chào/.test(await chuPD(p)));
await muc(p, 'Tắt phụ đề').tap(); await p.L('[aria-label="Đóng bảng"]').tap();
await p.evaluate(() => __trinhPhat.dong()); await cho(500); dung('Đóng xong thì thoát hẳn toàn màn hình', await p.evaluate(() => !document.fullscreenElement && !document.querySelector('tp-lop')));
await p.evaluate(() => screen.orientation.dispatchEvent(new Event('change'))); dung('Đóng rồi thì trang lại nhận sự kiện xoay như thường', await p.evaluate(() => goiJW) === 2); await p.close();
p = await trang('/jw', 'som'); await cho(400); await mo(p);
await p.evaluate(() => { window.dem = 0; document.addEventListener('fullscreenchange', () => dem++); screen.orientation.dispatchEvent(new Event('change')); }); await cho(600);
dung('Script chạy sớm: trang không nhận được sự kiện xoay, không chớp', await p.evaluate(() => goiJW === 0 && dem === 0) && await tren(p) === 'TP-LOP');
await p.evaluate(() => __trinhPhat.dong()); await cho(400); dung('Chạy sớm: không lỗi console', p.loi.length === 0, p.loi.join(' | ')); await p.close();
p = await trang('/yt', 'som'); await cho(500); await p.locator('tp-nut .noi').tap(); await cho(700);
dung('Chạy sớm trên trang CSP chặt: nút hiện và mở được', await p.evaluate(() => !!document.fullscreenElement) && p.loi.length === 0, p.loi.join(' | ')); await p.close();

// 3e. Lặp và nhảy theo câu phụ đề
const srtCau = Array.from({ length: 12 }, (_, i) => { const g = x => '00:00:' + x.toFixed(3).padStart(6, '0').replace('.', ','); return `${i + 1}\n${g(i * 4 + 1)} --> ${g(i * 4 + 3)}\nCâu ${i + 1}\n\n${i + 1}\n${g(i * 4 + 1)} --> ${g(i * 4 + 3)}\nDòng Anh ${i + 1}\n`; }).join('\n');
// Theo dõi từng khung hình để biết đoạn lặp có lấn sang chỗ khác không
const doLap = (p, ms) => p.evaluate(ms => new Promise(k => { const v = document.querySelector('video'), h = performance.now() + ms; let n = 1e9, x = 0, vong = 0, cu = v.currentTime; (function f() { const t = v.currentTime; n = Math.min(n, t); x = Math.max(x, t); if (t < cu - 0.5) vong++; cu = t; performance.now() < h ? requestAnimationFrame(f) : k([+n.toFixed(2), +x.toFixed(2), vong]); })(); }), ms);
const bam = (p, nhan) => p.L(`[aria-label="${nhan}"]`).evaluate(b => b.click());
const [TRUOC, LAP, SAU] = ['Câu phụ đề trước', 'Lặp câu phụ đề này', 'Câu phụ đề sau'];
p = await trang('/dai', true); await mo(p); await p.V('(v.play(),1)'); await cho(300);
dung('Chưa có phụ đề thì không hiện nút câu', !await p.L('.cau').isVisible());
await p.L('input[type=file]').setInputFiles({ name: 'cau.srt', mimeType: '', buffer: Buffer.from(srtCau) }); await cho(500);
dung('Có phụ đề thì hiện nút câu', await p.L('.cau').isVisible());
if (ANH) { await p.V('(v.currentTime=5.2,1)'); await cho(400); await p.screenshot({ path: ANH + '/15-cau-ngang.png' }); }
await p.V('(v.pause(),v.currentTime=6.8,1)'); await cho(300);
await bam(p, TRUOC); await cho(250); let cau1 = await p.V('v.currentTime'); await bam(p, TRUOC); await cho(250); let cau0 = await p.V('v.currentTime'); await bam(p, SAU); await bam(p, SAU); await cho(250); let cau3 = await p.V('v.currentTime');
dung('Câu trước: về đầu câu này rồi câu trước nữa; câu sau: đi tiếp', Math.abs(cau1 - 5) < .1 && Math.abs(cau0 - 1) < .1 && Math.abs(cau3 - 9) < .1, [cau1, cau0, cau3]);
dung('Song ngữ cùng lúc tính một câu', await p.L('.bao').textContent() === 'Câu 3/12' && await p.L('.pd').textContent() === 'Câu 3\nDòng Anh 3', await p.L('.bao').textContent());
await bam(p, LAP); await p.V('(v.play(),1)'); await cho(200); let l = await doLap(p, 5200);
dung('Lặp câu giữ đúng trong câu', l[0] >= 8.95 && l[1] <= 11.12 && l[2] >= 2, l);
await bam(p, SAU); await cho(200); l = await doLap(p, 2800); dung('Đang lặp, sang câu sau thì lặp câu đó', l[0] >= 12.95 && l[1] <= 15.12 && l[2] >= 1, l);
await p.evaluate(() => __trinhPhat.trangThai.lech = 1); await cho(500); l = await doLap(p, 2600); dung('Đổi độ trễ thì đoạn lặp dời theo', l[0] >= 13.9 && l[1] <= 16.12, l);
await p.evaluate(() => { __trinhPhat.trangThai.lech = 0; __trinhPhat.trangThai.v.playbackRate = 1; }); await cho(300);
await p.V('(v.playbackRate,1)'); await bam(p, 'Tốc độ phát'); await p.L('[data-x="2"]').evaluate(b => b.click()); await cho(300); l = await doLap(p, 2500); dung('Lặp câu ở 2x không lấn quá xa', l[1] <= 15.25 && l[2] >= 2, l); await p.L('[data-x="1"]').evaluate(b => b.click());
await bam(p, 'Lặp đoạn A-B'); dung('Bấm A-B thì tắt lặp câu, đặt điểm A', await p.evaluate(() => { const s = __trinhPhat.trangThai; return s.cau === null && s.a != null && s.b === null; })); await bam(p, 'Lặp đoạn A-B').catch(() => {}); 
await p.evaluate(() => { const s = __trinhPhat.trangThai; s.a = s.b = null; });
await bam(p, LAP); await bam(p, LAP); await p.V('(v.currentTime=14,1)'); l = await doLap(p, 2000); dung('Tắt lặp thì phát tiếp bình thường', l[1] > 15.5 && l[2] === 0, l);
await p.V('(v.pause(),v.currentTime=45.5,1)'); await cho(200); await bam(p, SAU); await cho(200); dung('Câu cuối thì báo', await p.L('.bao').textContent() === 'Đây là câu cuối cùng');
await p.evaluate(() => __trinhPhat.dong()); await cho(500); await p.setViewportSize({ width: 360, height: 740 }); await cho(200); await mo(p); await p.V('(v.currentTime=45.5,1)'); await cho(500);
dung('Dọc 360px: nút câu không tràn, không đè phụ đề', await p.L('.duoi button').evaluateAll(bs => bs.every(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })) && await p.evaluate(() => { const g = document.querySelector('tp-lop').shadowRoot; return g.querySelector('.pd').getBoundingClientRect().bottom <= g.querySelector('.tg').getBoundingClientRect().top; }));
if (ANH) await p.screenshot({ path: ANH + '/16-cau-doc.png' });
dung('Câu phụ đề: không lỗi console', p.loi.length === 0, p.loi.join(' | ')); await p.close();
p = await trang('/track', true); await mo(p); await p.V('(v.pause(),v.currentTime=9,1)'); await cho(400); await bam(p, SAU); await cho(250);
dung('Track có sẵn của trang cũng nhảy được', Math.abs(await p.V('v.currentTime') - 12) < .1, await p.V('v.currentTime')); await p.close();
// 3f. Tắt phụ đề do trình duyệt vẽ
p = await trang('/track', true); await p.V("(v.textTracks[0].mode='showing',v.textTracks[0].label,1)"); await mo(p); await p.V('(v.pause(),v.currentTime=9,1)'); await cho(300);
await moPD(p); await muc(p, 'Tắt phụ đề').tap(); await cho(300); const k1 = await p.V('v.textTracks[0].mode'); await p.V("(v.textTracks[0].mode='showing',1)"); await cho(400);
dung('Tắt phụ đề do trình duyệt vẽ, trang bật lại cũng giữ tắt', k1 === 'hidden' && await p.V('v.textTracks[0].mode') === 'hidden');
await p.L('[aria-label="Đóng bảng"]').tap(); await bam(p, SAU); await cho(250); dung('Đang tắt vẫn nhảy câu được', Math.abs(await p.V('v.currentTime') - 12) < .1);
await p.evaluate(() => __trinhPhat.dong()); await cho(400); dung('Đóng trình phát: trả phụ đề của trang về như cũ', await p.V('v.textTracks[0].mode') === 'showing');
await p.reload(); await cho(400); await p.V("(v.textTracks[0].mode='showing',1)"); await p.evaluate(userscript); await cho(300); await mo(p); await cho(300);
dung('Tải lại trang vẫn nhớ đang tắt', await p.V('v.textTracks[0].mode') === 'hidden' && await p.L('.gach').count() === 1);
await p.keyboard.press('c'); await cho(300); dung('Phím C bật lại', await p.V('v.textTracks[0].mode') === 'showing');
dung('Tắt phụ đề: không lỗi console', p.loi.length === 0, p.loi.join(' | ')); await p.close();
p = await trang('/dai', true); await mo(p); await moPD(p); dung('Video không có phụ đề rời: nói rõ, không có nút tắt', await muc(p, 'Tắt phụ đề').count() === 0 && /nằm sẵn trong hình/.test(await p.L('.bang').textContent())); await p.close();
p = await trang('/ve', true); await mo(p); await p.V('(v.currentTime=2.8,v.play(),1)'); await cho(7000);   // nghe câu 1, câu 2, đang ở câu 3
await bam(p, SAU); dung('Phụ đề trang tự vẽ: chưa nghe thì báo', /đã nghe/.test(await p.L('.bao').textContent()));
await bam(p, TRUOC); await cho(150); t = await p.V('v.currentTime'); if (t > 8) { await bam(p, TRUOC); await cho(150); t = await p.V('v.currentTime'); }
dung('Phụ đề trang tự vẽ: lùi về câu đã nghe', Math.abs(t - 6) < .6, t.toFixed(2));
await bam(p, LAP); await cho(200); l = await doLap(p, 5500); dung('Phụ đề trang tự vẽ: lặp câu đã nghe', l[0] >= 5.4 && l[1] <= 9 && l[2] >= 1, l);
await bam(p, LAP); await p.V('(v.currentTime=14.8,1)'); await cho(1300); await bam(p, LAP); const cho1 = await p.L('.bao').textContent(); await cho(200); l = await doLap(p, 5500);
dung('Lặp câu đang nghe dở: chờ hết câu rồi lặp', /Hết câu/.test(cho1) && l[0] >= 14.5 && l[1] <= 18.1 && l[2] >= 1, cho1 + ' ' + l);
dung('Phụ đề trang tự vẽ: không lỗi console', p.loi.length === 0, p.loi.join(' | ')); await p.close();

// 3g. Chất lượng
const nhanCL = async p => (await p.L('.bang .dai').allTextContents()).filter(x => !/băng thông/.test(x)), moCL = p => p.L('[aria-label="Chất lượng"]').evaluate(b => b.click());
const denCo = async (p, w) => { for (let i = 0; i < 60; i++) { if (await p.V('v.videoWidth') === w) return true; await cho(250); } return false; };
p = await trang('/cl-yt', 'som'); await cho(400); await mo(p); await moCL(p); let nh = await nhanCL(p);
dung('YouTube: liệt kê mức, bỏ mức trả phí', nh.join() === 'Tự động,720p60,360p', nh); await muc(p, '720p60').tap(); await cho(200);
dung('YouTube: đổi mức', await p.evaluate(() => window.goiYT.join()) === 'hd720,hd720'); await muc(p, 'Tự động').tap(); dung('YouTube: về tự động', await p.evaluate(() => window.goiYT.join()) === 'auto,auto'); await p.close();
p = await trang('/nham2', 'som'); await mo(p); await moCL(p); dung('Trang không có cách đổi: nói rõ', /không để trình phát đổi được/.test(await p.L('.bang').textContent()));
dung('Thông tin báo lỗi có dòng chất lượng', /Chất lượng: không thấy/.test(await p.evaluate(() => __trinhPhat.thongTin()))); await p.close();
p = await trang('/cl-jwket', 'som'); await cho(300); await mo(p); await moCL(p); await muc(p, '1080p').tap(); await cho(1500); const goi1 = await p.evaluate(() => goi); await cho(3500);
dung('Trang không ăn lần chọn đầu: trình phát tự chọn lại, chỉ một lần nữa là đủ', goi1 === 1 && await p.evaluate(() => goi) === 2, goi1 + ' → ' + await p.evaluate(() => goi)); await cho(6000); dung('Đã lên rồi thì không gọi nữa', await p.evaluate(() => goi) === 2); await p.close();
if (!TVIEN) console.log('  (bỏ qua test chất lượng với thư viện thật: thiếu thư mục node_modules)');
else {
  for (const [url, ten, kieu] of [['/cl-hls', 'hls.js giấu trong hàm, trang chỉ để tự động', 'som'], ['/cl-dau', 'hls.js có sẵn trước khi chạy dấu trang', true], ['/cl-jw', 'JW Player', 'som'], ['/cl-vjs', 'video.js', 'som'], ['/cl-shaka', 'Shaka', 'som'], ['/cl-may', 'trình duyệt tự phát .m3u8', 'som']]) {
    p = await trang(url, kieu); await cho(1500); await mo(p); await moCL(p); await cho(1500); nh = await nhanCL(p);
    dung(ten + ': liệt kê mức', nh.join() === 'Tự động,720p,360p,144p', nh.join() || await p.L('.bang').textContent());
    if (nh.length !== 4) { await p.close(); continue; }
    if (ANH && url === '/cl-hls') await p.screenshot({ path: ANH + '/19-cl.png' });
    await muc(p, '144p').tap(); const x1 = await denCo(p, 256); const t1 = await p.V('v.currentTime'); await muc(p, '720p').tap(); const x2 = await denCo(p, 1280); await cho(1200); const t4 = await p.V('v.currentTime');
    dung(ten + ': xuống 144p rồi lên 720p, không mất chỗ đang xem', x1 && x2 && t4 > t1 - .5 && t4 < t1 + 20, [x1, x2, t1.toFixed(1), t4.toFixed(1)]);
    dung(ten + ': vẫn phát, vẫn toàn màn hình', await p.V('!v.paused') && await p.evaluate(() => !!document.fullscreenElement));
    await muc(p, '144p').tap(); await denCo(p, 256); await muc(p, 'Tự động').tap(); await cho(600); dung(ten + ': về tự động', await p.locator('tp-lop .dai.chon').textContent() === 'Tự động');
    if (url === '/cl-hls') {
      await muc(p, '144p').tap(); await p.L('[aria-label="Đóng bảng"]').tap(); await p.reload(); await cho(1500); await mo(p); dung('Nhớ mức đã chọn cho lần sau', await denCo(p, 256)); await moCL(p); dung('Mức đã nhớ được đánh dấu', await p.locator('tp-lop .dai.chon').textContent() === '144p');
    }
    dung(ten + ': không lỗi console', p.loi.length === 0, p.loi.join(' | ')); await p.close();
  }
  p = await trang('/cl-ket', 'som'); await cho(2500); await mo(p); await cho(500); await moCL(p); const k0 = await p.V('[v.videoWidth, v.buffered.end(v.buffered.length-1) - v.currentTime]'), k1 = Date.now();
  await muc(p, '720p').tap(); const k2 = await denCo(p, 1280), k3 = (Date.now() - k1) / 1000; dung('Còn đệm dài mức thấp (hls.js): bấm một lần là lên thẳng 720p, không phải xem hết phần đệm', k0[0] === 256 && k0[1] > 14 && k2 && k3 < 9, [k0.join(), k2, k3.toFixed(1)]);
  await cho(1300); dung('Lên mức xong vẫn phát, bảng cập nhật độ phân giải', await p.V('!v.paused') && /1280×720/.test(await p.L('.bang').textContent())); await p.close();
  p = await trang('/cl-vjsket', 'som'); await cho(500); await mo(p); for (let i = 0; i < 60 && !await p.evaluate(() => window.sanSang); i++) await cho(200); await moCL(p); const j0 = await p.V('v.videoWidth'), j1 = Date.now();
  await muc(p, '720p').tap(); const j2 = await denCo(p, 1280), j3 = (Date.now() - j1) / 1000; dung('video.js đã tự chọn sẵn mức cao: bấm vẫn bỏ phần đệm mức thấp', j0 === 256 && j2 && j3 < 7, [j0, j2, j3.toFixed(1)]); await p.close();
  p = await trang('/cl-mot', 'som'); await cho(1000); await mo(p); await moCL(p); dung('Chỉ có một mức: nói rõ', /chỉ có một mức/.test(await p.L('.bang').textContent())); await p.close();
  p = await trang('/cl-plyr', 'som'); await cho(1000); await mo(p); await moCL(p); nh = await nhanCL(p); dung('Plyr: liệt kê mức, không có tự động', nh.join() === '720p,360p', nh);
  await muc(p, '360p').tap(); await cho(1500); dung('Plyr: đổi mức', await p.V("v.currentSrc.endsWith('b.webm')")); await p.close();
}

// 3k. Trang tự nhả khoá xoay, khoá về dọc, giành hoặc thoát toàn màn hình
for (const [ten, chu] of [['thuong', 'trang không can thiệp'], ['nha', 'trang nhả khoá sau khi vào toàn màn hình'], ['nhaxoay', 'trang nhả khoá khi thấy vừa xoay'], ['khoadoc', 'trang khoá về dọc'], ['gianh', 'trang giành toàn màn hình khi xoay'], ['thoat', 'trang thoát toàn màn hình khi xoay'], ['khungkhac', 'lệnh nhả tới từ khung khác'], ['cham', 'mở lúc phim chưa tải']]) {
  p = await trang('/x-' + ten, 'som', MAY_XOAY + 'window.nhaThat=ScreenOrientation.prototype.unlock;');
  if (ten === 'cham') { await p.evaluate(() => { __trinhPhat.mo(document.querySelector('video')); }); await cho(700); await p.V("(v.src='/a.webm',v.play(),1)"); } else await mo(p);
  if (ten === 'khungkhac') { await cho(500); await p.evaluate(() => nhaThat.call(screen.orientation)); }
  await cho(2600); const x = await p.evaluate(() => [nk.join('>'), __trinhPhat.trangThai.mo, screen.orientation.type.split('-')[0]]);
  dung('Xoay ngang và giữ ngang: ' + chu, x[1] && x[2] === 'landscape' && (ten === 'khungkhac' || x[0] === 'landscape'), x[0]);
  if (ten === 'nha') { await p.L('[aria-label*="oay"]').first().evaluate(b => b.click()); await cho(1500); dung('Tự bấm nút xoay thì vẫn về dọc được, không bị kéo lại', await p.evaluate(() => screen.orientation.type) === 'portrait-primary' || await p.evaluate(() => innerWidth < innerHeight)); }
  await p.evaluate(() => __trinhPhat.dong()); await cho(700); dung('Đóng thì trả về dọc: ' + chu, await p.evaluate(() => screen.orientation.type === 'portrait-primary' && !document.fullscreenElement) && p.loi.length === 0, p.loi.join(' | ')); await p.close();
}

// 3h. Quảng cáo của trang: cú chạm trong trình phát không lọt ra, quảng cáo giữa phim thì báo
p = await trang('/pop', 'som'); await cho(300); await p.evaluate(() => { for (const k in D) delete D[k]; }); await mo(p);
dung('Bấm nút tròn: mở được, trang không nhận cú chạm nào', await p.evaluate(() => !!document.fullscreenElement && !Object.keys(D).length), await p.evaluate(() => Object.keys(D).join()));
const lui = async () => { if (await p.L('.duoi').evaluate(e => e.classList.contains('an'))) { await cho(400); await p.cham(422, 60); await cho(500); } };
await lui(); t = await p.V('v.currentTime'); await p.L('[aria-label="Tới 10 giây"]').tap(); await cho(300); const g1 = await p.V('v.currentTime') - t;
await lui(); let bx = await p.L('.thanh').boundingBox(); await p.cham(bx.x + bx.width / 2, bx.y + 18); await cho(500); const g2 = await p.V('v.currentTime');
await lui(); await p.vuot(bx.x + bx.width / 2, bx.y + 18, bx.x + bx.width / 4, bx.y + 18); await cho(500); const g3 = await p.V('v.currentTime');
dung('Nút tới 10 giây, chạm và kéo thanh thời gian vẫn đúng', Math.abs(g1 - 10) < 1.5 && Math.abs(g2 - 200) < 12 && Math.abs(g3 - 100) < 14, [g1, g2, g3].map(x => x.toFixed(1)));
await p.cham(750, 200); await cho(90); await p.cham(750, 200); await cho(700); await p.vuot(300, 110, 500, 112); await cho(300);
const [cx1] = await Promise.all([p.waitForEvent('filechooser', { timeout: 4000 }).catch(() => null), (async () => { await moPD(p); await p.locator('tp-lop .dai').filter({ hasText: 'Mở file' }).tap(); })()]);
dung('Vẫn mở được hộp chọn file', !!cx1); await p.L('[aria-label="Đóng bảng"]').tap();
dung('Suốt lúc đó trang không nhận cú chạm nào', await p.evaluate(() => !Object.keys(D).length), await p.evaluate(() => Object.keys(D).join()));
await bam(p, 'Đổi video hoặc báo lỗi'); await cho(200); if (ANH) await p.screenshot({ path: ANH + '/20-giucham.png' }); await muc(p, 'Cho trang nhận cú chạm').tap(); await p.L('[aria-label="Đóng bảng"]').tap(); await cho(200);
dung('Tắt giữ cú chạm ở trang này thì trang nhận lại', await p.evaluate(() => D['click capture document'] > 0)); await p.evaluate(() => __trinhPhat.dong()); await cho(500);
await p.reload(); await cho(500); await p.evaluate(() => { for (const k in D) delete D[k]; }); await mo(p); dung('Nhớ lựa chọn đó sau khi tải lại', await p.evaluate(() => D['click capture document'] > 0 && __trinhPhat.thongTin().includes('Giữ cú chạm: tắt')));
await p.evaluate(() => __trinhPhat.dong()); await cho(500); await p.evaluate(() => { for (const k in D) delete D[k]; }); await p.cham(700, 330); await cho(500); dung('Ngoài trình phát thì trang nhận như thường', await p.evaluate(() => D['click capture document'] > 0)); dung('Giữ cú chạm: không lỗi console', p.loi.length === 0, p.loi.join(' | ')); await p.close();
const qcHien = p => p.locator('tp-lop .qc').filter({ hasText: 'quảng cáo' });
for (const [url, ten] of [['/giua', 'thẻ video riêng'], ['/cung', 'chung thẻ video']]) {
  p = await trang(url, 'som'); await cho(500); await mo(p); await cho(700); dung('Quảng cáo ' + ten + ': đang xem phim thì không báo', !await qcHien(p).isVisible());
  await p.vuot(200, 110, 750, 112); await cho(1600); dung('Quảng cáo ' + ten + ': có báo', await qcHien(p).isVisible());
  if (ANH && url === '/giua') await p.screenshot({ path: ANH + '/21-qc.png' });
  await qcHien(p).tap(); await cho(700); const lo = await p.evaluate(() => { const r = document.querySelector('#bo').getBoundingClientRect(); return !document.querySelector('tp-lop') && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).id === 'bo'; });
  dung('Quảng cáo ' + ten + ': thu lại thì bấm được nút Bỏ qua của trang', lo); await p.locator('#bo').tap(); await cho(2200);
  dung('Quảng cáo ' + ten + ': hết thì nhắc mở lại', /Hết quảng cáo/.test(await p.locator('tp-nut .tin').textContent()) && await p.locator('tp-nut .tin').isVisible());
  await mo(p); await cho(700); dung('Quảng cáo ' + ten + ': mở lại đúng phim, không báo nhầm', await dangXem(p) === 'm' && await p.V('!v.paused && v.currentTime > 55') && !await qcHien(p).isVisible());
  dung('Quảng cáo ' + ten + ': không lỗi console', p.loi.length === 0, p.loi.join(' | ')); await p.close();
}
p = await trang('/doi', 'som'); await p.evaluate(() => { document.querySelector('#h').muted = true; return document.querySelector('#h').play(); }); await p.evaluate(() => __trinhPhat.mo(document.querySelector('#m'))); await cho(600); await p.evaluate(() => document.querySelector('#m').play()); await cho(500); await bam(p, 'Phát hoặc dừng'); await cho(900);
dung('Tự bấm dừng khi trang có video khác đang chạy: không báo nhầm quảng cáo', await p.evaluate(() => document.querySelector('#m').paused) && !await qcHien(p).isVisible()); await p.close();

// 3i. Băng thông, mạng chậm hay trang ngắt video
const chuBao = p => p.L('.bao').evaluate(e => e.hidden ? '' : e.textContent);
const doiBao = async (p, re, ms) => { const h = Date.now() + ms; let c = ''; while (Date.now() < h) { c = await chuBao(p); if (re.test(c)) return c; await cho(200); } return false; };
p = await trang('/dai', 'som'); await mo(p); await p.V('(v.play(),1)'); await cho(5500); await moCL(p); await cho(1200); let bt = await p.L('.bang').textContent();
dung('Video phát thẳng file: báo số ước tính', /Phim này ăn\S* ?[\d,]+ (k|M)b\/s/.test(bt) && /Đã xem khoảng/.test(bt) && !/Đang tải về/.test(bt), bt.slice(bt.indexOf('Đã tải')));
await p.V('(v.pause(),1)'); dung('Trang tự dừng video: có báo', !!await doiBao(p, /không phải do bạn bấm/, 2500)); await p.L('[aria-label="Đóng bảng"]').tap(); await bam(p, 'Phát hoặc dừng'); await cho(6500);
await bam(p, 'Phát hoặc dừng'); await cho(1200); dung('Tự bấm dừng thì không báo', !/không phải do bạn/.test(await chuBao(p))); await p.close();
if (TVIEN) {
  byteGui = 0; p = await trang('/ng-hls', 'som'); await cho(800); await mo(p); await cho(6000); await moCL(p); await cho(1100); bt = await p.L('.bang').textContent();
  const do1 = await p.evaluate(() => /tổng ([\d,]+) MB/.exec(__trinhPhat.thongTin())[1].replace(',', '.') * 1e6);
  dung('Đếm đúng dung lượng máy chủ đã gửi', Math.abs(do1 - byteGui) < byteGui * .05 + 6e4, [do1, byteGui]); dung('Bảng có đủ số liệu', /Đang tải về/.test(bt) && /Đã tải sẵn\d+ giây/.test(bt) && /Mỗi giờ phim/.test(bt), bt.slice(bt.indexOf('Băng thông')));
  if (ANH) await p.screenshot({ path: ANH + '/22-bt.png' });
  await p.L('[aria-label="Đóng bảng"]').tap(); await cho(300); 
  const keNhau = p => p.evaluate(() => { const g = document.querySelector('tp-lop').shadowRoot, a = g.querySelector('[aria-label="Chất lượng"]').getBoundingClientRect(), b = g.querySelector('.bt').getBoundingClientRect(); return b.width > 40 && Math.abs(b.left - a.right) < 2 && Math.abs((b.top + b.bottom) - (a.top + a.bottom)) < 4 && [...g.querySelectorAll('.duoi button')].every(x => { const r = x.getBoundingClientRect(); return !r.width || (r.left >= 0 && r.right <= innerWidth + .5); }); });
  dung('Băng thông nằm ngay cạnh độ phân giải', /↓ .+ · [\d,]+ MBphim .+b\/s/.test(await p.L('.bt').textContent()) && await p.L('.bt').isVisible() && await keNhau(p), await p.L('.bt').textContent());
  if (ANH) await p.screenshot({ path: ANH + '/23-bt2.png' });
  await p.L('.bt').tap(); await cho(200); dung('Bấm vào băng thông thì mở bảng', /Đã tải sẵn/.test(await p.L('.bang').textContent())); await p.L('[aria-label="Đóng bảng"]').tap();
  await p.L('input[type=file]').setInputFiles({ name: 'cau.srt', mimeType: '', buffer: Buffer.from(srtCau) }); await cho(1200); dung('Ngang, có thêm nút câu: vẫn cạnh nhau, không tràn', await keNhau(p)); if (ANH) await p.screenshot({ path: ANH + '/24-bt3.png' });
  await p.evaluate(() => __trinhPhat.dong()); await cho(500); await p.setViewportSize({ width: 360, height: 740 }); await cho(200); await mo(p); await cho(1500); if (await p.L('.duoi').evaluate(e => e.classList.contains('an'))) { await p.cham(180, 200); await cho(500); }
  dung('Dọc 360px: vẫn cạnh nhau, không tràn', await keNhau(p)); if (ANH) await p.screenshot({ path: ANH + '/25-bt4.png' });
  await bam(p, 'Lặp đoạn A-B'); await cho(700); await bam(p, 'Lặp đoạn A-B'); await cho(300); dung('Dọc 360px, đang lặp A-B: không tràn', await keNhau(p)); await bam(p, 'Lặp đoạn A-B');
  await moCL(p); await muc(p, 'Ẩn băng thông').tap(); await cho(300); const tat1 = await p.L('.bt').isHidden(); await p.evaluate(() => __trinhPhat.dong()); await p.reload(); await cho(1200); await mo(p); await cho(1500); dung('Tắt được và nhớ sau khi tải lại', tat1 && await p.L('.bt').isHidden());
  await p.evaluate(() => { __trinhPhat.dong(); localStorage.setItem('tp.cauhinh', '{"hienBT":false}'); }); await p.reload(); await cho(1200); await mo(p); await cho(1500); dung('Trang đã lưu cấu hình bản cũ cũng hiện sẵn', !await p.L('.bt').evaluate(e => e.hidden));
  dung('Băng thông: không lỗi console', p.loi.length === 0, p.loi.join(' | ')); await p.close();
  for (const [u, re, ten] of [['/ng-hls403', /từ chối.*mã 403/, 'Máy chủ từ chối: báo mã 403'], ['/ng-hlstreo', /Mạng vẫn thông nhưng máy chủ phim không gửi/, 'Máy chủ im lặng, mạng vẫn tốt: báo do máy chủ'], ['/ng-hlscham', /Mạng chậm/, 'Dữ liệu nhỏ giọt: báo mạng chậm']]) {
    p = await trang(u, 'som'); await cho(500); await mo(p); const c = await doiBao(p, /Mạng|Máy chủ|Không vào|mất mạng/, 40000); dung(ten, re.test(c), c); await p.close();
  }
  p = await trang('/ng-hlstreo', 'som'); await cho(500); await mo(p); await cho(3000); await p.route('**/favicon.ico*', x => x.abort()); const c5 = await doiBao(p, /Mạng|Máy chủ|Không vào|mất mạng/, 40000); dung('Không vào được cả trang: báo do mạng', /Không vào được cả trang/.test(c5), c5); await p.close();
}

// 3l. Bản 0.7: hai dòng phụ đề, nền và độ cao chữ
const srt2 = (chu, d = 0) => Array.from({ length: 12 }, (_, i) => { const g = x => '00:00:' + x.toFixed(3).padStart(6, '0').replace('.', ','); return `${i + 1}\n${g(i * 4 + 1 + d)} --> ${g(i * 4 + 3 + d)}\n${chu} ${i + 1}\n`; }).join('\n');
const tep = (p, ten, chu) => p.L('input[type=file]').setInputFiles({ name: ten, mimeType: '', buffer: Buffer.from(chu) });
const chup = (p, ten) => ANH ? p.screenshot({ path: ANH + '/' + ten + '.png' }) : 0;
const trangThai = (p, f) => p.evaluate(`(()=>{const s=__trinhPhat.trangThai;return ${f}})()`);
const dong2 = p => p.evaluate(() => [...document.querySelector('tp-lop').shadowRoot.querySelectorAll('.pd p')].map(x => x.hidden ? '' : x.textContent));
p = await trang('/dai', true); await mo(p); await tep(p, 'en.srt', srt2('Line')); await cho(200); await p.V('(v.pause(),v.currentTime=9.5,1)');
await moPD(p); const [chon2] = await Promise.all([p.waitForEvent('filechooser'), muc(p, 'Mở file cho dòng thứ hai').tap()]); await chon2.setFiles({ name: 'vi.srt', mimeType: '', buffer: Buffer.from(srt2('Dòng')) }); await cho(500);
let d2 = await dong2(p); dung('Hai file: hiện cả hai dòng', d2[0] === 'Line 3' && d2[1] === 'Dòng 3', d2); await chup(p, '31-haidong');
await moPD(p); await chup(p, '33-bangpd'); await p.L('[aria-label="Tăng Độ trễ dòng hai"]').evaluate(b => { for (let i = 0; i < 8; i++) b.click(); }); await cho(300); d2 = await dong2(p); dung('Độ trễ riêng cho dòng hai', d2[0] === 'Line 3' && d2[1] === '', d2);
await p.L('[aria-label="Giảm Độ trễ dòng hai"]').evaluate(b => { for (let i = 0; i < 8; i++) b.click(); });
const day = () => p.evaluate(() => document.querySelector('tp-lop').shadowRoot.querySelector('.pd').getBoundingClientRect().bottom); const y0 = await day(); await p.L('[aria-label="Tăng Độ cao"]').evaluate(b => { for (let i = 0; i < 8; i++) b.click(); }); await cho(400);
dung('Nâng độ cao thì chữ lên', y0 - await day() > 100, [y0, await day()]); await muc(p, 'Nền tối').tap(); await cho(200); dung('Bật nền sau chữ', await p.L('.pd.nen').count() === 1); await p.L('[aria-label="Đóng bảng"]').tap(); await cho(200); await chup(p, '34-nen');
await moPD(p); await muc(p, 'Dòng hai: vi.srt').tap(); await cho(300); d2 = await dong2(p); dung('Bấm lại thì bỏ dòng hai', d2[0] === 'Line 3' && d2[1] === '', d2); await muc(p, 'Dòng hai: vi.srt').tap();
await muc(p, 'Tắt phụ đề').tap(); await cho(300); d2 = await dong2(p); dung('Tắt phụ đề là tắt cả hai dòng', !d2[0] && !d2[1], d2);
dung('Hai dòng: không lỗi console', p.loi.length === 0, p.loi.join(' | ')); await p.close();
p = await trang('/track', true); await p.V("(v.textTracks[0].mode='showing',1)"); await mo(p); await p.V('(v.pause(),v.currentTime=9,1)'); await cho(300); await moPD(p);
{ const [c] = await Promise.all([p.waitForEvent('filechooser'), muc(p, 'Mở file cho dòng thứ hai').tap()]); await c.setFiles({ name: 'vi.srt', mimeType: '', buffer: Buffer.from(srt2('Dòng')) }); } await cho(500); await p.V('(v.currentTime=9.5,1)'); await cho(300);
d2 = await dong2(p); dung('Phụ đề trình duyệt vẽ + file: tự vẽ cả hai, không đè nhau', d2[0] === 'T2' && d2[1] === 'Dòng 3' && await p.V('v.textTracks[0].mode') === 'hidden', d2);
await moPD(p); await muc(p, 'Dòng hai: vi.srt').tap(); await cho(400); dung('Bỏ dòng hai: trả chữ về cho trình duyệt vẽ', await p.V('v.textTracks[0].mode') === 'showing' && (await dong2(p)).join('') === '');
await p.L('input[type=file]').setInputFiles([]).catch(() => {}); await p.evaluate(() => __trinhPhat.napPhuDe(new File(['1\n00:00:08,000 --> 00:00:12,000\nViệt'], 'v.srt'), true)); await cho(300); await moPD(p); await muc(p, 'Dòng hai: Anh').tap(); await cho(400); d2 = await dong2(p); dung('File làm dòng chính, phụ đề của trang làm dòng hai', d2[0] === 'Việt' && d2[1] === 'T2', d2);
await p.evaluate(() => __trinhPhat.dong()); await cho(300); dung('Đóng: trả phụ đề của trang về như cũ', await p.V('v.textTracks[0].mode') === 'showing'); await p.close();

// 3m. Hẹn giờ tắt
const henGio = async p => { if (!await p.L('.bang').isVisible()) { await bam(p, 'Hẹn giờ tắt'); await cho(200); } };
p = await trang('/dai', true); await mo(p); await p.V('(v.play(),1)'); await henGio(p); await p.L('.ds button').filter({ hasText: '30 phút' }).tap(); await cho(200);
dung('Hẹn 30 phút: ghi giờ dừng, nút sáng', /Sẽ dừng lúc \d\d:\d\d/.test(await p.L('.bang').textContent()) && await p.L('[aria-label^="Hẹn giờ"].bat').count() === 1); await chup(p, '38-hen'); await p.L('[aria-label="Đóng bảng"]').tap();
await trangThai(p, '(s.hen.luc=Date.now()+30000,1)'); await cho(400); dung('Còn 1 phút thì nhắc', /Còn 1 phút/.test(await p.L('.bao').textContent())); await trangThai(p, '(s.hen.luc=Date.now()+500,1)'); await cho(1300);
dung('Tới giờ: dừng, thoát toàn màn hình, báo', await p.V('v.paused') && await p.evaluate(() => !document.fullscreenElement) && /hẹn giờ/.test(await p.locator('tp-nut .tin').textContent()));
await mo(p); await p.V('(v.play(),1)'); await cho(300); dung('Mở lại xem tiếp được, hẹn giờ đã hết', !await p.V('v.paused') && await trangThai(p, 's.hen===null'));
await trangThai(p, '(s.hen={phut:15,luc:Date.now()+1500},1)'); await p.evaluate(() => __trinhPhat.dong()); await p.V('(v.play(),1)'); await cho(3200); dung('Đóng trình phát thì hẹn giờ vẫn chạy', await p.V('v.paused'));
await mo(p); await henGio(p); await p.L('.ds button').filter({ hasText: 'Hết video' }).tap(); await p.L('[aria-label="Đóng bảng"]').tap(); await p.V('(v.addEventListener("ended",()=>window.daHet=1),v.currentTime=v.duration-2,v.play(),1)'); await cho(3500);
dung('Hết video thì dừng trước khi trang kịp sang tập', await p.V('v.paused&&!v.ended') && !await p.evaluate(() => window.daHet), await p.V('v.duration-v.currentTime')); dung('Hẹn giờ: không lỗi console', p.loi.length === 0, p.loi.join(' | ')); await p.close();
// Dọc 360px: thanh trên không tràn
p = await trang('/dai', true); await p.setViewportSize({ width: 360, height: 740 }); await cho(300); await mo(p); await tep(p, 'en.srt', srt2('Line')); await cho(300); await p.V('(v.pause(),v.currentTime=9.5,1)'); await cho(300);
dung('Dọc 360px: mọi nút nằm trong màn hình', await p.L('.tren button:visible, .duoi button:visible').evaluateAll(bs => bs.every(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.width >= 40; }))); await chup(p, '39-doc'); await p.close();
p = await trang('/dai', true); await p.setViewportSize({ width: 640, height: 340 }); await cho(300); await mo(p); await tep(p, 'en.srt', srt2('Line')); await cho(300); await p.V('(v.pause(),1)'); await cho(300);
dung('Ngang 640px: các nút không đè nhau', await p.L('.cg button:visible').evaluateAll(bs => { const r = bs.map(b => b.getBoundingClientRect()); return r.every((a, i) => a.right <= innerWidth && r.every((c, j) => i >= j || a.right <= c.left + 1 || c.right <= a.left + 1 || a.bottom <= c.top + 1 || c.bottom <= a.top + 1)); })); await chup(p, '41-ngang640'); await p.close();

// 4. Trang phát file trong máy
p = await trang('/may', false); await p.setViewportSize({ width: 390, height: 844 });
if (ANH) await p.screenshot({ path: ANH + '/7-may.png', fullPage: true });
await p.locator('#tPD').setInputFiles({ name: 'b.srt', mimeType: '', buffer: Buffer.from(srt) });
await p.locator('#tVideo').setInputFiles([TV + '/a.webm', TV + '/b.webm']); await cho(500);
await p.locator('#nMo').tap(); await cho(800);
dung('File trong máy phát được', await p.V('!v.paused && v.currentTime>0'));
if (ANH) await p.screenshot({ path: ANH + '/8-may-phat.png' });
await p.V('(v.currentTime=v.duration-0.6,1)'); await cho(2200);
dung('Hết video thì sang video kế, vẫn toàn màn hình', await p.evaluate(() => document.querySelector('video').dataset.ten === 'b.webm' && !!document.fullscreenElement));
dung('Tự gắn phụ đề cùng tên', /Xin chào/.test(await p.L('.pd').textContent()));
await moPD(p); await muc(p, 'Tắt phụ đề').tap(); await p.evaluate(() => __trinhPhat.napPhuDe(new File(['1\n00:00:00,000 --> 00:00:50,000\nXin chào'], 'x.srt'))); await cho(400); dung('Đã tắt thì phụ đề tự gắn không bật lên lại', await chuPD(p) === '');
await p.V('(v.currentTime=30,1)'); await cho(300); await p.V('(v.pause(),1)'); await cho(200);
await p.reload(); await p.locator('#tVideo').setInputFiles([TV + '/b.webm']); await cho(700);
t = await p.V('v.currentTime'); dung('Mở lại thì xem tiếp chỗ dở', Math.abs(t - 30) < 2, t.toFixed(1));
await p.evaluate(() => localStorage.clear()); await p.reload(); await p.locator('#tPD').setInputFiles([{ name: 'a.vi.srt', mimeType: '', buffer: Buffer.from('1\n00:00:00,000 --> 00:00:50,000\nViệt') }, { name: 'a.en.srt', mimeType: '', buffer: Buffer.from('1\n00:00:00,000 --> 00:00:50,000\nAnh') }]); await p.locator('#tVideo').setInputFiles([TV + '/a.webm']); await cho(500); await p.locator('#nMo').tap(); await cho(700);
d2 = await dong2(p); dung('File trong máy: tự gắn hai phụ đề .en và .vi', d2[0] === 'Anh' && d2[1] === 'Việt', d2); await p.evaluate(() => __trinhPhat.dong()); await cho(300);
await cx.grantPermissions(['clipboard-read', 'clipboard-write']);
await p.locator('[data-chep=us]').tap(); await cho(200); dung('Sao chép script khớp file', await p.evaluate(() => navigator.clipboard.readText()) === userscript);
await p.locator('[data-chep=bm]').tap(); await cho(200); dung('Sao chép bookmarklet khớp file', await p.evaluate(() => navigator.clipboard.readText()) === bm);
dung('Không lỗi console', p.loi.length === 0, p.loi.join(' | '));
await br.close(); sv.close(); khac.close(); console.log(hong ? `\n${hong} test hỏng` : '\nTất cả đạt'); process.exit(hong ? 1 : 0);
