#!/usr/bin/env bash
# Read-only health check of the EC2 server that runs the site. Run on the server from the jobhub folder:
#   bash scripts/server-health.sh > health.txt 2>&1
# and send health.txt. It changes nothing. It shows uptime and reboots, memory and disk, website restarts and crashes,
# and how many requests (and Googlebot requests) got a 5XX answer per day, from the nginx logs.
set +e
echo "== uptime / reboots"; uptime; last -x reboot shutdown 2>/dev/null | head -12
echo "== cpus"; nproc
echo "== memory"; free -m; swapon --show
echo "== disk"; df -h / 2>/dev/null; du -sh .next .next/server/app/jobs 2>/dev/null
echo "== biggest processes"; ps -eo pid,user,rss,pcpu,etime,args --sort=-rss | head -10 | cut -c1-160
echo "== pm2"; pm2 jlist 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{for(const p of JSON.parse(s))console.log(p.name,p.pm2_env.status,"restarts:",p.pm2_env.restart_time,"up since:",new Date(p.pm2_env.pm_uptime).toISOString(),"mem:",Math.round(p.monit.memory/1e6)+"MB","instances:",p.pm2_env.instances)}catch{console.log("pm2 list not readable")}})'
echo "== out-of-memory kills (14 days)"; (sudo -n journalctl -k --since "-14 days" 2>/dev/null || journalctl -k --since "-14 days" 2>/dev/null || dmesg 2>/dev/null) | grep -iE "out of memory|oom-kill|killed process" | tail -10
echo "== website errors (pm2 log)"; for f in ~/.pm2/logs/jobhub-error*.log; do [ -f "$f" ] && tail -n 20000 "$f" | grep -aiE "error|timeout|ECONN|heap|killed" | sed -E 's/postgres[^ ]+/postgres:\/\/x/g; s/[0-9a-f-]{20,}//g' | cut -c1-160 | sort | uniq -c | sort -rn | head -15; done
L=/var/log/nginx; R="sudo -n cat"; $R $L/access.log >/dev/null 2>&1 || R=cat
acc() { $R $L/access.log $L/access.log.1 2>/dev/null; for g in $L/access.log.*.gz; do $R "$g" 2>/dev/null | zcat; done; }
err() { $R $L/error.log $L/error.log.1 2>/dev/null; for g in $L/error.log.*.gz; do $R "$g" 2>/dev/null | zcat; done; }
echo "== requests per day: all, 5XX, Googlebot, Googlebot 5XX"
acc | awk '{split($4,d,":"); day=substr(d[1],2); t[day]++; if($9 ~ /^5/) f[day]++; if($0 ~ /Googlebot/){g[day]++; if($9 ~ /^5/) gf[day]++}} END {for(k in t) printf "%s all %d 5xx %d googlebot %d googlebot5xx %d\n", k, t[k], f[k], g[k], gf[k]}' | sort -t/ -k3,3n -k2,2M -k1,1n
echo "== 5XX by code"; acc | awk '$9 ~ /^5/ {print $9}' | sort | uniq -c
echo "== 5XX by hour (server time), worst first"; acc | awk '$9 ~ /^5/ {split($4,d,":"); print substr(d[1],2), d[2]":00"}' | sort | uniq -c | sort -rn | head -15
echo "== 5XX by page type"; acc | awk '$9 ~ /^5/ {print $9, $7}' | sed -E 's#/jobs/[^ ?/]+$#/jobs/ID#; s#\?.*##; s#/sitemaps/jobs-[0-9]+#/sitemaps/jobs-N#' | sort | uniq -c | sort -rn | head -15
echo "== nginx errors"; err | sed -E 's/^[0-9\/]+ [0-9:]+ //; s/[0-9]+#[0-9]+: \*[0-9]+ //; s/, client: .*//' | cut -c1-140 | sort | uniq -c | sort -rn | head -10
echo "== nginx errors per day"; err | awk '{print $1}' | sort | uniq -c | tail -15
echo "== nginx proxy timeouts"; $R /etc/nginx/sites-enabled/* 2>/dev/null | grep -E "proxy_(read|connect|send)_timeout|proxy_pass|worker_connections" 
