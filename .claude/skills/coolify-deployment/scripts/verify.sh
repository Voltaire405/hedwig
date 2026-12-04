#!/bin/sh
# Checks a finished deployment end to end and prints one line per check, ending in FAIL on a failure.
# Usage: verify.sh <version>. Exits 1 when any check fails.
. "$(dirname "$0")/hedwig.sh"
version=${1:?usage: verify.sh <version>}
status=0
check() { if [ "$2" = ok ]; then echo "ok    $1"; else echo "FAIL  $1: $2"; status=1; fi; }
expect() { if [ "$2" = "$3" ]; then check "$1" ok; else check "$1" "$4"; fi; }

app_status=$(coolify resources get "$APP_UUID" | jq -r .status)
expect "coolify status" "$app_status" running:healthy "$app_status"

containers=$(ssh -o BatchMode=yes -o ConnectTimeout=15 "$SERVER_SSH" \
    "docker ps -a --filter name=$APP_UUID --format '{{.Names}} {{.Image}} {{.Status}}'" 2>&1)
for service in web queue reverb scheduler; do
    line=$(echo "$containers" | awk -v s="$service-" 'index($1, s) == 1' | sort | tail -1)
    case "$line" in
        *"$IMAGE:$version Up"*) check "$service" ok ;;
        "") check "$service" "no container" ;;
        *) check "$service" "${line#* }" ;;
    esac
done
migrate=$(echo "$containers" | awk 'index($1, "migrate-") == 1' | sort | tail -1)
case "$migrate" in
    *"Exited (0)"*) check migrate ok ;;
    *) check migrate "${migrate:-no container}" ;;
esac

up=$(curl -s -o /dev/null -m 20 -w '%{http_code}' "$APP_URL/up")
expect "/up" "$up" 200 "HTTP $up"
login=$(curl -s -o /dev/null -m 20 -w '%{http_code} %{redirect_url}' "$APP_URL/login")
case "$login" in
    "200 "|"302 https://"*) check "/login" ok ;;
    *) check "/login" "HTTP $login (400 on every page means APP_URL is empty or wrong)" ;;
esac

jobs=$(ssh -o BatchMode=yes -o ConnectTimeout=15 "$SERVER_SSH" \
    "db=\$(docker ps --filter name=$DB_UUID --format '{{.Names}}' | head -1); docker exec \"\$db\" psql -U postgres -d postgres -tAc \"select count(*) from failed_jobs\"" 2>&1)
expect "failed jobs" "$jobs" 0 "$jobs"

exit "$status"
