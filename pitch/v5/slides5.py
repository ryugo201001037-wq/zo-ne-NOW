import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # pitch/
import sys
sys.path.insert(0, ROOT)
from lib import *
BLACK = '11131F'
RED_BG = 'E5491B'
SCRIPT = {}
def S(n, en, ja): SCRIPT[n] = (en, ja)

def big(s, content, size, color, y=0, h=1080, x=144, w=1632, align='c', lh=1.3, font=SANS):
    text(s, x, y, w, h, content, size, color, font, True, align, 'm', lh)

def small(s, t, y=940, color=SOFT, x=144, w=1632, align='c', size=34):
    text(s, x, y, w, 60, t, size, color, SANS, False, align, 't')

# 1 title
S(1, 'This is Zone NOW. It shows only study videos.', 'ゾーンNOWです。勉強の動画だけを見せます。')
def s01(prs):
    s = add_slide(prs, BLACK)
    big(s, 'ゾーンNOW', 240, WHITE, y=200, h=420, font=SERIF, lh=1.0)
    rect(s, 880, 650, 160, 10, BLUE)
    big(s, '勉強の動画だけが流れるアプリ', 56, SOFT, y=700, h=100)
    small(s, 'リープデイ　新垣琉伍', 960)
    return s

# 2 0:00
S(7, 'This is my story. I wanted to study. I opened my phone to check the time.', '私の話です。勉強しようとして、時間を見るためにスマホを開きました。')
def s07(prs):
    s = add_slide(prs, BLACK)
    small(s, '私の話', 130, SOFT, size=40)
    big(s, '0:00', 440, WHITE, y=190, h=560, font=SERIF, lh=1.0)
    big(s, '時間を見るだけ、のはずだった', 64, SOFT, y=770, h=120)
    return s

# 3 1:00
S(8, 'Then I opened social media. One hour passed.', 'そのあと、SNSを開きました。気づいたら、1時間たっていました。')
def s08(prs):
    s = add_slide(prs, RED_BG)
    small(s, '私の話', 130, WHITE, size=40)
    big(s, '1:00', 440, WHITE, y=190, h=560, font=SERIF, lh=1.0)
    big(s, '気づいたら、SNSで1時間', 64, WHITE, y=770, h=120)
    return s

# 4 question (quiz)
S(994, 'Let me ask you. Out of 100 high school students, how many could not study as planned because of social media?',
  'ここで質問です。高校生100人のうち、SNSに負けて予定どおり勉強できなかったのは、何人でしょうか？')
def _oq(prs):
    s = add_slide(prs, BLACK)
    small(s, 'クイズ', 130, SOFT, size=40)
    big(s, [[('高校生', {}), ('100人', {'color': ORANGE_D}), ('のうち、', {})],
            'SNSに負けて予定どおり',
            [('勉強できなかったのは、', {}), ('何人？', {'color': ORANGE_D})]], 96, WHITE, y=200, h=700, lh=1.5)
    return s

# 5 92 / 90
S(3, 'The answer is 92. We asked 167 students. 92% could not study as planned because of social media. 90% could not start, even when they wanted to.',
  '答えは92人です。学生に聞きました。92%が、SNSに負けて予定通り勉強できませんでした。90%が、やりたいのに始められませんでした。')
def s03(prs):
    s = add_slide(prs, RED_BG)
    for x, n, cap, nn in [(96, '92', ['予定通りに', '勉強できなかった'], 'n＝167（高校生）'),
                          (996, '90', ['勉強しなきゃと思っても', '始められない'], 'n＝68')]:
        text(s, x, 130, 828, 520, [[(n, {'size': 400, 'font': SERIF}), ('%', {'size': 130, 'font': SERIF})]],
             400, WHITE, SERIF, True, 'c', 'm', 1.0)
        text(s, x, 660, 828, 200, cap, 56, WHITE, SANS, True, 'c', 't', 1.35)
        text(s, x, 900, 828, 60, nn, 32, 'FFD9CC', SANS, False, 'c', 't')
    rect(s, 958, 220, 4, 640, 'FFB199')
    return s

# 6 insight (original slides 10-12 restored)
S(9, 'But when I could study...', 'でも、勉強できたときは、、、')
def s09(prs):
    s = add_slide(prs, LIGHT)
    big(s, 'そんな自分が勉強できたとき、、、', 76, NAVY)
    return s

S(10, 'When I could study, there was a video. Study short videos gave me motivation many times.',
  '勉強できたとき、そこには動画がありました。勉強系のショート動画に、何度もやる気をもらいました。')
def s10(prs):
    s = add_slide(prs, LIGHT)
    text(s, 150, 360, 900, 130, '勉強できたとき', 80, NAVY, SANS, True, 'l', 'm')
    text(s, 150, 490, 900, 130, 'そこには動画があった', 80, NAVY, SANS, True, 'l', 'm')
    text(s, 150, 650, 1000, 70, '勉強系ショート動画に何度もやる気をもらった', 36, MUTED, SANS, False, 'l', 'm')
    h = 1045
    for f, x, wr in [('phone1_f.png', 841, 2588/3375), ('phone2_f.png', 1271, 2066/3375)]:
        p = ROOT + '/v4/img/' + f
        if os.path.exists(p):
            s.shapes.add_picture(p, px(x), px(20), px(h * wr), px(h))
        else:  # 画像が未配置なら仮の枠を出す
            rrect(s, x, 20, h * wr, h, fill=CARD, radius=40)
    return s

S(11, 'Maybe I can make this happen again.', 'これ、再現できるんじゃないか。')
def s11(prs):
    s = add_slide(prs, NAVY)
    big(s, 'これ再現できるんじゃないか', 96, WHITE)
    return s

# 7 solution
S(12, 'So I made Zone NOW. It changes looking at social media into starting to study.',
  'だから、ゾーンNOWを作りました。SNSを見る行動を、勉強を始める行動に変えます。')
def s12(prs):
    s = add_slide(prs, BLUE)
    small(s, 'ゾーンNOW', 150, 'C9D2FF', size=40)
    rrect(s, 144, 420, 720, 220, fill=None, line='C9D2FF', line_w=8, radius=110)
    text(s, 144, 420, 720, 220, 'SNSを見る行動', 62, 'DDE3FF', SANS, True, 'c', 'm')
    arrow_right(s, 900, 470, 150, 120, WHITE)
    rrect(s, 1086, 420, 690, 220, fill=WHITE, radius=110)
    text(s, 1086, 420, 690, 220, '勉強を始める行動', 62, BLUE, SANS, True, 'c', 'm')
    return s

# 8 product
S(13, 'Watch. Only study videos play. Tap. You start studying. Ask. You can ask AI questions.',
  '見る。勉強の動画だけが流れます。押す。勉強が始まります。質問。AIに質問できます。')
def s13(prs):
    s = add_slide(prs, BLUE)
    px0, py0 = 330, 60
    rrect(s, px0, py0, 500, 960, fill=WHITE, line=NAVY, line_w=8, radius=72)
    rrect(s, px0 + 40, py0 + 60, 420, 590, fill=CARD, radius=36)
    ellipse(s, px0 + 190, py0 + 280, 120, 120, fill=BLUE)
    shape(s, MSO_SHAPE.ISOSCELES_TRIANGLE, px0 + 233, py0 + 312, 56, 56, fill=WHITE, rot=90)
    rrect(s, px0 + 60, py0 + 530, 260, 18, fill=SOFT, radius=9)
    rrect(s, px0 + 60, py0 + 568, 170, 18, fill=SOFT, radius=9)
    rrect(s, px0 + 40, py0 + 690, 420, 100, fill=BLUE, radius=50)
    text(s, px0 + 40, py0 + 690, 420, 100, '勉強を始める', 40, WHITE, SANS, True, 'c', 'm')
    rrect(s, px0 + 40, py0 + 820, 420, 100, fill=WHITE, line=BLUE, line_w=6, radius=50)
    text(s, px0 + 40, py0 + 820, 420, 100, 'AIに質問', 40, BLUE, SANS, True, 'c', 'm')
    rows = [(1, '見る', '勉強の動画だけが流れる', py0 + 355),
            (2, '押す', '勉強が始まる', py0 + 740),
            (3, '質問', 'AIに質問できる', py0 + 870)]
    for n, w, d, yc in rows:
        yy = [250, 480, 710][n - 1]
        ellipse(s, 1000, yy, 120, 120, fill=ORANGE_D)
        text(s, 1000, yy, 120, 120, str(n), 64, WHITE, SERIF, True, 'c', 'm')
        text(s, 1160, yy - 30, 700, 100, w, 80, WHITE, SANS, True, 'l', 'm')
        text(s, 1160, yy + 75, 700, 60, d, 38, 'DDE3FF', SANS, False, 'l', 't')
        ellipse(s, px0 + 500 - 45, yc - 45, 90, 90, fill=ORANGE_D, line=WHITE, line_w=5)
        text(s, px0 + 500 - 45, yc - 45, 90, 90, str(n), 48, WHITE, SERIF, True, 'c', 'm')
    return s

