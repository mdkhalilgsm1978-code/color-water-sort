#!/usr/bin/env python3
"""Original procedural audio for Color Water Sort v1.0.1.
Five relaxing water/bubble tracks plus game SFX; no reused game audio."""
import math, os, subprocess, tempfile
import numpy as np

SR=44100
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MUSIC=os.path.join(ROOT,'public/assets/music')
SFX=os.path.join(ROOT,'public/assets/sfx')

def midi(m): return 440.0*2**((m-69)/12)
def env(n,a=.01,d=.25,sustain=.0):
    t=np.arange(n)/SR; e=np.ones(n)
    ai=min(n,int(a*SR)); e[:ai]=np.linspace(0,1,ai)**1.5
    # exponential decay toward sustain
    e*=sustain+(1-sustain)*np.exp(-t/max(d,.01))
    # tiny release
    ri=min(n,int(.015*SR)); e[-ri:]*=np.linspace(1,0,ri)
    return e

def add(buf,start,sig,pan=0.0):
    i=int(start*SR); 
    if i>=len(buf): return
    sig=sig[:len(buf)-i]
    l=math.sqrt((1-pan)/2); r=math.sqrt((1+pan)/2)
    buf[i:i+len(sig),0]+=sig*l; buf[i:i+len(sig),1]+=sig*r

def tone(buf,start,m,dur,amp=.12,kind='pluck',pan=0):
    n=int(dur*SR); t=np.arange(n)/SR; f=midi(m)
    if kind=='pad':
        sig=(np.sin(2*np.pi*f*t)+.35*np.sin(2*np.pi*f*2*t+.4)+.12*np.sin(2*np.pi*f*3*t))*env(n,.8,3.5,.55)
        sig*= .75+.25*np.sin(2*np.pi*.07*t)
    elif kind=='rhodes':
        sig=(np.sin(2*np.pi*f*t)+.28*np.sin(2*np.pi*f*2.01*t)*np.exp(-t*2)+.08*np.sin(2*np.pi*f*3.98*t)*np.exp(-t*5))*env(n,.008,1.3)
    elif kind=='box':
        sig=(np.sin(2*np.pi*f*t)+.22*np.sin(2*np.pi*f*3.01*t)*np.exp(-t*7)+.06*np.sin(2*np.pi*f*5.4*t)*np.exp(-t*12))*env(n,.003,.75)
    elif kind=='harp':
        sig=(np.sin(2*np.pi*f*t)+.42*np.sin(2*np.pi*f*2*t)+.16*np.sin(2*np.pi*f*3*t))*env(n,.004,1.15)
    elif kind=='bass':
        sig=(np.sin(2*np.pi*f*t)+.18*np.sin(2*np.pi*f*2*t))*env(n,.02,1.8,.18)
    else: # kalimba / marimba
        sig=(np.sin(2*np.pi*f*t)+.32*np.sin(2*np.pi*f*3.94*t)*np.exp(-t*9)+.10*np.sin(2*np.pi*f*2*t))*env(n,.004,.9)
    add(buf,start,sig*amp,pan)

def droplet(buf,start,base=900,amp=.05,pan=0,dur=.22,rise=True):
    n=int(dur*SR); t=np.arange(n)/SR
    f=base*(1+(.9 if rise else -.45)*(1-np.exp(-t*18)))
    phase=2*np.pi*np.cumsum(f)/SR
    sig=np.sin(phase)*env(n,.004,.09)*amp
    sig+=.25*np.sin(2*phase)*env(n,.003,.05)*amp
    add(buf,start,sig,pan)

def filtered_noise(n,rng,cut=1200):
    x=rng.normal(0,1,n)
    # FFT low-pass with smooth rolloff
    X=np.fft.rfft(x); fr=np.fft.rfftfreq(n,1/SR)
    X*=1/(1+(fr/cut)**2)
    y=np.fft.irfft(X,n)
    return y/(np.max(np.abs(y))+1e-9)

