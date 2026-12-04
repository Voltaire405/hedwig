"""PreToolUse hook: a grill-with-ui design doc goes beside its feature's spec and tickets.

The skill's default puts it under docs/, away from the issue tracker that holds the rest of the
feature.
"""

import json
import os
import sys

from shell_command import split_assignments, walk

DESIGN_ROOT = ".scratch"


def doc_path(words):
    for i, word in enumerate(words):
        if word == "--doc" and i + 1 < len(words):
            return words[i + 1]
        if word.startswith("--doc="):
            return word.split("=", 1)[1]
    return None


def starts_grill_elsewhere(command, cwd):
    for words, _, cwd in walk(command, cwd):
        _, words = split_assignments(words)
        script = next((w for w in words if os.path.basename(w) == "server.mjs"), None)
        if not script or "grill-with-ui" not in script or "new" not in words:
            continue
        doc = os.path.normpath(doc_path(words) or "docs/")
        if not doc.startswith(DESIGN_ROOT + os.sep):
            return True
    return False


def main():
    event = json.load(sys.stdin)
    try:
        blocked = starts_grill_elsewhere(event["tool_input"]["command"], event["cwd"])
    except ValueError:
        return 0
    if blocked:
        print(
            f"Start grill-with-ui with --doc {DESIGN_ROOT}/<feature>/design.md: a design doc lives "
            "beside its feature's spec and tickets, not in the skill's default under docs/.",
            file=sys.stderr,
        )
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