# 9 demo
S(14, 'This is the demo.', 'デモです。')
def s14(prs):
    s = add_slide(prs, BLACK)
    small(s, 'デモ', 60, SOFT, size=36, align='l')
    rrect(s, 330, 130, 500, 840, fill=DCARD, line=SOFT, line_w=6, radius=64)
    text(s, 330, 130, 500, 840, ['デモ動画', [('（ここに動画を入れる）', {'size': 32, 'bold': False, 'color': SOFT})]],
         60, WHITE, SANS, True, 'c', 'm', 1.6)
    rrect(s, 1030, 170, 620, 620, fill=WHITE, radius=40)
    s.shapes.add_picture(ROOT + '/qr_new.png', px(1070), px(210), px(540), px(540))
    text(s, 1030, 830, 620, 80, 'QRコードで試せます', 48, WHITE, SANS, True, 'c', 't')
    return s

# 10 79%
S(16, '57 people used it for the first time. 79% of them started to study.',
  '57人が初めて使いました。そのうち79%が、勉強を始めました。')
def s16(prs):
    s = add_slide(prs, LIGHT)
    text(s, 144, 80, 1000, 60, '実績', 36, MUTED, SANS, True, 'l', 'm')
    text(s, 144, 130, 1632, 520, [[('79', {'size': 440, 'font': SERIF}), ('%', {'size': 150, 'font': SERIF, 'color': NAVY})]],
         440, BLUE, SERIF, True, 'c', 'm', 1.0)
    # 57 dots, 45 filled
    d, gap = 40, 14
    cols = 19
    total_w = cols * d + (cols - 1) * gap
    x0 = (1920 - total_w) / 2
    for i in range(57):
        r, c = divmod(i, cols)
        ellipse(s, x0 + c * (d + gap), 690 + r * (d + gap), d, d, fill=BLUE if i < 45 else CARD)
    text(s, 144, 690 + 3 * (d + gap) + 20, 1632, 90, '初めて使った57人のうち、45人が勉強を始めた', 48, NAVY, SANS, True, 'c', 't')
    return s

# 11 retention
S(17, 'We asked 50 people to use it. 44% used it the next day. 34% used it for 7 days or more.',
  '50人に使ってもらいました。44%が翌日も使い、34%が7日以上使いました。')
def s17(prs):
    s = add_slide(prs, LIGHT)
    text(s, 144, 80, 1000, 60, '実績', 36, MUTED, SANS, True, 'l', 'm')
    for x, n, lab, frac in [(96, '44', '翌日も使った', 0.44), (996, '34', '7日以上使った', 0.34)]:
        text(s, x, 130, 828, 520, [[(n, {'size': 400, 'font': SERIF}), ('%', {'size': 130, 'font': SERIF, 'color': NAVY})]],
             400, BLUE, SERIF, True, 'c', 'm', 1.0)
        rrect(s, x + 64, 690, 700, 56, fill=CARD, radius=28)
        rrect(s, x + 64, 690, 700 * frac, 56, fill=BLUE, radius=28)
        text(s, x, 780, 828, 100, lab, 60, NAVY, SANS, True, 'c', 't')
    rect(s, 958, 220, 4, 640, CARD)
    small(s, 'n＝50', 940, MUTED)
    return s

# 12 +40%
S(18, 'Five people used it for one month. Their study time went up 40%, from 119 to 167 hours.',
  '5人が1か月使いました。勉強時間は40%増え、119時間から167時間になりました。')
def s18(prs):
    s = add_slide(prs, LIGHT)
    text(s, 144, 80, 1000, 60, '実績', 36, MUTED, SANS, True, 'l', 'm')
    text(s, 144, 200, 800, 460, [[('+40', {'size': 300, 'font': SERIF}), ('%', {'size': 110, 'font': SERIF, 'color': NAVY})]],
         300, BLUE, SERIF, True, 'c', 'm', 1.0)
    text(s, 144, 680, 800, 200, ['5人の勉強時間（1か月）', [('119時間 → 167時間', {'size': 60, 'color': BLUE})]], 44, NAVY, SANS, True, 'c', 't', 1.5)
    data = [('A', 9, 21), ('B', 11, 17), ('C', 22, 30), ('D', 52, 61), ('E', 25, 38)]
    base, scale, bw, gap = 850, 10.0, 70, 12
    gx0 = 1010
    rect(s, gx0 - 20, base, 810, 4, SOFT)
    for i, (n, a, b) in enumerate(data):
        x = gx0 + i * 160
        rect(s, x, base - a * scale, bw, a * scale, SOFT)
        rect(s, x + bw + gap, base - b * scale, bw, b * scale, BLUE)
        text(s, x, base - b * scale - 50, bw * 2 + gap, 44, f'{a}→{b}', 28, MUTED, SANS, True, 'c', 'm')
        text(s, x, base + 14, bw * 2 + gap, 50, n, 36, NAVY, SANS, True, 'c', 'm')
    rect(s, 1010, 260, 40, 24, SOFT); text(s, 1060, 248, 200, 48, '使う前', 30, MUTED, SANS, False, 'l', 'm')
    rect(s, 1260, 260, 40, 24, BLUE); text(s, 1310, 248, 200, 48, '使った後', 30, MUTED, SANS, False, 'l', 'm')
    small(s, 'n＝5（時間）', 960, MUTED)
    return s

# 13 market
S(913, 'Japan has about 5.9 million junior high and high school students. We need only 450 users to make a profit. That is 1 in 13,000.',
  '日本には、中高生が約590万人います。黒字に必要なのは、450人だけです。約1万3千人に1人です。')
def _o13(prs):
    s = add_slide(prs, NAVY)
    rect(s, 960, 0, 960, 1080, BLUE)
    text(s, 144, 100, 700, 60, '市場', 36, SOFT, SANS, True, 'l', 'm')
    for x, n, u, lab in [(0, '590', '万人', '日本の中高生'), (960, '450', '人', '黒字に必要な人数')]:
        text(s, x, 170, 960, 400, [[(n, {'size': 300, 'font': SERIF}), (u, {'size': 100, 'font': SERIF, 'color': 'DDE3FF'})]],
             300, WHITE, SERIF, True, 'c', 'm', 1.0)
        text(s, x, 560, 960, 90, lab, 52, 'DDE3FF', SANS, True, 'c', 't')
    rrect(s, 360, 720, 1200, 200, fill=WHITE, radius=100)
    text(s, 360, 720, 1200, 200, '約1万3千人に1人', 100, NAVY, SANS, True, 'c', 'm')
    small(s, '出典：文部科学省 学校基本調査（年度は要確認）', 975, SOFT, size=28)
    return s

# 14 business model
S(21, 'We have three ways to make money: ads, an AI subscription, and book affiliate.',
  '収益は3つです。広告、AIサブスク、そして参考書のアフィリエイトです。')
def s21(prs):
    s = add_slide(prs, LIGHT)
    text(s, 144, 80, 1000, 60, '収益', 36, MUTED, SANS, True, 'l', 'm')
    items = [('広告', '勉強したい人に、役に立つ広告を届ける'),
             ('AIサブスク', 'AIに質問して、その場で解決できる'),
             ('アフィリエイト', '気になった参考書を、アプリの中で買える')]
    w = (1632 - 2 * 40) / 3
    for i, (t, d) in enumerate(items):
        x = 144 + i * (w + 40)
        rrect(s, x, 190, w, 700, fill=CARD, radius=48)
        fg, sub = NAVY, MUTED
        text(s, x + 50, 240, 200, 160, str(i + 1), 150, BLUE, SERIF, True, 'l', 'm', 1.0)
        text(s, x + 50, 450, w - 100, 120, t, 52, fg, SANS, True, 'l', 'm')
        text(s, x + 50, 600, w - 100, 240, d, 40, sub, SANS, True, 'l', 't', 1.5)
    return s