def waves(buf,rng,amp=.018,period=8):
    n=len(buf); t=np.arange(n)/SR
    noise=filtered_noise(n,rng,650)
    swell=(.45+.55*(.5+.5*np.sin(2*np.pi*t/period-1.2))**2)
    sig=noise*swell*amp
    # decorrelated gentle stereo
    buf[:,0]+=sig; buf[:,1]+=np.roll(sig,int(.11*SR))*.92

def bubbles(buf,rng,count,dur,amp=.035,lo=520,hi=1450):
    for _ in range(count):
        droplet(buf,rng.uniform(0,dur-.3),rng.uniform(lo,hi),amp*rng.uniform(.55,1.15),rng.uniform(-.75,.75),rng.uniform(.13,.3),True)

def finish(buf,path,bitrate='128k'):
    # Make loop seam gentle: crossfade final 0.35s toward opening texture.
    k=int(.35*SR); w=np.linspace(0,1,k)[:,None]
    buf[-k:]=(1-w)*buf[-k:]+w*buf[:k]
    peak=np.max(np.abs(buf)) or 1
    buf=np.tanh(buf/(peak*1.08))*.86
    with tempfile.NamedTemporaryFile(suffix='.wav',delete=False) as f: tmp=f.name
    # write 16-bit wav manually via ffmpeg raw input
    raw=(np.clip(buf,-1,1)*32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(SR),'-ac','2','-i','-','-codec:a','libmp3lame','-b:a',bitrate,path],input=raw,check=True)

TRACKS=[
 dict(name='01-dawn-lagoon',dur=32,bar=4.0,seed=1101,kind='pluck',chords=[[48,55,59,62],[45,52,55,60],[41,48,53,57],[43,50,55,59]],mel=[72,74,76,79,76,74,72,69,72,76,79,81,79,76,74,72],wave=.016,bub=42),
 dict(name='02-bubble-garden',dur=28,bar=3.5,seed=2202,kind='marimba',chords=[[50,57,61,64],[47,54,57,62],[43,50,55,59],[45,52,57,61]],mel=[74,78,81,78,76,74,71,74,78,83,81,78,76,78,74,71],wave=.010,bub=76),
 dict(name='03-moonlit-tide',dur=36,bar=4.5,seed=3303,kind='rhodes',chords=[[45,52,55,59],[41,48,53,57],[48,55,59,64],[43,50,53,59]],mel=[69,72,76,74,72,69,67,69,72,76,79,76,74,72,71,69],wave=.022,bub=34),
 dict(name='04-coral-rain',dur=30,bar=3.75,seed=4404,kind='box',chords=[[41,48,53,57],[43,50,55,58],[46,53,57,60],[48,55,60,64]],mel=[77,76,74,72,74,77,81,79,77,74,72,70,72,74,77,76],wave=.013,bub=58),
 dict(name='05-crystal-springs',dur=32,bar=4.0,seed=5505,kind='harp',chords=[[43,50,55,59],[40,47,52,55],[48,55,59,62],[50,57,62,66]],mel=[79,74,71,74,79,83,79,76,74,71,69,71,74,78,81,79],wave=.012,bub=64),
]

os.makedirs(MUSIC,exist_ok=True); os.makedirs(SFX,exist_ok=True)
for old in os.listdir(MUSIC):
    if old.endswith('.mp3'): os.remove(os.path.join(MUSIC,old))
