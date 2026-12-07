"""One Hint Away thumbnails: python3 youtube/engine/thumb.py youtube/scripts/NN-* [--out DIR]

Reads the "thumbs" block of each script.json and renders, with the post kit's fonts and colours:
  long video: 1280x720 JPEGs, the first is the one to upload, the others are for Studio's Test & compare
  each Short: one 1080x1920 JPEG (Studio > Content > Shorts > Thumbnail; Shorts have no Test & compare)
  preview.png: every thumbnail at feed size on YouTube's dark and light backgrounds, for review

"thumbs": {"label": "HASHING",
           "long":   [{"name": "picture", "text": "Which two make **10**?", "delivers": "hook", "layout": "stack",
                       "pic": {"kind": "array", "values": [3, 8, 4, 6, 1], "gold": [2, 3], "arcs": [[2, 3]], "tag": "target = 10"}}, ...],
           "shorts": [{...}, ...]}            # one per Short, in the order of "shorts"

Picture kinds: array (values, gold/steel/red/dim, base, index, arcs, tag, note, ptr), code (lines or scene, rows, hl, bad),
versus (wrong, right, labels), big (text, style, mono), tiles (items, gold, base, cols), steps (items, gold).
Look (v2, 7 December 2026): the brand's Graphite & Chrome, the same as the site, the posts and the videos: graphite
ground, chrome hook text with gold words, the post kit's own boxes (ui.BOX) and code panel, the site's red, and a thin
card border so the frame stands apart from YouTube's dark page.
Honest by construction: every number and code line must already be in that video, the text names the scene that
delivers it ("delivers"), and hype words fail as in yt.py. Readable by measurement: hook text never shrinks below
the feed-size minimum, nothing sits under YouTube's time stamp (long) or the Shorts title band, and the edge colour
must stand apart from YouTube's dark and light pages. Any fault fails the script (exit 1); a render never waits on it.
"""
import argparse, json, re, sys
from html import escape
from io import BytesIO
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import yt          # noqa: E402  (load, formats, HYPE: the same rules as the videos)
import kitload as K  # noqa: E402

U = K.U
SIZE = {"long": (1280, 720), "short": (1080, 1920)}
# Boxes per format and layout: (x, y, w, h). Long: YouTube's time stamp covers the bottom-right corner.
BOX = {
    "long": {"stack": {"text": (64, 84, 1152, 206), "pic": (110, 298, 1060, 302)},
             "split": {"text": (64, 100, 580, 500), "pic": (660, 90, 570, 510)}},
    "short": {"stack": {"text": (64, 220, 952, 580), "pic": (56, 830, 968, 530)},
              "split": {"text": (64, 220, 952, 580), "pic": (56, 830, 968, 530)}},
}
HOOK = {"long": (150, 92), "short": (220, 130)}       # start and minimum font size (px) of the hook text
SAFE = {"long": [(1040, 610, 240, 110)],                # the time stamp, bottom right
        "short": [(0, 1380, 1080, 540)]}                # the bottom of a Short's cover: title and view count sit there
MAX_WORDS, WARN_WORDS = 5, 5
GOLD, STEEL, RED = "#F4CF6E", "#A3CDF2", "#E58B8B"
NOLIG = "font-variant-ligatures:none;font-feature-settings:'liga' 0,'calt' 0"
STOP = set("a an the and or but of to in on at is are be it its this that with for as by from you your i my one".split())

