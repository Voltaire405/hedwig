"""SessionStart hook: lists the acceptance criteria still pending, so amended or unbuilt stories stay in view."""

import glob
import os

from historias import HU_DIR, UNMARKED, criteria, numbers

MAX_LINE = 400


def summary(path):
    with open(path, encoding="utf-8") as file:
        found = list(criteria(file.read()))
    pending, unmarked = {}, {}
    for story, number, mark, _ in found:
        if mark == " ":
            pending.setdefault(story, []).append(number)
        elif mark is UNMARKED:
            unmarked.setdefault(story, []).append(number)
    name = os.path.splitext(os.path.basename(path))[0]
    total_unmarked = sum(map(len, unmarked.values()))
    if found and total_unmarked == len(found):
        return f"- {name}: sin casillas; elicitar-historias en modo Verificación las añade y marca lo que ya funciona."
    parts = []
    if pending:
        parts.append(f"pendientes {numbers(pending)}")
    if unmarked:
        parts.append(f"sin casilla {numbers(unmarked)}")
    if not parts:
        return None
    line = f"- {name}: " + "; ".join(parts)
    return line if len(line) <= MAX_LINE else line[: MAX_LINE - 1] + "…"


def main():
    os.chdir(os.environ.get("CLAUDE_PROJECT_DIR") or ".")
    lines = [line for path in sorted(glob.glob(f"{HU_DIR}*.md")) if (line := summary(path))]
    if lines:
        print("Criterios de HU sin implementar o sin verificar, por archivo:")
        print("\n".join(lines))


if __name__ == "__main__":
    main()
