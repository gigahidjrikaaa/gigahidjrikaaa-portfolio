import re
from typing import Optional

import bleach

BLEACH_ALLOWED_TAGS = set(bleach.ALLOWED_TAGS)
# bleach's default list has no <p>, which silently unwrapped every paragraph of
# rich-text content. The extras cover everything the TipTap editor can emit.
# Mirrored by EDITOR_ALLOWED_TAGS in frontend/src/lib/blogContent.ts.
ADDITIONAL_TAGS = {'iframe', 'h1', 'h2', 'h3', 'hr', 'pre', 'code', 'img', 'p', 'u', 's', 'br'}
ALLOWED_TAGS = BLEACH_ALLOWED_TAGS.union(ADDITIONAL_TAGS)

ALLOWED_ATTRIBUTES = {
    **bleach.ALLOWED_ATTRIBUTES,
    'iframe': ['src', 'width', 'height', 'frameborder', 'allow', 'allowfullscreen', 'title'],
    'img': ['src', 'alt', 'title', 'width', 'height'],
    'a': ['href', 'target', 'rel', 'title'],
}

# Whole <iframe> element (paired, or self-closing/unclosed), and its src value.
_IFRAME_RE = re.compile(r"<iframe\b[^>]*>[\s\S]*?</iframe\s*>|<iframe\b[^>]*/?>", re.IGNORECASE)
_IFRAME_SRC_RE = re.compile(r"""\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+))""", re.IGNORECASE)
_YOUTUBE_HOST_RE = re.compile(r"^https?://(?:[\w-]+\.)*(?:youtube\.com|youtu\.be)(?:/|$)", re.IGNORECASE)


def _drop_non_youtube_iframes(html: str) -> str:
    """Remove every <iframe> element whose src is not a YouTube URL."""
    def keep_youtube(match: re.Match) -> str:
        tag = match.group(0)
        src = _IFRAME_SRC_RE.search(tag)
        url = (src.group(1) or src.group(2) or src.group(3) or "").strip() if src else ""
        return tag if _YOUTUBE_HOST_RE.match(url) else ""

    return _IFRAME_RE.sub(keep_youtube, html)


def sanitize_html(html: str, allow_iframe: bool = False) -> str:
    """Sanitize HTML to prevent XSS attacks.

    Args:
        html: Raw HTML string to sanitize
        allow_iframe: Whether to keep YouTube iframes (any other embed is removed)

    Returns:
        Sanitized HTML string
    """
    tags = ALLOWED_TAGS.copy()

    if not allow_iframe:
        tags = tags - {'iframe'}
    else:
        html = _drop_non_youtube_iframes(html)

    return bleach.clean(
        html,
        tags=list(tags),
        attributes=ALLOWED_ATTRIBUTES,
        strip=True,
    )

def sanitize_text(text: str) -> str:
    """Sanitize plain text to prevent XSS.

    Args:
        text: Plain text string to sanitize

    Returns:
        Sanitized plain text string
    """
    return bleach.clean(text, tags=[], strip=True)
