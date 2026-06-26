from pathlib import Path
import shutil
from docx import Document
from docx.shared import Pt
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

DOCS = Path(__file__).resolve().parent
SRC = DOCS / '区块链众筹系统项目报告.docx'
DST = DOCS / '区块链众筹系统项目报告_第三版_静态目录.docx'

TOC_ITEMS = [
    '一、项目概述',
    '二、需求分析',
    '三、系统架构与技术栈',
    '四、智能合约设计',
    '五、业务流程与资金流向',
    '六、权限控制与资金安全',
    '七、前端功能实现',
    '八、功能演示设计',
    '九、测试与验证',
    '十、总结',
]

shutil.copyfile(SRC, DST)
doc = Document(DST)

def has_page_break(paragraph):
    for br in paragraph._p.xpath('.//w:br'):
        if br.get(qn('w:type')) == 'page':
            return True
    return False

def make_text_paragraph(text='', size=11, bold=False):
    p = OxmlElement('w:p')
    r = OxmlElement('w:r')
    rPr = OxmlElement('w:rPr')
    rFonts = OxmlElement('w:rFonts')
    rFonts.set(qn('w:ascii'), 'Microsoft YaHei')
    rFonts.set(qn('w:hAnsi'), 'Microsoft YaHei')
    rFonts.set(qn('w:eastAsia'), '微软雅黑')
    rPr.append(rFonts)
    sz = OxmlElement('w:sz')
    sz.set(qn('w:val'), str(size * 2))
    rPr.append(sz)
    if bold:
        rPr.append(OxmlElement('w:b'))
    r.append(rPr)
    if text:
        t = OxmlElement('w:t')
        t.text = text
        r.append(t)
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

insert_after = None
for para in doc.paragraphs:
    if has_page_break(para):
        insert_after = para._p
        break

if insert_after is None:
    insert_after = doc.paragraphs[3]._p if len(doc.paragraphs) > 3 else doc.paragraphs[-1]._p

# Insert reverse order after cover page break.
insert_after.addnext(make_page_break_paragraph())
for item in reversed(TOC_ITEMS):
    insert_after.addnext(make_text_paragraph(item, size=12, bold=False))
insert_after.addnext(make_text_paragraph('', size=8))
insert_after.addnext(make_text_paragraph('目录', size=18, bold=True))

doc.save(DST)
print(DST)