# 15 risk / reward
S(915, 'The most we can lose is about 5,000 yen a month. With 10,000 users, we can make about 100,000 yen a month.',
  '損失は、多くても月に約5,000円です。1万人が使えば、月に約10万円の利益になります。')
def _o15(prs):
    s = add_slide(prs, BLACK)
    rect(s, 960, 0, 960, 1080, BLUE)
    text(s, 144, 100, 700, 60, '損益（1か月）', 36, SOFT, SANS, True, 'l', 'm')
    text(s, 0, 220, 960, 80, '損は、最大でも約', 52, SOFT, SANS, True, 'c', 'm')
    text(s, 0, 300, 960, 420, [[('5,000', {'size': 200, 'font': SERIF}), ('円', {'size': 80, 'font': SERIF, 'color': SOFT})]],
         200, WHITE, SERIF, True, 'c', 'm', 1.0)
    text(s, 960, 220, 960, 80, '得は、1万人が使うと約', 52, 'DDE3FF', SANS, True, 'c', 'm')
    text(s, 960, 300, 960, 420, [[('+10', {'size': 200, 'font': SERIF}), ('万円', {'size': 80, 'font': SERIF, 'color': 'DDE3FF'})]],
         200, WHITE, SERIF, True, 'c', 'm', 1.0)
    text(s, 0, 780, 1920, 80, '450人から、黒字になります', 56, WHITE, SANS, True, 'c', 'm')
    small(s, '基本シナリオの試算。「約5,000円」の内訳は要確認', 975, SOFT, size=28)
    return s

# 16 competitors (draft)
S(25, '(Draft) Social media is opened every day, but it is for fun. Study apps are for study, but people do not open them every day. Zone NOW is both.',
  '（案）SNSは毎日開かれますが、娯楽です。勉強アプリは勉強のためですが、毎日は開かれません。ゾーンNOWは、その両方です。')