CSS = """
*{box-sizing:border-box}
body{margin:0;background:#000}
#c{position:relative;overflow:hidden;font-family:Manrope,sans-serif;color:#F5F6F8;background-color:#08090B}
.bg{position:absolute;inset:0;background-image:radial-gradient(70% 86% at 12% -8%,#1B1E24 0%,rgba(27,30,36,0) 70%),
  radial-gradient(55% 70% at 100% 105%,#1B1D22 0%,rgba(27,29,34,0) 70%)}
.dots{position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.075) 1.6px,transparent 1.8px);background-size:34px 34px;
  -webkit-mask-image:radial-gradient(closest-side at 50% 50%,#000 30%,transparent 100%)}
.glow{position:absolute;border-radius:50%;background:radial-gradient(closest-side,rgba(244,207,110,.16),rgba(244,207,110,0) 100%)}
.frame{position:absolute;inset:0;border:var(--fw) solid #2B2F37;box-shadow:inset 0 1px 0 rgba(255,255,255,.07)}
.brand{position:absolute;display:flex;align-items:center;gap:16px}
.pill{font-family:'Geist Mono',monospace;font-weight:600;letter-spacing:3px;color:#D3D7DE;border:2px solid #2B2F37;
  border-radius:999px;padding:7px 18px;background:linear-gradient(180deg,#1C1F25 0%,#15171C 100%);display:flex;align-items:center;gap:12px}
.pill .d{width:.42em;height:.42em;border-radius:50%;background:#F4CF6E;flex:none}
.box{position:absolute;display:flex}
.hook{font-family:Sora;font-weight:800;letter-spacing:-.035em;line-height:1.04;text-wrap:balance;filter:drop-shadow(0 6px 22px rgba(0,0,0,.55))}
.hook .w{background-image:linear-gradient(180deg,#FFFFFF 0%,#E8EBEF 48%,#BCC2CB 100%);-webkit-background-clip:text;background-clip:text;color:transparent;
  -webkit-box-decoration-break:clone;box-decoration-break:clone}
.hook b{font-weight:800;background-image:linear-gradient(180deg,#FFF0C2 0%,#EBC566 55%,#C99A3F 100%);-webkit-background-clip:text;background-clip:text;color:transparent;
  -webkit-box-decoration-break:clone;box-decoration-break:clone}
.hook .r{color:#F4A3A3}
.inner{transform-origin:center center;display:flex;flex-direction:column;align-items:center}
.cells{display:flex;gap:18px}
.cell{display:flex;align-items:center;justify-content:center;font-family:'Geist Mono',monospace;font-weight:600}
.idx{display:flex;gap:18px;margin-top:12px}
.idx div{font-family:'Geist Mono',monospace;font-weight:500;color:#8A909C;text-align:center}
.tag{font-family:'Geist Mono',monospace;font-weight:600;color:#F5F6F8;margin-bottom:26px}
.note{font-family:'Geist Mono',monospace;font-weight:600;color:#FFE3A0;margin-top:26px}
.ptrs{display:flex;gap:18px;margin-top:14px}
.ptr{font-family:'Geist Mono',monospace;font-weight:600;color:#CBE6FB;text-align:center}
.code{background:linear-gradient(180deg,#121418 0%,#0D0E11 100%);border:2px solid #2B2F37;border-radius:24px;padding:22px 0;font-family:'Geist Mono',monospace;font-weight:500;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.07),0 22px 50px rgba(0,0,0,.45);min-width:560px}
.cl{display:flex;gap:26px;padding:4px 34px 4px 26px;white-space:pre;line-height:1.42;color:#D3D7DE}
.cl i{font-style:normal;color:#4D535E;width:1.3em;text-align:right;flex:none}
.cl.hl{background:rgba(244,207,110,.10);box-shadow:inset 6px 0 0 #DDB25A} .cl.hl span{color:#FFE3A0;font-weight:600}
.cl.bad{background:rgba(244,163,163,.12);box-shadow:inset 6px 0 0 #E58B8B} .cl.bad span{color:#F4A3A3;font-weight:600}
.cl.gap span{color:#4D535E}
.vs{display:flex;align-items:center;gap:40px}
.side{display:flex;flex-direction:column;align-items:center;gap:16px}
.lab{font-family:'Geist Mono',monospace;font-weight:600;letter-spacing:3px;color:#A2A8B3}
.tok{font-family:'Geist Mono',monospace;font-weight:600;white-space:pre;line-height:1.05}
.gt{background-image:linear-gradient(180deg,#FFF0C2 0%,#EBC566 55%,#C99A3F 100%);-webkit-background-clip:text;background-clip:text;color:transparent!important;
  filter:drop-shadow(0 0 30px rgba(244,207,110,.35))}
.arrow{font-family:Sora;font-weight:800;color:#8A909C}
.bigt{white-space:pre;line-height:1.08;text-align:center}
.tiles{display:grid;gap:18px}
.tile{font-family:'Geist Mono',monospace;font-weight:600;border-radius:18px;padding:14px 22px;text-align:center;white-space:nowrap}
.steps{display:flex;flex-direction:column;gap:20px}
.st{display:flex;align-items:center;gap:24px;font-family:Sora;font-weight:700;color:#E6E8EC;white-space:nowrap}
.st .n{flex:none;display:flex;align-items:center;justify-content:center;border-radius:50%;font-family:'Geist Mono',monospace;font-weight:600;
  border:2px solid #3D424C;background:linear-gradient(180deg,#1A1C21 0%,#111317 100%);color:#D3D7DE}
.st.gold{color:#FFE3A0} .st.gold .n{background:linear-gradient(180deg,#4A3B1C 0%,#261E0E 100%);border-color:#DDB25A;color:#FFE3A0}
.st.red{color:#F4A3A3} .st.red .n{background:linear-gradient(180deg,#3A1F1F 0%,#1F1012 100%);border-color:#E58B8B;color:#F4A3A3}
"""

