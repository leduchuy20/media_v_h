/* Trình phát phủ lên video của trang web. Một lõi dùng cho userscript, bookmarklet và phat-file.html.
   Luật: không innerHTML, không <style>/setAttribute('style') — YouTube, Facebook chặn bằng CSP / Trusted Types. */
(function () {
  'use strict';
  const PHIEN_BAN = '0.7.0';
  const KHOA = '__trinhPhat';
  if (window[KHOA]) { window[KHOA].goi(); return; }
  const TUY_CHON = window.__trinhPhatTuyChon || {};

  // ---------- Tiện ích ----------
  const kep = (x, a, b) => Math.min(b, Math.max(a, x));
  const cauHinh = { coPhuDe: 100, tatPD: false, cl: 0, choLot: false, anBT: false, nenPD: false, vtPD: 7, nutX: null, nutY: null };
  try { Object.assign(cauHinh, JSON.parse(localStorage.getItem('tp.cauhinh') || '{}')); } catch (e) {}
  const luuCauHinh = () => { try { localStorage.setItem('tp.cauhinh', JSON.stringify(cauHinh)); } catch (e) {} };

  const doc = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const ghi = (k, x) => { try { x == null ? localStorage.removeItem(k) : localStorage.setItem(k, x); } catch (e) {} };
  let anTrang = doc('tp.an') === '1', hienTam = false;

  // ---------- Nhớ chỗ đang xem trên web ----------
  // Khoá là đường dẫn trang, bỏ tham số theo dõi và tham số thời điểm. Lưu trong bộ nhớ của chính trang đó, không gửi đi đâu
  const BO_THAM_SO = /^(utm_.*|fbclid|gclid|igsh\w*|si|t|start|time_continue|feature|pp|ref|index|list|start_radio|ab_channel|spm|_rdr)$/i;
  function khoaTrang() {
    const q = [...new URLSearchParams(location.search)].filter(([k]) => !BO_THAM_SO.test(k)).sort().map(x => x.join('=')).join('&');
    return location.pathname + (q ? '?' + q : '') + (/^#[!/]/.test(location.hash) ? location.hash : '');
  }
  const docCho = () => { try { return JSON.parse(doc('tp.web') || '{}'); } catch (e) { return {}; } };
  const dangNho = v => !TUY_CHON.anNut && isFinite(v.duration) && v.duration >= 180;
  function luuCho() {
    const v = S.v;
    if (!v || !dangNho(v) || U.moiXem) return;
    const m = docCho(), k = khoaTrang(), t = Math.floor(v.currentTime), d = Math.round(v.duration);
    if (v.ended || t > d - 30 || t > d * 0.97) { if (!m[k]) return; delete m[k]; }
    else if (t >= 30) m[k] = [t, d, Date.now()]; else return;
    const ks = Object.keys(m); if (ks.length > 60) ks.sort((a, b) => m[a][2] - m[b][2]).slice(0, ks.length - 60).forEach(x => delete m[x]);
    ghi('tp.web', JSON.stringify(m));
  }
  // Quảng cáo đầu video hay dùng chung thẻ <video>: chỉ mời xem tiếp khi thời lượng khớp với lần trước
  function moiXemTiep() {
    const v = S.v, k = khoaTrang();
    if (!dangNho(v) || U.daHoi === k + Math.round(v.duration)) return;
    U.daHoi = k + Math.round(v.duration);
    const c = docCho()[k];
    if (!c || Math.abs(c[1] - v.duration) > 2 || c[0] - v.currentTime < 15) return;
    U.nTiep.textContent = 'Xem tiếp từ ' + gio(c[0]);
    U.moiXem = c[0]; U.nTiep.hidden = false;
    clearTimeout(U.henTiep); U.henTiep = setTimeout(anMoi, 9000);
  }
  function anMoi() { clearTimeout(U.henTiep); U.moiXem = 0; if (U.nTiep) U.nTiep.hidden = true; }

  function gio(s) {
    if (!isFinite(s)) return '--:--';
    s = Math.max(0, Math.floor(s));
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, g = String(s % 60).padStart(2, '0');
    return h ? h + ':' + String(m).padStart(2, '0') + ':' + g : m + ':' + g;
  }
  const soVN = x => String(+x.toFixed(2)).replace('.', ',');

  function tao(the, lop, chu, con) {
    const e = document.createElement(the);
    if (lop) e.className = lop;
    if (chu != null) e.textContent = chu;
    (con || []).forEach(c => c && e.append(c));
    return e;
  }
  const HINH = {
    phat: 'M8 5v14l11-7z', dung: 'M6 5h4v14H6zM14 5h4v14h-4z',
    dong: 'M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z',
    lui: 'M11 18V6l-8.5 6zM20 18V6l-8.5 6z', toi: 'M4 18l8.5-6L4 6zM13 6v12l8.5-6z',
    khoa: 'M18 8h-1V6A5 5 0 0 0 7 6v2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2zM9 6a3 3 0 0 1 6 0v2H9z',
    phude: 'M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zM4 12h4v2H4zm10 6H4v-2h10zm6 0h-4v-2h4zm0-4H10v-2h10z',
    noi: 'M19 11h-8v6h8zM23 19V5a2 2 0 0 0-2-2H3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2zm-2 0H3V5h18z',
    khung: 'M7 14H5v5h5v-2H7zM5 10h2V7h3V5H5zM17 17h-3v2h5v-5h-2zM14 5v2h3v3h2V5z',
    xoay: 'M7.1 5.1A8 8 0 0 1 19.9 11h-2A6 6 0 0 0 8.5 6.5L11 9H4V2zM16.9 18.9A8 8 0 0 1 4.1 13h2a6 6 0 0 0 9.4 4.5L13 15h7v7z',
    ds: 'M3 10h11v2H3zM3 6h11v2H3zM3 14h7v2H3zM16 13v8l6-4z',
    hen: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm.5-13H11v6l5.2 3.2.8-1.3-4.5-2.7z',
    truoc: 'M6 6h2v12H6zM9.5 12l8.5 6V6z', sau: 'M16 6h2v12h-2zM6 18l8.5-6L6 6z'
  };
  function hinh(ten) {
    const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', HINH[ten]); s.append(p); return s;
  }
  function nut(tenHinh, nhan, lam, lop) {
    const b = tao('button', lop || 'n');
    b.type = 'button'; b.setAttribute('aria-label', nhan);
    if (tenHinh) b.append(hinh(tenHinh));
    b.addEventListener('click', lam);
    return b;
  }
  const doiHinh = (b, ten) => b.replaceChildren(hinh(ten));
  function toCSS(css) { const s = new CSSStyleSheet(); s.replaceSync(css); return s; }

  // ---------- CSS ----------
  const CHUNG = `
    *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
    [hidden]{display:none!important}
    button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;touch-action:manipulation}
    button:focus-visible,input:focus-visible{outline:2px solid #ffb84d;outline-offset:2px}
    svg{width:24px;height:24px;fill:currentColor;display:block;pointer-events:none}
    .dai{display:block;width:100%;min-height:44px;margin-top:8px;padding:8px 12px;text-align:left;border-radius:10px;background:#2d2d32;font-weight:600}
    .vd{display:flex;align-items:center;gap:12px;width:100%;margin-top:8px;padding:8px;border-radius:12px;background:#2d2d32;text-align:left}
    .vd canvas{width:96px;height:54px;border-radius:6px;background:#000;flex:none}
    .vd b{display:block;font-weight:600;font-variant-numeric:tabular-nums} .vd small{display:block;font-size:13px;color:#c4c2be}
    .vd[aria-current=true]{outline:2px solid #ffb84d;outline-offset:-2px}
    .phu{margin:8px 0 0;font-size:13px;line-height:1.45;color:#c4c2be}
    header{display:flex;align-items:center;justify-content:space-between;font-weight:600}
    .n{width:46px;height:46px;border-radius:50%;display:grid;place-items:center;flex:none}`;
  // Gắn vào chính trang: dùng thuộc tính + !important nên trang có đặt lại style của video cũng không phá được
  const cssTrang = toCSS(`
    [data-tp-video]{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;
      min-width:0!important;min-height:0!important;max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;
      transform:none!important;opacity:1!important;visibility:visible!important;display:block!important;background:#000!important;
      z-index:2147483646!important;object-fit:var(--tp-khung,contain)!important;filter:brightness(var(--tp-sang,1))!important}
    [data-tp-khung]{background:#000!important;overflow:hidden!important;padding:0!important}
    [data-tp-khung="phu"]{position:fixed!important;inset:0!important;width:100%!important;height:100%!important;
      max-width:none!important;max-height:none!important;margin:0!important;transform:none!important;z-index:2147483647!important}
    [data-tp-to]{transform:none!important;translate:none!important;scale:none!important;rotate:none!important;filter:none!important;backdrop-filter:none!important;
      perspective:none!important;contain:none!important;will-change:auto!important;clip-path:none!important;overflow:visible!important;z-index:2147483647!important}`);
  const cssNut = toCSS(CHUNG + `
    :host{all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;display:block!important}
    .noi{position:absolute;width:48px;height:48px;border-radius:50%;background:rgba(20,20,22,.78);color:#ffb84d;display:grid;place-items:center;
      pointer-events:auto;touch-action:none;box-shadow:0 2px 10px rgba(0,0,0,.45);font-family:system-ui,sans-serif}
    .noi.goi{animation:nhip .5s ease-out 3}
    @keyframes nhip{50%{transform:scale(1.22)}}
    @media (prefers-reduced-motion:reduce){.noi.goi{animation:none;outline:3px solid #ffb84d}}
    .tin{position:absolute;left:16px;right:16px;bottom:24px;margin:auto;max-width:420px;padding:12px 16px;border-radius:12px;background:#1b1b1e;color:#fff;
      font:15px/1.45 system-ui,sans-serif;pointer-events:auto;box-shadow:0 4px 18px rgba(0,0,0,.5)}
    .tin>button{display:block;margin-top:8px;min-height:44px;color:#ffb84d;font-weight:600}
    .to{position:absolute;left:8px;right:8px;bottom:8px;margin:auto;max-width:440px;max-height:70%;overflow:auto;padding:6px 16px 16px;border-radius:16px;background:#1b1b1e;color:#fff;
      font:15px/1.4 system-ui,sans-serif;pointer-events:auto;box-shadow:0 6px 30px rgba(0,0,0,.6)}`);
  const cssLop = toCSS(CHUNG + `
    :host{all:initial!important;position:absolute!important;inset:0!important;z-index:2147483647!important;display:block!important;
      visibility:visible!important;opacity:1!important;transform:none!important;width:auto!important;height:auto!important;
      font-family:system-ui,sans-serif!important;color:#fff!important;user-select:none!important;-webkit-user-select:none!important}
    .cu{position:absolute;inset:0;touch-action:none}
    .toi{position:absolute;inset:0;background:rgba(0,0,0,.42);pointer-events:none;opacity:1;transition:opacity .18s}
    .hang{position:absolute;left:0;right:0;display:flex;align-items:center;transition:opacity .18s;
      padding-left:max(12px,env(safe-area-inset-left));padding-right:max(12px,env(safe-area-inset-right))}
    .tren{top:0;padding-top:max(8px,env(safe-area-inset-top));gap:4px}
    .giua{top:50%;transform:translateY(-50%);justify-content:center;gap:clamp(14px,6vw,44px);pointer-events:none}
    .giua button{pointer-events:auto}
    .duoi{bottom:0;flex-direction:column;align-items:stretch;padding-bottom:max(8px,env(safe-area-inset-bottom));gap:2px}
    .an{opacity:0;pointer-events:none!important;visibility:hidden;transition:opacity .18s,visibility 0s .18s}
    .an *{pointer-events:none!important}
    .ten{flex:1;min-width:0;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 6px}
    .n:active{background:rgba(255,255,255,.2)}
    .n.to{width:68px;height:68px;background:rgba(0,0,0,.45)} .n.to svg{width:40px;height:40px}
    .n.vua{width:54px;height:54px} .n.vua svg{width:30px;height:30px}
    .c{min-width:46px;height:46px;padding:0 10px;border-radius:23px;font-size:15px;font-weight:600;font-variant-numeric:tabular-nums}
    .bat{color:#ffb84d}
    .gach{position:relative} .gach::after{content:'';position:absolute;left:9px;top:21.5px;width:28px;height:3px;border-radius:2px;background:#fff;box-shadow:0 0 0 1.5px rgba(0,0,0,.6);transform:rotate(45deg)}
    .tg{display:flex;align-items:center;gap:10px;font-size:14px;font-variant-numeric:tabular-nums}
    .cg{display:flex;align-items:center;justify-content:space-between}
    .cg>div{display:flex;align-items:center;flex:none} .cg>div:first-child{flex:0 1 auto;min-width:0} .cg .c{flex:none}
    @media (max-width:560px){.cg{flex-wrap:wrap}.cg>.cau{order:-1;width:100%;justify-content:center;gap:10px}
      .pd.len.cao{bottom:max(142px,var(--vt,7%))}.tiep.cao{bottom:160px}
      .tren{flex-wrap:wrap}.tren>:first-child{margin-right:auto}.ten{order:9;flex-basis:100%;padding:0 8px}}
    .thanh{position:relative;flex:1;height:36px;display:flex;align-items:center}
    input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:36px;margin:0;background:none;touch-action:none;cursor:pointer}
    input[type=range]::-webkit-slider-runnable-track{height:4px;border-radius:2px;
      background:linear-gradient(to right,#ffb84d var(--p,0%),rgba(255,255,255,.35) var(--p,0%))}
    input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:18px;height:18px;border-radius:50%;background:#ffb84d;margin-top:-7px}
    input[type=range]::-moz-range-track{height:4px;border-radius:2px;background:linear-gradient(to right,#ffb84d var(--p,0%),rgba(255,255,255,.35) var(--p,0%))}
    input[type=range]::-moz-range-thumb{width:18px;height:18px;border:0;border-radius:50%;background:#ffb84d}
    .moc{position:absolute;top:8px;width:2px;height:20px;background:#fff;pointer-events:none}
    .bt{min-width:0;height:46px;padding:0 4px;display:flex;flex-direction:column;justify-content:center;text-align:left;font-size:12px;line-height:1.35;font-variant-numeric:tabular-nums}
    .bt span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    @media (max-width:560px){.bt i{display:none}}
    .bt i{font-style:normal}
    .phu+header{margin-top:12px}
    .so2{display:flex;justify-content:space-between;gap:12px;margin-top:8px;font-variant-numeric:tabular-nums} .so2 span{color:#c4c2be} .so2 b{font-weight:600;text-align:right}
    .bao{position:absolute;left:50%;top:18%;transform:translateX(-50%);padding:8px 16px;border-radius:10px;background:rgba(0,0,0,.72);
      font-size:17px;font-weight:600;line-height:1.35;white-space:pre-line;width:max-content;max-width:min(520px,calc(100% - 32px));text-align:center;pointer-events:none;font-variant-numeric:tabular-nums}
    .pd{position:absolute;left:5%;right:5%;bottom:var(--vt,7%);text-align:center;pointer-events:none;white-space:pre-line;font-weight:500;line-height:1.35;
      font-size:calc(clamp(16px,3.1vmax,34px)*var(--co,1));text-shadow:0 0 4px #000,0 1px 3px #000,0 0 2px #000;transition:bottom .18s}
    .pd.len{bottom:max(94px,var(--vt,7%))}
    .pd p{margin:0} .pd .hai{margin-top:.2em;font-size:.88em;color:#ffd99a}
    .pd.nen span{padding:.06em .4em;border-radius:.2em;background:rgba(0,0,0,.75);text-shadow:none;-webkit-box-decoration-break:clone;box-decoration-break:clone}
    .bang{position:absolute;right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));width:min(360px,calc(100% - 24px));
      max-height:calc(100% - 24px);overflow:auto;background:#1b1b1e;border-radius:16px;padding:6px 16px 14px;font-size:15px;box-shadow:0 6px 30px rgba(0,0,0,.6)}
    .bang .so{font-size:28px;font-weight:600;text-align:center;font-variant-numeric:tabular-nums}
    .ds{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:6px}
    .ds button{min-height:44px;border-radius:10px;background:#2d2d32;font-weight:600}
    .phan{margin-top:18px!important}
    .ds.ba{grid-template-columns:repeat(3,1fr)}
    .chon{background:#ffb84d!important;color:#1b1b1e}
    .dong{display:flex;align-items:center;justify-content:space-between;margin-top:8px}
    .dong>div{display:flex;align-items:center;gap:6px}
    .dong button{width:44px;height:44px;border-radius:10px;background:#2d2d32;font-size:20px}
    .dong output{min-width:64px;text-align:center;font-variant-numeric:tabular-nums}
    .tiep{position:absolute;left:max(12px,env(safe-area-inset-left));bottom:112px;height:48px;padding:0 18px;border-radius:24px;background:#ffb84d;color:#1b1b1e;font-size:15px;font-weight:600}
    .giua button{touch-action:none}
    .mo{position:absolute;left:50%;bottom:14%;transform:translateX(-50%);display:flex;align-items:center;gap:8px;padding:0 18px;height:50px;border-radius:25px;
      background:rgba(0,0,0,.75);font-size:15px;font-weight:600;white-space:nowrap}`);

  // ---------- Tìm video ----------
  function gomVideo(goc, ds) {
    goc.querySelectorAll('video').forEach(v => ds.push(v));
    return ds;
  }
  function moiVideo() {
    const ds = gomVideo(document, []);
    if (!ds.length && document.body) {           // vài trình phát giấu video trong shadow DOM
      const di = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
      let e, dem = 0;
      while ((e = di.nextNode()) && dem++ < 6000) if (e.shadowRoot) gomVideo(e.shadowRoot, ds);
    }
    return ds;
  }
  const QUANG_CAO = /(^|[-_\s])(ads?|advert\w*|adsense|quang-?cao|qc|sponsor\w*|preroll|outstream)([-_\s]|$)/i;
  const chaCua = e => e.parentElement || (e.getRootNode() instanceof ShadowRoot ? e.getRootNode().host : null);
  function laQuangCao(v) {
    for (let e = v, i = 0; e && i < 6 && e !== document.body && e !== document.documentElement; i++, e = chaCua(e))
      if (QUANG_CAO.test((e.id || '') + ' ' + (e.getAttribute('class') || ''))) return true;
    return false;
  }
  // Dấu vân: vị trí của video trong cấu trúc trang, để nhớ lựa chọn cho lần sau. Bỏ class trạng thái và id có số ngẫu nhiên
  function dauVan(v) {
    const ra = [];
    for (let e = v, i = 0; e && i < 4 && e !== document.body; i++, e = chaCua(e)) {
      const id = e.id && !/\d{3}/.test(e.id) ? '#' + e.id : '';
      const c = (e.getAttribute('class') || '').split(/\s+/).find(x => x && !/\d{3}|active|play|pause|mute|hover|^ad-/i.test(x));
      ra.push(e.tagName + id + (c ? '.' + c : ''));
    }
    return ra.join('<');
  }
  let nho = {}, vuaCham = null;
  try { nho = JSON.parse(localStorage.getItem('tp.chon') || '{}'); } catch (e) {}
  function luuNho(x) { nho = x; try { x.chon ? localStorage.setItem('tp.chon', JSON.stringify(x)) : localStorage.removeItem('tp.chon'); } catch (e) {} }
  function nhoChon(v, cu) {
    const a = dauVan(v), khac = xepHang().map(o => dauVan(o.v)).filter(x => x !== a);
    if (!khac.length) return false;             // các video giống hệt cấu trúc (bảng tin) thì nhớ cũng vô ích
    const b = cu && cu !== v ? dauVan(cu) : null;
    luuNho({ chon: a, bo: [...new Set([...(nho.bo || []), b])].filter(x => x && x !== a).slice(-10) });
    return true;
  }
  // Mọi video có nguồn, xếp từ giống video chính nhất
  function xepHang() {
    const ds = [];
    for (const v of moiVideo()) {
      const r = v.getBoundingClientRect();
      if (r.width < 100 || r.height < 60 || !(v.currentSrc || v.srcObject || v.readyState)) continue;
      const w = Math.min(r.right, innerWidth) - Math.max(r.left, 0), h = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
      const thay = w >= 100 && h >= 60, qc = laQuangCao(v), d = v.duration, dv = nho.chon ? dauVan(v) : '';
      let k = thay ? w * h / (innerWidth * innerHeight) : 0.001;
      if (!v.paused) k *= 4;
      if (d < 30) k *= 0.3; else if (d > 600) k *= 2; else if (d >= 120) k *= 1.5;
      if (v.muted && v.loop) k *= 0.15; else if (!v.muted) k *= 1.5;
      if (qc) k *= 0.05;
      if (vuaCham && vuaCham.v === v && Date.now() - vuaCham.t < 120000) k *= 5;
      if (dv && dv === nho.chon) k *= 8; else if (dv && nho.bo.includes(dv)) k *= 0.1;
      ds.push({ v, diem: k, thay, qc });
    }
    return ds.sort((a, b) => b.diem - a.diem);
  }
  function chonVideo() { const o = xepHang().find(x => x.thay); return o ? o.v : null; }
  const phanVan = ds => ds.length > 1 && ds[1].thay && ds[1].diem > ds[0].diem * 0.6;
  function khungNhung() {
    let nhat = null, dt = 40000;
    document.querySelectorAll('iframe').forEach(f => {
      const r = f.getBoundingClientRect();
      if (/^https?:/.test(f.src) && r.width * r.height > dt) { dt = r.width * r.height; nhat = f; }
    });
    return nhat;
  }

  // ---------- Danh sách video, chẩn đoán ----------
  const nhatKyLoi = [];
  function lyDoLoi(v) {
    if ((v.error && v.error.code !== 3 || v.networkState === 3) && maLoi(60000)) return chuMaLoi(maLoi(60000));
    const drm = v.mediaKeys ? ' Video này có bảo vệ bản quyền (DRM).' : '';
    if (v.error) return ({
      2: 'Mất kết nối khi đang tải video. Kiểm tra mạng rồi tải lại trang.',
      3: 'Video bị lỗi khi giải mã. Thử tải lại trang hoặc đổi chất lượng trên trang.',
      4: 'Không tải được video: link hết hạn, trang chặn, hoặc máy không hỗ trợ định dạng. Thử tải lại trang.'
    }[v.error.code] || 'Trình duyệt đã dừng tải video. Thử tải lại trang.') + drm;
    if (v.networkState === 3) return 'Không có nguồn nào của video này phát được. Thử tải lại trang.' + drm;
    return '';
  }
  function loaiNguon(v) {
    const u = v.currentSrc || '';
    if (!u) return v.srcObject ? 'stream' : 'chưa có';
    if (/^blob:/.test(u)) return 'blob';
    const m = /\.(\w{2,5})(?:$|[?#])/.exec(u.replace(/^\w+:\/\/[^/]+/, '')); return m ? m[1].toLowerCase() : 'link không rõ đuôi';
  }
  // Chỉ ghi tên miền, không ghi địa chỉ đầy đủ
  function thongTin() {
    const host = u => { try { return new URL(u).hostname; } catch (e) { return '?'; } };
    return ['Trình phát video ' + PHIEN_BAN, 'Trang: ' + location.hostname + (window !== top ? ' (trong khung nhúng)' : ''), 'Trình duyệt: ' + navigator.userAgent,
      'Màn hình: ' + innerWidth + 'x' + innerHeight,
      ...xepHang().map((o, i) => { const v = o.v; return `Video ${i + 1}${v === S.v && S.mo ? ' (đang mở)' : ''}: ${gio(v.duration)}, ${v.videoWidth}x${v.videoHeight}, nguồn ${loaiNguon(v)}, ready ${v.readyState}, network ${v.networkState}` +
        (v.error ? ', lỗi ' + v.error.code : '') + (v.mediaKeys ? ', DRM' : '') + (v.muted ? ', tắt tiếng' : '') + (v.loop ? ', lặp' : '') + (o.qc ? ', nghi quảng cáo' : '') + (o.thay ? '' : ', ngoài màn hình') + ', điểm ' + o.diem.toFixed(3); }),
      'Chất lượng: ' + (() => { const v = S.v || chonVideo(), c = v && docCL(v); return c ? c.ten + ', ' + c.muc.map(m => tenMuc(m, c.muc)).join(' ') + (c.tuDong ? ', tự động' : '') : 'không thấy cách đổi (' + ['jwplayer', 'Hls', 'videojs', 'shaka', 'dashjs', 'Plyr', 'Artplayer'].filter(k => window[k]).join(', ') + ')'; })(),
      'Băng thông: ' + (() => { const v = S.v || chonVideo(); if (!v) return '?'; const x = bangThong(v); return (x.that ? 'tải ' + mb(x.toc) + ', ' : 'không đo được lúc tải, ') + 'phim ' + mb(x.an) + ', sẵn ' + Math.round(x.san) + ' giây, tổng ' + dungLuong(x.tai); })(),
      'Mã lỗi máy chủ: ' + (loiHTTP.slice(-4).map(x => x[1] + ' ' + x[2]).join(', ') || 'không'),
      'Giữ cú chạm: ' + (cauHinh.choLot ? 'tắt' : 'bật'), 'Số thẻ video: ' + moiVideo().length, 'Khung nhúng: ' + ([...document.querySelectorAll('iframe')].filter(f => /^http/.test(f.src)).map(f => host(f.src)).slice(0, 8).join(', ') || 'không'),
      'Thông báo gần nhất: ' + (nhatKyLoi.slice(-5).join(' / ') || 'không')].join('\n');
  }
  async function chep(chu, goc) {
    try { await navigator.clipboard.writeText(chu); return true; } catch (e) {}
    const o = tao('textarea'); o.value = chu; o.readOnly = true; goc.append(o); o.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
    o.remove(); return ok;
  }
  function dungDanhSach(ds, dangXem, chon, veLai) {
    const con = ds.map(o => {
      const v = o.v, k = tao('canvas'); k.width = 192; k.height = 108;
      try { const t = Math.min(192 / v.videoWidth, 108 / v.videoHeight), w = v.videoWidth * t, h = v.videoHeight * t; if (w) k.getContext('2d').drawImage(v, (192 - w) / 2, (108 - h) / 2, w, h); } catch (e) {}
      const ghi = [v === dangXem && 'Đang xem', !v.paused && v !== dangXem && 'Đang phát', v.muted && 'Tắt tiếng', o.qc && 'Có thể là quảng cáo', !o.thay && v !== dangXem && 'Ngoài màn hình'].filter(Boolean).join(' · ');
      const b = nut(null, 'Mở video này', () => chon(v), 'vd'); b.removeAttribute('aria-label'); b.setAttribute('aria-current', v === dangXem);
      b.append(k, tao('span', '', null, [tao('b', '', (v.duration === Infinity ? 'Trực tiếp' : isNaN(v.duration) ? 'Chưa rõ thời lượng' : gio(v.duration)) + (v.videoWidth ? ' · ' + v.videoWidth + '×' + v.videoHeight : '')), tao('small', '', ghi || 'Đang dừng')]));
      return b;
    });
    if (!ds.length) con.push(tao('p', 'phu', 'Không thấy video nào đã tải trên trang này.'));
    if (nho.chon) { const q = nut(null, 'Quên lựa chọn của trang này', () => { luuNho({}); veLai(); }, 'dai'); q.textContent = 'Quên lựa chọn đã nhớ cho trang này'; con.push(q); }
    if (!TUY_CHON.anNut) {
      const a = nut(null, 'Ẩn nút tròn', () => { if (anTrang) hienNut(); else { anNutTrang(); return; } veLai(); }, 'dai');
      a.textContent = anTrang ? 'Hiện lại nút tròn ở trang này' : 'Ẩn nút tròn ở trang này'; con.push(a);
    }
    if (!TUY_CHON.anNut) {
      const g = nut(null, 'Giữ cú chạm', () => { cauHinh.choLot = !cauHinh.choLot; luuCauHinh(); veLai(); }, 'dai' + (cauHinh.choLot ? ' chon' : '')); g.removeAttribute('aria-label');
      g.textContent = cauHinh.choLot ? 'Giữ cú chạm trong trình phát như cũ' : 'Trang không chịu phát? Cho trang nhận cú chạm'; con.push(g);
    }
    const c = nut(null, 'Sao chép thông tin báo lỗi', async () => { const g = c.parentNode; c.textContent = await chep(thongTin(), g) ? 'Đã sao chép, dán vào chat để báo lỗi' : 'Trình duyệt chặn sao chép'; }, 'dai');
    c.textContent = 'Sao chép thông tin báo lỗi'; con.push(c, tao('p', 'phu', 'Chỉ gồm tên miền, trình duyệt và thông số video.'));
    return con;
  }

  // ---------- Phụ đề ----------
  function giaiMa(buf) {
    const b = new Uint8Array(buf);
    if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf);
    if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(buf);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
    catch (e) { return new TextDecoder('windows-1258').decode(buf).normalize('NFC'); }
  }
  const sachChu = s => s.replace(/<[^>]*>|\{\\[^}]*\}/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
  function docPhuDe(chu) {
    const giay = s => s.trim().replace(',', '.').split(':').reduce((t, x) => t * 60 + parseFloat(x), 0);
    const ds = [];
    for (const khoi of chu.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split(/\n[ \t]*\n/)) {
      const d = khoi.split('\n'), i = d.findIndex(x => x.includes('-->'));
      if (i < 0) continue;
      const [a, b] = d[i].split('-->'), tu = giay(a), den = giay(b.trim().split(/\s/)[0]);
      const loi = sachChu(d.slice(i + 1).join('\n'));
      if (loi && den > tu) ds.push({ tu, den, loi });
    }
    return ds.sort((x, y) => x.tu - y.tu);
  }

  // Nhiều trình phát tự vẽ phụ đề thành thẻ div nằm ngoài khung video, nên bị lớp của mình che mất: đọc chữ ở đó rồi hiện lại
  const KHUNG_PD = '.jw-captions,.vjs-text-track-display,.plyr__captions,.art-subtitle,.dplayer-subtitle,.shaka-text-container,.ytp-caption-window-container';
  function timPDTrang(v) {
    for (let e = chaCua(v), i = 0; e && i < 7 && e !== document.body; i++, e = chaCua(e)) { const c = e.querySelector(KHUNG_PD); if (c) return c; }
    return null;
  }
  function chuPDTrang() {
    if (!(U.pdTrang && U.pdTrang.isConnected) && Date.now() - (U.lucPD || 0) > 1500) { U.lucPD = Date.now(); U.pdTrang = timPDTrang(S.v); }
    return U.pdTrang ? U.pdTrang.innerText.replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim() : '';
  }

  // ---------- Băng thông ----------
  // Trình duyệt giấu kích thước file tải từ máy chủ khác, nên đếm ở chỗ trang nạp dữ liệu vào video (MSE). Chỉ đếm, không đọc nội dung.
  // Video phát thẳng file (mp4, .m3u8 của trình duyệt) không đi qua đó: dùng số byte trình duyệt đã giải mã, là số ước tính.
  const nguonMS = new WeakMap(), linkMS = new WeakMap(), tongTai = new Map();
  let mauTai = [];   // [lúc, số byte, link blob]
  function demByte(n, u) {
    const t = Date.now(); mauTai.push([t, n, u]);
    if (mauTai.length > 400) mauTai = mauTai.filter(x => t - x[0] < 15000);
    tongTai.set(u, (tongTai.get(u) || 0) + n);
    if (tongTai.size > 20) tongTai.delete(tongTai.keys().next().value);
  }
  function ngheSau(o, ten, f) {
    try { const g = o[ten]; o[ten] = function () { const r = g.apply(this, arguments); try { f(this, arguments, r); } catch (e) {} return r; }; } catch (e) {}
  }
  if (!TUY_CHON.anNut && window.MediaSource && window.SourceBuffer) {
    ngheSau(MediaSource.prototype, 'addSourceBuffer', (ms, a, sb) => nguonMS.set(sb, ms));
    ngheSau(URL, 'createObjectURL', (o, a, u) => { if (a[0] instanceof MediaSource) linkMS.set(a[0], u); });
    ngheSau(SourceBuffer.prototype, 'appendBuffer', (sb, a) => demByte(a[0].byteLength, linkMS.get(nguonMS.get(sb))));
  }
  const daGiaiMa = v => (v.webkitVideoDecodedByteCount || 0) + (v.webkitAudioDecodedByteCount || 0);
  function demSan(v) { for (let i = 0; i < v.buffered.length; i++) if (v.buffered.start(i) <= v.currentTime + 0.5 && v.buffered.end(i) >= v.currentTime) return v.buffered.end(i) - v.currentTime; return 0; }
  function bangThong(v) {
    const nay = Date.now(), cua = u => u === v.currentSrc || u === undefined;   // undefined: script chạy sau nên không biết của video nào
    let that = false, tai = 0; tongTai.forEach((n, u) => { if (cua(u)) { that = true; tai += n; } });
    const toc = mauTai.reduce((x, [t, n, u]) => nay - t < 5000 && cua(u) ? x + n : x, 0) * 8 / 5;
    let b = 0, g = 0; const m = U.mauGM || [];
    for (let i = 1; i < m.length; i++) { const dt = m[i][0] - m[i - 1][0], db = m[i][1] - m[i - 1][1]; if (dt > 0 && dt < 6 && db >= 0) { b += db; g += dt; } }
    return { that, toc, tai: that ? tai : daGiaiMa(v), an: g > 3 ? b * 8 / g : 0, san: demSan(v) };
  }
  const dungLuong = n => n >= 1e9 ? soVN(n / 1e9) + ' GB' : n >= 1e7 ? Math.round(n / 1e6) + ' MB' : soVN(Math.round(n / 1e5) / 10) + ' MB';
  const chuTai = x => !x.that ? '' : x.toc ? mb(x.toc) : 'đang nghỉ';
  function theoBT() {   // mỗi giây
    const v = S.v, m = U.mauGM = U.mauGM || [];
    if (U.srcGM !== v.currentSrc) { U.srcGM = v.currentSrc; m.length = 0; }
    m.push([v.currentTime, daGiaiMa(v)]); if (m.length > 30) m.shift();
    const xem = !cauHinh.anBT && !TUY_CHON.anNut, bang = !U.bang.hidden && U.loaiBang === 'cl' && U.oBT;
    U.bt.hidden = !xem;
    if (!xem && !bang) return;
    const x = bangThong(v);
    if (xem) {   // hai dòng cho vừa cạnh nút độ phân giải; màn hình dọc hẹp thì bỏ phần tổng dung lượng
      const an = 'phim ' + (x.an ? mb(x.an) : '…'), tong = dungLuong(x.tai);
      U.bt.replaceChildren(...(x.that ? [tao('span', '', '↓ ' + chuTai(x), [tao('i', '', ' · ' + tong)]), tao('span', '', an)] : [tao('span', '', an), tao('span', '', tong)]));
    }
    if (bang) veBT(x);
  }
  function veBT(x) {
    const d = (a, b) => tao('div', 'so2', null, [tao('span', '', a), tao('b', '', b)]);
    U.oBT.replaceChildren(...[
      x.that && d('Đang tải về', chuTai(x)), d('Đã tải sẵn', Math.round(x.san) + ' giây phim'),
      d('Phim này ăn', x.an ? mb(x.an) : 'đang đo…'), x.an && d('Mỗi giờ phim', 'khoảng ' + dungLuong(x.an / 8 * 3600)), d(x.that ? 'Đã tải tổng cộng' : 'Đã xem khoảng', dungLuong(x.tai))].filter(Boolean));
  }

  // ---------- Mạng chậm hay trang ngắt video ----------
  let loiHTTP = [];   // [lúc, mã, tên miền]
  const ghiLoi = (ma, u) => { let h = ''; try { h = new URL(u, location.href).hostname; } catch (e) {} loiHTTP.push([Date.now(), ma, h]); loiHTTP = loiHTTP.slice(-10); };
  const daNghe = new WeakSet(), dangTai = new WeakMap();
  function ngheHls(h) {
    if (daNghe.has(h) || !h.on) return; daNghe.add(h);
    h.on('hlsError', (e, d) => { const ma = d && d.response && d.response.code; if (ma >= 400) ghiLoi(ma, (d.frag && d.frag.url) || d.url || (d.context && d.context.url)); });
    h.on('hlsFragLoading', (e, d) => { dangTai.set(h, d.frag); });
  }
  // Thư viện giấu kín thì vẫn thấy được mã lỗi qua Resource Timing, nếu máy chủ cho đọc
  if (!TUY_CHON.anNut) try {
    new PerformanceObserver(l => l.getEntries().forEach(x => {
      if (x.responseStatus >= 400 && /^(xmlhttprequest|fetch|video)$/.test(x.initiatorType) && /\.(m3u8?|ts|m4s|mp4|m4v|webm|mpd|key)(\?|$)|playlist|segment|chunk|videoplayback/i.test(x.name)) ghiLoi(x.responseStatus, x.name);
    })).observe({ type: 'resource' });
  } catch (e) {}
  const doTai = v => { const h = gan.get(v), f = h && dangTai.get(h), b = bangThong(v); return { n: b.that ? b.tai : 0, f, l: (f && f.stats && f.stats.loaded) || 0, g: [...Array(v.buffered.length).keys()].reduce((x, i) => x + v.buffered.end(i) - v.buffered.start(i), 0) }; };
  function maLoi(ms) { const x = loiHTTP.filter(y => Date.now() - y[0] < ms).pop(); return x && x[1]; }
  function chuMaLoi(m) {
    return (m === 404 || m === 410 ? 'Máy chủ phim báo không còn file này' : m === 429 ? 'Máy chủ phim báo tải quá nhiều lần' : m >= 500 ? 'Máy chủ phim đang bị lỗi' : 'Máy chủ phim từ chối, có thể link đã hết hạn') +
      ' (mã ' + m + '). ' + (m === 429 ? 'Chờ vài phút rồi tải lại trang.' : 'Tải lại trang, không được thì đổi máy chủ khác.');
  }
  function xemCho(v) {   // U.cho đếm số nhịp 200 ms phải chờ
    if (U.cho === 1) { U.dauCho = doTai(v); U.daBaoCho = false; }
    if (U.cho < 15 || U.cho % 5 || U.daBaoCho) return;
    const m = maLoi(30000);
    if (m) { U.daBaoCho = true; baoLoi(chuMaLoi(m)); return; }
    if (U.cho >= 50) { U.daBaoCho = true; chanDoan(v); }
  }
  async function chanDoan(v) {
    if (!navigator.onLine) { baoLoi('Điện thoại đang mất mạng.'); return; }
    const a = U.dauCho, b = doTai(v), byte = b.n - a.n + (b.f === a.f ? b.l - a.l : b.l);
    if (byte > 0 || b.g - a.g > 0.2) {
      const x = bangThong(v), toc = byte > 0 ? byte * 8 / (U.cho / 5) : 0;
      baoLoi('Mạng chậm: dữ liệu vẫn về nhưng không kịp' + (toc && x.an > toc ? ' (' + mb(toc) + ', phim cần ' + mb(x.an) + ')' : '') + '. Thử hạ chất lượng.'); return;
    }
    // Không có gì về: hỏi chính trang này một câu ngắn để biết mạng còn thông không
    let thong = false;
    try { await Promise.race([fetch(location.origin + '/favicon.ico?tp=' + Date.now(), { method: 'HEAD', cache: 'no-store', credentials: 'omit' }), new Promise((k, h) => setTimeout(h, 6000))]); thong = true; } catch (e) {}
    if (!S.mo || S.v !== v || v.paused || v.readyState >= 3) return;
    const m = maLoi(30000);
    baoLoi(m ? chuMaLoi(m) : thong ? 'Mạng vẫn thông nhưng máy chủ phim không gửi dữ liệu' + (b.f ? '' : ', hoặc gửi quá chậm') + '. Tải lại trang, không được thì đổi máy chủ khác.' : 'Không vào được cả trang này: mạng đang có vấn đề, hoặc trang đang sập.');
  }
  function xemDung(v) {   // phim dừng mà không phải do bấm trong trình phát
    setTimeout(() => {
      if (!S.mo || S.v !== v || !v.paused || v.ended || U.tuDung || v.error || !v.readyState || document.hidden || Date.now() - (U.lucCLdat || 0) < 4000 || dangQC(v) || TUY_CHON.anNut) return;
      const t = Date.now(); U.lanDung = (U.lanDung || []).filter(x => t - x < 20000); U.lanDung.push(t);
      baoLoi(U.lanDung.length > 2 ? 'Trang liên tục dừng video. Đóng trình phát để xem trang có thông báo gì không.' : 'Video vừa bị dừng, không phải do bạn bấm ở đây: có thể do trang, tai nghe hoặc cuộc gọi. Bấm phát để xem tiếp.');
    }, 700);
  }

  // ---------- Giữ cú chạm trong trình phát ----------
  // stopPropagation ở lớp của mình chỉ chặn được listener kiểu bubble; trang nghe kiểu capture trên document vẫn nhận, rồi mở tab.
  // Nên bắt ở window (trước document), dừng sự kiện gốc và phát lại một bản composed: false, bản này không ra khỏi shadow root.
  const SO_DO = ['bubbles', 'cancelable', 'detail', 'view', 'clientX', 'clientY', 'screenX', 'screenY', 'button', 'buttons', 'ctrlKey', 'shiftKey', 'altKey', 'metaKey', 'pointerId', 'pointerType', 'isPrimary', 'width', 'height', 'pressure', 'touches', 'targetTouches', 'changedTouches'];
  function giuCham(e) {
    if (cauHinh.choLot) return;
    const d = e.composedPath(), i = d.findIndex(x => x === lop || x === chuNut);
    if (i < 1) return;
    e.stopImmediatePropagation();
    if (d[0].type === 'file') return;   // phát lại ở đây là hộp chọn file mở hai lần
    const o = { composed: false }; SO_DO.forEach(k => { if (k in e) o[k] = e[k]; });
    const ban = new e.constructor(e.type, o);
    if (!d[0].dispatchEvent(ban) && e.cancelable) e.preventDefault();
  }

  // ---------- Quảng cáo giữa phim của trang ----------
  // Không bỏ qua hay chặn, chỉ báo và cho thu trình phát lại, vì lớp của mình đang che nút "Bỏ qua" của trang
  const CO_QC = /(^|\s)(jw-flag-ads|ad-showing|vjs-ad-playing|ima-ad-playing)(\s|$)/;
  function dangQC(v) {   // '' | 'cung' (dùng chung thẻ video) | 'rieng' (thẻ video khác, phim bị dừng)
    let rieng = null;
    for (let e = chaCua(v), i = 0; e && i < 7 && e !== document.body && e !== document.documentElement; i++, e = chaCua(e)) {
      if (e === lop) continue;
      for (const q of e.querySelectorAll('video')) if (q !== v && !q.paused && !q.ended && q.currentTime > 0 && !(q.muted && q.loop)) rieng = q;
      if (CO_QC.test(e.getAttribute('class') || '')) return rieng && v.paused ? 'rieng' : 'cung';
    }
    if (rieng && v.paused && (!U.tuDung || laQuangCao(rieng))) return 'rieng';
    const d = v.duration, k = khoaTrang();
    if (U.trangQC !== k) { U.trangQC = k; U.phimDai = 0; U.srcPhim = ''; }
    if (d >= 300 && d > U.phimDai) { U.phimDai = d; U.srcPhim = v.currentSrc; }
    return U.phimDai && d <= 125 && v.currentSrc !== U.srcPhim ? 'cung' : '';
  }
  function xemQC() {
    const x = TUY_CHON.anNut ? '' : dangQC(S.v);
    if (x && !U.qc) nhatKyLoi.push('Trang chạy quảng cáo (' + (x === 'cung' ? 'chung' : 'khác') + ' thẻ video)');
    U.qc = x; U.nQC.hidden = !x;
    if (x) U.nQC.textContent = 'Đang có quảng cáo. Thu lại để bỏ qua';
  }
  function thuVeQC() { U.choQC = { v: S.v, luc: Date.now() }; dong(); }
  function hetQC() {   // đã thu lại vì quảng cáo: hết thì nhắc mở lại, vì toàn màn hình cần một cú chạm thật
    const c = U.choQC; if (!c || S.mo) { U.choQC = null; return; }
    if (!c.v.isConnected || Date.now() - c.luc > 300000) { U.choQC = null; return; }
    if (dangQC(c.v)) return;
    U.choQC = null; tin('Hết quảng cáo. Bấm nút tròn để mở lại trình phát.'); goiNut();
  }

  // ---------- Tắt / chọn nguồn phụ đề ----------
  // cauHinh.tatPD: tắt hết, nhớ cho trang này. S.nguonPD: null = tự chọn (file đã mở, không có thì theo trang), 'trang', hoặc một TextTrack
  const trackPD = () => [...S.v.textTracks].filter(t => t.kind === 'subtitles' || t.kind === 'captions');
  const dungTep = () => S.phuDe.length > 0 && !S.nguonPD;
  // Phụ đề do trình duyệt vẽ thì đổi sang 'hidden', không 'disabled': chữ mất nhưng vẫn còn mốc thời gian để nhảy và lặp câu
  const kieuGoc = new Map();
  function datTrack(t, kieu) {
    if (t.mode === kieu) return;
    if (!kieuGoc.has(t)) kieuGoc.set(t, t.mode);
    t.mode = kieu;
  }
  function traTrack() { kieuGoc.forEach((m, t) => { t.mode = m; }); kieuGoc.clear(); }
  function apTrack() {   // gọi mỗi nhịp vì trang có thể tự bật lại
    let rieng = typeof S.nguonPD === 'object' && S.nguonPD;
    if (rieng && !trackPD().includes(rieng)) rieng = S.nguonPD = null;   // trang đã đổi video trong cùng thẻ
    const hai = S.nguon2;
    if (hai && typeof hai === 'object' && !trackPD().includes(hai)) S.nguon2 = null;
    // Có dòng thứ hai thì dòng chính do trình duyệt vẽ phải chuyển sang tự vẽ, không thì hai dòng đè nhau
    if (S.nguon2 && !S.nguonPD && !dungTep()) { rieng = trackPD().find(t => t.mode === 'showing' && t !== S.nguon2) || null; if (rieng) S.nguonPD = rieng; }
    if (!cauHinh.tatPD && !rieng && !dungTep() && !S.nguon2) { if (kieuGoc.size) traTrack(); return; }
    for (const t of trackPD()) {
      if (t === rieng) datTrack(t, cauHinh.tatPD || S.nguon2 ? 'hidden' : 'showing');
      else if (t.mode === 'showing' || t === S.nguon2) datTrack(t, 'hidden');
    }
  }
  const coPD = () => S.phuDe.length > 0 || !!(U.pdTrang && U.pdTrang.isConnected) || trackPD().length > 0;
  function tatPhuDe(b) { cauHinh.tatPD = b; luuCauHinh(); nhip(); bao(b ? 'Đã tắt phụ đề' : 'Đã bật phụ đề'); }
  function chonNguonPD(x) { if (S.nguonPD !== x) { S.nguonPD = x; boCau(); } nhip(); }
  // Dòng thứ hai, S.nguon2: null, 'tep' (S.phuDe2), 'trang', hoặc một TextTrack. Chỉ để đọc kèm, nhảy và lặp câu vẫn theo dòng chính
  const timLoi = (ds, t) => ds.filter(c => c.tu <= t && t < c.den).map(c => c.loi).join('\n');
  const chuTrack = t => [...(t.activeCues || [])].map(c => sachChu(c.text || '')).filter(Boolean).join('\n');
  const laChinh = x => x === 'trang' ? !dungTep() && (!S.nguonPD || S.nguonPD === 'trang') : x === S.nguonPD;
  function chuHai(chuTrang) {
    const x = S.nguon2, t = S.v.currentTime;
    if (!x || laChinh(x)) return '';
    return x === 'tep' ? (U.qc === 'cung' ? '' : timLoi(S.phuDe2, t - S.lech2)) : x === 'trang' ? chuTrang : chuTrack(x);
  }

  // ---------- Chất lượng ----------
  // Không có cách chung: phải nói chuyện với thư viện phát của trang. Mỗi hàm dưới nhận thẻ video, trả { ten, muc, tuDong, dat } hoặc null.
  // muc: [{ id, cao, bps, nhan }]; dat(id) đổi mức, dat(null) về tự động; tuDong: true / false, hoặc null nếu không có chế độ tự động
  // ep(id), nếu có: gọi khi đã chọn mức cao hơn mà vài giây sau vẫn phát mức cũ (xem theoCL)
  const NAC = [144, 240, 360, 480, 540, 720, 1080, 1440, 2160, 4320];
  function capMuc(w, h) {   // phim 1920x800 vẫn gọi là 1080p, video dọc 1080x1920 cũng vậy
    const c = w && h ? (w >= h ? Math.max(h, w * 9 / 16) : Math.max(w, h * 9 / 16)) : h || 0;
    return NAC.find(n => Math.abs(c - n) / n < 0.08) || Math.round(c);
  }
  // hls.js, Shaka hay giấu trong biến riêng của trang: script chạy trước trang nên ghi lại được lúc chúng gắn vào video
  const gan = new WeakMap();
  function moc(ten, proto, ham, them) {
    const sua = x => { try { const p = proto(x), g = p[ham]; p[ham] = function (m) { try { const v = m instanceof HTMLMediaElement ? m : m && m.media; if (v) { gan.set(v, this); them && them(this); } } catch (e) {} return g.apply(this, arguments); }; } catch (e) {} };
    try {
      if (window[ten]) { sua(window[ten]); return; }
      Object.defineProperty(window, ten, { configurable: true, enumerable: false, get: () => undefined, set(x) { Object.defineProperty(window, ten, { value: x, writable: true, configurable: true, enumerable: true }); sua(x); } });
    } catch (e) {}
  }
  if (!TUY_CHON.anNut) { moc('Hls', x => x.prototype, 'attachMedia', ngheHls); moc('shaka', x => x.Player.prototype, 'attach'); }
  const laHls = o => !!o && typeof o === 'object' && Array.isArray(o.levels) && typeof o.attachMedia === 'function';
  function timHls(v) {
    const o = gan.get(v); if (laHls(o) && o.media === v) return o;
    for (const k of Object.keys(window)) try {   // gắn trước khi script chạy (bản dấu trang): dò trong biến toàn cục
      const x = (Object.getOwnPropertyDescriptor(window, k) || {}).value;
      if (x && typeof x === 'object' && x !== window) for (const y of [x, x.hls, x.plugins && x.plugins.hls]) if (laHls(y) && y.media === v) { gan.set(v, y); ngheHls(y); return y; }
    } catch (e) {}
    return null;
  }
  // hls.js: nextLevel giữ lại phần đã đệm nếu ước tính mạng chưa kịp, có khi phải xem hết cả đoạn mức thấp.
  // Khi lên mức cao thì chỉ giữ khoảng 4 giây phía trước cho khỏi đứng hình, phần xa hơn bỏ để tải lại mức mới
  function boDemCu(h, v, id) {
    const sc = h.streamController, t = v.currentTime, muc = h.levels[id];
    if (!muc || !v.readyState || capMuc(muc.width, muc.height) <= mucThat(v)) return;
    try {
      const f = sc.getBufferedFrag(t + 4); if (!f || f.level === id) return;
      const het = f.start + f.duration, sau = sc.getBufferedFrag(het + 0.5); if (!sau || sau.level === id) return;   // không còn đoạn mức cũ nào phía sau
      sc.abortCurrentFrag && sc.abortCurrentFrag();
      sc.flushMainBuffer(het + Math.min(0.5, sau.duration / 4), Infinity);
    } catch (e) { if (demSan(v) > 8) h.currentLevel = id; }   // bản hls.js lạ: bỏ hết phần đệm, hình đứng một chút
  }
  const nguonHLS = new WeakMap();   // video phát thẳng .m3u8: { goc, muc, dang }
  const CACH = [
    function youtube(v) {
      const p = v.closest('.html5-video-player'); if (!p || !p.setPlaybackQualityRange) return null;
      const muc = p.getAvailableQualityData().filter(q => q.isPlayable !== false && q.quality !== 'auto').map(q => ({ id: q.quality, cao: parseInt(q.qualityLabel) || 0, nhan: q.qualityLabel }));
      return { ten: 'YouTube', muc, tuDong: p.getPreferredQuality() === 'auto', dang: p.getPreferredQuality(), dat: id => p.setPlaybackQualityRange(id || 'auto', id || 'auto'), ep: id => p.setPlaybackQualityRange(id, id) };
    },
    function jw(v) {
      if (typeof window.jwplayer !== 'function') return null;
      let p = null;
      for (let i = 0; i < 6 && !p; i++) try { const x = window.jwplayer(i); if (x.getContainer().contains(v)) p = x; } catch (e) {}
      const ds = p && p.getQualityLevels(); if (!ds || !ds.length) return null;
      const tu = ds.length > 1 && !ds[0].height && !ds[0].bitrate && (/auto|tự/i.test(ds[0].label) || !!ds[1].height), dang = p.getCurrentQuality();
      const muc = ds.map((l, i) => ({ id: i, cao: capMuc(l.width, l.height) || parseInt((/(\d{3,4})\s*p/i.exec(l.label) || [])[1]) || 0, bps: l.bitrate, nhan: l.label })).slice(tu ? 1 : 0);
      return { ten: 'JW Player', muc, tuDong: tu ? dang === 0 : null, dang, dat: id => p.setCurrentQuality(id == null ? 0 : id), ep: id => p.setCurrentQuality(id) };
    },
    function hls(v) {
      const h = timHls(v); if (!h || !h.levels.length) return null;
      return { ten: 'hls.js', muc: h.levels.map((l, i) => ({ id: i, cao: capMuc(l.width, l.height), bps: l.bitrate, nhan: l.name })), tuDong: h.autoLevelEnabled, dang: h.manualLevel, dat: id => { h.nextLevel = id == null ? -1 : id; if (id != null) boDemCu(h, v, id); }, ep: id => { if (h.manualLevel !== id) h.nextLevel = id; boDemCu(h, v, id); } };
    },
    function videojs(v) {
      if (!window.videojs || !window.videojs.getPlayers) return null;
      const p = Object.values(window.videojs.getPlayers()).find(x => x && x.el && x.el() && x.el().contains(v)), k = p && p.tech(true), h = k && (k.vhs || k.hls), r = h && h.representations && h.representations();
      if (!r || !r.length) return null;
      const bat = r.filter(x => x.enabled()), bo = h.playlistController_ || h.masterPlaylistController_, taiDS = bo && (bo.mainPlaylistLoader_ || bo.masterPlaylistLoader_);
      return { ten: 'video.js', muc: r.map(x => ({ id: x.id, cao: capMuc(x.width, x.height), bps: x.bandwidth })), tuDong: bat.length > 1, dang: bat[0] && bat[0].id, dat: id => {
        // Trang tự động đã chọn sẵn đúng mức này: fastQualityChange_ thấy trùng nên bỏ qua, phần đệm mức thấp phải phát cho hết
        const m = r.find(x => x.id === id); let sanRoi = false;
        try { sanRoi = !!m && bat.length > 1 && taiDS.media().id === id && capMuc(m.width, m.height) !== mucThat(v); } catch (e) {}
        r.filter(x => x.id === id).forEach(x => x.enabled(true));   // bật mức cần trước, có lúc không còn mức nào bật thì nó đứng yên
        r.forEach(x => x.enabled(id == null || x.id === id));
        if (id == null || !bo || !bo.fastQualityChange_) return;
        bo.fastQualityChange_();   // không có bước này thì phải xem hết 30 giây đã tải mới thấy mức mới
        // Lỗi của video.js 8: mức đã tải danh sách từ trước thì nó đổi ngay, nhưng quên bỏ phần đã đệm.
        // Lỗi của video.js 7: trong lúc chờ danh sách của mức mới, nó tải thêm vài đoạn của mức cũ (240p lên 1080p mà kẹt ở 480p)
        const cu7 = !bo.runFastQualitySwitch_ && taiDS && taiDS.media().id !== id; let lan = 0;
        const hen = setInterval(() => { try {
          if (++lan > 100 || !m.enabled()) { clearInterval(hen); return; }
          if (lan < 3 || taiDS.media().id !== id) return;   // nó hoãn việc đổi 100 ms, rồi còn chờ tải danh sách
          clearInterval(hen);
          if (!(bo.waitingForFastQualityPlaylistReceived_ || sanRoi || cu7)) return;
          bo.runFastQualitySwitch_ ? bo.runFastQualitySwitch_() : bo.mainSegmentLoader_.resetEverything(() => k.setCurrentTime(k.currentTime()));
        } catch (e) { clearInterval(hen); } }, 100);
      } };
    },
    function shaka(v) {
      const p = gan.get(v); if (!p || !p.getVariantTracks) return null;
      const ds = p.getVariantTracks(), a = ds.find(x => x.active), cung = ds.filter(x => !a || (x.language === a.language && x.audioCodec === a.audioCodec));
      return { ten: 'Shaka', muc: cung.map(x => ({ id: x.id, cao: capMuc(x.width, x.height), bps: x.bandwidth })), tuDong: p.getConfiguration().abr.enabled, dang: a && a.id,
        dat: id => { p.configure('abr.enabled', id == null); if (id != null) p.selectVariantTrack(ds.find(x => x.id === id), true, 2); } };
    },
    function plyr(v) {
      const p = v.plyr, ds = p && ((p.options && p.options.quality) || (p.config && p.config.quality.options)); if (!ds || ds.length < 2) return null;
      return { ten: 'Plyr', muc: ds.filter(x => x > 0).map(x => ({ id: x, cao: x })), tuDong: ds.includes(0) ? p.quality === 0 : null, dang: p.quality, dat: id => { p.quality = id || 0; } };
    },
    function hlsMay(v) {   // trình duyệt tự phát .m3u8: đọc danh sách mức trong file rồi trỏ thẳng vào mức đã chọn
      const g = nguonHLS.get(v), nay = v.src || v.currentSrc; if (!g || !g.muc.length || (nay !== g.goc && !g.muc.some(m => m.id === nay))) return null;
      return { ten: 'HLS của trình duyệt', muc: g.muc, tuDong: nay === g.goc, dang: nay, dat: id => {
        const t = v.currentTime, chay = !v.paused;
        v.src = id || g.goc; v.addEventListener('loadedmetadata', () => { if (isFinite(v.duration)) v.currentTime = t; if (chay) v.play().catch(() => {}); }, { once: true });
      } };
    }
  ];
  async function docM3U8(v) {
    const goc = v.currentSrc, g = nguonHLS.get(v);
    if (!/^https?:.*\.m3u8?(\?|#|$)/i.test(goc) || (g && (g.goc === goc || g.muc.some(m => m.id === goc)))) return;
    const moi = { goc, muc: [] }; nguonHLS.set(v, moi);
    try {
      const d = (await (await fetch(goc)).text()).split(/\r?\n/);
      if (d.some(x => /^#EXT-X-MEDIA:.*TYPE=AUDIO/.test(x) && /URI=/.test(x))) return;   // tiếng nằm riêng: trỏ thẳng vào một mức là mất tiếng
      d.forEach((x, i) => {
        if (!/^#EXT-X-STREAM-INF:/.test(x)) return;
        const k = /RESOLUTION=(\d+)x(\d+)/.exec(x), u = d.slice(i + 1).find(y => y && y[0] !== '#');
        if (k && u) moi.muc.push({ id: new URL(u, goc).href, cao: capMuc(+k[1], +k[2]), bps: +(/[:,]BANDWIDTH=(\d+)/.exec(x) || [])[1] });
      });
    } catch (e) {}
  }
  function docCL(v) {
    let mot = null;
    for (const f of CACH) try {
      const c = f(v); if (!c || !c.muc.length) continue;
      c.muc.sort((a, b) => b.cao - a.cao || (b.bps || 0) - (a.bps || 0));
      if (c.muc.length > 1) return c;
      mot = mot || c;
    } catch (e) {}
    docM3U8(v);
    return mot;
  }
  const mucThat = v => capMuc(v.videoWidth, v.videoHeight);
  const mb = x => x && x < 95000 ? Math.max(1, Math.round(x / 1000)) + ' kb/s' : soVN(Math.round(x / 1e5) / 10) + ' Mb/s';
  function tenMuc(m, ds) {
    const trung = ds.filter(x => x.cao === m.cao).length > 1;
    return !m.cao ? m.nhan || (m.bps ? mb(m.bps) : 'Mức ' + m.id) : (/^\d+p\d*$/.test(m.nhan) ? m.nhan : m.cao + 'p') + (trung && m.bps ? ' · ' + mb(m.bps) : '');
  }
  function henCL(m) { U.choCL = m && m.cao && m.cao !== mucThat(S.v) ? { id: m.id, cao: m.cao, luc: Date.now(), dem: 0 } : null; }
  function datCL(c, m) {
    U.lucCLdat = Date.now();
    try { c.dat(m ? m.id : null); } catch (e) { baoLoi('Trang này không cho đổi chất lượng.'); return; }
    cauHinh.cl = m ? m.cao : 0; luuCauHinh();
    henCL(m);
    bao(m ? (U.choCL ? 'Đang chuyển sang ' : 'Đã giữ ') + tenMuc(m, c.muc) : 'Chất lượng tự động', 1600);
  }
  // Mỗi giây một lần: áp mức đã nhớ cho video mới, và xem mức vừa chọn có thật sự ăn không
  function theoCL() {
    const v = S.v, k = U.choCL;
    if (k && mucThat(v) === k.cao) { U.choCL = null; bao('Đã chuyển sang ' + k.cao + 'p', 1600); if (!U.bang.hidden && U.loaiBang === 'cl') moBang('cl'); }
    else if (k && v.paused) k.luc = Date.now();
    else if (k && Date.now() - k.luc > 40000) { U.choCL = null; baoLoi('Trang vẫn phát ' + mucThat(v) + 'p, có thể không cho đổi.'); }
    // Lên mức cao mà vẫn kẹt ở đoạn đã đệm: tự nhấn lại thay người dùng. Xuống mức thấp thì thôi, vì phần đệm mức cao đang giúp khỏi đứng hình
    else if (k && k.cao > mucThat(v) && [3, 8, 16].includes(++k.dem)) try { const c = docCL(v); if (c && c.ep && c.muc.some(m => m.id === k.id)) { U.lucCLdat = Date.now(); c.ep(k.id); } } catch (e) {}
    if (U.clSrc !== v.currentSrc) { U.clSrc = v.currentSrc; U.clThu = 0; }
    if (!cauHinh.cl || U.clThu >= 15 || TUY_CHON.anNut) return;
    U.clThu++;
    const c = docCL(v); if (!c || c.muc.length < 2) return;
    U.clThu = 99;
    if (!c.tuDong) return;   // trang đang giữ một mức rồi thì thôi
    const co = c.muc.filter(m => m.cao), m = co.find(x => x.cao <= cauHinh.cl) || co[co.length - 1]; if (!m) return;
    try { U.lucCLdat = Date.now(); c.dat(m.id); henCL(m); if (U.choCL) bao('Chất lượng đã nhớ: ' + m.cao + 'p', 1600); } catch (e) {}
  }

  // ---------- Câu phụ đề: nhảy và lặp ----------
  // Nguồn câu, theo thứ tự: file đã mở, track có sẵn của trang, rồi tới các câu đã nghe được ghi lại từ phụ đề trang tự vẽ
  // (loại cuối không biết trước câu sau). Câu đang nghe dở có den = Infinity, tới lúc hết câu mới điền
  function gopCau(ds) {   // hai dòng cùng lúc (song ngữ) tính là một câu
    const ra = [];
    for (const c of ds) { const k = ra[ra.length - 1]; if (k && c.tu - k.tu < 0.3) k.den = Math.max(k.den, c.den); else ra.push({ tu: c.tu, den: c.den }); }
    return ra;
  }
  let demCau = {};
  function dsCau() {
    if (dungTep()) { if (demCau.goc !== S.phuDe) demCau = { goc: S.phuDe, ds: gopCau(S.phuDe) }; return demCau.ds; }
    const hang = t => (t === S.nguonPD) * 4 + (t.mode === 'showing') * 2 + (kieuGoc.get(t) === 'showing');
    const tr = trackPD().filter(t => t.mode !== 'disabled' && t.cues && t.cues.length).sort((a, b) => hang(b) - hang(a))[0];
    if (tr) {
      if (demCau.goc !== tr || demCau.n !== tr.cues.length) demCau = { goc: tr, n: tr.cues.length, ds: gopCau([...tr.cues].map(c => ({ tu: c.startTime, den: c.endTime })).filter(c => c.den > c.tu).sort((a, b) => a.tu - b.tu)) };
      return demCau.ds;
    }
    return U.cauTrang;
  }
  const lechCau = () => dungTep() ? S.lech : 0;
  function ghiCau(chu) {
    const v = S.v, t = v.currentTime, n = U.nghe, buoc = t - U.tCau;
    const lien = !v.seeking && buoc >= 0 && buoc < 0.6 * Math.max(1, v.playbackRate);   // vừa tua thì không biết câu bắt đầu lúc nào
    U.tCau = t;
    if (n && lien && chu && (chu === n.chu || chu.startsWith(n.chu))) { n.chu = chu; n.cuoi = t; return; }   // phụ đề tự động mọc dần từng chữ
    if (n && n.cau) {
      if (lien && n.cuoi - n.cau.tu > 0.4) n.cau.den = n.cuoi + 0.15;
      else { U.cauTrang = U.cauTrang.filter(c => c !== n.cau); if (S.cau === n.cau) boCau(); }
    }
    U.nghe = null;
    if (!chu) return;
    let cau = null;
    if (lien && !v.paused) {
      const tu = Math.max(0, t - 0.2);
      if (!U.cauTrang.some(c => Math.abs(c.tu - tu) < 0.5)) { cau = { tu, den: Infinity }; U.cauTrang.push(cau); U.cauTrang.sort((a, b) => a.tu - b.tu); }
    }
    U.nghe = { chu, cau, cuoi: t };
  }
  const viTriCau = ds => { const t = S.v.currentTime - lechCau() + 0.05; let i = -1; while (i + 1 < ds.length && ds[i + 1].tu <= t) i++; return i; };
  function boCau() { if (S.cau) { S.cau = S.a = S.b = null; } }
  function datCau(c) {   // đoạn lặp dùng chung S.a / S.b với lặp A-B
    const l = lechCau(), d = S.v.duration;
    S.cau = c; S.a = Math.max(0, c.tu + l); S.b = isFinite(c.den) ? Math.max(S.a + 0.3, Math.min(c.den + l, isFinite(d) ? d - 0.15 : Infinity)) : null;
  }
  function sangCau(h) {
    const ds = dsCau(), i = S.cau ? ds.indexOf(S.cau) : viTriCau(ds), t = S.v.currentTime - lechCau();
    let j = i + h;
    if (h < 0 && !S.cau && i >= 0 && t - ds[i].tu > 1.5) j = i;   // đang giữa câu: về đầu câu này trước
    if (j < 0 || j >= ds.length) { bao(j < 0 ? 'Đây là câu đầu tiên' : ds === U.cauTrang ? 'Phụ đề của trang chỉ nhảy được tới câu đã nghe' : 'Đây là câu cuối cùng', 1600); hienUI(); return; }
    if (S.cau) datCau(ds[j]);
    nhay(Math.max(0, ds[j].tu + lechCau()) + 0.01);
    bao(ds === U.cauTrang ? (h < 0 ? 'Câu trước' : 'Câu sau') : 'Câu ' + (j + 1) + '/' + ds.length); nhip(); hienUI();
  }
  function lapCau() {
    if (S.cau) { boCau(); bao('Đã tắt lặp câu'); }
    else {
      const ds = dsCau(), c = ds[Math.max(0, viTriCau(ds))];
      if (!c) return;
      datCau(c); bao(S.b == null ? 'Hết câu này sẽ lặp lại' : 'Đang lặp câu này', 1400);
    }
    ve(); hienUI();
  }
  function kiemLap() {
    const v = S.v;
    if (S.b == null || U.keo || !S.mo || U.qc) return;
    if (v.currentTime >= S.b - 0.02 || v.currentTime < S.a - 1) { v.currentTime = S.a + 0.01; return; }
    // Nhịp kiểm tra là 200 ms, để vậy sẽ lấn sang câu sau: gần hết đoạn thì hẹn giờ cho đúng
    const con = (S.b - v.currentTime) / v.playbackRate;
    if (!v.paused && con < 0.3 && !U.henLap) U.henLap = setTimeout(() => { U.henLap = 0; kiemLap(); }, con * 1000);
  }

  // ---------- Hẹn giờ tắt ----------
  // S.hen: { luc } hoặc { het: true } (hết video này). Vẫn chạy khi đã đóng trình phát, miễn là trang còn mở
  function kiemHen() {
    const h = S.hen, v = S.v; if (!h || !v) return;
    if (h.het) { if (v.ended || (!v.paused && !U.qc && v.duration > 0 && (v.duration - v.currentTime) / v.playbackRate < (S.mo ? 0.5 : 1.2))) tatTheoHen(); return; }   // dừng ngay trước khi hết để trang không tự sang tập sau
    const con = h.luc - Date.now();
    if (con <= 0) tatTheoHen(); else if (con < 60000 && !h.nhac && h.phut > 1) { h.nhac = true; if (S.mo) bao('Còn 1 phút nữa sẽ dừng theo hẹn giờ', 4000); }
  }
  function tatTheoHen() {
    S.hen = null; U.tuDung = true;
    [S.v, ...moiVideo()].forEach(x => x.paused || x.pause());
    if (S.mo) dong();
    tin('Đã dừng video theo hẹn giờ.');
  }

  // ---------- Trạng thái ----------
  const S = { v: null, mo: false, tocDo: 1, sang: 1, khung: 0, a: null, b: null, khoa: false, phuDe: [], nguonPD: null, lech: 0, tenPD: '', vPD: null, danhSach: null, cau: null, phuDe2: [], tenPD2: '', nguon2: null, lech2: 0, hen: null };
  const KHUNG = [['contain', 'Vừa khung'], ['cover', 'Lấp đầy'], ['fill', 'Kéo giãn']];
  let lop, U = { cauTrang: [] }, hSau = [];

  // ---------- Dựng lớp điều khiển ----------
  function dung() {
    lop = document.createElement('tp-lop');
    const g = lop.attachShadow({ mode: 'open' });
    g.adoptedStyleSheets = [cssLop];
    U.cu = tao('div', 'cu'); U.toi = tao('div', 'toi'); U.pd = tao('div', 'pd', null, [1, 2].map(i => tao('p', i === 2 ? 'hai' : '', null, [U['chu' + i] = tao('span')]))); U.bao = tao('div', 'bao'); U.bao.hidden = true;
    U.bao.setAttribute('role', 'status');

    U.ten = tao('div', 'ten');
    U.nPD = nut('phude', 'Phụ đề', () => moBang('pd'));
    U.nNoi = nut('noi', 'Thu nhỏ thành cửa sổ nổi', cuaSoNoi);
    U.nHen = nut('hen', 'Hẹn giờ tắt', () => moBang('hen'));
    U.tren = tao('div', 'hang tren', null, [nut('dong', 'Đóng trình phát', dong), U.ten, nut('ds', 'Đổi video hoặc báo lỗi', () => moBang('ds')), U.nPD, U.nNoi, nut('khoa', 'Khoá màn hình', () => khoa(true)), U.nHen]);

    U.nPhat = nut('phat', 'Phát hoặc dừng', phatDung, 'n to');
    U.nTruoc = nut('truoc', 'Video trước', () => S.danhSach && S.danhSach.truoc(), 'n vua');
    U.nSau = nut('sau', 'Video sau', () => S.danhSach && S.danhSach.sau(), 'n vua');
    U.giua = tao('div', 'hang giua', null, [U.nTruoc, nut('lui', 'Lùi 10 giây', () => tua(-10), 'n vua'), U.nPhat, nut('toi', 'Tới 10 giây', () => tua(10), 'n vua'), U.nSau]);

    U.t1 = tao('span', '', '0:00'); U.t2 = tao('span', '', '0:00');
    U.thanh = tao('input'); U.thanh.type = 'range'; U.thanh.min = 0; U.thanh.step = 0.1; U.thanh.setAttribute('aria-label', 'Vị trí trong video');
    U.thanh.addEventListener('input', () => { U.keo = true; veThanh(+U.thanh.value); hienUI(); });
    U.thanh.addEventListener('change', () => { U.keo = false; nhay(+U.thanh.value); });
    U.mA = tao('i', 'moc'); U.mB = tao('i', 'moc');
    U.nToc = nut(null, 'Tốc độ phát', () => moBang('toc'), 'c');
    U.nAB = nut(null, 'Lặp đoạn A-B', lapAB, 'c');
    U.nCL = nut(null, 'Chất lượng', () => moBang('cl'), 'c'); U.nCL.hidden = true;
    U.bt = nut(null, 'Băng thông', () => moBang('cl'), 'bt'); U.bt.hidden = true;
    U.nKhung = nut('khung', 'Kiểu khung hình', doiKhung);
    U.nXoay = nut('xoay', 'Xoay màn hình', xoay);
    U.nLapCau = nut(null, 'Lặp câu phụ đề này', lapCau, 'c'); U.nLapCau.textContent = 'Lặp câu';
    const nCau = (ten, nhan, h) => { const b = nut(null, nhan, () => sangCau(h), 'c'); b.textContent = ten; return b; };
    U.cau = tao('div', 'cau', null, [nCau('‹ Câu', 'Câu phụ đề trước', -1), U.nLapCau, nCau('Câu ›', 'Câu phụ đề sau', 1)]); U.cau.hidden = true;
    U.duoi = tao('div', 'hang duoi', null, [
      U.tg = tao('div', 'tg', null, [U.t1, tao('div', 'thanh', null, [U.thanh, U.mA, U.mB]), U.t2]),
      tao('div', 'cg', null, [tao('div', '', null, [U.nToc, U.nAB, U.nCL, U.bt]), U.cau, tao('div', '', null, [U.nKhung, U.nXoay])])]);

    U.mo = nut('khoa', 'Mở khoá màn hình', () => khoa(false), 'mo'); U.mo.append('Mở khoá'); U.mo.hidden = true;
    U.nTiep = nut(null, 'Xem tiếp chỗ đang dở', () => { const t = U.moiXem; anMoi(); nhay(t); hienUI(); }, 'tiep'); U.nTiep.removeAttribute('aria-label'); U.nTiep.hidden = true;
    U.nQC = nut(null, 'Quảng cáo', thuVeQC, 'tiep qc'); U.nQC.removeAttribute('aria-label'); U.nQC.hidden = true;
    U.bang = tao('div', 'bang'); U.bang.hidden = true;
    U.tep = tao('input'); U.tep.type = 'file'; U.tep.hidden = true;
    U.tep.addEventListener('change', () => { if (U.tep.files[0]) napPhuDe(U.tep.files[0], true, U.tepHai); U.tep.value = ''; });
    g.append(U.toi, U.pd, U.cu, U.tren, U.giua, U.duoi, U.bao, U.mo, U.nTiep, U.nQC, U.bang, U.tep);
    // Không cho chạm lọt xuống trình phát gốc của trang
    ['click', 'dblclick', 'pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'contextmenu', 'wheel']
      .forEach(t => lop.addEventListener(t, e => { e.stopPropagation(); if (t === 'contextmenu') e.preventDefault(); }, { passive: t !== 'contextmenu' }));
    ganCuChi();
  }

  function hienUI() {
    U.hien = true; veUI();
    clearTimeout(U.hen);
    U.hen = setTimeout(() => { if (S.mo && !S.v.paused && U.bang.hidden && !U.keo) { U.hien = false; veUI(); } }, 3200);
  }
  function anUI() { clearTimeout(U.hen); U.hien = false; veUI(); }
  function veUI() {
    const h = U.hien && !S.khoa;
    [U.toi, U.tren, U.giua, U.duoi].forEach(e => e.classList.toggle('an', !h));
    U.mo.hidden = !(S.khoa && U.hien);
    U.pd.classList.toggle('len', h);
  }
  function bao(chu, ms) {
    U.bao.textContent = chu; U.bao.hidden = false;
    clearTimeout(U.henBao);
    if (ms !== 0) U.henBao = setTimeout(() => { U.bao.hidden = true; }, ms || 900);
  }
  function veThanh(t) {
    const d = S.v.duration;
    U.thanh.style.setProperty('--p', (isFinite(d) && d ? t / d * 100 : 0) + '%');
    U.t1.textContent = gio(t);
  }
  function ve() {
    const v = S.v, d = v.duration, co = isFinite(d) && d > 0;
    U.tg.style.visibility = co ? '' : 'hidden';
    if (co) { U.thanh.max = d; U.t2.textContent = gio(d); }
    if (!U.keo) { U.thanh.value = v.currentTime; veThanh(v.currentTime); }
    [[U.mA, S.a], [U.mB, S.b]].forEach(([m, t]) => {
      m.hidden = t == null || !co;
      if (!m.hidden) m.style.left = `calc(9px + (100% - 18px) * ${t / d})`;
    });
    if (U.dangPhat !== !v.paused) { U.dangPhat = !v.paused; doiHinh(U.nPhat, v.paused ? 'phat' : 'dung'); }
    U.nToc.textContent = soVN(S.tocDo) + 'x'; U.nToc.classList.toggle('bat', S.tocDo !== 1);
    const ab = S.cau ? null : S.a;
    U.nAB.textContent = ab == null ? 'A-B' : S.b == null ? 'A-…' : 'Lặp A-B'; U.nAB.classList.toggle('bat', ab != null);
    const coCau = dsCau().length > 0;
    U.cau.hidden = !coCau; U.pd.classList.toggle('cao', coCau); U.nTiep.classList.toggle('cao', coCau); U.nQC.classList.toggle('cao', coCau);
    U.nHen.classList.toggle('bat', !!S.hen);
    U.nLapCau.classList.toggle('bat', !!S.cau); U.nLapCau.setAttribute('aria-pressed', !!S.cau);
    U.nCL.hidden = !!TUY_CHON.anNut || !v.videoHeight; U.nCL.textContent = mucThat(v) + 'p';
    const pd = coPD();
    U.nPD.classList.toggle('bat', pd && !cauHinh.tatPD); U.nPD.classList.toggle('gach', pd && cauHinh.tatPD);
    U.nTruoc.hidden = U.nSau.hidden = !S.danhSach;
  }
  function nhip() {
    const v = S.v;
    if (!v.isConnected) { dong(); nhatKyLoi.push('Trang thay video'); if (!TUY_CHON.anNut) { tin('Trang vừa thay video khác. Bấm nút tròn để mở lại.'); goiNut(); } return; }
    if (Date.now() - (U.lucQC || 0) > 500) { U.lucQC = Date.now(); xemQC(); }
    if (!U.qc) moiXemTiep();
    if (Date.now() - (U.luc || 0) > 5000) { U.luc = Date.now(); luuCho(); }
    const l = lyDoLoi(v);
    if (l && l !== U.loiCu) baoLoi(l);
    U.loiCu = l;
    U.cho = !l && !v.paused && v.readyState < 3 ? (U.cho || 0) + 1 : 0;
    if (U.cho && !U.qc) xemCho(v);
    if (U.nguonCau !== v.currentSrc) { U.nguonCau = v.currentSrc; U.cauTrang = []; U.nghe = null; boCau(); }
    if (S.cau) datCau(S.cau);   // độ trễ có thể vừa đổi, hoặc câu đang nghe vừa hết
    kiemLap(); kiemHen();
    if (!S.mo) return;   // vừa đóng theo hẹn giờ
    if (Date.now() - (U.lucCL || 0) > 1000) { U.lucCL = Date.now(); theoCL(); theoBT(); }
    apTrack();
    const chu = chuPDTrang();   // tắt chữ vẫn đọc, để ghi lại các câu đã nghe
    if (!dungTep()) ghiCau(chu);
    let loi = '';
    if (dungTep()) loi = timLoi(S.phuDe, v.currentTime - S.lech);
    else if (!S.nguonPD || S.nguonPD === 'trang') loi = chu;
    else if (S.nguon2) loi = chuTrack(S.nguonPD);   // có dòng thứ hai: apTrack đã giấu chữ của trình duyệt, tự vẽ thay
    if (cauHinh.tatPD || (U.qc === 'cung' && dungTep())) loi = '';
    [[U.chu1, loi], [U.chu2, cauHinh.tatPD ? '' : chuHai(chu)]].forEach(([o, c]) => { if (o.textContent !== c) o.textContent = c; o.parentNode.hidden = !c; });
    ve();
  }

  // ---------- Hành động ----------
  function phatDung() { const v = S.v; U.tuDung = !v.paused; v.paused ? Promise.resolve(v.play()).catch(e => { if (e.name === 'NotAllowedError') baoLoi('Trình duyệt chưa cho phát. Chạm nút phát lần nữa.'); }) : v.pause(); hienUI(); }
  function baoLoi(chu) { nhatKyLoi.push(chu); bao(chu, 6000); }
  function nhay(t) {
    const v = S.v; v.currentTime = t; clearTimeout(U.henNhay);
    U.henNhay = setTimeout(() => {   // web học hay kéo ngược lại: báo cho biết, không cố lách
      if (S.mo && S.v === v && S.b == null && !U.qc && !v.seeking && !v.ended && !(t > v.duration - 6) && Math.abs(v.currentTime - t) > 5) baoLoi('Trang này không cho tua tới đoạn đó.');
    }, 900);
  }
  function tua(g) {
    const v = S.v, d = isFinite(v.duration) ? v.duration : Infinity;
    nhay(kep(v.currentTime + g, 0, d));
    clearTimeout(U.henDon); U.don = (Math.sign(U.don || 0) === Math.sign(g) ? U.don : 0) + g;
    U.henDon = setTimeout(() => { U.don = 0; }, 800);
    bao((U.don > 0 ? '+' : '−') + Math.abs(U.don) + ' giây');
    if (U.hien) hienUI();
  }
  function datToc(x) { S.tocDo = kep(Math.round(x * 100) / 100, 0.25, 4); U.nhuong = false; U.ep = []; S.v.playbackRate = S.tocDo; ve(); }
  function giuToc() {
    const v = S.v, t = Date.now();
    if (U.giu || U.nhuong || v.playbackRate === S.tocDo) return;
    U.ep = (U.ep || []).filter(x => t - x < 3000); U.ep.push(t);
    if (U.ep.length > 6) { U.nhuong = true; S.tocDo = v.playbackRate; ghi('tp.toc', null); ve(); baoLoi('Trang này tự giữ tốc độ phát, không đổi được.'); return; }
    v.playbackRate = S.tocDo;
  }
  function lapAB() {
    const t = S.v.currentTime;
    boCau();
    if (S.a == null) { S.a = t; bao('Điểm A: ' + gio(t) + '. Bấm lần nữa để đặt B', 1800); }
    else if (S.b == null) {
      if (t - S.a < 0.5) { bao('Điểm B phải nằm sau A', 1500); return; }
      S.b = t; bao('Lặp ' + gio(S.a) + ' đến ' + gio(t), 1500);
    } else { S.a = S.b = null; bao('Đã tắt lặp'); }
    ve(); hienUI();
  }
  function datKhung(i) { S.khung = i; S.v.style.setProperty('--tp-khung', KHUNG[i][0]); bao(KHUNG[i][1]); }
  function doiKhung() { datKhung((S.khung + 1) % 3); hienUI(); }
  // Có trang tự nhả khoá xoay, khoá về dọc hoặc thoát toàn màn hình ngay khi thấy màn hình vừa xoay, làm máy xoay ngang rồi bật lại dọc.
  // Lúc trình phát đang mở thì các lệnh đó của trang không có tác dụng; lệnh của mình gọi qua GOC
  const GOC = {};
  function giuLenh(vat, ten, khiNao, tra) {
    try {
      const g = vat[ten]; if (typeof g !== 'function') return;
      GOC[ten] = g;
      vat[ten] = function () { if (!khiNao()) return g.apply(this, arguments); const c = 'Trang gọi ' + ten + ', đã giữ lại'; if (!nhatKyLoi.includes(c)) nhatKyLoi.push(c); return tra(); };
    } catch (e) {}
  }
  if (!TUY_CHON.anNut) {
    if (window.ScreenOrientation) { giuLenh(ScreenOrientation.prototype, 'lock', () => S.mo, () => Promise.resolve()); giuLenh(ScreenOrientation.prototype, 'unlock', () => S.mo, () => {}); }
    const lopMinh = () => S.mo && U.khungFS && U.khungFS.getRootNode().fullscreenElement === U.khungFS;   // trang đưa lớp khác lên trên rồi tự bỏ lớp đó thì kệ
    ['exitFullscreen', 'webkitExitFullscreen', 'webkitCancelFullScreen'].forEach(t => giuLenh(Document.prototype, t, lopMinh, () => Promise.resolve()));
  }
  const goiLenh = (ten, vat, ...a) => (GOC[ten] || vat[ten]).apply(vat, a), thoatFS = () => goiLenh('exitFullscreen', document).catch(() => {});
  function khoaXoay(kieu, khiHong) {
    U.huong = kieu; U.lanHuong = 0;
    const hong = () => { U.huong = null; khiHong && khiHong(); };
    try { goiLenh('lock', screen.orientation, kieu).then(() => xemHuong(900), e => e && e.name === 'AbortError' ? xemHuong(300) : hong()); } catch (e) { hong(); }
  }
  // Lệnh nhả khoá có thể tới từ khung khác (trang ngoài của video nhúng) nên không chặn được: thấy sai hướng thì khoá lại, tối đa 4 lần
  function xemHuong(ms) {
    clearTimeout(U.henHuong);
    U.henHuong = setTimeout(() => {
      if (!S.mo || !U.huong || !document.fullscreenElement || screen.orientation.type.startsWith(U.huong) || U.lanHuong >= 4) return;
      U.lanHuong++; nhatKyLoi.push('Màn hình bị xoay lại, đã khoá lại');
      try { goiLenh('lock', screen.orientation, U.huong).then(() => xemHuong(900), () => {}); } catch (e) {}
    }, ms);
  }
  function xoay() {
    const ngang = innerWidth > innerHeight;
    khoaXoay(ngang ? 'portrait' : 'landscape', () => bao('Máy này không cho xoay tự động', 1500));
    hienUI();
  }
  function khoa(b) { S.khoa = b; dongBang(); hienUI(); if (b) bao('Đã khoá. Chạm màn hình để hiện nút mở', 1600); }
  function cuaSoNoi() {
    S.v.disablePictureInPicture = false;
    S.v.requestPictureInPicture().then(dong, () => bao('Trang này không cho mở cửa sổ nổi', 1600));
  }

  // ---------- Bảng tốc độ và phụ đề ----------
  // Người dùng tự chọn tốc độ thì nhớ cho trang này
  function nhoToc() { ghi('tp.toc', S.tocDo === 1 ? null : S.tocDo); }
  function dongBang() { U.bang.hidden = true; }
  function moBang(loai) {
    const dau = chu => tao('header', '', null, [tao('span', '', chu), nut('dong', 'Đóng bảng', () => { dongBang(); hienUI(); })]);
    const b = U.bang;
    anUI(); b.hidden = false; U.loaiBang = loai;
    const daiNut = (chu, lam, chon) => { const n = nut(null, chu, lam, 'dai' + (chon ? ' chon' : '')); n.removeAttribute('aria-label'); if (chon != null) n.setAttribute('aria-pressed', !!chon); n.textContent = chu; return n; };
    const phan = chu => tao('header', 'phan', null, [tao('span', '', chu)]);
    if (loai === 'hen') {
      const v = S.v, lai = () => { ve(); moBang('hen'); }, con = [dau('Hẹn giờ tắt')], ds = tao('div', 'ds ba'), h = S.hen;
      const chip = (chu, chon, x) => { const n = nut(null, chu, () => { S.hen = x(); lai(); }, chon ? 'chon' : ' '); n.removeAttribute('aria-label'); n.setAttribute('aria-pressed', !!chon); n.textContent = chu; ds.append(n); };
      chip('Không', !h, () => null);
      [15, 30, 45, 60].forEach(p => chip(p + ' phút', h && h.phut === p, () => ({ phut: p, luc: Date.now() + p * 60000 })));
      if (isFinite(v.duration)) chip('Hết video', h && h.het, () => ({ het: true }));
      con.push(ds);
      if (h) con.push(tao('p', 'phu', h.het ? 'Sẽ dừng khi hết video này, không sang tập sau.' : 'Sẽ dừng lúc ' + new Date(h.luc).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + '. Đóng trình phát thì hẹn giờ vẫn chạy, đóng trang thì mất.'));
      b.replaceChildren(...con);
      return;
    }
    if (loai === 'ds') {
      b.replaceChildren(dau('Video trên trang'), ...dungDanhSach(xepHang(), S.v, v => v === S.v ? (dongBang(), hienUI()) : doiVideo(v), () => moBang('ds')));
      return;
    }
    if (loai === 'toc') {
      const so = tao('div', 'so'), keo = tao('input'), ds = tao('div', 'ds');
      keo.type = 'range'; keo.min = 0.25; keo.max = 4; keo.step = 0.05; keo.setAttribute('aria-label', 'Tốc độ');
      const veLai = () => {
        so.textContent = soVN(S.tocDo) + 'x'; keo.value = S.tocDo; keo.style.setProperty('--p', (S.tocDo - 0.25) / 3.75 * 100 + '%');
        [...ds.children].forEach(n => n.classList.toggle('chon', +n.dataset.x === S.tocDo));
      };
      keo.addEventListener('input', () => { datToc(+keo.value); nhoToc(); veLai(); });
      [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 3].forEach(x => {
        const n = nut(null, 'Tốc độ ' + soVN(x), () => { datToc(x); nhoToc(); veLai(); }, ' '); n.textContent = soVN(x) + 'x'; n.dataset.x = x; ds.append(n);
      });
      b.replaceChildren(dau('Tốc độ phát'), so, keo, ds); veLai();
      return;
    }
    if (loai === 'cl') {
      const v = S.v, c = docCL(v), con = [dau('Chất lượng')], nay = v.videoWidth + '×' + v.videoHeight;
      const muc = (chu, chon, m) => { const n = nut(null, chu, () => { datCL(c, m); moBang('cl'); }, 'dai' + (chon ? ' chon' : '')); n.removeAttribute('aria-label'); n.setAttribute('aria-pressed', !!chon); n.textContent = chu; con.push(n); };
      if (c && c.muc.length > 1) {
        if (c.tuDong !== null) muc('Tự động', c.tuDong, null);
        c.muc.forEach(m => muc(tenMuc(m, c.muc), !c.tuDong && m.id === c.dang, m));
        con.push(tao('p', 'phu', 'Đang phát ' + nay + '. Mức mới có thể mất vài giây mới hiện. Trang này nhớ lựa chọn cho lần sau.'));
      } else {
        con.push(tao('p', 'phu', 'Đang phát ' + nay + '.'), tao('p', 'phu', c ? 'Video này chỉ có một mức chất lượng.' :
          'Trang tự chọn chất lượng và không để trình phát đổi được. Nếu trang có nút chất lượng riêng: đóng trình phát, đổi ở đó rồi mở lại.' + (TUY_CHON.bookmarklet ? ' Cài bằng Tampermonkey thì đổi được ở nhiều trang hơn bản dấu trang.' : '')));
        if (!c && /\.m3u8/i.test(v.currentSrc) && !U.choM3) { U.choM3 = true; setTimeout(() => { if (S.mo && !b.hidden && U.loaiBang === 'cl') moBang('cl'); U.choM3 = false; }, 1200); }
      }
      U.oBT = tao('div'); con.push(tao('header', '', null, [tao('span', '', 'Băng thông')]), U.oBT);
      const h = nut(null, '', () => { cauHinh.anBT = !cauHinh.anBT; luuCauHinh(); theoBT(); moBang('cl'); }, 'dai'); h.removeAttribute('aria-label');
      h.textContent = (cauHinh.anBT ? 'Hiện' : 'Ẩn') + ' băng thông cạnh độ phân giải'; con.push(h);
      veBT(bangThong(v)); b.replaceChildren(...con);
      return;
    }
    const lai = () => moBang('pd');
    const chinh = (nhan, giaTri, giam, tang) => {
      const o = tao('output', '', giaTri()), n = (k, ten, f) => { const x = nut(null, ten, () => { f(); o.textContent = giaTri(); nhip(); }, ' '); x.textContent = k; return x; };
      return tao('div', 'dong', null, [tao('span', '', nhan), tao('div', '', null, [n('−', 'Giảm ' + nhan, giam), o, n('+', 'Tăng ' + nhan, tang)])]);
    };
    const con = [dau('Phụ đề')];
    const mo = nut(null, 'Mở file phụ đề', () => { S.dangChon = true; U.tepHai = false; U.tep.click(); }, 'dai');
    mo.textContent = S.phuDe.length ? 'Đổi file khác (.srt, .vtt)' : 'Mở file .srt hoặc .vtt trong máy';
    const tat = cauHinh.tatPD, co = coPD();
    if (co || tat) {
      const bt = nut(null, 'Tắt phụ đề', () => { tatPhuDe(!tat); lai(); }, 'dai' + (tat ? ' chon' : '')); bt.removeAttribute('aria-label');
      bt.textContent = tat ? 'Hiện phụ đề' : 'Tắt phụ đề'; con.push(bt);
    }
    if (tat) con.push(tao('p', 'phu', 'Phụ đề đang tắt ở trang này.' + (dsCau().length ? ' Vẫn nhảy và lặp câu được.' : '')));
    else if (!co) con.push(tao('p', 'phu', 'Không thấy phụ đề rời nào ở video này. Nếu vẫn có chữ thì chữ nằm sẵn trong hình, không tắt được.'));
    else {
      const muc = (chu, chon, lam) => { const n = nut(null, chu, () => { lam(); lai(); }, 'dai' + (chon ? ' chon' : '')); n.removeAttribute('aria-label'); n.setAttribute('aria-pressed', !!chon); n.textContent = chu; con.push(n); };
      if (S.phuDe.length) muc('File: ' + S.tenPD, dungTep(), () => chonNguonPD(null));
      if (U.pdTrang && U.pdTrang.isConnected) muc('Phụ đề của trang', !dungTep() && (!S.nguonPD || S.nguonPD === 'trang'), () => chonNguonPD(S.phuDe.length ? 'trang' : null));
      trackPD().forEach((t, i) => muc('Của trang: ' + (t.label || t.language || i + 1), t.mode === 'showing', () => chonNguonPD(t)));
    }
    con.push(mo);
    if (dungTep() && !tat) con.push(chinh('Độ trễ', () => (S.lech > 0 ? '+' : '') + soVN(S.lech) + ' s', () => { S.lech = +(S.lech - 0.25).toFixed(2); }, () => { S.lech = +(S.lech + 0.25).toFixed(2); }));
    if ((dungTep() || U.pdTrang || S.nguon2) && !tat) {
      con.push(chinh('Cỡ chữ', () => cauHinh.coPhuDe + '%', () => doiCo(-10), () => doiCo(10)), chinh('Độ cao', () => cauHinh.vtPD + '%', () => doiVT(-5), () => doiVT(5)),
        daiNut('Nền tối sau chữ', () => { cauHinh.nenPD = !cauHinh.nenPD; luuCauHinh(); apKieuPD(); lai(); }, cauHinh.nenPD));
    }
    if (co && !tat) {   // dòng thứ hai, thường là bản dịch
      con.push(phan('Dòng thứ hai'));
      const them = (chu, x) => { if (!laChinh(x)) con.push(daiNut(chu, () => { S.nguon2 = S.nguon2 === x ? null : x; nhip(); lai(); }, S.nguon2 === x)); };
      if (S.phuDe2.length) them('Dòng hai: ' + S.tenPD2, 'tep');
      if (U.pdTrang && U.pdTrang.isConnected) them('Dòng hai: chữ trang tự vẽ', 'trang');
      trackPD().forEach((t, i) => { if (t !== S.nguonPD && !(!dungTep() && !S.nguonPD && t.mode === 'showing')) them('Dòng hai: ' + (t.label || t.language || i + 1), t); });
      con.push(daiNut(S.phuDe2.length ? 'Đổi file cho dòng thứ hai' : 'Mở file cho dòng thứ hai', () => { S.dangChon = true; U.tepHai = true; U.tep.click(); }));
      if (S.nguon2 === 'tep') con.push(chinh('Độ trễ dòng hai', () => (S.lech2 > 0 ? '+' : '') + soVN(S.lech2) + ' s', () => { S.lech2 = +(S.lech2 - 0.25).toFixed(2); }, () => { S.lech2 = +(S.lech2 + 0.25).toFixed(2); }));
    }
    b.replaceChildren(...con);
  }
  function doiCo(d) { cauHinh.coPhuDe = kep(cauHinh.coPhuDe + d, 50, 250); lop.style.setProperty('--co', cauHinh.coPhuDe / 100); luuCauHinh(); }
  function apKieuPD() { lop.style.setProperty('--vt', cauHinh.vtPD + '%'); U.pd.classList.toggle('nen', !!cauHinh.nenPD); }
  function doiVT(d) { cauHinh.vtPD = kep(cauHinh.vtPD + d, 2, 77); apKieuPD(); luuCauHinh(); }
  async function napPhuDe(tep, tuChon, hai) {   // tuChon: người dùng vừa chọn file, nên bật lại phụ đề nếu đang tắt
    let ds = [];
    try { ds = docPhuDe(giaiMa(await tep.arrayBuffer())); } catch (e) {}
    S.dangChon = false;
    if (!ds.length) { tin('Không đọc được phụ đề trong file “' + tep.name + '”. Cần file .srt hoặc .vtt.'); return false; }
    if (hai) { S.phuDe2 = ds; S.tenPD2 = tep.name; S.nguon2 = 'tep'; S.lech2 = 0; } else { boCau(); S.phuDe = ds; S.tenPD = tep.name; S.nguonPD = null; S.lech = 0; }
    if (tuChon && cauHinh.tatPD) { cauHinh.tatPD = false; luuCauHinh(); } S.vPD = S.v;
    if (S.mo) { dongBang(); bao('Đã nạp ' + ds.length + ' câu phụ đề' + (hai ? ' cho dòng thứ hai' : ''), 1600); hienUI(); }
    else if (!TUY_CHON.anNut) { tin('Đã nạp ' + ds.length + ' câu phụ đề. Bấm nút tròn để xem tiếp.'); goiNut(); }
    return true;
  }

  // ---------- Cử chỉ ----------
  function ganCuChi() {
    const L = U.cu, ngon = new Map();
    let g = null, chum = null, T = { t: 0 }, boClick = false;
    const cham = x => {
      const vung = x < L.clientWidth / 3 ? 'T' : x > L.clientWidth * 2 / 3 ? 'P' : 'G', now = performance.now();
      if (!S.khoa && T.vung === vung && now - T.t < (T.lien ? 600 : 300)) {
        clearTimeout(T.hen);
        if (vung === 'G') { if (!T.lien) phatDung(); } else tua(vung === 'T' ? -10 : 10);
        T.t = now; T.lien = true; return;
      }
      T = { vung, t: now, lien: false, hen: setTimeout(() => {
        if (!U.bang.hidden) { dongBang(); hienUI(); } else U.hien ? anUI() : hienUI();
      }, 300) };
    };
    const thaGiu = () => { if (U.giu) { U.giu = false; S.v.playbackRate = S.tocDo; U.bao.hidden = true; } };
    // Ba nút lớn ở giữa cũng nhận cử chỉ: vuốt hay giữ trên nút là cử chỉ, chạm gọn mới là bấm nút
    const noi = [L, ...U.giua.querySelectorAll('button')], ganCa = (t, f) => noi.forEach(x => x.addEventListener(t, f));
    U.giua.addEventListener('click', e => { if (boClick && e.detail) { boClick = false; e.stopPropagation(); e.preventDefault(); } }, true);
    ganCa('pointerdown', e => {
      if (e.button) return;
      boClick = false;
      ngon.set(e.pointerId, e); try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) {}
      if (ngon.size === 2) { boClick = true; clearTimeout(g && g.hen); thaGiu(); g = null; const [a, b] = [...ngon.values()]; chum = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); return; }
      if (ngon.size > 1) return;
      g = { x: e.clientX, y: e.clientY, kieu: null, tuNut: e.currentTarget !== L };
      if (!S.khoa) g.hen = setTimeout(() => {
        if (S.v.paused) return;
        g.kieu = 'giu'; U.giu = true; S.v.playbackRate = Math.max(2, Math.min(4, S.tocDo * 1.5)); anUI(); bao(soVN(S.v.playbackRate) + 'x khi đang giữ', 0);
      }, 450);
    });
    ganCa('pointermove', e => {
      if (!ngon.has(e.pointerId)) return;
      ngon.set(e.pointerId, e);
      if (chum && ngon.size === 2 && !S.khoa) {
        const [a, b] = [...ngon.values()], k = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / chum;
        if (k > 1.2 && S.khung !== 1) datKhung(1); else if (k < 0.8 && S.khung !== 0) datKhung(0);
        return;
      }
      if (!g || S.khoa || g.kieu === 'giu') return;
      const dx = e.clientX - g.x, dy = e.clientY - g.y, v = S.v;
      if (!g.kieu) {
        if (Math.hypot(dx, dy) < 14) return;
        clearTimeout(g.hen);
        // Sát mép trên/dưới là vùng vuốt của hệ thống Android
        if (g.y < 24 || g.y > L.clientHeight - 24) { g.kieu = 'bo'; return; }
        g.kieu = Math.abs(dx) > Math.abs(dy) ? (isFinite(v.duration) ? 'tua' : 'bo') : g.x < L.clientWidth / 2 ? 'sang' : 'tieng';
        g.x0 = e.clientX; g.y0 = e.clientY; g.goc = g.kieu === 'tua' ? v.currentTime : g.kieu === 'sang' ? S.sang : v.muted ? 0 : v.volume;
      }
      if (g.kieu === 'tua') {
        const rong = v.duration > 3600 ? 240 : Math.min(120, v.duration);
        g.dich = kep(g.goc + (e.clientX - g.x0) / L.clientWidth * rong, 0, v.duration);
        const l = g.dich - g.goc; bao(gio(g.dich) + '  (' + (l < 0 ? '−' : '+') + gio(Math.abs(l)) + ')', 0);
      } else if (g.kieu === 'sang') {
        S.sang = kep(g.goc - (e.clientY - g.y0) / L.clientHeight * 1.5, 0.1, 1.8); v.style.setProperty('--tp-sang', S.sang); bao('Độ sáng ' + Math.round(S.sang * 100) + '%', 0);
      } else if (g.kieu === 'tieng') {
        const am = kep(g.goc - (e.clientY - g.y0) / L.clientHeight * 1.5, 0, 1); v.muted = am === 0; v.volume = am; bao('Âm lượng ' + Math.round(am * 100) + '%', 0);
      }
    });
    const tha = huy => e => {
      if (!ngon.delete(e.pointerId)) return;
      if (chum) { if (!ngon.size) chum = null; return; }
      if (!g) return;
      clearTimeout(g.hen); thaGiu();
      if (g.kieu) boClick = true;
      if (g.kieu === 'tua' && !huy) nhay(g.dich);
      if (!g.kieu && !huy) { if (!g.tuNut) cham(e.clientX); }
      else if (g.kieu && g.kieu !== 'giu' && g.kieu !== 'bo') bao(U.bao.textContent, 500);
      g = null;
    };
    // Chặn click ma: chạm làm nút hiện ra ngay dưới ngón tay, click sinh sau đó sẽ bấm nhầm nút
    L.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    ganCa('pointerup', tha(false));
    ganCa('pointercancel', tha(true));
  }
  function phim(e) {
    if (!S.mo || e.ctrlKey || e.metaKey || e.altKey) return;
    const o = e.composedPath()[0];
    if (o && o.type === 'range' && /^Arrow/.test(e.key)) return;
    if (o && o.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;
    const lam = { ' ': phatDung, k: phatDung, c: () => tatPhuDe(!cauHinh.tatPD), ArrowLeft: () => tua(-10), ArrowRight: () => tua(10),
      '>': () => { datToc(S.tocDo + 0.25); nhoToc(); bao(soVN(S.tocDo) + 'x'); }, '<': () => { datToc(S.tocDo - 0.25); nhoToc(); bao(soVN(S.tocDo) + 'x'); }, Escape: dong }[e.key];
    if (lam && !S.khoa) { e.preventDefault(); e.stopImmediatePropagation(); lam(); }
  }

  // ---------- Mở / đóng ----------
  async function moTrinhPhat(v) {
    if (S.mo || !v) return;
    if (!lop) dung();
    const cha = v.parentNode, khungFS = cha instanceof ShadowRoot ? cha.host : cha, goc = v.getRootNode();
    if (S.v !== v) { S.a = S.b = S.cau = S.nguonPD = null; U.nguonCau = null; U.clSrc = null; S.sang = 1; S.khung = 0; S.tocDo = v.playbackRate || 1; S.nguon2 = null; if (S.vPD && S.vPD !== v) { S.phuDe = []; S.tenPD = ''; S.phuDe2 = []; S.tenPD2 = ''; } else if (S.phuDe2.length) S.nguon2 = 'tep'; }
    S.v = v; S.mo = true; S.khoa = false; U.keo = false; U.dangPhat = null; S.dangChon = false; U.loiCu = ''; U.cho = 0; U.nhuong = false; U.ep = []; U.daHoi = ''; U.moiXem = 0; U.nTiep.hidden = true; U.pdTrang = null; U.lucPD = 0; U.choCL = null; U.qc = ''; U.tuDung = v.paused; U.mauGM = []; U.lanDung = []; U.daBaoCho = false; U.choQC = null; U.nQC.hidden = true;
    if (!goc.adoptedStyleSheets.includes(cssTrang)) goc.adoptedStyleSheets = [...goc.adoptedStyleSheets, cssTrang];
    if (goc !== document && !document.adoptedStyleSheets.includes(cssTrang)) document.adoptedStyleSheets = [...document.adoptedStyleSheets, cssTrang];
    const coDK = v.controls; v.controls = false;
    v.setAttribute('data-tp-video', ''); khungFS.setAttribute('data-tp-khung', '');
    v.style.setProperty('--tp-sang', S.sang); v.style.setProperty('--tp-khung', KHUNG[S.khung][0]);
    lop.style.setProperty('--co', cauHinh.coPhuDe / 100); apKieuPD();
    cha.append(lop);
    U.ten.textContent = v.dataset.ten || document.title;
    U.nNoi.hidden = !(document.pictureInPictureEnabled && v.requestPictureInPicture);
    dongBang();
    const nghe = (d, t, f, o) => { d.addEventListener(t, f, o); hSau.push(() => d.removeEventListener(t, f, o)); };
    ['play', 'pause', 'ended'].forEach(t => nghe(v, t, () => { if (t === 'play') U.tuDung = false; if (t === 'pause') xemDung(v); ve(); hienUI(); }));
    ['playing', 'loadeddata', 'ratechange'].forEach(t => nghe(v, t, giuToc));
    const xoayTheoPhim = () => { if (S.mo && S.v === v && daVao && !U.huong && v.videoWidth) khoaXoay(v.videoWidth >= v.videoHeight ? 'landscape' : 'portrait'); };
    nghe(v, 'loadedmetadata', () => { U.ten.textContent = v.dataset.ten || document.title; xoayTheoPhim(); });   // mở lúc phim chưa tải xong thì giờ mới biết phim ngang hay dọc
    nghe(window, 'keydown', phim, true); nghe(window, 'pagehide', luuCho);
    U.khungFS = khungFS; U.huong = null;
    let daVao = false;   // sự kiện thoát fullscreen của video trước có thể tới muộn, đừng để nó đóng video mới
    let gianh = 0;
    nghe(document, 'fullscreenchange', () => {
      if (!S.mo || !daVao || khungFS.getAttribute('data-tp-khung') !== '') return;
      if (!khungFS.matches(':fullscreen')) { dong(); return; }
      // Trang đưa khung khác lên trên (JW Player...): bỏ đúng lớp đó, lớp của mình nằm ngay dưới
      if (khungFS.getRootNode().fullscreenElement !== khungFS && gianh++ < 5) { nhatKyLoi.push('Trang giành toàn màn hình'); thoatFS(); }
    });
    const dong_ho = setInterval(nhip, 200);
    hSau.push(() => { clearInterval(dong_ho); traTrack(); v.controls = coDK; v.removeAttribute('data-tp-video'); khungFS.removeAttribute('data-tp-khung');
      ['--tp-sang', '--tp-khung'].forEach(x => v.style.removeProperty(x)); lop.remove(); });
    const tocCu = parseFloat(doc('tp.toc'));
    if (tocCu >= 0.25 && tocCu <= 4 && v.playbackRate === 1 && v.duration !== Infinity && tocCu !== 1) { datToc(tocCu); bao('Tốc độ đã nhớ: ' + soVN(tocCu) + 'x', 1600); }
    veNut(); nhip(); hienUI();
    try { await khungFS.requestFullscreen({ navigationUI: 'hide' }); daVao = true; xoayTheoPhim(); }
    catch (e) {      // iframe không cho fullscreen: phủ kín khung, gỡ transform của các thẻ cha để position:fixed bám đúng cửa sổ
      if (!S.mo) return;
      khungFS.setAttribute('data-tp-khung', 'phu');
      for (let c = khungFS.parentNode; c && c !== document; c = c.parentNode || c.host) if (c.setAttribute && c !== document.documentElement) {
        c.setAttribute('data-tp-to', ''); const x = c; hSau.push(() => x.removeAttribute('data-tp-to'));
      }
      nhatKyLoi.push('Không vào được toàn màn hình'); bao('Trang không cho toàn màn hình, nên trình phát chỉ phủ trong khung này.', 3500);
    }
  }
  function dong() {
    if (!S.mo) return;
    luuCho(); anMoi();
    S.mo = false; clearTimeout(U.hen); clearTimeout(U.henHuong); U.huong = null;
    const dangFS = lop.parentNode && document.fullscreenElement;
    const phu = S.v.closest('[data-tp-khung="phu"]');
    hSau.splice(0).forEach(f => f());
    try { goiLenh('unlock', screen.orientation); } catch (e) {}
    const xong = dangFS && !phu ? thoatFS() : null;
    veNut();
    return xong;
  }
  async function doiVideo(v) {
    const cu = S.v, daNho = nhoChon(v, cu);
    U.tuDung = true; cu.pause(); await dong(); await moTrinhPhat(v);
    if (v.paused) phatDung();
    if (daNho) bao('Đã nhớ video này cho trang', 1600);
  }

  // ---------- Nút tròn nổi trên trang ----------
  let chuNut, nutTron, oTin, tinHen, oDS;
  function dungNut() {
    chuNut = document.createElement('tp-nut');
    const g = chuNut.attachShadow({ mode: 'open' }); g.adoptedStyleSheets = [cssNut];
    nutTron = nut('phat', 'Mở trình phát', () => {}, 'noi'); nutTron.hidden = true;
    oTin = tao('div', 'tin'); oTin.hidden = true; oTin.setAttribute('role', 'status');
    oDS = tao('div', 'to'); oDS.hidden = true;
    ['click', 'pointerdown', 'touchstart'].forEach(t => oDS.addEventListener(t, e => e.stopPropagation(), { passive: true }));
    g.append(nutTron, oTin, oDS);
    let k = null;
    const dat = (x, y) => { nutTron.style.left = kep(x, 4, innerWidth - 52) + 'px'; nutTron.style.top = kep(y, 4, innerHeight - 52) + 'px'; };
    nutTron.datLai = () => dat(cauHinh.nutX == null ? innerWidth : cauHinh.nutX * innerWidth, cauHinh.nutY == null ? innerHeight * 0.6 : cauHinh.nutY * innerHeight);
    nutTron.datLai();
    nutTron.addEventListener('pointerdown', e => { k = { x: e.clientX, y: e.clientY, l: nutTron.offsetLeft, t: nutTron.offsetTop, keo: false }; nutTron.boQua = false; nutTron.setPointerCapture(e.pointerId);
      k.hen = setTimeout(() => { nutTron.boQua = true; k = null; moDanhSach(); }, 550); });
    nutTron.addEventListener('contextmenu', e => e.preventDefault());
    nutTron.addEventListener('pointermove', e => {
      if (!k) return; const dx = e.clientX - k.x, dy = e.clientY - k.y;
      if (k.keo || Math.hypot(dx, dy) > 10) { k.keo = true; clearTimeout(k.hen); dat(k.l + dx, k.t + dy); }
    });
    nutTron.addEventListener('pointerup', () => { if (k) clearTimeout(k.hen); if (k && k.keo) { nutTron.boQua = true; cauHinh.nutX = nutTron.offsetLeft / innerWidth; cauHinh.nutY = nutTron.offsetTop / innerHeight; luuCauHinh(); } k = null; });
    nutTron.addEventListener('pointercancel', () => { if (k) clearTimeout(k.hen); k = null; });
    nutTron.addEventListener('click', e => {
      e.stopPropagation();
      if (nutTron.boQua) { nutTron.boQua = false; return; }
      const ds = xepHang();
      if (phanVan(ds)) { moDanhSach('Có vài video giống nhau, bạn muốn xem cái nào?'); return; }
      ds.length && ds[0].thay ? moTrinhPhat(ds[0].v) : tin('Không thấy video nào đang hiện trên màn hình.');
    });
    addEventListener('resize', nutTron.datLai);
    document.addEventListener('fullscreenchange', veNut);
  }
  function anNutTrang() {
    anTrang = true; hienTam = false; ghi('tp.an', '1');
    if (S.mo) dong();
    oDS.hidden = true; veNut();
    tin('Đã ẩn nút tròn ở ' + location.hostname + '. Muốn mở lại, chạm ba ngón cùng lúc lên trang.', 'Hoàn tác', () => { hienNut(); oTin.hidden = true; });
  }
  function hienNut() { anTrang = false; ghi('tp.an', null); veNut(); }
  // Trang đã ẩn: chạm ba ngón để gọi lại danh sách
  let baNgon = 0;
  addEventListener('touchstart', e => { baNgon = e.touches.length === 3 ? Date.now() : e.touches.length > 3 ? 0 : baNgon; }, { passive: true, capture: true });
  addEventListener('touchend', e => {
    if (e.touches.length) return;
    if (anTrang && !S.mo && baNgon && Date.now() - baNgon < 700) { hienTam = true; veNut(); moDanhSach(); }
    baNgon = 0;
  }, { passive: true, capture: true });
  function moDanhSach(tieuDe) {
    const ds = xepHang();
    oTin.hidden = true; oDS.hidden = false;
    oDS.replaceChildren(tao('header', '', null, [tao('span', '', tieuDe || 'Video trên trang'), nut('dong', 'Đóng danh sách', () => { oDS.hidden = true; })]),
      ...dungDanhSach(ds, null, v => { oDS.hidden = true; nhoChon(v, ds[0].v); moTrinhPhat(v); if (v.paused) phatDung(); }, () => moDanhSach(tieuDe)));
  }
  function veNut() {
    if (!chuNut) dungNut();
    const fs = document.fullscreenElement, cho = fs && fs.tagName !== 'VIDEO' && fs.tagName !== 'IFRAME' ? fs : document.documentElement;
    if (chuNut.parentNode !== cho) cho.append(chuNut);
    nutTron.hidden = !!TUY_CHON.anNut || S.mo || (anTrang && !hienTam) || !chonVideo();
  }
  function goiNut() { veNut(); nutTron.classList.remove('goi'); void nutTron.offsetWidth; nutTron.classList.add('goi'); }
  function tin(chu, nhanNut, lam) {
    veNut(); oTin.replaceChildren(chu);
    if (nhanNut) { const b = nut(null, nhanNut, lam, ' '); b.textContent = nhanNut; oTin.append(b); }
    oTin.hidden = false; clearTimeout(tinHen); tinHen = setTimeout(() => { oTin.hidden = true; }, nhanNut ? 9000 : 4500);
  }
  function goi() {   // chạy khi bấm bookmarklet
    if (S.mo) return;
    hienTam = true;
    if (chonVideo()) { goiNut(); return; }
    const f = khungNhung();
    if (f) tin('Video có thể nằm trong khung nhúng của trang khác (' + new URL(f.src).hostname + ').', 'Mở riêng khung đó, rồi chạy lại', () => { location.href = f.src; });
    else tin(moiVideo().length ? 'Trang có video nhưng chưa tải. Bấm phát trên trang trước, rồi chạy lại.' : 'Trang này không có thẻ video nào mà trình phát với tới được.');
  }

  if (!TUY_CHON.anNut) ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'auxclick'].forEach(k => addEventListener(k, giuCham, { capture: true, passive: k !== 'touchend' }));
  window[KHOA] = { goi, mo: moTrinhPhat, dong, napPhuDe, docPhuDe, giaiMa, trangThai: S, xepHang, thongTin, bao: c => S.mo && bao(c, 1500), xoaPhuDe() { boCau(); S.phuDe = []; S.tenPD = ''; S.phuDe2 = []; S.tenPD2 = ''; if (S.nguon2 === 'tep') S.nguon2 = null; } };
  function batDau() { veNut(); setInterval(() => { if (!S.mo && S.hen) kiemHen(); if (!S.mo && !document.hidden) { veNut(); if (U.choQC) hetQC(); } }, 1000); }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', batDau, { once: true }) : batDau();
  // JW Player tự vào toàn màn hình khi máy xoay ngang, đè lên trình phát của mình. Lúc đang mở thì giữ sự kiện xoay lại.
  // screen.orientation gọi listener theo thứ tự đăng ký, nên phải đăng ký trước trang (@run-at document-start)
  const giuXoay = e => { if (S.mo) { e.stopImmediatePropagation(); xemHuong(250); } };
  try { screen.orientation.addEventListener('change', giuXoay, true); } catch (e) {}
  addEventListener('orientationchange', giuXoay, true);
  document.addEventListener('play', e => {   // phát do người dùng bấm, không tính video tự chạy
    if (e.target.tagName === 'VIDEO' && navigator.userActivation && navigator.userActivation.isActive) vuaCham = { v: e.target, t: Date.now() };
    if (!S.mo) veNut();
  }, true);
  document.addEventListener('pointerdown', e => {
    if (S.mo || e.target === chuNut) return;
    const v = document.elementsFromPoint(e.clientX, e.clientY).find(x => x.tagName === 'VIDEO');
    if (v) vuaCham = { v, t: Date.now() };
  }, { capture: true, passive: true });
  if (TUY_CHON.bookmarklet) goi();
})();
