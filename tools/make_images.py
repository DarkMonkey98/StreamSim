"""Regenerate README explainer images. Every build: add a vXXX.png card here."""
from PIL import Image, ImageDraw, ImageFont
import textwrap, os
D = os.path.join(os.path.dirname(__file__), '..', 'docs')
FB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
FR = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
BG=(18,14,32); CARD=(32,26,54); PUR=(145,71,255); CY=(62,166,255); PK=(255,105,180)
GR=(83,252,24); WH=(240,238,250); MU=(170,162,200); OR=(255,140,40)
def font(sz,b=True): return ImageFont.truetype(FB if b else FR, sz)
def canvas(w=1280,h=720):
    im=Image.new('RGB',(w,h),BG); d=ImageDraw.Draw(im)
    for i in range(h):
        t=i/h; d.line([(0,i),(w,i)],fill=(int(18+22*t),int(14+8*t),int(32+38*t)))
    return im,d
def title(d,t,sub):
    d.text((64,48),t,font=font(52),fill=WH)
    d.text((64,118),sub,font=font(26,False),fill=MU)
    d.rounded_rectangle([64,162,220,170],4,fill=PUR)
def card(d,x,y,w,h,head,body,accent=PUR):
    d.rounded_rectangle([x,y,x+w,y+h],18,fill=CARD,outline=(62,52,96),width=2)
    d.rounded_rectangle([x,y,x+10,y+h],5,fill=accent)
    d.text((x+30,y+22),head,font=font(29),fill=WH)
    yy=y+68
    for line in textwrap.wrap(body,34):
        d.text((x+30,yy),line,font=font(23,False),fill=MU); yy+=32
def save(im,name): im.save(os.path.join(D,name)); print(name)

if __name__ == '__main__':
    im,d=canvas(); title(d,'New in v1.4.0','Game-aware chat, phone companion, plugins, languages, desktop app.')
    card(d,64,220,360,360,'Game packs + sources','FPS, racing, horror, music and more vocabularies. Raid, YouTube, Kick and regular viewers each talk their own way.',CY)
    card(d,460,220,360,360,'Mobile companion','QR code in the app opens chat + controls on your phone over home Wi-Fi, token-protected.',PUR)
    card(d,856,220,360,360,'Plugins + languages','Install JSON chat packs and themes from the community. Chat in English, Spanish, Portuguese, or German.',GR)
    save(im,'v140.png')
