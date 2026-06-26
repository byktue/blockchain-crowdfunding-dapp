from pathlib import Path
import shutil
from docx import Document
from docx.shared import Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

DOCS = Path(__file__).resolve().parent
SRC = DOCS / '区块链众筹系统项目报告.docx'
DST = DOCS / '区块链众筹系统项目报告_第二版_含目录.docx'

shutil.copyfile(SRC, DST)
doc = Document(DST)


def has_page_break(paragraph):
    for br in paragraph._p.xpath('.//w:br'):
        if br.get(qn('w:type')) == 'page':
            return True
    return False


def make_paragraph(text='', style=None, align=None, font_size=11, bold=False):
    p = OxmlElement('w:p')
    if style:
        pPr = OxmlElement('w:pPr')
        pStyle = OxmlElement('w:pStyle')
        pStyle.set(qn('w:val'), style)
        pPr.append(pStyle)
        p.append(pPr)
    if text:
        r = OxmlElement('w:r')
        rPr = OxmlElement('w:rPr')
        rFonts = OxmlElement('w:rFonts')
        rFonts.set(qn('w:ascii'), 'Microsoft YaHei')
        rFonts.set(qn('w:hAnsi'), 'Microsoft YaHei')
        rFonts.set(qn('w:eastAsia'), '微软雅黑')
        rPr.append(rFonts)
        sz = OxmlElement('w:sz')
        sz.set(qn('w:val'), str(font_size * 2))
        rPr.append(sz)
        if bold:
            rPr.append(OxmlElement('w:b'))
        r.append(rPr)
        t = OxmlElement('w:t')
        t.text = text
        r.append(t)
        p.append(r)
    return p


def make_toc_field_paragraph():
    p = OxmlElement('w:p')
    # begin field
    r = OxmlElement('w:r')
    fldChar = OxmlElement('w:fldChar')
    fldChar.set(qn('w:fldCharType'), 'begin')
    r.append(fldChar)
    p.append(r)
    # instruction
    r = OxmlElement('w:r')
    instr = OxmlElement('w:instrText')
    instr.set(qn('xml:space'), 'preserve')
    instr.text = 'TOC \\o "1-2" \\h \\z \\u'
    r.append(instr)
    p.append(r)
    # separator
    r = OxmlElement('w:r')
    fldChar = OxmlElement('w:fldChar')
    fldChar.set(qn('w:fldCharType'), 'separate')
    r.append(fldChar)
    p.append(r)
    # placeholder text
    r = OxmlElement('w:r')
    t = OxmlElement('w:t')
    t.text = '右键目录选择“更新域”即可生成页码目录。'
    r.append(t)
    p.append(r)
    # end
    r = OxmlElement('w:r')
    fldChar = OxmlElement('w:fldChar')
    fldChar.set(qn('w:fldCharType'), 'end')
    r.append(fldChar)
    p.append(r)
    return p


def make_page_break_paragraph():
    p = OxmlElement('w:p')
    r = OxmlElement('w:r')
    br = OxmlElement('w:br')
    br.set(qn('w:type'), 'page')
    r.append(br)
    p.append(r)
    return p

# Find the first page break, which separates cover from body.
insert_after = None
for para in doc.paragraphs:
    if has_page_break(para):
        insert_after = para._p
        break

if insert_after is None:
    # fallback: insert after title area, before first heading
    insert_after = doc.paragraphs[3]._p if len(doc.paragraphs) > 3 else doc.paragraphs[-1]._p

# Insert in reverse order using addnext so final order is title, blank, toc, page break.
insert_after.addnext(make_page_break_paragraph())
insert_after.addnext(make_toc_field_paragraph())
insert_after.addnext(make_paragraph(''))
insert_after.addnext(make_paragraph('目录', font_size=16, bold=True))

# Mark document fields dirty so Word prompts/updates fields.
settings = doc.settings._element
update_fields = settings.find(qn('w:updateFields'))
if update_fields is None:
    update_fields = OxmlElement('w:updateFields')
    settings.append(update_fields)
update_fields.set(qn('w:val'), 'true')

doc.save(DST)
print(DST)
