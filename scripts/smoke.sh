#!/usr/bin/env bash
# Checks a deployed site: status, content type and compression for each file the
# site depends on, how a missing page answers, and the redirect to HTTPS.
#
#   scripts/smoke.sh https://blank-online-notepad.ameenulhaq.com
#
# Exits 1 if a required answer is wrong. The sitemap is only reported, because
# the site has none while SEO_INDEXABLE is false.

set -u

URL="${1:-}"
[ -n "$URL" ] || { echo "Usage: $0 <https://address>" >&2; exit 2; }
URL="${URL%/}"

fail=0
row() { printf '%-22s %-4s %-34s %-9s %s\n' "$@"; }

# check <path> <expected status> <content-type must contain> [required|report]
check() {
    local path="$1" want="$2" type="$3" mode="${4:-required}" headers status ctype enc verdict=ok
    headers=$(curl -s -o /dev/null -D - -H 'Accept-Encoding: gzip, br' --max-time 30 "$URL$path" | tr -d '\r')
    status=$(printf '%s\n' "$headers" | awk 'toupper($1) ~ /^HTTP/ {s=$2} END {print s}')
    ctype=$(printf '%s\n' "$headers" | awk -F': ' 'tolower($1)=="content-type" {print $2}' | tail -1)
    enc=$(printf '%s\n' "$headers" | awk -F': ' 'tolower($1)=="content-encoding" {print $2}' | tail -1)

    if [ "$status" != "$want" ] || [[ "$ctype" != *"$type"* ]]; then
        verdict=$([ "$mode" = required ] && echo FAIL || echo note)
        [ "$verdict" = FAIL ] && fail=1
    fi
    row "$path" "${status:-none}" "${ctype:--}" "${enc:--}" "$verdict (want $want)"
}

printf '%-22s %-4s %-34s %-9s %s\n' PATH CODE CONTENT-TYPE ENCODING RESULT
check /                    200 text/html
check /robots.txt          200 text/plain
check /sitemap.xml         200 xml report
check /manifest.webmanifest 200 json
check /sw.js               200 javascript
check /og-image.png        200 image/png
check /no-such-page-here   404 text/html

# A 404 must still be the friendly page, not a bare error.
body=$(curl -s --max-time 30 "$URL/no-such-page-here")
if [[ "$body" == *"Page not found"* ]]; then echo "404 page: friendly (ok)"; else echo "404 page: not the friendly page (FAIL)"; fail=1; fi

# The service worker is only allowed over HTTPS, so the plain address must redirect.
plain="http://${URL#https://}"
read -r code location < <(curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' --max-time 30 "$plain/")
if [[ "$code" =~ ^30[1278]$ && "$location" == https://* ]]; then
    echo "http -> https: $code to $location (ok)"
else
    echo "http -> https: $code, no redirect (note: turn on Enforce HTTPS in the Pages settings)"
fi

[ "$fail" = 0 ] && echo "Smoke test passed." || echo "Smoke test FAILED."
exit "$fail"