FIT_JS = r"""
([hookMax, hookMin, maxScale]) => {
  const out = {};
  const tb = document.getElementById('tb'), hook = tb.querySelector('.hook');
  let fs = hookMax; hook.style.fontSize = fs + 'px';
  const fits = () => hook.scrollWidth <= tb.clientWidth + 1 && hook.offsetHeight <= tb.clientHeight + 1 &&
                     [...hook.querySelectorAll('*')].every(e => e.scrollWidth <= tb.clientWidth + 1);
  while (!fits() && fs > 40) { fs -= 2; hook.style.fontSize = fs + 'px'; }
  out.hookPx = fs;
  const pb = document.getElementById('pb'), inner = pb.querySelector('.inner');
  const w = inner.offsetWidth, h = inner.offsetHeight;
  const s = Math.min(maxScale, (pb.clientWidth - 8) / w, (pb.clientHeight - 8) / h);
  inner.style.transform = `scale(${s})`; out.scale = s;
  const R = el => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; };
  const text = () => { const rg = document.createRange(); rg.selectNodeContents(hook); return R({getBoundingClientRect: () => rg.getBoundingClientRect()}); };
  out.text = text(); out.pic = R(inner);
  out.minPicFont = Math.min(...[...inner.querySelectorAll('.cell,.tok,.cl span,.tile,.st,.bigt,.tag,.note')].map(e =>
                      parseFloat(getComputedStyle(e).fontSize) * s), 999);
  return out;
}
"""


# ------------------------------------------------------------------ pictures
# Box looks are the post kit's own (ui.BOX), so a cell in a thumbnail is the same cell as in the post and the video.
LOOK = dict(U.BOX, red="background: linear-gradient(180deg, #3A1F1F 0%, #1F1012 100%); border: 2px solid #E58B8B; color: #F4A3A3; "
            "box-shadow: inset 0 1px 0 rgba(255,255,255,0.08), 0 0 0 4px rgba(244,163,163,0.10), 0 8px 18px rgba(0,0,0,0.35)")
def look(name, cell=None):
    css = LOOK[name]
    if cell:   # thicker border and rounder corners as the box grows, as the post kit's sizes do
        css = css.replace("border: 2px", f"border: {max(2, round(cell / 34))}px")
    return css
def _fs(p, k, d):
    return int(p.get(k, d))

def pic_array(p):
    vals = p["values"]; n = len(vals); cell = _fs(p, "cell", 128); gap = 18
    lk = {}
    for name in ("dim", "steel", "gold", "red"):
        for i in p.get(name, []):
            lk[i] = name
    width = n * cell + (n - 1) * gap
    out = ""
    if p.get("tag"):
        out += f'<div class="tag" style="font-size:{_fs(p, "tag_size", 54)}px;{NOLIG}">{yt.rich(str(p["tag"]))}</div>'
    arcs = p.get("arcs", [])
    if arcs:
        hmax = max(min(cell * 1.2, 50 + abs(b - a) * (cell + gap) * 0.36) for a, b in (x[:2] for x in arcs))
        paths = ""
        for a in arcs:
            i, j = a[:2]; col = RED if (a[2:] or ["gold"])[0] == "red" else GOLD
            x1, x2 = i * (cell + gap) + cell / 2, j * (cell + gap) + cell / 2
            hh = min(cell * 1.2, 50 + abs(j - i) * (cell + gap) * 0.36)
            y = hmax + 6
            paths += (f'<path d="M{x1} {y} C{x1} {y - hh * 1.3},{x2} {y - hh * 1.3},{x2} {y}" fill="none" stroke="{col}" stroke-width="8" '
                      f'stroke-linecap="round" style="filter:drop-shadow(0 0 12px rgba(244,207,110,.6))"/>')
        out += f'<svg width="{width}" height="{hmax + 10}" style="display:block;overflow:visible">{paths}</svg>'
    cells = "".join(f'<div class="cell" style="{look(lk.get(i, p.get("base", "plain")), cell)};width:{cell}px;height:{cell}px;border-radius:{round(cell * .17)}px;font-size:{round(cell * .48)}px;{NOLIG}">'
                    f'{escape(str(v))}</div>' for i, v in enumerate(vals))
    out += f'<div class="cells">{cells}</div>'
    if p.get("index"):   # the index under each box, as the videos show it
        out += '<div class="idx">' + "".join(f'<div style="width:{cell}px;font-size:{round(cell * .2)}px">{i}</div>' for i in range(n)) + "</div>"
    if p.get("ptr"):
        lab = {}
        for name, i in p["ptr"].items():
            lab.setdefault(i, []).append(name)
        out += '<div class="ptrs">' + "".join(
            f'<div class="ptr" style="width:{cell}px;font-size:{round(cell * .26)}px">{"▲<br>" + "<br>".join(map(escape, lab[i])) if i in lab else ""}</div>'
            for i in range(n)) + "</div>"
    if p.get("note"):
        out += f'<div class="note" style="font-size:{_fs(p, "note_size", 50)}px;{NOLIG}">{yt.rich(str(p["note"]))}</div>'
    return out

