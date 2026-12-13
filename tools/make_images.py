"""Regenerate README explainer images. Every build: add a vXXX.png card here.
Text is wrapped by measured pixel width and headings auto-shrink, so nothing
ever spills out of its card. Card height fits its content."""
from PIL import Image, ImageDraw, ImageFont
import os
D = os.path.join(os.path.dirname(__file__), '..', 'docs')
FB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
FR = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
BG=(18,14,32); CARD=(32,26,54); PUR=(145,71,255); CY=(62,166,255); PK=(255,105,180)
GR=(83,252,24); WH=(240,238,250); MU=(170,162,200); OR=(255,140,40); RD=(255,60,60)
def font(sz,b=True): return ImageFont.truetype(FB if b else FR, sz)
def canvas(w=1280,h=720):
    im=Image.new('RGB',(w,h),BG); d=ImageDraw.Draw(im)
    for i in range(h):
        t=i/h; d.line([(0,i),(w,i)],fill=(int(18+22*t),int(14+8*t),int(32+38*t)))
    return im,d
def wrap_px(d,text,f,maxw):
    words=text.split(); lines=[]; cur=''
    for w in words:
        trial=(cur+' '+w).strip()
        if d.textlength(trial,font=f)<=maxw or not cur: cur=trial
        else: lines.append(cur); cur=w
    if cur: lines.append(cur)
    return lines
def fit_font(d,text,maxw,start=29,minsz=18):
    sz=start
    while sz>minsz and d.textlength(text,font=font(sz))>maxw: sz-=1
    return font(sz)
def title(d,t,sub):
    d.text((64,48),t,font=fit_font(d,t,1152,52,30),fill=WH)
    yy=118
    for line in wrap_px(d,sub,font(26,False),1152):
        d.text((64,yy),line,font=font(26,False),fill=MU); yy+=34
    d.rounded_rectangle([64,yy+6,220,yy+14],4,fill=PUR)
    return yy+44
def card(d,x,y,w,h,head,body,accent=PUR):
    inner=w-56
    hf=fit_font(d,head,inner,29)
    lines=wrap_px(d,body,font(23,False),inner)
    need=22+36+10+len(lines)*32+20
    h=max(h,need)
    d.rounded_rectangle([x,y,x+w,y+h],18,fill=CARD,outline=(62,52,96),width=2)
    d.rounded_rectangle([x,y,x+10,y+h],5,fill=accent)
    d.text((x+30,y+22),head,font=hf,fill=WH)
    yy=y+68
    for line in lines:
        d.text((x+30,yy),line,font=font(23,False),fill=MU); yy+=32
    return h
