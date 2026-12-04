#!/bin/sh
# Reports each required production variable as ok, EMPTY or MISSING, never its value.
# Usage: vars-check.sh [expected HEDWIG_VERSION]. Exits 1 when any check fails.
. "$(dirname "$0")/hedwig.sh"
expected=${1:-}
status=0

for key in HEDWIG_VERSION APP_KEY APP_URL DATABASE_URL REVERB_APP_ID REVERB_APP_KEY REVERB_APP_SECRET \
    VITE_REVERB_HOST VITE_REVERB_PORT VITE_REVERB_SCHEME \
    AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_BUCKET AWS_ENDPOINT; do
    value=$(var_value "$key")
    case "$value" in
        MISSING) echo "$key MISSING"; status=1 ;;
        "") echo "$key EMPTY"; status=1 ;;
        *) echo "$key ok" ;;
    esac
done

if [ -n "$expected" ]; then
    current=$(var_value HEDWIG_VERSION)
    if [ "$current" = "$expected" ]; then
        echo "HEDWIG_VERSION is $expected"
    else
        echo "HEDWIG_VERSION is $current, expected $expected"
        status=1
    fi
fi

exit "$status"
