"""Refuses a commit whose user stories lose track of what is implemented.

Two cases: a criterion without its implementation box, and a story whose criteria changed but keeps
the ticks it had before, which would show an amendment as already verified.
Usage: historias_check.py [--all]; --all reads the working tree, as `git commit -a` will commit it.
"""

import os
import subprocess
import sys

from historias import HU_DIR, UNMARKED, criteria, numbers


def git(*args):
    result = subprocess.run(["git", *args], capture_output=True, text=True)
    return result.stdout if result.returncode == 0 else None


def staged_text(path, every):
    if every:
        with open(path, encoding="utf-8") as file:
            return file.read()
    return git("show", f":{path}")


def problems(path, every):
    new = {(story, number): (mark, wording) for story, number, mark, wording in criteria(staged_text(path, every))}
    old = {(story, number): wording for story, number, _, wording in criteria(git("show", f"HEAD:{path}") or "")}
    touched = {story for (story, number), (_, wording) in new.items() if old.get((story, number)) != wording}
    unmarked, inherited = {}, {}
    for (story, number), (mark, _) in new.items():
        if mark is UNMARKED:
            unmarked.setdefault(story, []).append(number)
        elif mark == "x" and story in touched and (story, number) in old:
            inherited.setdefault(story, []).append(number)
    found = []
    if unmarked:
        found.append(f"{path}: criterios sin casilla {numbers(unmarked)}; elicitar-historias en modo Verificación las añade.")
    if inherited:
        found.append(
            f"{path}: historias enmendadas que conservan marcas [x] previas {numbers(inherited)}; "
            "desmárcalas hasta verificarlas de nuevo."
        )
    return found


def main():
    every = sys.argv[1:] == ["--all"]
    os.chdir(git("rev-parse", "--show-toplevel").strip())
    changed = git("diff", "HEAD" if every and git("rev-parse", "-q", "--verify", "HEAD") else "--cached",
                  "--name-only", "--diff-filter=AM", "--", HU_DIR) or ""
    found = [line for path in changed.split() if path.endswith(".md") for line in problems(path, every)]
    if found and os.environ.get("HU_CHECK") != "skip":
        print("\n".join(found))
        print("For a change that must go in anyway: HU_CHECK=skip git commit ...")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