def pic_code(p):
    lines = p["lines"]; rows = p.get("rows") or list(range(1, len(lines) + 1))
    hl, bad = set(p.get("hl", [])), set(p.get("bad", []))
    cut = min((len(lines[r - 1]) - len(lines[r - 1].lstrip()) for r in rows if lines[r - 1].strip()), default=0)
    lines = [l[cut:] for l in lines]
    out, prev = "", None
    for r in rows:
        if prev is not None and r != prev + 1:
            out += '<div class="cl gap"><i></i><span>⋯</span></div>'
        cls = "bad" if r in bad else ("hl" if r in hl else "")
        out += f'<div class="cl {cls}"><i>{r if p.get("numbers", True) else ""}</i><span>{escape(lines[r - 1])}</span></div>'
        prev = r
    return f'<div class="code" style="font-size:{_fs(p, "size", 36)}px;{NOLIG}">{out}</div>'

def pic_versus(p):
    def side(d, tone, strike):
        d = d if isinstance(d, dict) else {"text": d}
        tone = d.get("tone", tone); strike = d.get("strike", strike)
        col = {"red": "#F4A3A3", "gold": "#FFE3A0", "steel": "#CBE6FB", "white": "#F5F6F8"}[tone]
        st = (f"text-decoration:line-through;text-decoration-thickness:.09em;text-decoration-color:{col}" if strike else "")
        glow = ""
        lab = f'<div class="lab" style="font-size:{_fs(p, "label_size", 30)}px">{escape(d["label"])}</div>' if d.get("label") else ""
        return (f'<div class="side">{lab}<div class="tok" style="font-size:{_fs(p, "size", 120)}px;color:{col};{st}{glow};{NOLIG}">'
                f'{escape(str(d["text"]))}</div></div>')
    vertical = p.get("vertical", False)
    arrow = f'<div class="arrow" style="font-size:{_fs(p, "size", 120) * .8:.0f}px">{escape(p.get("arrow", "↓" if vertical else "→"))}</div>'
    return (f'<div class="vs" style="flex-direction:{"column" if vertical else "row"}">'
            f'{side(p["wrong"], "red", True)}{arrow}{side(p["right"], "gold", False)}</div>')

def pic_big(p):
    col = {"gold": "#FFE3A0", "steel": "#CBE6FB", "red": "#F4A3A3"}.get(p.get("style"), "#F5F6F8")
    fam = "'Geist Mono',monospace;font-weight:600" if p.get("mono", True) else "Sora;font-weight:800;letter-spacing:-.03em"
    glow = ""
    sub = (f'<div class="lab" style="font-size:{_fs(p, "sub_size", 34)}px;margin-top:22px">{escape(p["sub"])}</div>' if p.get("sub") else "")
    return f'<div class="bigt{" gt" if p.get("style") == "gold" else ""}" style="text-align:{p.get("align", "center")};font-family:{fam};font-size:{_fs(p, "size", 130)}px;color:{col}{glow};{NOLIG}">{escape(p["text"])}</div>{sub}'

