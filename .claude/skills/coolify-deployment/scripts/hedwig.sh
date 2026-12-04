# Sourced by the other scripts: where Hedwig lives in Coolify (see docs/infraestructura/despliegue-coolify.md).
APP_UUID=vtkj9auc5k1rotm6cnml6yj4
DB_UUID=rwu9vdr0fygin8xswtnk88nm
SERVER_SSH=root@x-automation-server
APP_URL=https://hedwig.gedsys.co
IMAGE=ghcr.io/voltaire405/hedwig

# The plugin cache path carries its version, so take the newest installed one.
COOLIFY=$(ls -d "$HOME"/.claude/plugins/cache/coolify-marketplace/coolify/*/scripts/coolify.py 2>/dev/null | sort -V | tail -1)
if [ -z "$COOLIFY" ]; then
    echo "Coolify plugin not installed: /plugin install coolify@coolify-marketplace" >&2
    exit 2
fi

coolify() { python3 "$COOLIFY" "$@"; }

# Production value of an app variable; "MISSING" when the variable does not exist.
var_value() {
    coolify vars reveal "$APP_UUID" "$1" 2>/dev/null \
        | jq -r '[.[] | select(.is_preview == false) | (.value // "")][0] // "MISSING"'
}
