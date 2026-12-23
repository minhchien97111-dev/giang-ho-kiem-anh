#!/bin/bash
# Chạy thử ứng dụng trên iPhone giả lập (máy Mac của GitHub). Kết quả và ảnh chụp nằm trong thư mục ra/
set -u
APP="$1"; BID=vn.gianghokiemanh.app; HOST=minhchien97111-dev.github.io
mkdir -p ra
UDID=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
d=json.load(sys.stdin)['devices']; l=[(k,x) for k,v in d.items() if 'iOS' in k for x in v if x['name'].startswith('iPhone')]
l.sort(key=lambda t:([int(n) for n in t[0].split('iOS-')[1].split('-')],'Pro Max' in t[1]['name'])); print(l[-1][1]['udid']); print(l[-1][0].split('.')[-1],l[-1][1]['name'],file=sys.stderr)" 2>ra/may.txt)
cat ra/may.txt
xcrun simctl boot "$UDID"; xcrun simctl bootstatus "$UDID" -b >/dev/null
xcrun simctl install "$UDID" "$APP"

chup(){ xcrun simctl io "$UDID" screenshot "ra/$1.png" >/dev/null 2>&1 && sips -Z 1100 "ra/$1.png" >/dev/null; }
# chay <tên> <giây chờ tối đa> <mã JS chạy trong game>
chay(){
  local D; D=$(xcrun simctl get_app_container "$UDID" $BID data); rm -f "$D/Documents/kq.txt"
  SIMCTL_CHILD_GHKA_THU="$3" xcrun simctl launch --terminate-running-process "$UDID" $BID >/dev/null
  for _ in $(seq 1 "$2"); do [ -f "$D/Documents/kq.txt" ] && break; sleep 1; done
  { echo "== $1"; cat "$D/Documents/kq.txt" 2>/dev/null || echo "KHÔNG CÓ KẾT QUẢ sau $2 giây"; echo; } | tee -a ra/ket-qua.txt
  chup "$1"
}
W='const w=(ms)=>new Promise(r=>setTimeout(r,ms)); const nut=()=>[...document.querySelectorAll("button")].map(b=>b.textContent.trim()).filter(Boolean).slice(0,14); const bam=(re)=>{const b=[...document.querySelectorAll("button")].find(b=>re.test(b.textContent.trim())); if(b) b.click(); return !!b}; const o={};'

chay 1-mo-lan-dau 240 "$W"' for(let i=0;i<200&&!navigator.serviceWorker?.controller;i++) await w(1000);
o.choi_khong_mang=!!navigator.serviceWorker?.controller; o.kho=await caches.keys(); o.so_tep=o.kho.length?(await (await caches.open(o.kho[0])).keys()).length:0;
o.standalone=navigator.standalone; o.rung=navigator.vibrate(10); const l=await navigator.wakeLock.request("screen"); o.khoa=!l.released;
const d=document.createElement("div"); d.style.cssText="position:fixed;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)"; document.body.append(d); const c=getComputedStyle(d); o.vien_an_toan=[c.paddingTop,c.paddingBottom]; o.man=[innerWidth,innerHeight]; d.remove();
const s=document.createElement("script"); s.type="module"; s.textContent=`import * as st from "${new URL("js/state.js",location.href).href}"; import {BUILD} from "${new URL("js/version.js",location.href).href}"; const n=st.newGame("Thử","loi",0); n.level=73; n.coins=5e6; window.__n=n; window.__b=BUILD;`; document.head.append(s); for(let i=0;i<50&&!window.__n;i++) await w(100);
o.ban=window.__b; o.nut=nut(); if(window.__n){ localStorage.removeItem("colau_tab_v1"); localStorage.setItem("colau_save_v1",JSON.stringify(window.__n)); } return JSON.stringify(o);'

chay 2-vao-game 60 "$W"' await w(1500); o.nut_chao=nut(); o.choi_tiep=bam(/^Chơi tiếp/); await w(5000); o.ban_do=!!document.querySelector(".explore"); o.khung=await new Promise(r=>{let n=0; const a=performance.now(); const f=()=>{n++; performance.now()-a<3000?requestAnimationFrame(f):r(Math.round(n/3))}; requestAnimationFrame(f)}); return JSON.stringify(o);'

chay 3-cai-dat 60 "$W"' await w(1500); if(!document.querySelector(".explore")) bam(/^Chơi tiếp/); await w(3000); o.mo=bam(/^Cài đặt$/); await w(1000); const t=document.body.innerText; o.nhac_cai_vao_may=/Cài vào điện thoại/.test(t); o.ban=(t.match(/v0\.\d+\.\d+/)||[])[0]; return JSON.stringify(o);'

chay 4-treo-may 70 "$W"' await w(1500); if(!document.querySelector(".explore")) bam(/^Chơi tiếp/); await w(3000); document.querySelector(".ex-auto")?.click(); await w(1000); o.bat_dau=bam(/^Bắt đầu/); await w(4000); o.phim_cam=document.querySelectorAll("video").length; o.dang_treo=!!document.querySelector(".farm-pill, .battle"); return JSON.stringify(o);'

chay 5-mat-bo-nho-trang 40 "$W"' localStorage.clear(); o.con=localStorage.getItem("colau_save_v1"); location.replace("about:blank"); return JSON.stringify(o);'
chay 6-lay-lai-ban-luu 40 "$W"' await w(1500); const s=JSON.parse(localStorage.getItem("colau_save_v1")||"null"); o.ten=s&&s.name; o.cap=s&&s.level; o.nut=nut(); return JSON.stringify(o);'

# Mất mạng: chặn địa chỉ của game ngay trên máy Mac
echo "127.0.0.1 $HOST" | sudo tee -a /etc/hosts >/dev/null; sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder; sleep 3
chay 7-mat-mang 60 "$W"' await w(2000); o.mang=await fetch("version.json?t="+Date.now(),{cache:"no-store"}).then(r=>r.status,e=>"không có mạng"); o.nut=nut(); if(!document.querySelector(".explore")) bam(/^Chơi tiếp/); await w(4000); o.ban_do=!!document.querySelector(".explore"); return JSON.stringify(o);'
xcrun simctl uninstall "$UDID" $BID; xcrun simctl install "$UDID" "$APP"
chay 8-mo-lan-dau-khong-mang 90 "$W"' return "mở được (lạ)";'
echo XONG >> ra/ket-qua.txt
