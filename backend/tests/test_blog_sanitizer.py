import re
import unittest
from pathlib import Path

from app.utils.sanitizer import ALLOWED_TAGS, sanitize_html


def tag_names(html: str) -> list[str]:
    """Every tag name in document order, so a stripped wrapper becomes visible."""
    return re.findall(r"</?([a-zA-Z0-9]+)", html)


# Everything the TipTap editor can emit, in the shape it emits it.
FULL_DOCUMENT = (
    '<h2>Heading</h2>'
    '<p>First <strong>bold</strong> <em>italic</em> <u>underlined</u> <s>struck</s> paragraph with <code>inline</code>.</p>'
    '<p>Second paragraph.<br>After a hard break.</p>'
    '<ul><li><p>one</p></li><li><p>two</p></li></ul>'
    '<ol><li><p>first</p></li></ol>'
    '<blockquote><p>Quoted text.</p></blockquote>'
    '<pre><code>const x = 1 &lt; 2;</code></pre>'
    '<hr>'
    '<p><a href="https://example.com/a?b=1&amp;c=2" target="_blank" rel="noopener noreferrer">A link</a></p>'
    '<img src="https://res.cloudinary.com/demo/cover.jpg" alt="Alt text" title="Title" width="1200" height="630">'
    '<p></p>'
    '<iframe src="https://www.youtube.com/embed/abc123" width="560" height="315" title="YouTube video" '
    'frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; '
    'picture-in-picture" allowfullscreen></iframe>'
)

HOSTILE_DOCUMENT = (
    '<p onclick="evil()">Hi</p>'
    '<script>evil()</script>'
    '<img src="x" onerror="evil()">'
    '<a href="javascript:evil()">x</a>'
    '<a href="data:text/html,<b>y</b>">y</a>'
    '<iframe src="https://evil.example/embed"></iframe>'
    '<iframe src="https://www.youtube.com/embed/ok"></iframe>'
    '<div style="color:red"><table><tr><td>wrapped</td></tr></table></div>'
)

FRONTEND_ALLOWED_TAGS_FILE = (
    Path(__file__).resolve().parents[2] / "frontend" / "src" / "lib" / "blogContent.ts"
)


class BlogContentSanitizerTests(unittest.TestCase):
    def test_full_format_document_survives_unchanged(self) -> None:
        cleaned = sanitize_html(FULL_DOCUMENT, allow_iframe=True)

        self.assertEqual(tag_names(cleaned), tag_names(FULL_DOCUMENT))
        for fragment in (
            "<p>First",
            "<u>underlined</u>",
            "<s>struck</s>",
            "Second paragraph.<br>",
            '<a href="https://example.com/a?b=1&amp;c=2" target="_blank" rel="noopener noreferrer">',
            'alt="Alt text" title="Title" width="1200" height="630"',
            'src="https://www.youtube.com/embed/abc123"',
            'title="YouTube video"',
            'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"',
        ):
            self.assertIn(fragment, cleaned)

    def test_is_idempotent(self) -> None:
        once = sanitize_html(FULL_DOCUMENT, allow_iframe=True)
        self.assertEqual(sanitize_html(once, allow_iframe=True), once)

    def test_removes_scripts_handlers_and_unsafe_urls(self) -> None:
        cleaned = sanitize_html(HOSTILE_DOCUMENT, allow_iframe=True)

        for danger in (
            "<script",
            "onclick",
            "onerror",
            "javascript:",
            "data:text/html",
            "evil.example",
            "<div",
            "<table",
            "style=",
        ):
            self.assertNotIn(danger, cleaned)
        self.assertIn('src="https://www.youtube.com/embed/ok"', cleaned)
        # Disallowed wrappers are stripped but their text is kept.
        self.assertIn("wrapped", cleaned)

    def test_iframes_need_permission_and_must_be_youtube(self) -> None:
        without_permission = sanitize_html(FULL_DOCUMENT, allow_iframe=False)
        self.assertNotIn("iframe", without_permission)

        only_youtube = sanitize_html(HOSTILE_DOCUMENT, allow_iframe=True)
        self.assertEqual(only_youtube.count("<iframe"), 1)

    def test_unclosed_non_youtube_iframe_is_removed(self) -> None:
        cleaned = sanitize_html('<p>keep</p><iframe src="https://evil.example/x">', allow_iframe=True)
        self.assertEqual(cleaned, '<p>keep</p>')

    def test_frontend_allowed_tags_match(self) -> None:
        if not FRONTEND_ALLOWED_TAGS_FILE.exists():
            self.skipTest("frontend source not checked out next to the backend")
        source = FRONTEND_ALLOWED_TAGS_FILE.read_text(encoding="utf-8")
        match = re.search(r"EDITOR_ALLOWED_TAGS[^=]*=\s*\[([^\]]*)\]", source)
        self.assertIsNotNone(match, "EDITOR_ALLOWED_TAGS array not found")
        frontend_tags = set(re.findall(r"['\"]([a-z0-9]+)['\"]", match.group(1)))
        self.assertEqual(frontend_tags, set(ALLOWED_TAGS))


if __name__ == "__main__":
    unittest.main()
