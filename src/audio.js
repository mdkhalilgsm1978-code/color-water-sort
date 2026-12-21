// Color Water Sort original water/bubble audio (v1.0.1): five new relaxing
// tracks + new tap/pour/splash/win SFX. Silenced during ads/background.
const TRACKS=['01-dawn-lagoon','02-bubble-garden','03-moonlit-tide','04-coral-rain','05-crystal-springs'];
const SFX=['tap','pour','splash','win','invalid','coin'];
class A{constructor(){this.ctx=null;this.reasons=new Set();this.wanted=false;this.music=null;this.sfx={};
 this.muted=localStorage.getItem('cws-muted')==='1';
 this.musicMuted=localStorage.getItem('cws-music-muted')==='1';
 this.track=(parseInt(localStorage.getItem('cws-music-track')||'0',10)||0)%TRACKS.length;}
init(){if(this.ctx){if(this.ctx.state==='suspended'&&!this.reasons.size)this.ctx.resume();}
 else{const AC=window.AudioContext||window.webkitAudioContext;if(AC){this.ctx=new AC();this.g=this.ctx.createGain();this.g.gain.value=.5;this.g.connect(this.ctx.destination);}}
 if(this.wanted)this._playMusic();
 for(const name of SFX)if(!this.sfx[name]){const a=new Audio('/assets/sfx/'+name+'.mp3');a.preload='auto';a.volume=name==='pour'?.8:.9;this.sfx[name]=a;}}
silence(r){this.reasons.add(r);if(this.music)this.music.pause();for(const a of Object.values(this.sfx))a.pause();if(this.ctx&&this.ctx.state==='running')try{this.ctx.suspend()}catch(e){}}
unsilence(r){this.reasons.delete(r);if(this.reasons.size)return;if(this.ctx&&this.ctx.state==='suspended')try{this.ctx.resume()}catch(e){}if(this.wanted)this._playMusic();}
silenceForAd(){this.silence('ad')}resumeAfterAd(){this.unsilence('ad')}
startMusic(){this.wanted=true;this._playMusic();}
_playMusic(){if(!this.wanted||this.musicMuted||this.reasons.size)return;
 if(!this.music){this.music=new Audio();this.music.volume=.42;this.music.preload='auto';
  this.music.addEventListener('ended',()=>{this.track=(this.track+1)%TRACKS.length;localStorage.setItem('cws-music-track',String(this.track));this.music.src='/assets/music/'+TRACKS[this.track]+'.mp3';this._playMusic();});
  this.music.src='/assets/music/'+TRACKS[this.track]+'.mp3';}
 const p=this.music.play();if(p&&p.catch)p.catch(()=>{});}
play(name){if(this.muted||this.reasons.size)return;const a=this.sfx[name];if(!a)return;
 try{a.currentTime=0;const p=a.play();if(p&&p.catch)p.catch(()=>{});}catch(e){}}
tap(){this.play('tap')}
pour(){this.play('pour')}
splash(){this.play('splash')}
win(){this.play('win')}
invalid(){this.play('invalid')}
coin(){this.play('coin')}
toggleMute(){this.muted=!this.muted;localStorage.setItem('cws-muted',this.muted?'1':'0');return this.muted;}
toggleMusic(){this.musicMuted=!this.musicMuted;localStorage.setItem('cws-music-muted',this.musicMuted?'1':'0');
 if(this.musicMuted){if(this.music)this.music.pause();}else this.startMusic();return this.musicMuted;}}
export const audio=new A();