def pic_tiles(p):
    gold = set(p.get("gold", [])); cols = p.get("cols", 4)
    t = "".join(f'<div class="tile" style="{look("gold" if i in gold else p.get("base", "plain"))};font-size:{_fs(p, "size", 40)}px">{escape(x)}</div>'
                for i, x in enumerate(p["items"]))
    return f'<div class="tiles" style="grid-template-columns:repeat({cols},auto)">{t}</div>'

def pic_steps(p):
    gold, red = set(p.get("gold", [])), set(p.get("red", [])); fs = _fs(p, "size", 50)
    t = "".join(f'<div class="st{" gold" if i in gold else (" red" if i in red else "")}" style="font-size:{fs}px"><div class="n" style="width:{fs * 1.5:.0f}px;height:{fs * 1.5:.0f}px;'
                f'font-size:{fs * .8:.0f}px">{i + 1}</div>{escape(x)}</div>' for i, x in enumerate(p["items"]))
    return f'<div class="steps">{t}</div>'

PICS = {"array": pic_array, "code": pic_code, "versus": pic_versus, "big": pic_big, "tiles": pic_tiles, "steps": pic_steps}


# ------------------------------------------------------------------ page
def hook_html(text):
    """**gold** words, ~~red~~ words, \\n a line break."""
    s = escape(text).replace("\\n", "<br>").replace("\n", "<br>")
    s = re.sub(r"\*\*(.+?)\*\*", "\0\1\\1\0", s)
    s = re.sub(r"~~(.+?)~~", "\0\2\\1\0", s)
    out = ""
    for part in s.split("\0"):
        if part.startswith("\1"):
            out += f"<b>{part[1:]}</b>"
        elif part.startswith("\2"):
            out += f'<span class="r">{part[1:]}</span>'
        elif part:
            out += f'<span class="w">{part}</span>'
    return out

def page(th, fk, label):
    W, H = SIZE[fk]
    lay = th.get("layout") or ("split" if th["pic"]["kind"] in ("versus", "big", "steps") and fk == "long" else "stack")
    tb, pb = BOX[fk][lay]["text"], BOX[fk][lay]["pic"]
    align = "left" if lay == "split" else "center"
    logo = U.LOGO.replace('width="30" height="30"', f'width="{58 if fk == "long" else 84}" height="{58 if fk == "long" else 84}"')
    bpos = "left:44px;top:30px" if fk == "long" else "left:80px;top:90px"
    pill = (f'<div class="pill" style="font-size:{22 if fk == "long" else 32}px"><span class="d"></span>{escape(label)}</div>' if label else "")
    gx, gy = pb[0] + pb[2] / 2, pb[1] + pb[3] / 2; gr = max(pb[2], pb[3]) * 1.05
    body = (f'<div id="c" style="width:{W}px;height:{H}px"><div class="bg"></div><div class="dots"></div><div class="frame" style="--fw:{8 if fk == "long" else 12}px"></div>'
            f'<div class="glow" style="left:{gx - gr / 2:.0f}px;top:{gy - gr / 2:.0f}px;width:{gr:.0f}px;height:{gr:.0f}px"></div>'
            f'<div class="brand" style="{bpos}">{logo}{pill}</div>'
            f'<div class="box" id="tb" style="left:{tb[0]}px;top:{tb[1]}px;width:{tb[2]}px;height:{tb[3]}px;align-items:center;'
            f'justify-content:{"flex-start" if align == "left" else "center"};text-align:{align}"><div class="hook">{hook_html(th["text"])}</div></div>'
            f'<div class="box" id="pb" style="left:{pb[0]}px;top:{pb[1]}px;width:{pb[2]}px;height:{pb[3]}px;align-items:center;justify-content:center">'
            f'<div class="inner">{PICS[th["pic"]["kind"]](th["pic"])}</div></div></div>')
    return f"<!doctype html><html><head><meta charset='utf-8'><style>{K.FONT_CSS}{CSS}</style></head><body>{body}</body></html>"


# ------------------------------------------------------------------ checks
def corpus(spec, fmt):
    """Everything the video shows or says, after {{...}} are filled in: thumbnail facts must come from here."""
    part = spec[fmt]
    blob = json.dumps(part["scenes"], ensure_ascii=False) + " " + part.get("title", "")
    if fmt == "long":
        blob += " " + spec["youtube"]["title"]
    lines = {l.strip() for sc in part["scenes"] for l in sc.get("lines", [])}
    for sc in part["scenes"]:
        for pn in sc.get("panels", []) + [sc[k] for k in ("wrong", "right") if isinstance(sc.get(k), dict)]:
            lines |= {c.strip() for c in pn.get("code", [])}
    return blob, lines