for cfg in TRACKS:
    rng=np.random.default_rng(cfg['seed']); dur=cfg['dur']; bar=cfg['bar']
    buf=np.zeros((int(dur*SR),2))
    bars=int(dur/bar)
    for b in range(bars):
        chord=cfg['chords'][b%len(cfg['chords'])]; st=b*bar
        tone(buf,st,chord[0]-12,bar*1.05,.105,'bass',-.08)
        for j,m in enumerate(chord): tone(buf,st,m,bar*1.08,.038,'pad',(-.45,-.15,.18,.48)[j])
        # flowing arpeggio, pattern differs by track seed/kind
        arp=[chord[1]+12,chord[2]+12,chord[3]+12,chord[2]+12,chord[1]+12,chord[3]+12]
        for s in range(8):
            if (s+b)%7==6: continue
            tone(buf,st+s*bar/8,arp[s%len(arp)],bar/3,.045,cfg['kind'],(-.55,-.2,.25,.55)[s%4])
        # sparse relaxing melody: two notes per bar
        for q in range(2):
            m=cfg['mel'][(b*2+q)%len(cfg['mel'])]
            tone(buf,st+bar*(.12+q*.5),m,bar*.62,.105,cfg['kind'],(-.28,.3)[q])
    waves(buf,rng,cfg['wave'],period=bar*2)
    bubbles(buf,rng,cfg['bub'],dur,.026)
    finish(buf,os.path.join(MUSIC,cfg['name']+'.mp3'),'128k')
    print(cfg['name'],dur)

# ---- SFX ----
def save_sfx(name,buf,bitrate='96k'):
    peak=np.max(np.abs(buf)) or 1; buf=buf/peak*.88
    raw=(np.clip(buf,-1,1)*32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(SR),'-ac','2','-i','-','-codec:a','libmp3lame','-b:a',bitrate,os.path.join(SFX,name+'.mp3')],input=raw,check=True)
    print('sfx',name,len(buf)/SR)

# tap: glassy bubble pop
buf=np.zeros((int(.28*SR),2)); droplet(buf,0,760,.55,0,.24,True); droplet(buf,.035,1180,.22,.25,.16,True); save_sfx('tap',buf)
# pour: filtered stream + falling droplets
rng=np.random.default_rng(901); dur=.78; buf=np.zeros((int(dur*SR),2)); n=len(buf); t=np.arange(n)/SR
stream=filtered_noise(n,rng,2100)*np.sin(np.pi*np.clip(t/dur,0,1))**1.4*.34
buf[:,0]+=stream; buf[:,1]+=np.roll(stream,180)*.9
for i in range(13): droplet(buf,.05+i*.045+rng.uniform(0,.02),rng.uniform(650,1250),.16,rng.uniform(-.5,.5),.18,False)
save_sfx('pour',buf)
# splash: soft burst + droplets
rng=np.random.default_rng(902); dur=.9; buf=np.zeros((int(dur*SR),2)); n=len(buf); t=np.arange(n)/SR
burst=filtered_noise(n,rng,1500)*np.exp(-t*5.5)*.65; buf[:,0]+=burst; buf[:,1]+=np.roll(burst,260)*.92
for i in range(18): droplet(buf,.03+rng.uniform(0,.38),rng.uniform(520,1500),.18,rng.uniform(-.8,.8),.22,True)
save_sfx('splash',buf)
# win: rising bubble arpeggio + warm chord
buf=np.zeros((int(1.65*SR),2))
for i,m in enumerate([72,76,79,84,88]): tone(buf,i*.13,m,1.05,.20,'harp',(-.4,-.2,0,.25,.45)[i]); droplet(buf,i*.13+.03,700+i*180,.10,(-.4,-.2,0,.25,.45)[i],.2,True)
for m in [48,55,60,64]: tone(buf,.52,m,1.05,.075,'pad',0)
save_sfx('win',buf)
# invalid: low wobbling bubble
buf=np.zeros((int(.42*SR),2)); n=len(buf); t=np.arange(n)/SR; f=330-90*t+.0
sig=np.sin(2*np.pi*np.cumsum(f)/SR+ .35*np.sin(2*np.pi*13*t))*env(n,.006,.22)*.55; buf[:,0]+=sig;buf[:,1]+=sig*.92;save_sfx('invalid',buf)
# coin: droplet sparkle
buf=np.zeros((int(.55*SR),2)); droplet(buf,0,980,.35,-.25,.24,True); droplet(buf,.09,1390,.32,.25,.26,True); tone(buf,.09,88,.38,.13,'box',.15);save_sfx('coin',buf)
