"""Reads the acceptance criteria of user story files and their implementation marks."""

import re

HU_DIR = "docs/historias/"
STORY = re.compile(r"^###\s+(HU-\d+)\b")
CRITERION = re.compile(r"^(\d+)\.\s+(.*\S)")
BOX = re.compile(r"\[([ xX])\]\s+(.*)")
RETIRED = "retired"
UNMARKED = None


def criteria(text):
    """Yields (story, number, mark, wording); mark is " ", "x", RETIRED or UNMARKED."""
    story, listing = None, False
    for line in text.splitlines():
        if line.startswith("#"):
            heading = STORY.match(line)
            story, listing = (heading.group(1) if heading else None), False
        elif line.startswith("**Criterios de aceptación"):
            listing = story is not None
        elif listing and line.startswith("**"):
            listing = False
        elif listing and (item := CRITERION.match(line)):
            number, body = int(item.group(1)), item.group(2)
            if body.startswith("Retirado:"):
                yield story, number, RETIRED, body
            elif box := BOX.match(body):
                yield story, number, box.group(1).lower(), box.group(2)
            else:
                yield story, number, UNMARKED, body


def numbers(found):
    """Formats {story: [numbers]} as `HU-02 (3, 4), HU-05 (1)`."""
    return ", ".join(f"{story} ({', '.join(map(str, found[story]))})" for story in found)