def nums(s):
    return re.findall(r"\d+(?:[.,]\d+)*", s)

def words_of(text):
    return re.findall(r"[A-Za-z0-9][\w'’+\-\[\]()²]*", re.sub(r"\*\*|~~", "", text))

def check_spec(spec, fmt, th, i, errors, warns):
    where = f"thumbs {fmt}#{i + 1}"
    for k in ("text", "pic", "delivers"):
        if k not in th:
            errors.append(f"{where}: needs '{k}'"); return
    p = th["pic"]
    if p.get("kind") not in PICS:
        errors.append(f"{where}: pic kind {p.get('kind')!r} is not one of {', '.join(PICS)}"); return
    w = words_of(th["text"])
    if len(w) > MAX_WORDS:
        errors.append(f"{where}: {len(w)} words on the thumbnail; keep it to 2 to 4 (the title does the explaining)")
    elif len(w) >= WARN_WORDS:
        warns.append(f"{where}: {len(w)} words; 2 to 4 read faster at feed size")
    if yt.HYPE.search(th["text"]):
        errors.append(f"{where}: hype word {yt.HYPE.search(th['text']).group(0)!r} (same rule as the hooks)")
    blob, lines = corpus(spec, fmt)
    scene = next((s for s in spec[fmt]["scenes"] if s["id"] == th["delivers"]), None)
    if scene is None:
        errors.append(f"{where}: delivers {th['delivers']!r}, which is not a scene of this video")
    pic_text = json.dumps({k: v for k, v in p.items() if k not in ("kind", "gold", "steel", "red", "dim", "arcs", "hl", "bad", "rows",
                                                                    "cell", "size", "cols", "label_size", "tag_size", "note_size", "sub_size", "max_scale")},
                          ensure_ascii=False)
    have = set(nums(blob))
    for n in dict.fromkeys(nums(th["text"]) + nums(pic_text)):
        if n not in have:
            errors.append(f"{where}: {n} is on the thumbnail but nowhere in the video (every number must be one the video shows)")
    if p["kind"] == "code":
        for l in p["lines"]:
            if l.strip() and l.strip() not in lines:
                errors.append(f"{where}: code line {l.strip()!r} is not in the video's code")
        if len(p.get("rows") or p["lines"]) > 8:
            errors.append(f"{where}: {len(p.get('rows') or p['lines'])} code lines; show at most 8 (crop with 'rows')")
    if p["kind"] == "array" and len(p["values"]) > 9:
        errors.append(f"{where}: {len(p['values'])} cells; at most 9 stay readable")
    for k in ("gold", "steel", "red", "dim"):
        bad = [x for x in p.get(k, []) if p["kind"] == "array" and not 0 <= x < len(p["values"])]
        if bad:
            errors.append(f"{where}: {k} {bad} outside the array")
    if fmt == "long":
        tw = {x.lower() for x in words_of(spec["youtube"]["title"])}
        mine = [x.lower() for x in w if x.lower() not in STOP]
        if mine and all(x in tw for x in mine):
            warns.append(f"{where}: the text only repeats the title; say what the title doesn't")
    if scene is not None:
        sblob = json.dumps(scene, ensure_ascii=False).lower()
        key = [x.lower().strip("?!.,") for x in w if x.lower() not in STOP and len(x) > 2 and not x.isdigit()]
        if key and not any(k in sblob for k in key):
            warns.append(f"{where}: none of {key} is in scene {th['delivers']!r}; make sure that scene keeps the promise")
    if th["text"].strip().endswith("?") and scene is not None and "?" not in json.dumps(scene.get("say", "")):
        warns.append(f"{where}: the thumbnail asks a question that scene {th['delivers']!r} never asks aloud")

