#!/bin/sh
# Refuses a commit that changes what a log in docs/bitacora/ records without a line in that log.
# Usage: bitacora-check.sh [--all]; --all also counts unstaged changes to tracked files, as
# `git commit -a` will commit them.
cd "$(git rev-parse --show-toplevel)" || exit 1

# Extended regexes over repo-relative paths; an empty one turns its log off.
HARNESS_PATHS='^(\.githooks|\.github/workflows|\.claude|scripts|docs/agents)/|^CLAUDE\.md$'
SESSION_PATHS='^(src|resources|tests|database|public)/|^(Cargo\.(toml|lock)|package(-lock)?\.json|vite\.config\.ts|build\.rs)$'

if [ "${1:-}" = --all ] && git rev-parse -q --verify HEAD >/dev/null; then
    set -- HEAD
else
    set -- --cached
fi
included=$(git diff "$@" --name-only --diff-filter=ACMR)
# Removing or moving away a file is a change to record too, so deletions count here.
changed=$(git diff "$@" --name-only --no-renames)
missing=0

# Usage: require_entry <log in docs/bitacora> <skip variable> <paths whose changes it records>
require_entry() {
    [ -n "$3" ] || return 0
    log=docs/bitacora/$1
    eval "skip=\${$2:-}"
    matched=$(echo "$changed" | grep -E "$3" || true)
    if [ -n "$matched" ] && [ "$skip" != skip ] && ! echo "$included" | grep -qx "$log"; then
        echo "These changes need their line in $log:"
        echo "$matched" | sed 's/^/    /'
        echo "For one with nothing worth recording, such as a typo: $2=skip git commit ..."
        missing=1
    fi
}

require_entry HARNESS.md HARNESS_NOTE "$HARNESS_PATHS"
require_entry SESSION.md SESSION_NOTE "$SESSION_PATHS"

exit "$missing"
