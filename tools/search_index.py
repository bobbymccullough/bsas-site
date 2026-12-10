# Makes the site search's list of everything on the public pages (site/assets/data/search-index.js).
# tools/build.py runs this after it writes the pages, so the list always matches what's published.
#
# Each page is cut into sections at its h2 headings, so a search can jump straight to the right part.
# FAQ questions and links on the Links page become one entry each.
# Things that change without a rebuild (events, the FAQ and Links Sheets, gallery photos) are
# searched live in the visitor's browser by assets/js/search.js instead.
#
# Pages in SKIP are never listed: the officers' page, members-only tools, and placeholders.
import html, json, re
from html.parser import HTMLParser

SKIP = {"admin.html", "admin-guide.html", "share-photo.html", "profile.html", "directory.html", "equipment.html", "etiquette.html", "stop-scope-creep.html", "event.html"}
# Bits of a page that aren't real content: scripts, "Loading..." notes.
SKIP_TAGS = {"script", "style", "noscript", "svg", "template", "iframe", "button", "select"}
SKIP_CLASSES = {"toc", "loading", "sr-only", "eyebrow"}
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}

def _clean(s):
    s = re.sub(r"\s+", " ", s).strip()
    return re.sub(r" ([,.;:!?)])", r"\1", s)

class _Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.in_main = False
        self.stack = []          # (tag, kind) for every open element inside <main>
        self.skip = 0            # >0 while inside something that isn't content
        self.sections = []       # {"h": heading, "id": anchor, "x": [text...]}
        self.cur = {"h": "", "id": "", "x": []}
        self.h1 = ""
        self.heading = None      # ("h2", id, [text]) while inside a heading
        self.items = []          # FAQ questions and links: {"kind","t","x","u"}
        self.item = None
        self.part = None         # which part of an item we're in: "t" or "x"
        self.sec_id = ""

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "main": self.in_main = True; return
        if not self.in_main: return
        if tag in VOID: return
        cls = set((a.get("class") or "").split())
        kind = None
        if self.skip or tag in SKIP_TAGS or cls & SKIP_CLASSES or a.get("hidden") is not None or a.get("aria-hidden") == "true":
            self.skip += 1; kind = "skip"
        elif tag in ("h1", "h2", "h3"):
            self.heading = (tag, a.get("id") or "", []); kind = "heading"
        elif tag == "section" and a.get("id"):
            self.sec_id = a["id"]
        elif tag == "details" and self.item is None:
            self.item = {"kind": "faq", "t": [], "x": [], "u": ""}; kind = "item"
        elif tag == "a" and "link-card" in cls and self.item is None:
            self.item = {"kind": "link", "t": [], "x": [], "u": a.get("href", "")}; kind = "item"
        elif self.item is not None:
            if (self.item["kind"] == "faq" and "q" in cls) or (self.item["kind"] == "link" and tag == "b"):
                self.part = "t"; kind = "title"
        self.stack.append((tag, kind))

    def handle_endtag(self, tag):
        if tag == "main": self.in_main = False; self.flush(); return
        if not self.in_main or tag in VOID: return
        # pop back to the matching open tag (forgiving of sloppy HTML)
        while self.stack:
            t, kind = self.stack.pop()
            if kind == "skip": self.skip -= 1
            elif kind == "heading": self.end_heading()
            elif kind == "title": self.part = None
            elif kind == "item": self.end_item()
            if t == tag: break

    def handle_data(self, data):
        if not self.in_main or self.skip: return
        if self.heading: self.heading[2].append(data); return
        if self.item is not None:
            self.item["t" if self.part == "t" else "x"].append(data); return
        self.cur["x"].append(data)

    def end_heading(self):
        tag, hid, parts = self.heading; self.heading = None
        text = _clean("".join(parts))
        if tag == "h1": self.h1 = text; return
        if tag == "h3":                  # small headings stay inside their section, as text
            self.cur["x"].append(" " + text + ". "); return
        self.flush()
        self.cur = {"h": text, "id": hid or self.sec_id, "x": []}
        self.sec_id = ""

    def end_item(self):
        it = self.item; self.item = None; self.part = None
        t = _clean(" ".join(it["t"]))
        if t: self.items.append({"kind": it["kind"], "t": t, "x": _clean(" ".join(it["x"])), "u": it["u"], "h": self.cur["h"]})

    def flush(self):
        x = _clean(" ".join(self.cur["x"]))
        if x or self.cur["h"]:
            self.sections.append({"h": self.cur["h"], "id": self.cur["id"], "x": x})
        self.cur = {"h": "", "id": "", "x": []}

def build(out):
    """Reads every public page in `out` and writes assets/data/search-index.js. Returns the entry count."""
    entries = []
    for f in sorted(out.glob("*.html")):
        if f.name in SKIP: continue
        src = f.read_text(encoding="utf-8")
        title = re.search(r"<title>(.*?)</title>", src, re.S)
        title = html.unescape(title.group(1)).replace(" · BSAS", "").strip() if title else f.stem
        desc = re.search(r'<meta name="description" content="(.*?)"', src)
        p = _Page(); p.feed(src)
        page_name = "Home" if f.name == "index.html" else title
        first = True
        for s in p.sections:
            if not s["x"] and not s["h"]: continue
            # FAQ groups and link categories come from Sheets that change without a rebuild;
            # their questions and links are listed one by one below (and read live by search.js).
            if s["h"] and f.name in ("faq.html", "links.html"): continue
            e = {"u": f.name, "p": page_name, "s": "page"}
            if s["h"]:
                e["t"] = s["h"]
                e["a"] = s["id"]
            else:
                e["t"] = page_name
                # the page's own short description helps searches for what the page is about
                if first and desc and f.name != "index.html" and not desc.group(1).startswith("Barnard-Seyfert Astronomical Society:"): e["k"] = html.unescape(desc.group(1))
            e["x"] = s["x"][:1200]
            first = False
            entries.append(e)
        for it in p.items:
            if it["kind"] == "faq":
                entries.append({"u": f.name, "p": page_name, "s": "faq", "t": it["t"], "x": it["x"][:1200]})
            else:
                entries.append({"u": it["u"], "p": page_name, "s": "link", "t": it["t"], "x": it["x"], "g": it["h"]})
    data = json.dumps(entries, ensure_ascii=False, separators=(",", ":"))
    (out / "assets" / "data" / "search-index.js").write_text(
        "/* Made by tools/search_index.py when the site is built. Don't edit by hand. */\n"
        "window.BSAS_SEARCH_INDEX=" + data + ";\n", encoding="utf-8")
    return len(entries)
