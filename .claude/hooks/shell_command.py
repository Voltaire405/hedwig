"""Reads the simple commands of a Bash tool call, for the hooks beside this file."""

import os
import re
import shlex

HEREDOC = re.compile(r"<<-?\s*(['\"]?)(\w+)\1[^\n]*\n.*?^\s*\2$", re.S | re.M)
ASSIGNMENT = re.compile(r"[A-Za-z_]\w*=")


def segments(command):
    """Yields (words, piped) for each simple command, without its redirections."""
    command = HEREDOC.sub("", command).replace("\\\n", " ").replace("\n", " ; ")
    lexer = shlex.shlex(command, posix=True, punctuation_chars=True)
    lexer.whitespace_split = True
    words, piped, redirected = [], False, False
    for token in lexer:
        if redirected:
            redirected = False
        elif set(token) <= set("();<>|&"):
            if "<" in token or ">" in token:
                redirected = True
                if words and words[-1].isdigit():
                    words.pop()
            else:
                yield words, piped
                words, piped = [], token == "|"
        else:
            words.append(token)
    yield words, piped


def walk(command, cwd):
    """Yields (words, piped, cwd) for each simple command, following `cd`.

    cwd becomes None once a `cd` target cannot be resolved, such as `cd -` or `cd "$DIR"`.
    """
    for words, piped in segments(command):
        if words[:1] == ["cd"] and len(words) > 1:
            target = words[1]
            if target == "-" or "$" in target:
                cwd = None
            elif cwd or target.startswith(("/", "~")):
                cwd = os.path.join(cwd or "", os.path.expanduser(target))
            continue
        yield words, piped, cwd


def split_assignments(words):
    """Splits `NAME=value command ...` into the environment it sets and the command."""
    env = {}
    while words and ASSIGNMENT.match(words[0]):
        name, value = words[0].split("=", 1)
        env[name] = value
        words = words[1:]
    return env, words


def inside(path, cwd, project):
    resolved = os.path.realpath(os.path.join(cwd, os.path.expanduser(path)))
    return resolved == project or resolved.startswith(project + os.sep)


def project_dir(event):
    return os.path.realpath(os.environ.get("CLAUDE_PROJECT_DIR") or event["cwd"])