def s25(prs):
    s = add_slide(prs, LIGHT)
    text(s, 144, 80, 1200, 60, '競合　※案・要確認', 36, MUTED, SANS, True, 'l', 'm')
    L, T, W, H = 300, 170, 1400, 720
    rect(s, L, T + H // 2 - 2, W, 4, SOFT)
    rect(s, L + W // 2 - 2, T, 4, H, SOFT)
    text(s, L, T + H + 10, W // 2, 50, '娯楽', 36, MUTED, SANS, True, 'c', 'm')
    text(s, L + W // 2, T + H + 10, W // 2, 50, '勉強', 36, MUTED, SANS, True, 'c', 'm')
    text(s, 100, T, 180, H // 2, '毎日開く', 36, MUTED, SANS, True, 'c', 'm')
    text(s, 100, T + H // 2, 180, H // 2, '開かない', 36, MUTED, SANS, True, 'c', 'm')
    rrect(s, L + 140, T + 110, 380, 120, fill=CARD, radius=60)
    text(s, L + 140, T + 110, 380, 120, 'SNS', 48, NAVY, SANS, True, 'c', 'm')
    rrect(s, L + W // 2 + 180, T + 500, 420, 120, fill=CARD, radius=60)
    text(s, L + W // 2 + 180, T + 500, 420, 120, '勉強アプリ', 48, NAVY, SANS, True, 'c', 'm')
    rrect(s, L + W // 2 + 150, T + 90, 480, 160, fill=BLUE, radius=80)
    text(s, L + W // 2 + 150, T + 90, 480, 160, 'ゾーンNOW', 56, WHITE, SANS, True, 'c', 'm')
    return s

# 17 weakness + next
S(917, 'Our tests are still small: 5 people and 50 people. Next, we will improve the app and find teammates. We already have 80 creators and 850 videos.',
  '検証は、まだ小さいです。5人と50人です。次は、アプリの改善と仲間集めです。すでにクリエイター80人、動画850本があります。')
def _o17(prs):
    s = add_slide(prs, LIGHT)
    rect(s, 960, 0, 960, 1080, NAVY)
    text(s, 144, 100, 700, 60, '弱み', 36, MUTED, SANS, True, 'l', 'm')
    text(s, 0, 200, 960, 110, 'まだ、小さい', 80, NAVY, SANS, True, 'c', 'm')
    for x, n, lab in [(40, '5', '1か月の検証'), (500, '50', '継続の検証')]:
        text(s, x, 340, 420, 330, [[(n, {'size': 230, 'font': SERIF}), ('人', {'size': 80, 'font': SERIF})]],
             230, MUTED, SERIF, True, 'c', 'm', 1.0)
        text(s, x, 690, 420, 70, lab, 40, MUTED, SANS, True, 'c', 't')
    text(s, 1104, 100, 700, 60, '次の一手', 36, SOFT, SANS, True, 'l', 'm')
    for i, t in enumerate(['アプリを、もっと良くする', '一緒にやる仲間を、集める']):
        y = 220 + i * 170
        ellipse(s, 1104, y, 100, 100, fill=BLUE)
        text(s, 1104, y, 100, 100, str(i + 1), 56, WHITE, SERIF, True, 'c', 'm')
        text(s, 1240, y - 10, 640, 120, t, 50, WHITE, SANS, True, 'l', 'm')
    rrect(s, 1104, 610, 720, 300, fill=DCARD, radius=40)
    text(s, 1104, 610, 720, 300, [[('クリエイター ', {'size': 36}), ('80', {'size': 100, 'font': SERIF}), ('人', {'size': 36})],
                                  [('動画 ', {'size': 36}), ('850', {'size': 100, 'font': SERIF}), ('本', {'size': 36})]],
         36, WHITE, SANS, True, 'c', 'm', 1.15)
    return s

# 18 ask
S(29, 'Zone NOW is on the App Store now. Please try it, and tell me what you think.',
  'ゾーンNOWは、App Storeで公開中です。使ってみて、感想を教えてください。')
def s29(prs):
    s = add_slide(prs, BLUE)
    text(s, 144, 100, 1000, 60, 'お願い　意見・感想がほしい', 36, 'DDE3FF', SANS, True, 'l', 'm')
    text(s, 144, 220, 1000, 500, ['使って、', '感想を聞かせてください'], 84, WHITE, SANS, True, 'l', 'm', 1.4)
    text(s, 144, 760, 1000, 80, 'App Storeで公開中', 56, 'DDE3FF', SANS, True, 'l', 'm')
    text(s, 144, 850, 1000, 60, '※公開されてから使う。QRも差し替え', 30, 'C9D2FF', SANS, False, 'l', 'm')
    rrect(s, 1180, 200, 600, 600, fill=WHITE, radius=40)
    s.shapes.add_picture(ROOT + '/qr_new.png', px(1220), px(240), px(520), px(520))
    text(s, 1180, 830, 600, 70, 'QRコードから', 44, WHITE, SANS, True, 'c', 'm')
    return s

# 19 close
S(30, "Let's change looking at social media into starting to study. Thank you.",
  'SNSを見る行動を、勉強を始める行動に。ありがとうございました。')
def s30(prs):
    s = add_slide(prs, BLACK)
    big(s, ['SNSを見る行動を、', [('勉強を始める行動', {'color': WHITE}), ('に', {})]], 120, WHITE, y=150, h=640, lh=1.5)
    small(s, 'ありがとうございました', 850, SOFT, size=44)
    return s

# ---- appendix ----
def tag(s, t, dark=False):
    text(s, 144, 80, 1400, 60, t, 34, SOFT if dark else MUTED, SANS, True)
RED = ORANGE_L
def s31(prs):
    s = add_slide(prs, LIGHT)
    tag(s, '予備　損益の全表（月）')
    colx = [760, 1090, 1420]; cw = 330
    rrect(s, 1090, 170, cw, 740, fill=CARD, radius=24)
    for x, h in zip(colx, ['保守', '基本', '楽観']):
        text(s, x, 180, cw, 80, h, 44, NAVY, SANS, True, 'c', 'm')
    rows = [('100人', ['−¥4,338', '−¥3,937', '−¥3,091']), ('500人', ['−¥1,422', '+¥580', '+¥4,810']),
            ('1,000人', ['+¥2,223', '+¥6,227', '+¥14,686']), ('1万人', ['+¥56,697', '+¥100,939', '+¥186,926']),
            ('黒字になる人数', ['約700人', '約450人', '約260人'])]
    y = 270
    for lab, vals in rows:
        rect(s, 144, y, 1606, 3, SOFT)
        text(s, 144, y, 600, 120, lab, 40, NAVY, SANS, True, 'l', 'm')
        for x, v in zip(colx, vals):
            text(s, x, y, cw, 120, v, 40, RED if v.startswith('−') else NAVY, SANS, True, 'c', 'm')
        y += 125
    rect(s, 144, y, 1606, 3, SOFT)
    return s

def s32(prs):
    s = add_slide(prs, LIGHT)
    tag(s, '予備　プロトタイプとTestFlightの比較（各50人）')
    text(s, 700, 170, 480, 70, 'プロトタイプ', 40, MUTED, SANS, True, 'c', 'm')
    text(s, 1240, 170, 480, 70, 'TestFlight', 40, BLUE, SANS, True, 'c', 'm')
    rows = [('2日以上使った', '38%', '82%'), ('翌日に使った', '12%', '44%'), ('7日以上使った', '10%', '34%'),
            ('勉強時間（記録）', '319分', '751分'), ('AIを使った人', '11人', '21人')]
    y = 260
    for lab, a, b in rows:
        rect(s, 144, y, 1632, 3, SOFT)
        text(s, 144, y, 540, 130, lab, 44, NAVY, SANS, True, 'l', 'm')
        text(s, 700, y, 480, 130, a, 60, MUTED, SERIF, True, 'c', 'm')
        text(s, 1240, y, 480, 130, b, 72, BLUE, SERIF, True, 'c', 'm')
        y += 135
    rect(s, 144, y, 1632, 3, SOFT)
    return s

def s33(prs):
    s = add_slide(prs, LIGHT)
    tag(s, '予備　5人・1か月の勉強時間')
    y = 200
    for n, a, b in [('Aさん', 9, 21), ('Bさん', 11, 17), ('Cさん', 22, 30), ('Dさん', 52, 61), ('Eさん', 25, 38)]:
        text(s, 144, y, 260, 90, n, 48, NAVY, SANS, True, 'l', 'm')
        text(s, 420, y, 300, 90, f'{a}時間', 48, MUTED, SANS, True, 'r', 'm')
        text(s, 740, y, 100, 90, '→', 48, SOFT, SANS, True, 'c', 'm')
        text(s, 860, y, 300, 90, f'{b}時間', 52, BLUE, SANS, True, 'r', 'm')
        y += 100
    rect(s, 144, y + 10, 1016, 4, SOFT)
    text(s, 144, y + 30, 260, 100, '合計', 52, NAVY, SANS, True, 'l', 'm')
    text(s, 420, y + 30, 740, 100, [[('119時間', {'color': MUTED}), ('　→　', {'color': SOFT}), ('167時間', {'color': BLUE})]],
         60, NAVY, SANS, True, 'r', 'm')
    text(s, 1260, 250, 520, 400, '+40%', 150, BLUE, SERIF, True, 'c', 'm', 1.0)
    return s


for _k in (913, 915, 917): SCRIPT.pop(_k, None)

# 13 market (split)
S(19, 'Japan has about 5.9 million junior high and high school students.', '日本には、中高生が約590万人います。')
def s19(prs):
    s = add_slide(prs, NAVY)
    text(s, 144, 100, 700, 60, '市場', 36, SOFT, SANS, True, 'l', 'm')
    text(s, 144, 140, 1632, 480, [[('590', {'size': 380, 'font': SERIF}), ('万人', {'size': 130, 'font': SERIF, 'color': SOFT})]],
         380, WHITE, SERIF, True, 'c', 'm', 1.0)
    total = 1632; w1 = total * 306 / 591
    rrect(s, 144, 650, w1, 100, fill=BLUE, radius=20)
    rrect(s, 144 + w1 + 6, 650, total - w1 - 6, 100, fill=DCARD, radius=20)
    text(s, 144, 650, w1, 100, '中学生  約306万人', 40, WHITE, SANS, True, 'c', 'm')
    text(s, 144 + w1 + 6, 650, total - w1 - 6, 100, '高校生  約285万人', 40, WHITE, SANS, True, 'c', 'm')
    big(s, '日本の中高生', 60, WHITE, y=790, h=110)
    small(s, '出典：文部科学省 学校基本調査（年度は要確認）', 975, SOFT, size=28)
    return s

# 14 break-even (split)
S(20, 'We need only 450 users to make a profit. That is 1 in 13,000 of these students.', '黒字に必要なのは、450人だけです。この中高生の、約1万3千人に1人です。')
def s20(prs):
    s = add_slide(prs, BLUE)
    text(s, 144, 100, 700, 60, '市場', 36, 'DDE3FF', SANS, True, 'l', 'm')
    text(s, 144, 150, 1632, 100, '黒字に必要な人数', 56, 'DDE3FF', SANS, True, 'c', 'm')
    text(s, 144, 240, 1632, 400, [[('450', {'size': 330, 'font': SERIF}), ('人', {'size': 110, 'font': SERIF, 'color': 'DDE3FF'})]],
         330, WHITE, SERIF, True, 'c', 'm', 1.0)
    rrect(s, 360, 700, 1200, 220, fill=WHITE, radius=110)
    text(s, 360, 700, 1200, 220, [[('中高生の ', {'size': 48, 'color': MUTED}), ('約1万3千人に1人', {'size': 90})]], 90, NAVY, SANS, True, 'c', 'm')
    return s

# 16 loss (split)
S(22, 'The most we can lose is about 5,000 yen a month.', '損失は、多くても月に約5,000円です。')
def s22(prs):
    s = add_slide(prs, BLACK)
    text(s, 144, 100, 700, 60, '損益（1か月）', 36, SOFT, SANS, True, 'l', 'm')
    text(s, 144, 210, 1632, 100, '損は、最大でも約', 64, SOFT, SANS, True, 'c', 'm')
    text(s, 144, 310, 1632, 520, [[('5,000', {'size': 360, 'font': SERIF}), ('円', {'size': 120, 'font': SERIF, 'color': SOFT})]],
         360, WHITE, SERIF, True, 'c', 'm', 1.0)
    small(s, '基本シナリオの試算。「約5,000円」の内訳は要確認', 975, SOFT, size=28)
    return s

# 17 gain (split)
S(23, 'With 10,000 users, we can make about 100,000 yen a month. We make a profit from about 450 users.', '1万人が使えば、月に約10万円の利益になります。約450人から黒字です。')
def s23(prs):
    s = add_slide(prs, BLUE)
    text(s, 144, 100, 700, 60, '損益（1か月）', 36, 'DDE3FF', SANS, True, 'l', 'm')
    text(s, 144, 210, 1632, 100, '1万人が使うと、利益は約', 64, 'DDE3FF', SANS, True, 'c', 'm')
    text(s, 144, 310, 1632, 520, [[('+10', {'size': 360, 'font': SERIF}), ('万円', {'size': 120, 'font': SERIF, 'color': 'DDE3FF'})]],
         360, WHITE, SERIF, True, 'c', 'm', 1.0)
    text(s, 144, 850, 1632, 80, '450人から、黒字になります', 48, WHITE, SANS, True, 'c', 'm')
    return s

# 19 weakness (split)
S(26, 'Our tests are still small: 5 people and 50 people.', '検証は、まだ小さいです。5人と50人です。')
def s26(prs):
    s = add_slide(prs, LIGHT)
    text(s, 144, 80, 700, 60, '弱み', 36, MUTED, SANS, True, 'l', 'm')
    for x, n, lab in [(144, '5', '1か月の検証'), (976, '50', '継続の検証')]:
        text(s, x, 180, 800, 480, [[(n, {'size': 360, 'font': SERIF}), ('人', {'size': 120, 'font': SERIF})]],
             360, MUTED, SERIF, True, 'c', 'm', 1.0)
        text(s, x, 670, 800, 80, lab, 44, MUTED, SANS, True, 'c', 't')
    big(s, 'まだ、小さい', 84, NAVY, y=800, h=140)
    return s

# 20 next (split)
S(27, 'Next, we will improve the app and find teammates. We already have 80 creators and 850 videos.',
  '次は、アプリの改善と、仲間集めです。すでにクリエイター80人、動画850本があります。')
def s27(prs):
    s = add_slide(prs, NAVY)
    text(s, 144, 100, 700, 60, '次の一手', 36, SOFT, SANS, True, 'l', 'm')
    for i, t in enumerate(['アプリを、もっと良くする', '一緒にやる仲間を、集める']):
        x = 144 + i * 836
        rrect(s, x, 200, 796, 320, fill=DCARD, radius=48)
        ellipse(s, x + 50, 240, 100, 100, fill=BLUE)
        text(s, x + 50, 240, 100, 100, str(i + 1), 56, WHITE, SERIF, True, 'c', 'm')
        text(s, x + 50, 360, 700, 140, t, 52, WHITE, SANS, True, 'l', 'm')
    text(s, 144, 590, 1632, 350, [[('クリエイター ', {'size': 44}), ('80', {'size': 150, 'font': SERIF}), ('人　', {'size': 44}),
                                   ('動画 ', {'size': 44}), ('850', {'size': 150, 'font': SERIF}), ('本', {'size': 44})]],
         44, WHITE, SANS, True, 'c', 'm', 1.0)
    return s

# 10 what changes (new)
S(15, 'Before, I opened my phone and lost one hour to social media. With Zone NOW, I open my phone, see a study video, and start to study.',
  'これまでは、スマホを開くと、SNSで1時間なくなりました。ゾーンNOWなら、スマホを開くと、勉強の動画が流れ、勉強が始まります。')
def s15(prs):
    s = add_slide(prs, LIGHT)
    text(s, 144, 80, 1000, 60, '使うと、こうなる', 36, MUTED, SANS, True, 'l', 'm')
    rows = [(180, 'これまで', MUTED, CARD, MUTED, ['スマホを開く', 'SNSが流れる', '1時間たっている']),
            (580, 'ゾーンNOW', BLUE, BLUE, WHITE, ['スマホを開く', '勉強の動画が流れる', '勉強が始まる'])]
    for y, lab, labc, fill, fg, steps in rows:
        text(s, 144, y, 1632, 70, lab, 48, labc, SANS, True, 'l', 'm')
        w = 480
        for i, t in enumerate(steps):
            x = 144 + i * (w + 96)
            last = i == 2
            rrect(s, x, y + 90, w, 200, fill=(NAVY if (last and fill == BLUE) else (RED_BG if last else fill)), radius=40)
            text(s, x, y + 90, w, 200, t, 46, WHITE if (fill == BLUE or last) else NAVY, SANS, True, 'c', 'm')
            if i < 2:
                arrow_right(s, x + w + 14, y + 150, 68, 80, SOFT if fill != BLUE else BLUE)
    return s

# 22 future (new)
S(28, 'We want to make this future: the time you open your phone becomes study time.',
  '私たちが作りたい未来は、スマホを開く時間が、そのまま勉強の時間になる未来です。')
def s28(prs):
    s = add_slide(prs, NAVY)
    text(s, 144, 100, 900, 60, '目指す未来', 36, SOFT, SANS, True, 'l', 'm')
    big(s, [[('スマホを開く時間が、', {'color': SOFT})],
            [('そのまま', {'color': SOFT}), ('勉強の時間', {'color': WHITE}), ('になる', {'color': SOFT})]],
        110, WHITE, y=200, h=640, lh=1.6)
    small(s, '私たちの目標', 940, SOFT, size=30)
    return s


# 19 objection (new)
S(24, 'You may think: "There are already study apps." Yes, there are. But Zone NOW is different.',
  '「勉強アプリなら、もうあるのでは？」と思うかもしれません。たしかにあります。でも、ゾーンNOWは違います。')
def s24(prs):
    s = add_slide(prs, BLACK)
    small(s, 'きっと、こう思っているはず', 130, SOFT, size=40)
    big(s, ['「勉強アプリなら、', 'もうあるのでは？」'], 120, WHITE, y=200, h=700, lh=1.5)
    return s


SCRIPT.pop(994, None)

SCRIPT[3] = ('The answer is 92%. We asked 167 students. 92% could not study as planned because of social media. And 90% said they wanted to study, but could not start.',
             '答えは92%です。167人の学生に聞きました。92%が、SNSに負けて予定どおり勉強できませんでした。そして90%が、勉強したいのに始められませんでした。')
SCRIPT[7] = ('I have the same experience. I wanted to study. I opened my phone to check the time.',
             '私もそうでした。勉強しようとして、時間を見るためにスマホを開きました。')

# 2 number quiz
SCRIPT[2] = ('Look at this number. What do you think it is?', 'この数字、何だと思いますか？')
def s02(prs):
    s = add_slide(prs, BLACK)
    big(s, [[('92', {'size': 520, 'font': SERIF}), ('%', {'size': 170, 'font': SERIF, 'color': SOFT})]], 520, WHITE, y=60, h=700, lh=1.0, font=SERIF)
    big(s, 'この数字、何だと思いますか？', 64, SOFT, y=790, h=140)
    return s

# 4 empathy question
SCRIPT[6] = ('Maybe you have the same experience. You lost to social media, and your plan fell apart.',
             'みなさんにも、同じ経験があるかもしれません。SNSの誘惑に負けて、計画が崩れたことです。')
def s06(prs):
    s = add_slide(prs, BLACK)
    big(s, [[('みなさんにも、', {})], [('ありませんか？', {})], [('SNS', {'color': ORANGE_D}), ('に負けて、', {'size': 84, 'color': SOFT}), ('計画', {'size': 84, 'color': SOFT}), ('が崩れたこと', {'size': 84, 'color': SOFT})]],
        130, WHITE, y=130, h=820, lh=1.45)
    return s


# 3 reveal 92% (explained)
SCRIPT[3] = ('The answer is 92%. We asked 167 high school students. 92% could not study as planned because of social media.',
             '答えは92%です。167人の高校生に聞きました。92%が、SNSに負けて予定どおり勉強できませんでした。')
def s03(prs):
    s = add_slide(prs, RED_BG)
    text(s, 96, 100, 900, 520, [[('92', {'size': 420, 'font': SERIF}), ('%', {'size': 140, 'font': SERIF})]],
         420, WHITE, SERIF, True, 'c', 'm', 1.0)
    size, gx, gy = 96, 28, 44
    x0, y0 = 1010, 190
    for i in range(10):
        x = x0 + (i % 5) * (size + gx); y = y0 + (i // 5) * (size + gy + 20)
        if i < 9: person(s, x, y, size, fill=WHITE)
        else: person(s, x, y, size, line='FFB199', line_w=6)
    text(s, 1010, 480, 700, 60, '10人中、約9人', 36, 'FFD9CC', SANS, True, 'l', 'm')
    big(s, ['高校生の92%が、SNSに負けて', '予定どおりに勉強できなかった'], 60, WHITE, y=660, h=220, lh=1.35)
    small(s, 'n＝167（高校生）', 940, 'FFD9CC')
    return s

# 4 other data: 90%
SCRIPT[4] = ('We have other data too. We asked 68 students. 90% said they wanted to study, but could not start.',
             '他にもデータがあります。68人の学生に聞きました。90%が、勉強したいのに始められませんでした。')
def s04(prs):
    s = add_slide(prs, RED_BG)
    text(s, 144, 100, 1400, 60, '他にも、こんなデータがあります', 40, 'FFD9CC', SANS, True, 'l', 'm')
    text(s, 144, 160, 1632, 500, [[('90', {'size': 420, 'font': SERIF}), ('%', {'size': 140, 'font': SERIF})]],
         420, WHITE, SERIF, True, 'c', 'm', 1.0)
    big(s, '勉強しなきゃと思っても、始められない', 60, WHITE, y=690, h=140)
    small(s, 'n＝68', 940, 'FFD9CC')
    return s

# 5 summary
SCRIPT[5] = ('So, about 9 out of 10 students cannot study as they plan. This is a big problem.',
             'つまり、約9割の学生が、計画どおりに勉強できていません。これは、大きな問題です。')
def s05(prs):
    s = add_slide(prs, BLACK)
    for y, n, lab in [(130, '92', '予定どおりに勉強できなかった'), (310, '90', '勉強しなきゃと思っても始められない')]:
        text(s, 144, y, 560, 160, [[(n, {'size': 130, 'font': SERIF}), ('%', {'size': 56, 'font': SERIF, 'color': SOFT})]],
             130, ORANGE_D, SERIF, True, 'r', 'm', 1.0)
        text(s, 740, y, 1100, 160, lab, 56, WHITE, SANS, True, 'l', 'm')
    rect(s, 144, 540, 1632, 4, DCARD)
    big(s, 'これは、大きな問題です', 100, WHITE, y=600, h=300)
    return s


# ================= v5: new / changed slides =================
IMG = ROOT + '/v5/img/'
def pic(s, f, x, y, w=None, h=None):
    return s.shapes.add_picture(IMG + f, px(x), px(y), px(w) if w else None, px(h) if h else None)

# --- title with App Store badge
def n01(prs):
    s = add_slide(prs, BLACK)
    big(s, 'ゾーンNOW', 240, WHITE, y=170, h=420, font=SERIF, lh=1.0)
    rect(s, 880, 620, 160, 10, BLUE)
    big(s, '勉強の動画だけが流れるアプリ', 56, SOFT, y=670, h=100)
    rrect(s, 700, 800, 520, 90, fill=BLUE, radius=45)
    text(s, 700, 800, 520, 90, 'App Storeで公開中', 40, WHITE, SANS, True, 'c', 'm')
    small(s, 'リープデイ　新垣琉伍', 960)
    return s

# --- 7: I have the same problem (9 of 10 icons, one is me)
def n07(prs):
    s = add_slide(prs, LIGHT)
    big(s, '私も同じ課題を抱えています', 84, NAVY, y=120, h=160)
    size, gap = 130, 56
    total = 10 * size + 9 * gap
    x0 = (1920 - total) / 2
    for i in range(10):
        x = x0 + i * (size + gap)
        if i == 9: person(s, x, 380, size, line='B8C2F0', line_w=6)
        elif i == 4: person(s, x, 380, size, fill=NAVY)
        else: person(s, x, 380, size, fill=ORANGE_L)
    text(s, x0 + 4 * (size + gap) - 80, 545, size + 160, 60, '私', 44, NAVY, SANS, True, 'c', 'm')
    big(s, 'SNSに負けて、勉強を始められない', 60, ORANGE_L, y=720, h=120)
    return s

# --- 8: 0:00 -> 1:00
def n08(prs):
    s = add_slide(prs, LIGHT)
    pic(s, 'clock.png', 200, 330, 70, 70)
    text(s, 150, 400, 400, 130, '0:00', 100, NAVY, SERIF, True, 'c', 'm')
    text(s, 150, 540, 400, 60, '時間を確認しただけ', 34, MUTED, SANS, False, 'c', 'm')
    arrow_right(s, 590, 440, 130, 90, BLUE)
    text(s, 575, 400, 160, 50, 'SNS', 34, BLUE, SANS, True, 'c', 'm')
    rrect(s, 790, 190, 1000, 700, fill=WHITE, line='D5DBF5', line_w=4, radius=56)
    text(s, 790, 300, 1000, 280, '1:00', 270, ORANGE_L, SERIF, True, 'c', 'm', 1.0)
    text(s, 790, 590, 1000, 90, '気づいたら、SNSで1時間', 60, NAVY, SANS, True, 'c', 'm')
    for f, x, y, w, h in [('x.png', 850, 240, 130, 130), ('tiktok.png', 1590, 240, 130, 130), ('insta.png', 850, 730, 130, 130), ('yt.png', 1590, 730, 130, 130)]:
        pic(s, f, x, y, w, h)
    return s

# --- 13: how it works (3 phones)
def n13(prs):
    s = add_slide(prs, BLUE)
    h, w = 730, 730 * 696 / 1506
    for i, (f, head, sub) in enumerate([('ph_watch.png', '見る', '勉強の動画だけが流れる'),
                                        ('ph_tap.png', '押す', '勉強が始まる'),
                                        ('ph_ask.png', '質問', 'AIに質問できる')]):
        cx = 360 + i * 600
        rrect(s, cx - w / 2 - 12, 48, w + 24, h + 24, fill=WHITE, radius=44)
        pic(s, f, cx - w / 2, 60, w, h)
        ellipse(s, cx - 215, 850, 90, 90, fill=ORANGE_D)
        text(s, cx - 215, 850, 90, 90, str(i + 1), 52, WHITE, SERIF, True, 'c', 'm')
        text(s, cx - 110, 838, 360, 70, head, 60, WHITE, SANS, True, 'l', 'm')
        text(s, cx - 110, 906, 400, 50, sub, 32, 'DDE3FF', SANS, False, 'l', 'm')
    return s

# --- 14: try it (video screenshot + QR)
def n14(prs):
    s = add_slide(prs, BLACK)
    pic(s, 'video.png', 260, 40, 1000 * 592 / 1280 * 0.98, 1000)
    rrect(s, 1000, 170, 640, 640, fill=WHITE, radius=44)
    pic(s, 'qr.png', 1040, 210, 560, 560)
    text(s, 1000, 840, 640, 80, 'QRコードで試せます', 48, WHITE, SANS, True, 'c', 'm')
    return s

# --- 20: assets (creators / videos)
def n20(prs):
    s = add_slide(prs, LIGHT)
    for x, n, unit, lab in [(144, '80', '人', 'クリエイター'), (976, '850', '本', '動画'), ]:
        text(s, x, 220, 800, 480, [[(n, {'size': 300, 'font': SERIF}), (unit, {'size': 100, 'font': SERIF})]],
             300, BLUE, SERIF, True, 'c', 'm', 1.0)
        text(s, x, 700, 800, 90, lab, 56, NAVY, SANS, True, 'c', 'm')
    rect(s, 958, 260, 4, 500, 'C9D2F0')
    big(s, 'もう、動画はそろっています', 60, MUTED, y=830, h=120)
    return s

# --- 21: market (no on-slide flag)
def n21(prs):
    s = add_slide(prs, NAVY)
    text(s, 144, 100, 700, 60, '市場', 36, SOFT, SANS, True, 'l', 'm')
    text(s, 144, 140, 1632, 480, [[('590', {'size': 380, 'font': SERIF}), ('万人', {'size': 130, 'font': SERIF, 'color': SOFT})]],
         380, WHITE, SERIF, True, 'c', 'm', 1.0)
    total = 1632; w1 = total * 306 / 591
    rrect(s, 144, 650, w1, 100, fill=BLUE, radius=20)
    rrect(s, 144 + w1 + 6, 650, total - w1 - 6, 100, fill=DCARD, radius=20)
    text(s, 144, 650, w1, 100, '中学生  約306万人', 40, WHITE, SANS, True, 'c', 'm')
    text(s, 144 + w1 + 6, 650, total - w1 - 6, 100, '高校生  約285万人', 40, WHITE, SANS, True, 'c', 'm')
    big(s, '日本の中高生', 60, WHITE, y=790, h=110)
    small(s, '出典：文部科学省 学校基本調査', 975, SOFT, size=28)
    return s

# --- 23: scale (1% of students)
def n23(prs):
    s = add_slide(prs, BLUE)
    text(s, 144, 130, 1632, 90, '中高生の1%（約5.9万人）が使うと', 56, 'DDE3FF', SANS, True, 'c', 'm')
    text(s, 144, 240, 1632, 520, [[('月 ', {'size': 120, 'font': SANS}), ('60', {'size': 400, 'font': SERIF}), ('万円', {'size': 140, 'font': SERIF})]],
         400, WHITE, SERIF, True, 'c', 'm', 1.0)
    text(s, 144, 790, 1632, 80, '年にすると、約700万円', 56, WHITE, SANS, True, 'c', 'm')
    small(s, '※基本シナリオの損益表をもとにした試算', 960, 'C9D2FF', size=28)
    return s

# --- 25: comparison table (start / continue)
def mark(s, kind, cx, cy, color):
    if kind == 'double':
        ellipse(s, cx - 70, cy - 70, 140, 140, None, color, 10)
        ellipse(s, cx - 38, cy - 38, 76, 76, None, color, 10)
    elif kind == 'circle':
        ellipse(s, cx - 55, cy - 55, 110, 110, None, color, 12)
    else:
        shape(s, MSO_SHAPE.ISOSCELES_TRIANGLE, cx - 62, cy - 58, 124, 108, None, color, 12)

def n25(prs):
    s = add_slide(prs, LIGHT)
    text(s, 144, 50, 1632, 110, 'ゾーンNOWが強いのは、「始める」こと', 64, NAVY, SANS, True, 'c', 'm')
    cols = [1130, 1560]
    for cx, t in zip(cols, ['勉強を始める', '勉強を続ける']):
        text(s, cx - 220, 210, 440, 100, t, 48, MUTED, SANS, True, 'c', 'm')
    rect(s, 144, 330, 1632, 4, 'C9D2F0')
    rows = [('ゾーンNOW', BLUE, ('double', 'circle'), 380, True),
            ('その他の学習アプリ', MUTED, ('triangle', 'double'), 640, False)]
    for name, color, (m1, m2), y, hi in rows:
        if hi: rrect(s, 144, y, 1632, 230, fill=CARD, radius=40)
        text(s, 190, y, 700, 230, name, 56, NAVY if hi else MUTED, SANS, True, 'l', 'm')
        mark(s, m1, cols[0], y + 115, color)
        mark(s, m2, cols[1], y + 115, color)
    return s

# --- 27: next steps (no creators)
def n27(prs):
    s = add_slide(prs, NAVY)
    text(s, 144, 100, 700, 60, '今後の展望', 36, SOFT, SANS, True, 'l', 'm')
    for i, t in enumerate(['アプリを、もっと良くする', '一緒にやる仲間を、集める']):
        x = 144 + i * 836
        rrect(s, x, 220, 796, 640, fill=DCARD, radius=48)
        ellipse(s, x + 60, 280, 110, 110, fill=BLUE)
        text(s, x + 60, 280, 110, 110, str(i + 1), 62, WHITE, SERIF, True, 'c', 'm')
        text(s, x + 60, 450, 700, 300, t, 52, WHITE, SANS, True, 'l', 'm', 1.4)
    return s

# --- 28: ask (no flag note)
def n28(prs):
    s = add_slide(prs, BLUE)
    text(s, 144, 100, 1000, 60, 'お願い　意見・感想がほしい', 36, 'DDE3FF', SANS, True, 'l', 'm')
    text(s, 144, 220, 1000, 500, ['使って、', '感想を聞かせてください'], 84, WHITE, SANS, True, 'l', 'm', 1.4)
    text(s, 144, 780, 1000, 80, 'App Storeで公開中', 56, 'DDE3FF', SANS, True, 'l', 'm')
    rrect(s, 1180, 200, 600, 600, fill=WHITE, radius=40)
    pic(s, 'qr.png', 1220, 240, 520, 520)
    text(s, 1180, 830, 600, 70, 'QRコードから', 44, WHITE, SANS, True, 'c', 'm')
    return s


# ================= v5 order + scripts =================
SC = {
 'n01': ('This is Zone NOW. It is on the App Store now.', 'ゾーンNOWです。App Storeで公開中です。'),
 's02': SCRIPT[2], 's03': SCRIPT[3], 's04': SCRIPT[4], 's05': SCRIPT[5], 's06': SCRIPT[6],
 'n07': ('I have the same problem. I lose to social media, and I cannot start to study.', '私も同じ課題を抱えています。SNSに負けて、勉強を始められません。'),
 'n08': ('I opened my phone only to check the time. Then, one hour passed.', '時間を確認するだけのつもりでした。気づいたら、1時間たっていました。'),
 's09': SCRIPT[9], 's10': SCRIPT[10], 's11': SCRIPT[11], 's12': SCRIPT[12],
 'n13': ('Watch: only study videos play. Tap: you start studying. Ask: you can ask AI questions.', '見る：勉強の動画だけが流れます。押す：勉強が始まります。質問：AIに質問できます。'),
 'n14': ('Please try it. You can scan this QR code.', 'ぜひ試してください。このQRコードから使えます。'),
 's16': SCRIPT[16], 's17': SCRIPT[17], 's18': SCRIPT[18],
 'n20': ('We already have 80 creators and 850 videos.', 'すでにクリエイター80人、動画850本があります。'),
 'n21': ('Japan has about 5.9 million junior high and high school students.', '日本には、中高生が約590万人います。'),
 's21': SCRIPT[21],
 'n22': ('More users bring more creators. More creators bring more users. And more users make companies want to advertise.', 'ユーザーが増えると、クリエイターが増えます。クリエイターが増えると、ユーザーも増えます。ユーザーが増えると、企業が広告を出したくなります。'),
 'n23': ('If 1% of them use Zone NOW, we can make about 600,000 yen a month.', '中高生の1%が使うと、月に約60万円になります。'),
 's24': ('You may think: "There are already study apps."', '「勉強アプリなら、もうあるのでは？」と思うかもしれません。'),
 'n25': ('Zone NOW is strongest at helping you start, and good at helping you continue. Other study apps are strong at continuing, but not at starting.', 'ゾーンNOWは、勉強を始めるのが一番得意で、続けるのも得意です。他の学習アプリは、続けるのは得意ですが、始めるのは得意ではありません。'),
 's26': SCRIPT[26],
 'n27': ('Next, we will improve the app and find teammates.', '次は、アプリの改善と、仲間集めです。'),
 'n28': SCRIPT[29],
 's30': SCRIPT[30],
}
ORDER = ['n01','s02','s03','s04','s05','s06','n07','n08','s09','s10','s11','s12','n13','n14',
         's16','s17','s18','n20','n21','s21','n22','n23','s24','n25','s26','n27','n28','s30']
APPX = ['s22','s31','s32','s33']

# --- flywheel: more users -> more creators -> more users; more users -> advertisers
def n22(prs):
    s = add_slide(prs, LIGHT)
    text(s, 144, 60, 1632, 100, 'ユーザーが増えるほど、強くなる', 64, NAVY, SANS, True, 'c', 'm')
    for x, t, fill in [(160, 'ユーザー', BLUE), (1080, 'クリエイター', NAVY)]:
        rrect(s, x, 250, 680, 240, fill=fill, radius=60)
        text(s, x, 250, 680, 240, t, 72, WHITE, SANS, True, 'c', 'm')
    arrow_right(s, 850, 300, 140, 70, 'AEBBFF')
    sh = arrow_right(s, 850, 380, 140, 70, 'AEBBFF')
    sh.rotation = 180
    text(s, 700, 190, 440, 60, 'お互いを増やす', 38, MUTED, SANS, True, 'c', 'm')
    d = arrow_right(s, 370, 560, 120, 90, 'AEBBFF')
    d.rotation = 90
    text(s, 540, 560, 900, 90, '増えると、広告が集まる', 52, MUTED, SANS, True, 'l', 'm')
    rrect(s, 160, 760, 680, 200, fill=ORANGE_L, radius=60)
    text(s, 160, 760, 680, 200, '広告を出したい企業', 60, WHITE, SANS, True, 'c', 'm')
    return s

# --- strengths (2 points)
def n_strength(prs):
    s = add_slide(prs, LIGHT)
    text(s, 144, 60, 1632, 110, 'ゾーンNOWの強み', 64, NAVY, SANS, True, 'c', 'm')
    cards = [(144, CARD, NAVY, MUTED, '誘惑がない', '勉強の動画だけが流れる', None),
             (976, BLUE, WHITE, 'DDE3FF', '始めるきっかけがある', '動画から1タップで、勉強が始まる', '79%')]
    for i, (x, fill, hc, sc, head, sub, stat) in enumerate(cards):
        rrect(s, x, 220, 800, 740, fill=fill, radius=56)
        ellipse(s, x + 56, 270, 100, 100, fill=(BLUE if i == 0 else WHITE))
        text(s, x + 56, 270, 100, 100, str(i + 1), 56, (WHITE if i == 0 else BLUE), SERIF, True, 'c', 'm')
        text(s, x + 56, 410, 700, 130, head, 68, hc, SANS, True, 'l', 'm')
        text(s, x + 56, 550, 700, 120, sub, 40, sc, SANS, False, 'l', 'm', 1.3)
        if i == 0:
            text(s, x + 56, 690, 700, 170, [[('850', {'size': 150, 'font': SERIF}), (' 本の勉強動画', {'size': 36, 'font': SANS})]],
                 150, BLUE, SERIF, True, 'l', 'm', 1.0)
            text(s, x + 56, 860, 700, 50, 'クリエイター80人が投稿', 28, MUTED, SANS, False, 'l', 'm')
        if stat:
            text(s, x + 56, 690, 700, 170, [[(stat, {'size': 150, 'font': SERIF}), (' が初回で勉強を始めた', {'size': 36, 'font': SANS})]],
                 150, WHITE, SERIF, True, 'l', 'm', 1.0)
            text(s, x + 56, 860, 700, 50, '初めて使った57人のうち45人', 28, 'DDE3FF', SANS, False, 'l', 'm')
    return s

# --- competition, 2 slides (people + wall metaphor)
def _wall(s, color):
    rrect(s, 880, 240, 32, 660, fill=color, radius=12)
    text(s, 745, 175, 300, 60, '始める', 42, color, SANS, True, 'c', 'm')

def _other_box(s, strong):
    a = arrow_right(s, 1360, 610, 80, 70, 'AEBBFF'); a.rotation = 90
    rrect(s, 1030, 730, 750, 150, fill=(MUTED if strong else CARD), radius=40)
    text(s, 1030, 730, 750, 150, '他の勉強アプリ', 52, (WHITE if strong else MUTED), SANS, True, 'c', 'm')

def n_cmp1(prs):
    s = add_slide(prs, LIGHT)
    big(s, '勉強アプリは、始められる人に効果がある', 60, NAVY, y=40, h=130)
    for i in range(9):
        person(s, 250 + (i % 3) * 170, 300 + (i // 3) * 170, 120, fill=ORANGE_L)
    text(s, 180, 810, 600, 70, '始められない人  90%', 46, ORANGE_L, SANS, True, 'c', 'm')
    small(s, 'n＝68', 975, MUTED, size=24)
    _wall(s, ORANGE_L)
    person(s, 1330, 330, 150, fill=NAVY)
    text(s, 1055, 505, 700, 70, '始められる人  10%', 42, NAVY, SANS, True, 'c', 'm')
    _other_box(s, True)
    return s

def n_cmp2(prs):
    s = add_slide(prs, LIGHT)
    big(s, 'ゾーンNOWは、始めるきっかけをつくる', 60, NAVY, y=40, h=130)
    for i in range(2):
        person(s, 250 + i * 170, 300, 120, fill=ORANGE_L)
    text(s, 140, 440, 500, 70, '始められなかった人', 38, MUTED, SANS, True, 'c', 'm')
    _wall(s, 'F2B9A6')
    a = arrow_right(s, 590, 300, 560, 160, BLUE)
    text(s, 590, 300, 440, 160, 'ゾーンNOW', 52, WHITE, SANS, True, 'c', 'm')
    for i in range(8):
        person(s, 1230 + (i % 4) * 140, 250 + (i // 4) * 150, 100, fill=BLUE)
    text(s, 1110, 535, 700, 70, '初めて使った人の79%が、勉強を始めた', 36, BLUE, SANS, True, 'c', 'm')
    _other_box(s, False)
    return s

# --- target
def n_target(prs):
    s = add_slide(prs, LIGHT)
    text(s, 144, 70, 900, 60, 'ターゲット', 40, MUTED, SANS, True, 'l', 'm')
    person(s, 190, 250, 420, fill=ORANGE_L)
    text(s, 90, 700, 620, 70, '中学生・高校生', 50, NAVY, SANS, True, 'c', 'm')
    text(s, 800, 200, 1000, 480, ['勉強したいのに、', 'SNSに負けて、', '始められない'], 100, NAVY, SANS, True, 'l', 'm', 1.25)
    for i, (num, lab, note) in enumerate([('92%', '予定どおり勉強できなかった', '高校生 n＝167'),
                                          ('90%', '勉強しなきゃと思っても、始められない', 'n＝68')]):
        x = 800 + i * 500
        rrect(s, x, 715, 470, 275, fill=CARD, radius=36)
        text(s, x + 36, 725, 400, 120, num, 90, ORANGE_L, SERIF, True, 'l', 'm', 1.0)
        text(s, x + 36, 845, 410, 80, lab, 26, NAVY, SANS, True, 'l', 'm', 1.2)
        text(s, x + 36, 935, 410, 40, note, 22, MUTED, SANS, False, 'l', 'm')
    return s

# --- how users use it: plan time, open 1 minute before, start
def n_usage(prs):
    s = add_slide(prs, LIGHT)
    text(s, 144, 70, 1000, 60, 'ユーザーの使い方', 40, MUTED, SANS, True, 'l', 'm')
    big(s, '決めた時間の1分前に、ゾーンNOWを見る', 64, NAVY, y=140, h=150)
    # plan chip (decided in advance)
    rrect(s, 460, 310, 1000, 110, fill=CARD, radius=55)
    text(s, 460, 310, 1000, 110, '先に決める：19:00に勉強する', 48, NAVY, SANS, True, 'c', 'm')
    # timeline in time order: 18:59 -> 19:00
    xs = [260, 1140]; w = 520
    cards = [('1分前', '18:59', 'ゾーンNOWを見る', BLUE, 'DDE3FF', WHITE),
             ('時間になったら', '19:00', '勉強を始める', CARD, MUTED, NAVY)]
    for x, (a, b, c, fill, sub, main) in zip(xs, cards):
        rrect(s, x, 470, w, 440, fill=fill, radius=56)
        text(s, x, 495, w, 70, a, 42, sub, SANS, True, 'c', 'm')
        text(s, x, 580, w, 170, b, 120, main, SERIF, True, 'c', 'm', 1.0)
        text(s, x, 770, w, 90, c, 46, main, SANS, True, 'c', 'm')
    arrow_right(s, 840, 650, 160, 80, 'AEBBFF')
    small(s, '※時間は例', 980, MUTED, size=26)
    return s

# --- 44% / 34% with "1 month" shown
def n_cont(prs):
    s = s17(prs)
    text(s, 144, 70, 1632, 80, '50人が、1か月使った', 48, MUTED, SANS, True, 'c', 'm')
    return s

# --- 3 step slides on light background (one phone, active step highlighted)
def n_step(prs, k):
    s = add_slide(prs, LIGHT)
    items = [('ph_watch.png', '見る', '勉強の動画だけが流れる'),
             ('ph_tap.png', '押す', '勉強が始まる'),
             ('ph_ask.png', '質問', 'AIに質問できる')]
    h = 940; w = h * 696 / 1506
    cx = 600
    rrect(s, cx - w / 2 - 14, 70 - 14, w + 28, h + 28, fill=CARD, radius=48)
    pic(s, items[k][0], cx - w / 2, 70, w, h)
    for i, (f, head, sub) in enumerate(items):
        y = 230 + i * 250
        on = (i == k)
        ellipse(s, 1040, y, 120, 120, fill=ORANGE_D if on else 'F3C9BA')
        text(s, 1040, y, 120, 120, str(i + 1), 70, WHITE, SERIF, True, 'c', 'm')
        text(s, 1200, y - 8, 660, 90, head, 80, NAVY if on else '9AA3C4', SANS, True, 'l', 'm')
        text(s, 1200, y + 76, 700, 60, sub, 40, MUTED if on else 'A9B0CC', SANS, False, 'l', 'm')
    return s
def n_step1(prs): return n_step(prs, 0)
def n_step2(prs): return n_step(prs, 1)
def n_step3(prs): return n_step(prs, 2)

# --- 3 step slides, navy version (matches slides 12/13/17)
def n_stepN(prs, k):
    s = add_slide(prs, NAVY)
    items = [('ph_watch.png', '見る', '勉強の動画だけが流れる'),
             ('ph_tap.png', '押す', '勉強が始まる'),
             ('ph_ask.png', '質問', 'AIに質問できる')]
    h = 940; w = h * 696 / 1506
    cx = 600
    rrect(s, cx - w / 2 - 14, 70 - 14, w + 28, h + 28, fill='3A4690', radius=48)
    pic(s, items[k][0], cx - w / 2, 70, w, h)
    for i, (f, head, sub) in enumerate(items):
        y = 230 + i * 250
        on = (i == k)
        ellipse(s, 1040, y, 120, 120, fill=ORANGE_D if on else '4B3F5E')
        text(s, 1040, y, 120, 120, str(i + 1), 70, WHITE if on else '9AA3C4', SERIF, True, 'c', 'm')
        text(s, 1200, y - 8, 660, 90, head, 80, WHITE if on else '7480B8', SANS, True, 'l', 'm')
        text(s, 1200, y + 76, 700, 60, sub, 40, 'DDE3FF' if on else '7480B8', SANS, False, 'l', 'm')
    return s
def n_stepN1(prs): return n_stepN(prs, 0)
def n_stepN2(prs): return n_stepN(prs, 1)
def n_stepN3(prs): return n_stepN(prs, 2)
