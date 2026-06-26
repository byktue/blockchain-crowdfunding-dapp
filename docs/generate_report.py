from pathlib import Path
from zipfile import ZipFile
import io
import textwrap
from PIL import Image, ImageDraw, ImageFont
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / 'docs'
ASSETS = DOCS / 'report_assets'
ASSETS.mkdir(exist_ok=True)
OUT = DOCS / '区块链众筹系统项目报告.docx'
PPT = DOCS / '基于区块链的众筹系统.pptx'

FONT_CANDIDATES = [
    'C:/Windows/Fonts/msyh.ttc',
    'C:/Windows/Fonts/simhei.ttf',
    'C:/Windows/Fonts/simsun.ttc',
]
FONT_PATH = next((p for p in FONT_CANDIDATES if Path(p).exists()), None)

def img_font(size):
    if FONT_PATH:
        return ImageFont.truetype(FONT_PATH, size=size, index=0)
    return ImageFont.load_default()

F_TITLE = img_font(36)
F_H = img_font(28)
F = img_font(22)
F_SMALL = img_font(18)
BLUE = (40, 104, 190)
DARK = (31, 41, 55)
GRAY = (107, 114, 128)
LIGHT = (239, 246, 255)
GREEN = (36, 133, 73)
RED = (190, 48, 48)
BORDER = (186, 204, 230)


