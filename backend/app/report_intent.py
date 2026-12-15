"""Identify the output layout from the requested deliverable."""

import re
from typing import Literal

OutputLayout = Literal["document", "canvas"]

DOCUMENT = r"(?:report documents?|documents?|reports?|policy briefs?|briefing papers?|pdfs?|word files?|docx|pages?)"
CANVAS = r"(?:open canvas|free[- ]?form canvas|canvases|canvas|dashboards?|whiteboards?|boards?)"
DELIVERABLE = re.compile(
    rf"\b(?:as|into|in the form of|output(?: as| format)?|format(?: it)? as)\s+(?:a |an |the )?"
    rf"(?P<type>{DOCUMENT}|{CANVAS})\b", re.I
)
REQUESTED = re.compile(
    rf"\b(?:create|write|build|draft|prepare|make|design|generate|produce|want|need)\s+(?:me\s+)?"
    rf"(?:a |an |the )?(?:(?:simple|detailed|short|long|formal|interactive|printable|\d+[- ]page)\s+)*"
    rf"(?P<type>{DOCUMENT}|{CANVAS})\b", re.I
)


def infer_layout(request: str) -> OutputLayout:
    """Use the explicit output when named. A conventional report uses document pages."""
    phrase = DELIVERABLE.search(request)
    if phrase:
        return "canvas" if re.fullmatch(CANVAS, phrase["type"], re.I) else "document"
    if re.search(r"\b(?:no|without)\s+(?:fixed\s+)?pages\b", request, re.I):
        return "canvas"
    if re.search(r"\b(?:not|rather than|instead of)\s+(?:a |an |the )?" + CANVAS + r"\b", request, re.I):
        return "document"
    phrase = REQUESTED.search(request)
    if phrase:
        return "canvas" if re.fullmatch(CANVAS, phrase["type"], re.I) else "document"
    if re.search(r"\b(?:paginated|print[- ]ready|docx|pdf|report document|report with pages|\d+[- ]pages?)\b",
                 request, re.I):
        return "document"
    return "canvas" if re.search(rf"\b{CANVAS}\b", request, re.I) else "document"
