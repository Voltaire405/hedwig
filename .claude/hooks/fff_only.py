"""PreToolUse hook: sends searches of the project to fff-mcp instead of grep, rg or find.

Searches outside the project stay allowed because fff-mcp only indexes the project, and so does
filtering another command's output through a pipe.
"""

import json
import os
import sys

from shell_command import inside, project_dir, split_assignments, walk

SEARCHERS = {"grep", "egrep", "fgrep", "rg", "find"}


def points_elsewhere(word, cwd, project):
    # A path held in a variable cannot be resolved here, so it gets the benefit of the doubt.
    if word.startswith("$"):
        return True
    looks_like_path = word.startswith(("/", "~", "..")) and not word.startswith("...")
    return looks_like_path and not inside(word, cwd, project)


def searches_project(command, cwd, project):
    for words, piped, cwd in walk(command, cwd):
        _, words = split_assignments(words)
        if words[:2] == ["git", "grep"]:
            words = words[1:]
        if piped or not words or os.path.basename(words[0]) not in SEARCHERS:
            continue
        if cwd is None or any(points_elsewhere(word, cwd, project) for word in words[1:]):
            continue
        if inside(".", cwd, project):
            return True
    return False


def main():
    event = json.load(sys.stdin)
    try:
        blocked = searches_project(event["tool_input"]["command"], event["cwd"], project_dir(event))
    except ValueError:
        return 0
    if blocked:
        print(
            "Search this project with fff-mcp (grep, multi_grep, find_files), not grep, rg or find.",
            file=sys.stderr,
        )
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
