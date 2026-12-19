"""Small helper layer over python-pptx. Coordinates are in px on a 1920x1080 canvas."""
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE, MSO_CONNECTOR
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from lxml import etree

NAVY = '1F2864'; BLUE = '3D5AFE'; LIGHT = 'FBFCFF'; CARD = 'E4E8F6'
DCARD = '2B3677'; MUTED = '4A5278'; SOFT = 'AEBBFF'; WHITE = 'FFFFFF'
ORANGE_D = 'FF6B3D'   # on dark backgrounds
ORANGE_L = 'E5491B'   # on light backgrounds
SANS = 'Noto Sans JP'; SERIF = 'Noto Serif JP'

PX = 13.333333 / 1920


def px(v):
    return Inches(v * PX)


def rgb(h):
    return RGBColor.from_string(h.lstrip('#'))


def new_deck():
    prs = Presentation()
    prs.slide_width = Inches(13.333333)
    prs.slide_height = Inches(7.5)
    return prs


def add_slide(prs, bg):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    s.background.fill.solid()
    s.background.fill.fore_color.rgb = rgb(bg)
    return s


def _run(p, text, size, color, font, bold):
    r = p.add_run()
    r.text = text
    f = r.font
    f.size = Pt(size * 0.5)
    f.bold = bold
    f.color.rgb = rgb(color)
    f.name = font
    rPr = r._r.get_or_add_rPr()
    for tag in ('a:ea', 'a:cs'):
        e = etree.SubElement(rPr, qn(tag))
        e.set('typeface', font)


def text(slide, x, y, w, h, content, size=48, color=NAVY, font=SANS, bold=True,
         align='l', anchor='t', spacing=1.25):
    """content: str (use \n for line breaks) or list of lines, each a str or a list of
    (text, {overrides}) runs."""
    tb = slide.shapes.add_textbox(px(x), px(y), px(w), px(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = {'t': MSO_ANCHOR.TOP, 'm': MSO_ANCHOR.MIDDLE, 'b': MSO_ANCHOR.BOTTOM}[anchor]
    lines = content.split('\n') if isinstance(content, str) else content
    for i, line in enumerate(lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = {'l': PP_ALIGN.LEFT, 'c': PP_ALIGN.CENTER, 'r': PP_ALIGN.RIGHT}[align]
        p.line_spacing = spacing
        runs = [(line, {})] if isinstance(line, str) else line
        for t, o in runs:
            _run(p, t, o.get('size', size), o.get('color', color), o.get('font', font), o.get('bold', bold))
    return tb


def shape(slide, kind, x, y, w, h, fill=None, line=None, line_w=0, radius=None, rot=0):
    sh = slide.shapes.add_shape(kind, px(x), px(y), px(w), px(h))
    if fill:
        sh.fill.solid()
        sh.fill.fore_color.rgb = rgb(fill)
    else:
        sh.fill.background()
    if line:
        sh.line.color.rgb = rgb(line)
        sh.line.width = Pt(line_w * 0.5)
    else:
        sh.line.fill.background()
    sh.shadow.inherit = False
    st = sh._element.find(qn('p:style'))
    if st is not None:
        er = st.find(qn('a:effectRef'))
        if er is not None:
            er.set('idx', '0')
    if radius is not None and kind == MSO_SHAPE.ROUNDED_RECTANGLE:
        sh.adjustments[0] = min(0.5, radius / min(w, h))
    if rot:
        sh.rotation = rot
    sh.text_frame.text = ''
    return sh


def rrect(slide, x, y, w, h, fill=None, line=None, line_w=0, radius=24):
    return shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, y, w, h, fill, line, line_w, radius)


def rect(slide, x, y, w, h, fill):
    return shape(slide, MSO_SHAPE.RECTANGLE, x, y, w, h, fill)


def ellipse(slide, x, y, w, h, fill=None, line=None, line_w=0):
    return shape(slide, MSO_SHAPE.OVAL, x, y, w, h, fill, line, line_w)


def arrow_right(slide, x, y, w, h, fill):
    return shape(slide, MSO_SHAPE.RIGHT_ARROW, x, y, w, h, fill)


def person(slide, x, y, size, fill=None, line=None, line_w=0):
    """Simple person icon: head circle + shoulders. size = icon width."""
    head = size * 0.46
    ellipse(slide, x + (size - head) / 2, y, head, head, fill, line, line_w)
    sh = shape(slide, MSO_SHAPE.ROUND_2_SAME_RECTANGLE, x, y + head + size * 0.08, size, size * 0.42, fill, line, line_w)
    sh.adjustments[0] = 0.5
    return sh


def save(prs, path):
    prs.save(path)