def edge_ok(img):
    """The outer ring must stand apart from YouTube's dark (#0F0F0F) and light (#FFFFFF) pages."""
    W, H = img.size; px = img.convert("RGB").load(); acc = [0, 0, 0]; n = 0
    for x in range(0, W, 4):
        for y in (2, 6, H - 3, H - 7):
            c = px[x, y]; acc = [a + b for a, b in zip(acc, c)]; n += 1
    for y in range(0, H, 4):
        for x in (2, 6, W - 3, W - 7):
            c = px[x, y]; acc = [a + b for a, b in zip(acc, c)]; n += 1
    m = [a / n for a in acc]
    d = lambda c: sum((a - b) ** 2 for a, b in zip(m, c)) ** .5
    return d((15, 15, 15)), d((255, 255, 255)), m

def overlap(a, b):
    return not (a[0] + a[2] <= b[0] or b[0] + b[2] <= a[0] or a[1] + a[3] <= b[1] or b[1] + b[3] <= a[1])


# ------------------------------------------------------------------ render
def targets(spec):
    """[(fmt, index, thumb)]: every long-video thumbnail, then one per Short."""
    th = spec.get("thumbs") or {}
    out = [("long", i, t) for i, t in enumerate(th.get("long", []))]
    shorts = [f for f in yt.formats(spec) if f != "long"]
    for i, t in enumerate(th.get("shorts", [])):
        if i < len(shorts):
            out.append((shorts[i], 0, t))
    return out, shorts

def render(folder, outdir):
    from playwright.sync_api import sync_playwright
    from PIL import Image
    spec, errors = yt.load(folder); warns = []
    name = f"{spec['number']:02d}-{spec['slug']}"
    th = spec.get("thumbs")
    if not th:
        return name, [f"no 'thumbs' block in script.json"], [], []
    todo, shorts = targets(spec)
    if not th.get("long"):
        errors.append("thumbs: the long video needs at least one thumbnail (up to 3 for Test & compare)")
    if len(th.get("long", [])) > 3:
        errors.append("thumbs: Test & compare takes at most 3 thumbnails")
    if len(th.get("shorts", [])) != len(shorts):
        errors.append(f"thumbs: {len(th.get('shorts', []))} Short thumbnails for {len(shorts)} Shorts")
    for fmt, i, t in todo:
        check_spec(spec, fmt, t, i, errors, warns)
    if errors:
        return name, errors, warns, []
    out = Path(outdir) / name / "thumbs"; out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.jpg"):
        old.unlink()
    made = []
    with sync_playwright() as pw:
        br = pw.chromium.launch(args=yt.E.CHROME_ARGS)
        for fmt, i, t in todo:
            fk = yt.kind(fmt); W, H = SIZE[fk]
            pg = br.new_page(viewport={"width": W, "height": H})
            pg.set_content(page(t, fk, t.get("label", th.get("label", "")))); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(200)
            hmax, hmin = HOOK[fk]
            m = pg.evaluate(FIT_JS, [hmax, hmin, t["pic"].get("max_scale", 1.6 if fk == "long" else 2.6)])
            where = f"{fmt}#{i + 1} ({t.get('name', '')})"
            if m["hookPx"] < hmin:
                errors.append(f"{where}: the text needs {m['hookPx']}px to fit; under {hmin}px it can't be read in the feed. Cut words")
            if m["minPicFont"] < (34 if fk == "long" else 56):
                warns.append(f"{where}: the picture's smallest text is {m['minPicFont']:.0f}px; crop it so the key part stays big")
            for nm, r in (("text", m["text"]), ("picture", m["pic"])):
                if r[0] < 24 or r[1] < 24 or r[0] + r[2] > W - 24 or r[1] + r[3] > H - 24:
                    errors.append(f"{where}: the {nm} runs off the edge")
                for z in SAFE[fk]:
                    if overlap(r, z):
                        errors.append(f"{where}: the {nm} sits under {'the time stamp' if fk == 'long' else 'the Shorts title band'}")
            if overlap(m["text"], m["pic"]):
                errors.append(f"{where}: the text and the picture overlap")
            png = pg.screenshot(type="png"); pg.close()
            img = Image.open(BytesIO(png)).convert("RGB")
            dd, dl, _ = edge_ok(img)
            if dd < 28 or dl < 120:
                errors.append(f"{where}: the edge blends into YouTube's {'dark' if dd < 28 else 'light'} page")
            tag = f"long-{i + 1}-{t.get('name', 'v')}" if fmt == "long" else f"{fmt}-{t.get('name', 'short')}"
            f = out / f"{name}-{tag}.jpg"
            img.save(f, "JPEG", quality=92, optimize=True, progressive=True)
            if f.stat().st_size > 2_000_000:
                errors.append(f"{where}: {f.stat().st_size // 1000} KB; YouTube takes up to 2 MB")
            made.append((fmt, i, t, f))
        br.close()
    preview(spec, made, out / "preview.png")
    return name, errors, warns, made


