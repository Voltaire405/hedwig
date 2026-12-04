"""PreToolUse hook: runs the commit checks beside this file before Claude commits.

Unlike a git hook, it needs no setup in each clone and `--no-verify` does not skip it.
"""

import json
import os
import shutil
import subprocess
import sys
import tempfile

from shell_command import inside, project_dir, split_assignments, walk

HOOKS = os.path.dirname(os.path.abspath(__file__))
# Each takes --all to read the working tree, as `git commit -a` will commit it.
CHECKS = [
    ["sh", os.path.join(HOOKS, "bitacora-check.sh")],
    [sys.executable, "-B", os.path.join(HOOKS, "historias_check.py")],
]
# Short options of `git commit` that take the next word, or the rest of their cluster, as argument.
TAKES_ARGUMENT = set("mFCct")
INTERACTIVE_ADD = {"-p", "--patch", "-i", "--interactive", "-e", "--edit"}
# Besides `add`, these change what a later commit in the same call will contain.
OTHER_STAGING = {
    "rm", "mv", "reset", "restore", "stash", "apply", "update-index", "read-tree", "checkout",
    "switch", "merge", "rebase", "cherry-pick", "revert", "am", "pull",
}


def git_command(words):
    """Returns (env, directory, subcommand, options) when the words run git, else None."""
    env, words = split_assignments(words)
    if not words or os.path.basename(words[0]) != "git":
        return None
    directory, position = None, 1
    while position < len(words) and words[position].startswith("-"):
        if words[position] in ("-C", "-c"):
            if words[position] == "-C" and position + 1 < len(words):
                directory = words[position + 1]
            position += 1
        position += 1
    if position >= len(words):
        return None
    return env, directory, words[position], words[position + 1 :]


def commits_all(options):
    skip_next = False
    for word in options:
        if skip_next:
            skip_next = False
        elif word == "--":
            break
        elif word == "--all":
            return True
        elif word.startswith("-") and not word.startswith("--") and len(word) > 1:
            for index, flag in enumerate(word[1:], start=1):
                if flag == "a":
                    return True
                if flag in TAKES_ARGUMENT:
                    skip_next = index == len(word) - 1
                    break
    return False


def check(where, env, adds, every):
    """Runs the checks on a copy of the index with the earlier `git add` of the call replayed.

    Returns what the failing checks printed, or an empty string when they all pass.
    """
    environment = {**os.environ, **env}
    index = subprocess.run(
        ["git", "rev-parse", "--git-path", "index"],
        cwd=where,
        env=environment,
        capture_output=True,
        text=True,
    ).stdout.strip()
    with tempfile.TemporaryDirectory() as scratch:
        copy = os.path.join(scratch, "index")
        if index and os.path.exists(os.path.join(where, index)):
            shutil.copyfile(os.path.join(where, index), copy)
        environment["GIT_INDEX_FILE"] = copy
        for add_where, add_env, options in adds:
            subprocess.run(
                ["git", "add", *options],
                cwd=add_where,
                env={**environment, **add_env, "GIT_INDEX_FILE": copy},
                capture_output=True,
            )
        output = ""
        for command in CHECKS:
            if not os.path.exists(command[-1]):
                continue
            result = subprocess.run(
                [*command, *(["--all"] if every else [])],
                cwd=where,
                env=environment,
                capture_output=True,
                text=True,
            )
            if result.returncode != 0:
                output += result.stdout + result.stderr
        return output


def main():
    event = json.load(sys.stdin)
    project = project_dir(event)
    try:
        commands = list(walk(event["tool_input"]["command"], event["cwd"]))
    except ValueError:
        return 0
    adds, staging_unknown = [], False
    for words, _, cwd in commands:
        git = git_command(words)
        if git is None:
            continue
        env, directory, subcommand, options = git
        where = os.path.join(cwd, os.path.expanduser(directory)) if directory and cwd else cwd
        # A value held in a variable, such as GIT_INDEX_FILE=$tmp, hides what git will stage or
        # commit; the git pre-commit hook still checks that commit.
        known = where is not None and "$" not in where and not any("$" in value for value in env.values())
        if subcommand == "add":
            if known and inside(".", where, project) and not INTERACTIVE_ADD & set(options):
                adds.append((where, env, options))
            else:
                staging_unknown = True
            continue
        if subcommand in OTHER_STAGING:
            staging_unknown = True
            continue
        if subcommand != "commit" or not known or staging_unknown or not inside(".", where, project):
            continue
        failures = check(where, env, adds, commits_all(options))
        if failures:
            print(failures, file=sys.stderr, end="")
            return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
