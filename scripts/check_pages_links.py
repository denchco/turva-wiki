"""Validate the actual publication tree at its GitHub Pages base path."""

from html.parser import HTMLParser
from pathlib import Path
import sys
from urllib.parse import unquote, urljoin, urlsplit
from xml.etree import ElementTree


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.references = []
        self.canonicals = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        rel = attrs.get("rel", "").split()
        if tag == "link" and "canonical" in rel:
            self.canonicals.append(attrs.get("href", ""))
        if "href" in attrs:
            self.references.append((tag, attrs["href"]))
        if "src" in attrs:
            self.references.append((tag, attrs["src"]))


def check_publication(directory, base):
    root = Path(directory)
    base_url = urlsplit(base)

    def target_in_site(url):
        parts = urlsplit(url)
        if (parts.scheme, parts.netloc) != (base_url.scheme, base_url.netloc) or not parts.path.startswith(base_url.path):
            raise ValueError(f"URL leaves the published wiki: {url}")
        target = root / unquote(parts.path[len(base_url.path):])
        if target.is_dir():
            target /= "index.html"
        if not target.is_file() or not target.resolve().is_relative_to(root.resolve()):
            raise ValueError(f"Missing publication target: {url}")

    pages = set()
    references = 0
    for html in sorted(root.rglob("*.html")):
        relative = html.relative_to(root).as_posix()
        url = urljoin(base, relative)
        document = Links()
        document.feed(html.read_text())
        if relative.endswith("index.html"):
            canonical = url.removesuffix("index.html")
            if document.canonicals != [canonical]:
                raise ValueError(f"{relative} needs its public canonical {canonical}")
            pages.add(canonical)
        for tag, href in document.references:
            if not href or href.startswith(("#", "data:")):
                continue
            parts = urlsplit(href)
            absolute = urljoin(url, href)
            if tag == "a" and (parts.scheme or parts.netloc) and not absolute.startswith(base):
                if parts.hostname in {"localhost", "127.0.0.1", "::1"}:
                    raise ValueError(f"{relative} links to the managed preview: {href}")
                continue  # Source citations may link to another publication.
            try:
                target_in_site(absolute)
            except ValueError as exc:
                raise ValueError(f"{relative}: {exc}") from exc
            references += 1
    sitemap = {loc.text for loc in ElementTree.parse(root / "sitemap.xml").iterfind(".//{*}loc")}
    if not pages or sitemap != pages:
        raise ValueError("The public sitemap and canonical reader routes differ.")
    for page in sitemap:
        target_in_site(page)
    print(f"Verified {len(pages)} canonical public routes, sitemap and {references} page and asset links under {base}")


if __name__ == "__main__":
    check_publication(sys.argv[1], sys.argv[2])
