from PIL import Image, ImageDraw, ImageFont
import os

def draw_wood_block(draw, x, y, size, hi, mid, lo, edge, radius=18):
    # 하단 3D 두께 그림자
    draw.rounded_rectangle([x, y + 6, x + size, y + size + 6], radius=radius, fill=edge)
    # 메인 면
    draw.rounded_rectangle([x, y, x + size, y + size], radius=radius, fill=mid, outline=edge, width=4)
    # 상단 하이라이트
    draw.rounded_rectangle([x + 6, y + 6, x + size - 6, y + int(size * 0.36)], radius=max(4, radius - 6), fill=hi)
    # 하단 음영
    draw.rounded_rectangle([x + 6, y + int(size * 0.78), x + size - 6, y + size - 6], radius=max(4, radius - 6), fill=lo)

# 1) 512x512 앱 아이콘
icon = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
d = ImageDraw.Draw(icon)
d.rounded_rectangle([0, 0, 512, 512], radius=104, fill=(109, 61, 23, 255), outline=(66, 33, 9, 255), width=12)
d.rounded_rectangle([38, 38, 474, 474], radius=44, fill=(241, 222, 187, 255), outline=(74, 38, 12, 255), width=10)

# 3x3 가이드선
for pos in [183, 329]:
    d.line([(pos, 42), (pos, 470)], fill=(154, 108, 62, 140), width=5)
    d.line([(42, pos), (470, pos)], fill=(154, 108, 62, 140), width=5)

# 3D 원목 블럭 배치
cell = 118
pad = 58
step = 138
tone1 = ((247, 212, 142), (218, 148, 64), (178, 105, 32), (105, 52, 12))
tone2 = ((241, 178, 128), (202, 106, 54), (156, 68, 28), (92, 34, 10))
for (r, c, t) in [(0,0,tone1), (1,0,tone1), (2,0,tone1), (2,1,tone1), (1,1,tone2), (1,2,tone2), (0,2,tone2)]:
    draw_wood_block(d, pad + c * step, pad + r * step, cell, *t, radius=20)

icon_path = "/Volumes/lucahdd/Antigravity/wood-block-sudoku/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png"
os.makedirs(os.path.dirname(icon_path), exist_ok=True)
icon.save(icon_path)
icon.save("/Volumes/lucahdd/Antigravity/wood-block-sudoku/public/icon-512.png")

# 2) 1200x800 kirik-apps 포털용 썸네일
thumb = Image.new("RGB", (1200, 800), (54, 30, 14))
td = ImageDraw.Draw(thumb)
# 배경 그라데이션 느낌 줄무늬
for y in range(0, 800, 4):
    ratio = y / 800
    r = int(86 - ratio * 42)
    g = int(48 - ratio * 26)
    b = int(22 - ratio * 13)
    td.rectangle([0, y, 1200, y + 4], fill=(r, g, b))

# 왼쪽에 큼직한 9x9 미니 우드 보드
bx, by, bsize = 90, 110, 580
td.rounded_rectangle([bx - 18, by - 18, bx + bsize + 18, by + bsize + 18], radius=34, fill=(116, 65, 25), outline=(235, 185, 115), width=5)
td.rounded_rectangle([bx, by, bx + bsize, by + bsize], radius=20, fill=(242, 224, 191))

cs = bsize // 9
for r in range(9):
    for c in range(9):
        cx, cy = bx + c * cs, by + r * cs
        box_alt = ((r // 3) * 3 + (c // 3)) % 2 == 1
        bg = (226, 197, 152) if box_alt else (243, 226, 195)
        td.rectangle([cx, cy, cx + cs, cy + cs], fill=bg, outline=(145, 98, 52), width=1)

# 3x3 굵은 선
for k in [3, 6]:
    td.line([(bx + k * cs, by), (bx + k * cs, by + bsize)], fill=(74, 38, 12), width=4)
    td.line([(bx, by + k * cs), (bx + bsize, by + k * cs)], fill=(74, 38, 12), width=4)

# 예시 우드 블럭들
sample_blocks = [
    (0,0,tone1),(0,1,tone1),(1,0,tone1),(1,1,tone1),
    (2,3,tone2),(2,4,tone2),(2,5,tone2),(3,4,tone2),
    (4,1,tone1),(5,1,tone1),(6,1,tone1),(6,2,tone1),
    (5,5,tone2),(5,6,tone2),(6,5,tone2),(6,6,tone2),
    (7,3,tone1),(7,4,tone1),(7,5,tone1),(7,6,tone1),
    (1,6,tone2),(1,7,tone2),(2,7,tone2),
]
for r, c, t in sample_blocks:
    draw_wood_block(td, bx + c * cs + 4, by + r * cs + 4, cs - 10, *t, radius=10)

# 오른쪽 타이틀 영역
font_paths = [
    "/System/Library/Fonts/AppleSDGothicNeo.ttc",
    "/System/Library/Fonts/Supplemental/AppleGothic.ttf",
]
font_path = next((p for p in font_paths if os.path.exists(p)), None)
f_title = ImageFont.truetype(font_path, 76) if font_path else ImageFont.load_default()
f_sub = ImageFont.truetype(font_path, 36) if font_path else ImageFont.load_default()
f_badge = ImageFont.truetype(font_path, 28) if font_path else ImageFont.load_default()

tx = 735
td.rounded_rectangle([tx, 165, tx + 320, 225], radius=30, fill=(255, 212, 90))
td.text((tx + 28, 178), "9×9 치매예방 퍼즐", fill=(68, 32, 6), font=f_badge)

td.text((tx, 260), "우드 블럭", fill=(255, 240, 196), font=f_title)
td.text((tx, 355), "스도쿠", fill=(255, 212, 90), font=f_title)

td.text((tx, 475), "3D 입체 원목 블럭", fill=(242, 212, 165), font=f_sub)
td.text((tx, 530), "PC 큰화면 · 모바일", fill=(242, 212, 165), font=f_sub)
td.text((tx, 585), "실시간 온라인 랭킹", fill=(255, 226, 130), font=f_sub)

thumb.save("/Volumes/lucahdd/Antigravity/wood-block-sudoku/public/thumb.jpg", quality=92)
print("Generated icon and thumbnail successfully!")
