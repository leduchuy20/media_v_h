"""Dựng các file dùng trên điện thoại từ _src/: userscript, bookmarklet, phat-file.html,
index.html (GitHub Pages) và bản có số phiên bản trong tai-ve/. Chạy: python _tools/dung.py
Có terser (npm i -g terser) thì mã được rút gọn; không có vẫn chạy, chỉ dài hơn."""
import json, re, shutil, subprocess
from pathlib import Path
from urllib.parse import quote

GOC = Path(__file__).resolve().parent.parent
nguon = (GOC / "_src/loi.js").read_text(encoding="utf-8")
PHIEN_BAN = re.search(r"PHIEN_BAN = '([\d.]+)'", nguon).group(1)

def rut_gon(ma):
    t = shutil.which("terser")
    if not t:
        print("Không có terser: giữ nguyên mã, không rút gọn")
        return ma
    return subprocess.run([t, "--compress", "passes=2", "--mangle", "--format", "ascii_only=false"],
                          input=ma, capture_output=True, text=True, encoding="utf-8", check=True).stdout.strip()

REPO = "leduchuy20/media_v_h"
LINK_SCRIPT = f"https://raw.githubusercontent.com/{REPO}/main/trinh-phat.user.js"

gon = rut_gon(nguon)
DAU = f"""// ==UserScript==
// @name         Trình phát video
// @namespace    media_v
// @version      {PHIEN_BAN}
// @description  Trình phát có tua, tốc độ, phụ đề và cử chỉ cho video trên mọi trang
// @homepageURL  https://github.com/{REPO}
// @updateURL    {LINK_SCRIPT}
// @downloadURL  {LINK_SCRIPT}
// @match        *://*/*
// @run-at       document-start
// @grant        none
// ==/UserScript==
"""
userscript = DAU + gon + "\n"
bookmarklet = "javascript:" + quote("window.__trinhPhatTuyChon={bookmarklet:true};" + gon + ";void 0", safe="!*'();:@&=+$,/?[]{}|<>~^")

trong_html = lambda s: re.sub(r"</(script)", r"<\\/\1", s, flags=re.I)
html = (GOC / "_src/phat-file.html").read_text(encoding="utf-8")
html = html.replace("__PHIEN_BAN__", PHIEN_BAN).replace("__LINK_SCRIPT__", LINK_SCRIPT)
html = html.replace("/*__MA__*/", json.dumps({"us": userscript, "bm": bookmarklet}, ensure_ascii=False).replace("<", "\\u003c"))
html = html.replace("/*__LOI__*/", trong_html(gon))

(GOC / "tai-ve").mkdir(exist_ok=True)
for ten, nd in {"trinh-phat.user.js": userscript, "bookmarklet.txt": bookmarklet, "phat-file.html": html, "index.html": html,
                f"tai-ve/phat-file-{PHIEN_BAN}.html": html}.items():
    (GOC / ten).write_text(nd, encoding="utf-8", newline="\n")
    print(f"{ten}: {len(nd.encode()) / 1024:.1f} KB")
