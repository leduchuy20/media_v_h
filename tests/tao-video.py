"""Tạo video thử cho tests/test.mjs. Cần ffmpeg. Chạy: python tests/tao-video.py <thư mục>
a, b (60 giây), c (6 giây), d (400 giây) và hls/ (luồng 144p, 360p, 720p, có cả danh sách .m3u8 và .mpd)."""
import subprocess, sys
from pathlib import Path

R = Path(sys.argv[1]); (R / "hls").mkdir(parents=True, exist_ok=True)
ff = lambda *a, cwd=R: subprocess.run(["ffmpeg", "-v", "error", "-y", *map(str, a)], cwd=cwd, check=True)
for ten, giay in {"a": 60, "b": 60, "c": 6, "d": 400}.items():
    ff("-f", "lavfi", "-i", "testsrc=s=640x360:r=10", "-f", "lavfi", "-i", "sine=300", "-t", giay, "-c:v", "libvpx", "-deadline", "realtime",
       "-cpu-used", 8, "-b:v", "200k", "-g", 10, "-c:a", "libopus", f"{ten}.webm")
MUC = [(144, "256x144", 120000, "vp09.00.10.08"), (360, "640x360", 350000, "vp09.00.21.08"), (720, "1280x720", 900000, "vp09.00.31.08")]
dau = "#EXTM3U\n#EXT-X-VERSION:7\n"
dong = lambda m: f'#EXT-X-STREAM-INF:BANDWIDTH={m[2]},RESOLUTION={m[1]},CODECS="{m[3]}"\n{m[0]}/i.m3u8\n'
for cao, co, bw, _ in MUC:
    (R / f"hls/{cao}").mkdir(exist_ok=True)
    ff("-f", "lavfi", "-i", f"testsrc=s={co}:r=12", "-t", 60, "-c:v", "libvpx-vp9", "-deadline", "realtime", "-cpu-used", 8, "-b:v", bw * 7 // 10, "-g", 24,
       "-keyint_min", 24, "-pix_fmt", "yuv420p", "-f", "hls", "-hls_time", 2, "-hls_playlist_type", "vod", "-hls_segment_type", "fmp4",
       "-hls_fmp4_init_filename", "init.mp4", "-hls_segment_filename", f"{cao}/%d.m4s", f"{cao}/i.m3u8", cwd=R / "hls")
(R / "hls/m.m3u8").write_text(dau + "".join(map(dong, MUC)), newline="\n")
(R / "hls/mot.m3u8").write_text(dau + dong(MUC[1]), newline="\n")
# Cùng các đoạn đó cho dash.js. Tỉ lệ khung hình giống nhau nên để chung một AdaptationSet
(R / "hls/m.mpd").write_text('<?xml version="1.0"?>\n<MPD xmlns="urn:mpeg:dash:schema:mpd:2011" type="static" profiles="urn:mpeg:dash:profile:isoff-live:2011" mediaPresentationDuration="PT60S" minBufferTime="PT2S">'
    '<Period><AdaptationSet contentType="video" mimeType="video/mp4" segmentAlignment="true" startWithSAP="1">'
    '<SegmentTemplate timescale="1" duration="2" startNumber="0" initialization="$RepresentationID$/init.mp4" media="$RepresentationID$/$Number$.m4s"/>'
    + "".join(f'<Representation id="{cao}" codecs="{ma}" bandwidth="{bw}" width="{co.split("x")[0]}" height="{co.split("x")[1]}" frameRate="12"/>' for cao, co, bw, ma in MUC)
    + "</AdaptationSet></Period></MPD>\n", newline="\n")
