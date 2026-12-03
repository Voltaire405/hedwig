#!/bin/sh
# Mensajes reach the other browser only when the app, Reverb, a queue worker and Vite all run.
status=0

listening() {
    if lsof -nP -iTCP:"$2" -sTCP:LISTEN >/dev/null 2>&1; then
        echo "ok      $1 (:$2)"
    else
        echo "missing $1 (:$2)"
        status=1
    fi
}

listening app 8000
listening reverb 8080
listening vite 5173

if pgrep -f "queue:work" >/dev/null; then
    echo "ok      queue worker"
else
    echo "missing queue worker"
    status=1
fi

[ "$status" -eq 0 ] || echo "Start what is missing with: npm run dev"
exit "$status"