def preview(spec, made, path):
    """Each thumbnail as YouTube shows it: phone home feed (about 360 px wide), search and sidebar (168 px),
    on the dark and the light page, with the time stamp drawn over its corner."""
    from playwright.sync_api import sync_playwright
    import base64
    def uri(f):
        return "data:image/jpeg;base64," + base64.b64encode(Path(f).read_bytes()).decode()
    titles = {"long": spec["youtube"]["title"]}
    for f in yt.formats(spec):
        if f != "long":
            titles[f] = spec[f].get("title", "")
    rows = ""
    for mode, bg, fg, sub in (("dark", "#0F0F0F", "#F1F1F1", "#AAAAAA"), ("light", "#FFFFFF", "#0F0F0F", "#606060")):
        cards = ""
        for fmt, i, t, f in made:
            if fmt == "long":
                cards += (f'<div class="card"><div class="th" style="width:360px;height:202px"><img src="{uri(f)}"><span class="ts">0:00</span></div>'
                          f'<div class="tt" style="color:{fg}">{escape(titles["long"])}</div><div class="meta" style="color:{sub}">#{i + 1} {escape(t.get("name", ""))}'
                          f' · {"upload this" if i == 0 else "Test & compare"}</div>'
                          f'<div class="th" style="width:168px;height:94px;margin-top:14px"><img src="{uri(f)}"><span class="ts" style="font-size:10px">0:00</span></div></div>')
            else:
                cards += (f'<div class="card" style="width:180px"><div class="th" style="width:180px;height:320px;border-radius:10px"><img src="{uri(f)}">'
                          f'<div class="stt">{escape(titles.get(fmt, ""))}</div></div><div class="meta" style="color:{sub}">Short · {escape(fmt)}</div></div>')
        rows += f'<div class="row" style="background:{bg}"><div class="mode" style="color:{sub}">{mode}</div>{cards}</div>'
    html = ("<!doctype html><html><head><meta charset='utf-8'><style>" + K.FONT_CSS +
            "body{margin:0;font-family:Manrope,sans-serif}.row{display:flex;gap:26px;padding:24px 28px;align-items:flex-start;flex-wrap:nowrap}"
            ".mode{writing-mode:vertical-rl;transform:rotate(180deg);font-size:13px;letter-spacing:3px;text-transform:uppercase}"
            ".card{width:360px;flex:none}.th{position:relative;border-radius:12px;overflow:hidden}.th img{width:100%;height:100%;display:block}"
            ".ts{position:absolute;right:6px;bottom:6px;background:rgba(0,0,0,.8);color:#fff;font-size:12px;font-weight:600;padding:1px 5px;border-radius:4px}"
            ".stt{position:absolute;left:8px;right:8px;bottom:10px;color:#fff;font-weight:700;font-size:14px;line-height:1.25;text-shadow:0 1px 4px rgba(0,0,0,.9)}"
            ".tt{font-weight:600;font-size:15px;line-height:1.35;margin-top:10px}.meta{font-size:12px;margin-top:4px}"
            "</style></head><body>" + rows + "</body></html>")
    with sync_playwright() as pw:
        br = pw.chromium.launch(args=yt.E.CHROME_ARGS); pg = br.new_page(viewport={"width": 400, "height": 400})
        pg.set_content(html); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(200)
        wd = pg.evaluate("Math.max(...[...document.querySelectorAll('.row')].map(r => r.scrollWidth))")
        pg.set_viewport_size({"width": int(wd), "height": 400})
        pg.screenshot(path=str(path), full_page=True); br.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("folders", nargs="+")
    ap.add_argument("--out", default=str(Path(__file__).resolve().parents[1] / "build"))
    a = ap.parse_args()
    failed = False
    for folder in a.folders:
        name, errors, warns, made = render(folder, a.out)
        for w in warns:
            print(f"  warn {w}")
        if errors:
            failed = True; print(f"{name}: THUMBNAILS FAILED"); [print("  ", e) for e in errors]
        else:
            print(f"{name}: thumbnails OK -> " + ", ".join(f.name for *_, f in made))
    sys.exit(1 if failed else 0)

if __name__ == "__main__":
    main()