def grid(name,t,sub,cards,cols=3):
    im,d=canvas(); y0=title(d,t,sub)
    gap=28; w=(1280-128-gap*(cols-1))//cols
    rows=(len(cards)+cols-1)//cols
    rh=(720-y0-48-gap*(rows-1))//rows if rows>1 else 380
    for i,(head,body,acc) in enumerate(cards):
        x=64+(i%cols)*(w+gap); y=y0+(i//cols)*(rh+gap)
        card(d,x,y,w,rh,head,body,acc)
    save(im,name)
def save(im,name): im.save(os.path.join(D,name)); print(name)

def banner():
    im,d=canvas()
    t='StreamSim'; f=font(120)
    d.text(((1280-d.textlength(t,font=f))/2,120),t,font=f,fill=WH)
    t='your own audience'; f=font(44,False)
    d.text(((1280-d.textlength(t,font=f))/2,268),t,font=f,fill=(191,148,255))
    for i,line in enumerate(['Stream OBS into it. A simulated crowd watches, remembers',
                             'the last 5 minutes, and chats like it means it.']):
        f=font(27,False); d.text(((1280-d.textlength(line,font=f))/2,352+i*38),line,font=f,fill=WH)
    chips=[('Twitch',PUR),('YouTube',RD),('Kick',GR),('Midnight',CY)]
    widths=[d.textlength(c,font=font(22))+64 for c,_ in chips]
    x=(1280-sum(widths)-3*18)/2
    for (c,col),w in zip(chips,widths):
        d.rounded_rectangle([x,486,x+w,538],26,fill=(16,14,24),outline=col,width=2)
        d.ellipse([x+18,504,x+34,520],fill=col)
        d.text((x+44,499),c,font=font(22),fill=WH); x+=w+18
    save(im,'banner.png')

def themes():
    im=Image.new('RGB',(1280,720),(10,10,14)); d=ImageDraw.Draw(im)
    sets=[('Twitch',PUR,(24,24,27)),('YouTube',RD,(24,24,24)),('Kick',GR,(16,20,16)),('Midnight',CY,(16,22,36))]
    msgs=[('ruby2002',PK,'that play a minute ago??'),('sleepyfrog',CY,'chat is moving today'),
          ('itsalex',(80,160,255),'when you said "finish the Civic" I felt that'),
          ('boostdrift42',OR,'W W W'),('mod_sarah',GR,'remember to hydrate everyone')]
    for i,(name,col,bg) in enumerate(sets):
        x=24+i*314; w=290
        d.rounded_rectangle([x,24,x+w,696],16,fill=bg,outline=col,width=2)
        d.text((x+24,44),name,font=font(34),fill=WH)
        d.rounded_rectangle([x+24,100,x+124,140],8,fill=(220,30,30))
        d.ellipse([x+38,113,x+52,127],fill=WH); d.text((x+60,108),'LIVE',font=font(20),fill=WH)
        d.ellipse([x+142,113,x+158,129],fill=col); d.text((x+166,106),'12,483',font=font(22),fill=col)
        yy=176
        for j in range(4):
            user,uc,msg=msgs[(i+j)%len(msgs)]
            d.text((x+24,yy),user+':',font=font(19),fill=uc)
            uw=d.textlength(user+': ',font=font(19))
            lines=wrap_px(d,msg,font(19,False),w-48-uw)
            d.text((x+24+uw,yy),lines[0],font=font(19,False),fill=WH)
            yy+=28
            for line in lines[1:]:
                d.text((x+40,yy),line,font=font(19,False),fill=WH); yy+=28
            yy+=26
        d.rounded_rectangle([x+24,624,x+164,672],10,fill=col)
        tc=(10,10,10) if col==GR else WH
        d.text((x+48,636),'Follow',font=font(21),fill=tc)
    save(im,'themes.png')

def overlay():
    im,d=canvas()
    t='your game here'; f=font(52)
    d.text(((1280-d.textlength(t,font=f))/2,240),t,font=f,fill=WH)
    msgs=[('ruby2002',PK,'that play a minute ago??'),('sleepyfrog',CY,'chat is moving today'),
          ('itsalex',(80,160,255),'when you said "finish the Civic" I felt that'),
          ('boostdrift42',OR,'W W W'),('mod_sarah',GR,'remember to hydrate everyone'),
          ('quietlurker99',MU,'been here an hour, no regrets')]
    yy=400
    for user,uc,msg in msgs:
        f=font(21,False)
        w=d.textlength(user+': ',font=font(21))+d.textlength(msg,font=f)+48
        d.rounded_rectangle([24,yy,24+w,yy+40],9,fill=(0,0,0))
        d.text((40,yy+8),user+':',font=font(21),fill=uc)
        d.text((40+d.textlength(user+': ',font=font(21)),yy+8),msg,font=f,fill=WH)
        yy+=48
    label='AI SIMULATED CHAT'; f=font(13)
    w=d.textlength(label,font=f)+22
    d.rounded_rectangle([1280-24-w,720-44,1280-24,720-14],15,fill=(0,0,0))
    d.text((1280-24-w+11,720-37),label,font=f,fill=(200,196,215))
    save(im,'overlay.png')

def how():
    im,d=canvas(); y0=title(d,'How StreamSim works','Your stream goes in. A crowd that watches it comes out.')
    steps=[('1 · OBS','Stream to localhost RTMP, key: stream',PUR),
           ('2 · StreamSim','Watches motion, light, color, screen text, mic',CY),
           ('3 · The crowd','220+ regulars react, remember, ask questions',PK),
           ('4 · OBS overlay','Chat only on your scene, small simulated label',GR)]
    w=(1280-128-3*44)//4
    for i,(h,b,acc) in enumerate(steps):
        x=64+i*(w+44)
        card(d,x,y0,w,250,h,b,acc)
        if i<3:
            ax=x+w+10; ay=y0+110
            d.polygon([(ax,ay),(ax,ay+30),(ax+24,ay+15)],fill=CY)
    yy=y0+300
    head='No account. No API key. Everything runs on your PC.'
    d.text((64,yy),head,font=fit_font(d,head,1152,32),fill=WH)
    for line in wrap_px(d,'Optional: add a local AI vision model (Ollama) and the crowd literally sees each frame.',font(24,False),1152):
        yy+=48; d.text((64,yy),line,font=font(24,False),fill=MU)
    save(im,'how-it-works.png')

def demo():
    msgs=[('mike1998',CY,'wait it says BOSS FIGHT - PHASE 2 on screen rn'),
          ('sarah_coffee',PK,'the orange glow in this arena is immaculate'),
          ('xcoffeechrisXx',GR,'still thinking about that huge play a minute ago'),
          ('erinpearl933',OR,'when you said "finish the Civic this year" I felt that'),
          ('quiet_reef',(160,110,255),'boss arc is officially canon chat'),
          ('tyler99',CY,'CLIP IT'),
          ('Paige_pixel',PK,'first time here, found this randomly and I am staying')]
    frames=[]
    for n in range(1,len(msgs)+1):
        im=Image.new('RGB',(900,620),(24,18,44)); d=ImageDraw.Draw(im)
        d.rounded_rectangle([24,24,876,596],18,fill=(14,14,20),outline=(62,52,96),width=2)
        d.text((52,48),'Stream Chat',font=font(30),fill=WH)
        label='AI SIMULATED'; f=font(18); w=d.textlength(label,font=f)+36
        d.rounded_rectangle([876-28-w,44,876-28,88],10,fill=PUR)
        d.text((876-28-w+18,55),label,font=f,fill=WH)
        yy=118
        for user,uc,msg in msgs[:n]:
            d.text((52,yy),user+':',font=font(22),fill=uc)
            uw=d.textlength(user+': ',font=font(22))
            lines=wrap_px(d,msg,font(22,False),876-52-28-uw)
            d.text((52+uw,yy),lines[0],font=font(22,False),fill=WH); yy+=32
            for line in lines[1:]:
                d.text((76,yy),line,font=font(22,False),fill=WH); yy+=32
            yy+=14
        frames.append(im)
    frames[0].save(os.path.join(D,'demo.gif'),save_all=True,append_images=frames[1:],duration=900,loop=0)
    print('demo.gif')

if __name__ == '__main__':
    banner(); themes(); overlay(); how(); demo()
    grid('setup.png','Set up in 3 minutes','Windows, Mac, Linux, or Docker.',[
        ('1 · Download','Grab the zip from Releases, unzip anywhere, run start.bat (Windows) or start.sh (Mac/Linux). Node + ffmpeg install themselves privately.',PUR),
        ('2 · Point OBS at it','OBS Settings, Stream, Custom: server rtmp://localhost:1935/live, key stream. Or use Virtual Camera, screen share, or the built-in demo scene.',CY),
        ('3 · Go live','Pick a theme, set your viewer count, name your stream. Add the overlay URL as an OBS Browser Source and practice like it is real.',GR)])
    grid('memory.png','Chat that actually watches','Anchored to your screen and your words, not random filler.',[
        ('Reads the screen','Local OCR picks up menus, scores and titles. Chat quotes what is literally on screen: "wait it says BOSS FIGHT - PHASE 2".',CY),
        ('Hears you','Mic speech becomes memory. Say "I want to finish the Civic" and chat brings it back up minutes later.',PK),
        ('5-minute memory','Events, streaks, topics and questions expire after 5 minutes, so callbacks always feel current.',PUR),
        ('Channel lore','Big moments get named by chat and become running jokes that persist between streams.',OR)],cols=2)
    grid('crowd.png','A crowd, not a chat generator','Lulls, surges, regulars, and names like real people pick.',[
        ('Breathing chat','Quiet stretches, sudden surges, thread replies, typo corrections, first-time chatters, clip-it moments.',PUR),
        ('Real-looking usernames','mike1998, sarah_coffee, xcoffeechrisXx, erinpearl933. Audited distribution: mostly lowercase, realistic digits and underscores.',CY),
        ('Persistent regulars','Top chatters are remembered between streams and greet you like returning viewers. Bots keep schedules and timezones.',GR),
        ('Viewer count that lives','Slow swells, dips in quiet moments, milestone celebrations at 100 / 1K / 10K viewers.',PK)],cols=2)
    grid('tools.png','Practice like it is real','Streamer-training tools built in.',[
        ('Starting soon','60-second countdown, chat files in and gets impatient, then the WE ARE LIVE surge.',PUR),
        ('Troll drill + coach','A troll acts up so you can practice the ban hammer. Dead-air coach nudges you privately when you go quiet.',OR),
        ('Recap card','End stream for peak viewers, top chatters, remembered moments and lore. Downloadable PNG to share.',GR)])
    grid('modes.png','Modes, games & real chat','Everything a real channel has, simulated honestly.',[
        ('Chat modes','Slow mode and sub-only mode, with chat complaining about both, naturally. Polls, predictions, redeems, commands.',PUR),
        ('Real chat sync-in','Twitch, Kick and YouTube chat flow IN, read-only. The crowd greets real chatters by name. StreamSim never posts as anyone.',CY),
        ('Themes','Twitch, YouTube, Kick and Midnight looks for the page, chat and overlay. Your profile picture and stream title up top.',PK),
        ('Question queue','Bots ask real questions and repeat them if ignored, so you practice answering chat out loud.',GR)],cols=2)
    grid('v130.png','New in v1.3.0','Chat hears your stream, sees your face, and your channel has a home.',[
        ('Sound + facecam','Beat, burst, drop and hush detection from stream audio. Facecam reactions when you laugh, leave, or lock in.',CY),
        ('Channel page','Followers graph, top regulars, channel emote, lore, and past-stream recaps saved like VODs.',PUR),
        ('One-click update','Bundled offline OCR, performance mode, emote economy, time-of-day crowd, and in-app download stats.',GR)])
    grid('v140.png','New in v1.4.0','Game-aware chat, phone companion, plugins, languages, desktop app.',[
        ('Game packs + sources','FPS, racing, horror, music and more vocabularies. Raid, YouTube, Kick and regular viewers each talk their own way.',CY),
        ('Mobile companion','QR code in the app opens chat + controls on your phone over home Wi-Fi, token-protected.',PUR),
        ('Plugins + languages','Install JSON chat packs and themes from the community. Chat in English, Spanish, Portuguese, or German.',GR)])
    grid('v141.png','New in v1.4.1','Quieter overlay label, README images fixed.',[
        ('Tiny corner label','The simulated-chat label is now a small, low-opacity pill in the bottom corner. Still readable, out of the way.',PUR),
        ('Images that load','README image URLs cache-busted so GitHub serves fresh copies instead of stale broken ones.',GR)],cols=2)
    grid('v142.png','New in v1.4.2','Overlay is just chat again.',[
        ('Chat only','The OBS overlay shows chat and nothing else — no viewer count, pinned box, or alert banners, like the first versions.',PUR),
        ('Alerts still in app','Follows, subs, raids and hype still show in the main window and play sounds there. The overlay stays clean.',GR)],cols=2)