def rounded_box(draw, xy, text, fill=(255,255,255), outline=BORDER, text_fill=DARK):
    x1, y1, x2, y2 = xy
    draw.rounded_rectangle(xy, radius=18, fill=fill, outline=outline, width=3)
    lines = []
    for part in text.split('\n'):
        lines.extend(textwrap.wrap(part, width=14, break_long_words=False) or [''])
    total_h = len(lines) * (F.size + 4) - 4
    y = y1 + max(8, (y2-y1-total_h)//2)
    for line in lines:
        tw = draw.textlength(line, font=F)
        draw.text((x1+(x2-x1-tw)/2, y), line, font=F, fill=text_fill)
        y += F.size + 4


def arrow(draw, p1, p2, fill=BLUE, width=4):
    import math
    x1, y1 = p1; x2, y2 = p2
    draw.line((x1, y1, x2, y2), fill=fill, width=width)
    ang = math.atan2(y2-y1, x2-x1)
    L = 14
    pts = [
        (x2, y2),
        (x2+L*math.cos(ang+math.pi*0.82), y2+L*math.sin(ang+math.pi*0.82)),
        (x2+L*math.cos(ang-math.pi*0.82), y2+L*math.sin(ang-math.pi*0.82)),
    ]
    draw.polygon(pts, fill=fill)


def make_architecture(path):
    img = Image.new('RGB', (1500, 760), 'white')
    d = ImageDraw.Draw(img)
    d.text((60, 40), '系统架构图', font=F_TITLE, fill=DARK)
    labels = [
        '用户\n浏览器操作',
        'MetaMask\n账户与签名',
        'Vue 前端\n页面与交互',
        'ethers.js\n合约调用',
        'Hardhat\n本地链',
        'Crowdfunding\n智能合约',
    ]
    xs = [90, 320, 570, 820, 1060, 1260]
    w = 190; h = 145; y = 255
    for i, lab in enumerate(labels):
        rounded_box(d, (xs[i], y, xs[i]+w, y+h), lab, fill=LIGHT if i % 2 == 0 else (245, 250, 255))
        if i < len(labels)-1:
            arrow(d, (xs[i]+w+8, y+h//2), (xs[i+1]-14, y+h//2))
    d.text((85, 560), '前端通过 MetaMask 和 ethers.js 发起交易，链上合约负责保存状态并管理资金。', font=F, fill=GRAY)
    img.save(path)


def make_business_flow(path):
    img = Image.new('RGB', (1500, 920), 'white')
    d = ImageDraw.Draw(img)
    d.text((60, 40), '众筹业务流程图', font=F_TITLE, fill=DARK)
    rounded_box(d, (590, 120, 910, 205), '创建项目\n名称 / 描述 / 目标 / 截止', fill=LIGHT)
    arrow(d, (750, 205), (750, 260))
    rounded_box(d, (590, 260, 910, 345), '捐赠资金\nETH 进入合约账户', fill=LIGHT)
    arrow(d, (750, 345), (750, 400))
    rounded_box(d, (590, 400, 910, 485), '项目结束\n到期结算或提前结束', fill=LIGHT)
    arrow(d, (750, 485), (750, 545))
    rounded_box(d, (575, 545, 925, 635), '合约自动判断\nraised ≥ goal ?', fill=(255,250,235), outline=(245,180,80))
    arrow(d, (575, 590), (375, 700), fill=GREEN)
    arrow(d, (925, 590), (1125, 700), fill=RED)
    rounded_box(d, (170, 700, 520, 795), '达标成功\n发起人提款', fill=(235,250,240), outline=(120,200,150), text_fill=GREEN)
    rounded_box(d, (980, 700, 1330, 795), '未达标失败\n捐赠者取回捐款', fill=(255,242,242), outline=(230,150,150), text_fill=RED)
    d.text((360, 660), '是', font=F_H, fill=GREEN)
    d.text((1100, 660), '否', font=F_H, fill=RED)
    d.text((100, 850), '结算结果由合约根据金额自动判断，用户不能任意决定资金流向。', font=F, fill=GRAY)
    img.save(path)


def make_donation_flow(path):
    img = Image.new('RGB', (1500, 950), 'white')
    d = ImageDraw.Draw(img)
    d.text((60, 40), '捐款数据流图', font=F_TITLE, fill=DARK)
    steps = ['用户输入捐款金额', 'MetaMask 确认交易', '调用 donate(projectId)', 'ETH 转入合约账户', 'raised 累加', 'donations 记录捐赠金额', 'donorList 记录捐赠者地址', '前端刷新项目详情']
    x=460; y=110; w=580; h=70; gap=28
    for i, s in enumerate(steps):
        rounded_box(d, (x, y+i*(h+gap), x+w, y+i*(h+gap)+h), s, fill=LIGHT)
        if i < len(steps)-1:
            arrow(d, (x+w//2, y+i*(h+gap)+h+4), (x+w//2, y+(i+1)*(h+gap)-8))
    d.text((85, 860), '捐款是 payable 交易；合约同步更新总筹款额、捐赠者累计金额与捐赠者列表。', font=F, fill=GRAY)
    img.save(path)


def make_permission_matrix(path):
    img = Image.new('RGB', (1500, 820), 'white')
    d = ImageDraw.Draw(img)
    d.text((60, 40), '权限控制矩阵', font=F_TITLE, fill=DARK)
    headers = ['操作', '可执行账户', '说明']
    rows = [
        ('创建项目', '任意账户', '创建新的众筹项目'),
        ('捐款', '任意账户', '项目进行中可捐款'),
        ('截止后结算', '任意账户', '到期后触发合约判断'),
        ('提前结束众筹', '项目发起人', '进行中提前结束'),
        ('提取全部筹款', '项目发起人', '项目成功且未开放退款'),
        ('开放退款', '项目发起人', '成功后放弃筹款'),
        ('取回捐款', '捐赠者本人', '失败或退款开放后领取'),
    ]
    x0, y0 = 90, 130
    colw = [330, 330, 620]
    rowh = 70
    x = x0
    for i,hdr in enumerate(headers):
        d.rounded_rectangle((x,y0,x+colw[i],y0+rowh), radius=8, fill=BLUE, outline=BLUE)
        d.text((x+20,y0+20), hdr, font=F, fill='white')
        x += colw[i]
    for r,row in enumerate(rows):
        y = y0 + rowh*(r+1)
        x = x0
        fill = (248,251,255) if r%2==0 else 'white'
        for i,cell in enumerate(row):
            d.rectangle((x,y,x+colw[i],y+rowh), fill=fill, outline=BORDER)
            d.text((x+20,y+20), cell, font=F_SMALL if i==2 else F, fill=DARK)
            x += colw[i]
    d.text((90, 720), '合约通过 msg.sender 判断调用者身份，保证发起人与捐赠者的权限隔离。', font=F, fill=GRAY)
    img.save(path)


def extract_ppt_cover(path):
    if not PPT.exists():
        return None
    outdir = DOCS / '_ppt_media_extract'
    outdir.mkdir(exist_ok=True)
    candidate = outdir / 'image1.png'
    if candidate.exists():
        return candidate
    try:
        with ZipFile(PPT) as z:
            for name in z.namelist():
                if name == 'ppt/media/image1.png':
                    candidate.write_bytes(z.read(name))
                    return candidate
    except Exception:
        return None
    return None


def set_cell_shading(cell, fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:fill'), fill)
    tcPr.append(shd)


def set_cell_text(cell, text, bold=False):
    cell.text = ''
    p = cell.paragraphs[0]
    run = p.add_run(text)
    run.bold = bold
    run.font.name = '微软雅黑'
    run._element.rPr.rFonts.set(qn('w:eastAsia'), '微软雅黑')
    run.font.size = Pt(10.5)
    cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER


def add_table(doc, headers, rows):
    table = doc.add_table(rows=1, cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.style = 'Table Grid'
    for i,h in enumerate(headers):
        set_cell_text(table.rows[0].cells[i], h, True)
        set_cell_shading(table.rows[0].cells[i], 'D9EAF7')
    for row in rows:
        cells = table.add_row().cells
        for i,val in enumerate(row):
            set_cell_text(cells[i], str(val))
    doc.add_paragraph()


def add_heading(doc, text, level):
    p = doc.add_heading(text, level=level)
    for r in p.runs:
        r.font.name = '微软雅黑'
        r._element.rPr.rFonts.set(qn('w:eastAsia'), '微软雅黑')


def add_para(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.first_line_indent = Pt(21)
    p.paragraph_format.line_spacing = 1.25
    r = p.add_run(text)
    r.font.name = '微软雅黑'
    r._element.rPr.rFonts.set(qn('w:eastAsia'), '微软雅黑')
    r.font.size = Pt(10.5)


def add_bullets(doc, items):
    for item in items:
        p = doc.add_paragraph(style='List Bullet')
        r = p.add_run(item)
        r.font.name = '微软雅黑'
        r._element.rPr.rFonts.set(qn('w:eastAsia'), '微软雅黑')
        r.font.size = Pt(10.5)


def add_caption(doc, text):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(text)
    r.font.name = '微软雅黑'
    r._element.rPr.rFonts.set(qn('w:eastAsia'), '微软雅黑')
    r.font.size = Pt(9)
    r.font.color.rgb = RGBColor(90,90,90)


def build_doc():
    arch = ASSETS / 'fig_system_architecture.png'
    biz = ASSETS / 'fig_business_flow.png'
    don = ASSETS / 'fig_donation_flow.png'
    perm = ASSETS / 'fig_permission_matrix.png'
    make_architecture(arch)
    make_business_flow(biz)
    make_donation_flow(don)
    make_permission_matrix(perm)

    if OUT.exists():
        OUT.unlink()
    doc = Document()
    sec = doc.sections[0]
    sec.top_margin = Inches(0.8)
    sec.bottom_margin = Inches(0.8)
    sec.left_margin = Inches(0.9)
    sec.right_margin = Inches(0.9)

    doc.styles['Normal'].font.name = '微软雅黑'
    doc.styles['Normal']._element.rPr.rFonts.set(qn('w:eastAsia'), '微软雅黑')
    doc.styles['Normal'].font.size = Pt(10.5)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run('基于区块链的众筹系统\n')
    r.bold = True; r.font.size = Pt(22); r.font.name = '微软雅黑'; r._element.rPr.rFonts.set(qn('w:eastAsia'), '微软雅黑')
    r = p.add_run('课程期末大作业项目报告')
    r.font.size = Pt(16); r.font.name = '微软雅黑'; r._element.rPr.rFonts.set(qn('w:eastAsia'), '微软雅黑')

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run('Solidity · Hardhat · Vue 3 · ethers.js · MetaMask')
    r.font.size = Pt(11); r.font.name = '微软雅黑'; r._element.rPr.rFonts.set(qn('w:eastAsia'), '微软雅黑')

    cover = extract_ppt_cover(ASSETS)
    if cover and cover.exists():
        doc.add_picture(str(cover), width=Inches(5.8))
        add_caption(doc, '图 0  项目 PPT 视觉素材')

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run('汇报人：10235501403  杨金辉')
    r.font.size = Pt(11); r.font.name = '微软雅黑'; r._element.rPr.rFonts.set(qn('w:eastAsia'), '微软雅黑')
    doc.add_page_break()

    add_heading(doc, '一、项目概述', 1)
    add_para(doc, '本项目实现了一个基于以太坊智能合约的众筹 DApp。用户可以通过前端页面创建众筹项目，捐赠者可以使用 MetaMask 钱包向项目捐款，所有项目状态和资金流转均由链上的 Crowdfunding 智能合约管理。系统覆盖了课程题目要求中的项目创建、资金捐赠、项目展示、截止后结算、达标提款和未达标退款等核心功能。')
    add_para(doc, '项目运行在 Hardhat 本地测试链上，使用测试 ETH 完成功能演示，不涉及真实资产。前端采用 Vue 3 和 Vite 构建，链交互由 ethers.js 完成，部署脚本会将合约 ABI 与部署地址自动同步到前端。')

    add_heading(doc, '二、需求分析', 1)
    add_para(doc, '系统需要支持众筹项目从创建到结束的完整生命周期。项目发起人提交项目名称、描述、目标金额和截止时间；捐赠者选择进行中的项目并捐赠 ETH；系统展示项目状态、目标金额、已筹金额、剩余时间和捐赠者列表；项目结束后根据是否达标决定资金流向。')
    add_table(doc, ['功能要求', '实现说明'], [
        ['项目创建', '填写名称、描述、目标金额和持续时间，合约分配唯一 ID。'],
        ['资金捐赠', '捐赠者调用 donate，ETH 进入合约账户，合约记录地址和金额。'],
        ['信息展示', '前端展示项目列表、项目详情、进度、剩余时间和捐赠者列表。'],
        ['截止后结算', '到期后任意用户可调用 finalize，合约自动判断是否达标。'],
        ['达标提款', '项目成功后，发起人可调用 withdrawFunds 提取筹款。'],
        ['未达标退款', '项目失败后，捐赠者可调用 refund 取回自己的捐款。'],
    ])

    add_heading(doc, '三、系统架构与技术栈', 1)
    add_para(doc, '系统采用前端 DApp 与链上智能合约分离的结构。用户在浏览器中操作 Vue 前端页面，MetaMask 提供账户连接和交易签名能力，ethers.js 负责与 Hardhat 本地链交互，最终调用 Crowdfunding 智能合约完成状态修改和资金转移。')
    doc.add_picture(str(arch), width=Inches(6.4)); add_caption(doc, '图 1  系统整体架构图')
    add_table(doc, ['层级', '技术', '作用'], [
        ['前端', 'Vue 3 + Vite', '提供项目列表、创建项目、详情页和操作按钮。'],
        ['钱包', 'MetaMask', '管理账户、连接网络、签名并确认交易。'],
        ['链交互', 'ethers.js v6', '读取合约数据并调用合约函数。'],
        ['本地链', 'Hardhat Local', '提供本地以太坊测试环境，chainId 为 31337。'],
        ['智能合约', 'Solidity', '保存项目状态、记录捐赠并控制资金流向。'],
    ])

    add_heading(doc, '四、智能合约设计', 1)
    add_para(doc, '智能合约负责保存项目数据和执行资金规则。合约使用 Project 结构体记录项目 ID、发起人、名称、描述、目标金额、截止时间、已筹金额以及结算状态。合约使用 donations 映射记录每个项目中每个捐赠者的累计捐款金额，并使用 donorList 数组辅助前端展示捐赠者列表。')
    add_table(doc, ['字段/结构', '含义'], [
        ['id', '项目唯一编号，由 projectCount 自增生成。'],
        ['creator', '项目发起人地址，成功后可以接收筹款。'],
        ['goal / raised', '目标金额与已筹金额，单位为 wei，前端转换为 ETH 展示。'],
        ['deadline', '截止时间戳，用 block.timestamp 判断是否到期。'],
        ['finalized / successful', '记录项目是否已结算以及是否达标。'],
        ['donations[projectId][donor]', '记录某个捐赠者在某个项目中的累计捐款。'],
        ['donorList[projectId]', '保存捐赠者地址列表，供前端展示。'],
    ])
    doc.add_picture(str(don), width=Inches(6.2)); add_caption(doc, '图 2  捐款数据流图')

    add_heading(doc, '五、业务流程与资金流向', 1)
    add_para(doc, '项目创建后进入进行中状态，捐赠者可以向项目捐款。项目到达截止时间后，需要有人调用结算函数，合约根据已筹金额是否达到目标金额自动判断项目成功或失败。智能合约不会自动定时执行，因此“截止时间已到”仍需要通过一笔交易写入链上状态。')
    doc.add_picture(str(biz), width=Inches(6.2)); add_caption(doc, '图 3  众筹业务与资金流向图')
    add_para(doc, '如果项目达标，发起人可以提取合约中的全部筹款；如果项目未达标，合约开放退款，捐赠者可分别取回自己的捐款。本项目采用 Pull Payment 模式，由捐赠者自己领取退款，而不是合约一次性向所有捐赠者批量转账，从而避免捐赠者过多导致 gas 超限的问题。')

    add_heading(doc, '六、权限控制与资金安全', 1)
    add_para(doc, '合约对关键操作进行了权限限制。提款只能由项目发起人执行，退款只能由实际捐赠者对自己的捐款执行，提前结束和开放退款等扩展操作也限制为项目发起人。合约使用 msg.sender 判断当前调用者身份，并在转账前先更新状态，降低重复提款、重复退款和重入攻击风险。')
    doc.add_picture(str(perm), width=Inches(6.2)); add_caption(doc, '图 4  权限控制矩阵')
    add_bullets(doc, [
        '提款前检查项目已结算、项目成功、调用者为发起人且尚未提款。',
        '退款前检查项目已结算且退款条件开放，并根据 donations 只退回当前调用者的金额。',
        '退款时先将 donations[id][msg.sender] 清零，再执行 ETH 转账。',
        '关键转账函数使用 OpenZeppelin ReentrancyGuard 防止重入。',
    ])

    add_heading(doc, '七、前端功能实现', 1)
    add_para(doc, '前端由项目列表页、创建项目页和项目详情页组成。项目列表页展示所有众筹项目，并通过状态标签区分进行中、待结算、成功、失败等状态；创建项目页负责提交名称、描述、目标金额和持续时间；项目详情页展示项目进度、剩余时间、发起人地址、捐赠者列表以及相应的操作按钮。')
    add_table(doc, ['页面/组件', '功能'], [
        ['WalletButton', '连接 MetaMask 钱包，显示当前账户地址。'],
        ['ProjectListView', '读取并展示所有项目摘要，支持进行中/已结束筛选。'],
        ['CreateProjectView', '提交项目名称、描述、目标金额和持续时间。'],
        ['ProjectDetailView', '展示项目详情、进度、我的捐款和捐赠者列表。'],
        ['DonateForm', '输入 ETH 金额并调用 donate 捐款。'],
        ['ActionPanel', '根据项目状态显示提前结束、结算、提款、开放退款、取回捐款按钮。'],
        ['DonorList', '展示捐赠者地址和累计捐款金额。'],
    ])

    add_heading(doc, '八、功能演示设计', 1)
    add_para(doc, '演示使用 3 个 Hardhat 本地测试账户：Account 1 作为项目发起人，Account 2 和 Account 3 作为捐赠者。成功路径中，项目目标为 150 ETH，两个捐赠者各捐 100 ETH，总额达到 200 ETH，项目成功后发起人提款。失败路径中，项目目标为 300 ETH，两个捐赠者各捐 100 ETH，总额为 200 ETH，项目失败后捐赠者分别取回捐款。')
    add_table(doc, ['演示路径', '操作步骤', '预期结果'], [
        ['达标提款', 'Account 1 创建目标 150 ETH 项目；Account 2/3 各捐 100 ETH。', '项目成功，Account 1 可提取约 200 ETH。'],
        ['未达标退款', 'Account 1 创建目标 300 ETH 项目；Account 2/3 各捐 100 ETH。', '项目失败，Account 2/3 分别取回 100 ETH。'],
        ['开放退款', '项目成功后，Account 1 选择放弃筹款并开放退款。', '发起人不能提款，捐赠者可取回捐款。'],
    ])

    add_heading(doc, '九、测试与验证', 1)
    add_para(doc, '项目包含 Hardhat 合约单元测试和端到端脚本，用于验证主要业务路径。单元测试覆盖创建项目、捐款、截止前后结算、成功提款、失败退款、重复提款/退款阻断和重入防护等场景。端到端脚本用于模拟多账户创建项目、捐款、结算、提款和退款的完整流程。')
    add_bullets(doc, [
        '合约单元测试文件：src/contracts/test/Crowdfunding.test.js。',
        '成功路径脚本：src/tests/e2e_full_lifecycle.js。',
        '失败退款路径脚本：src/tests/e2e_refund_path.js。',
        '前端构建命令：npm run build。',
    ])

    add_heading(doc, '十、总结', 1)
    add_para(doc, '本项目完成了课程要求中的区块链众筹系统核心功能。系统使用 Solidity 智能合约保存项目数据并控制资金流向，使用 Vue 前端和 MetaMask 提供可视化交互，使用 Hardhat 本地链完成开发和演示。通过项目创建、捐款、结算、提款和退款流程，系统展示了区块链应用中“规则由合约执行、资金由链上状态控制”的基本特点。')
    add_para(doc, '本项目当前重点围绕课程必做功能展开，扩展功能主要用于提升演示便利性和退款灵活性。后续若继续扩展，可在现有合约状态机基础上增加里程碑字段、阶段性提款条件和更完整的事件监听机制。')

    doc.save(OUT)
    return OUT

if __name__ == '__main__':
    print(build_doc())
    print('assets:', ASSETS)
