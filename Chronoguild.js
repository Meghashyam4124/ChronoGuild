/* =====================================================================
   CHRONOGUILD v3  -  Chronoguild.js
   Files (all in one folder):  index.html  Chronoguild.css  Chronodata.js  Chronoguild.js
   Folders next to them:  Assets/...   and   Cards Ref/...   (your existing folders)
   ===================================================================== */
let PAUSED=false;
let _rs=1;                                   // seeded game RNG: every client shares the seed, so all outcomes match
const seedRng=s=>{_rs=(s>>>0)||1};
const rng=()=>{_rs=(_rs+0x6D2B79F5)|0;let t=Math.imul(_rs^(_rs>>>15),1|_rs);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296};
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],sleep=async ms=>{await new Promise(r=>setTimeout(r,ms));while(PAUSED)await new Promise(r=>setTimeout(r,120))},R=a=>a[rng()*a.length|0],AR=a=>a[Math.random()*a.length|0],rnd=(a,b)=>a+Math.random()*(b-a);
const BW=1507,BH=1044;
/* ---- user settings (saved in the browser) ---- */
const DEF={mv:.8,sv:.9,music:1,sfx:1,shake:1,fx:1,diff:1,bg:1};
const S=Object.assign({},DEF,(()=>{try{return JSON.parse(localStorage.cgSet||'{}')}catch(e){return{}}})());
const saveS=()=>{try{localStorage.cgSet=JSON.stringify(S)}catch(e){}};
const ASSET={
  board:'Assets/Board/Board/Board 4 (Final Prototype).png',
  pawn:['Assets/Agents/chrono_mini_01.png','Assets/Agents/chrono_mini_02.png'],
  dice:'Assets/Dice/chrono_dice_0N.png',            // N = 1..6
  cards:'Cards Ref/'
};
const U=p=>encodeURI(p);
const IMG={pawn:[]};
ASSET.pawn.forEach((p,i)=>{const im=new Image();im.onload=()=>im.ok=1;im.src=U(p);IMG.pawn[i]=im});
const DIE=[];for(let i=1;i<=6;i++){const im=new Image();im.onload=()=>im.ok=1;im.src=U(ASSET.dice.replace('N',i));DIE[i]=im}
const CB={};CARDS.forEach(c=>CB[c.id]=c);GUILDS.forEach(g=>CB['G_'+g.id]={id:'G_'+g.id,f:g.f,n:g.n,t:'G',c:0});
const cimg=c=>U(ASSET.cards+(c.f||c)+'.png');
const TYPE={A:'Agent',T:'Technology',E:'Temporal Event',P:'Paradox',X:'Anomaly'};
const TCOL={A:'#38e8ff',T:'#ffd166',E:'#ff9d3d',P:'#ff3d6e',X:'#2ee6a6',G:'#ffd166'};
const ATT=['aqueduct','bronze','compass','cshield','electricity','genetic','memory','nano','press','steamengine','anchor'];
const NEED={};CARDS.forEach(c=>NEED[c.id]=c.t=='A'?'place':ATT.includes(c.id)?'own':0);
Object.assign(NEED,{fission:'any',fire:'any',titanic:'any',fixed:'any',singularity_ai:'opp',grandfather:'opp',butterfly:'own'});
const COL=['#38e8ff','#ff4fa3','#ffd166','#2ee6a6','#b48bff'];
const HUE=[0,0,-140,-35,85];                                   // pawn art tint for seats 3-5 (seats 1-2 use your two pawn images)
const STARTS={2:[0,53],3:[0,43,53],4:[0,8,43,53],5:[0,8,43,48,53]};   // start nodes by player count (spread along the timeline)
let CFG={np:2,mode:'solo',me:0,seats:[]},ME=0,np=2;
const isAI=p=>!!P[p].ai;
const isLocal=p=>!P[p].ai&&(CFG.mode!='online'||p==CFG.me);   // does THIS screen control seat p ?
const others=p=>P.map((_,i)=>i).filter(i=>i!=p);
const prevP=p=>(p+np-1)%np;
const anyOpp=(n,p)=>others(p).some(q=>n.a[q]>0);
const oppAt=(n,p)=>others(p).filter(q=>n.a[q]>0).sort((a,b)=>n.a[b]-n.a[a]||a-b)[0];   // strongest opponent on node n (undefined if none)
const foe=p=>others(p).sort((a,b)=>sc(b)-sc(a)||nodesOf(b).length-nodesOf(a).length||((a-p+np)%np)-((b-p+np)%np))[0];   // 'the rival' = leading opponent
let N,P,G,PREV={},NEWC=[];                                  // NEWC holds [seat,cardId] pairs for the deal animation
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=rng()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};

/* ---- derived rules helpers ---- */
const ctrl=n=>{let b=-1,m=0,t=false;n.a.forEach((v,i)=>{if(v>m){m=v;b=i;t=false}else if(v==m&&v>0)t=true});return t?-1:b};
const nodesOf=p=>N.filter(n=>ctrl(n)==p);
const act=(p,id)=>N.filter(n=>n.a[p]>0&&n.tg.some(t=>t.p==p&&t.id==id));          // nodes where p has an active agent card
const hasT=(p,id,n)=>n.tg.some(t=>t.p==p&&t.id==id);                                 // tech attached to node
const ctl=(p,id)=>N.filter(n=>ctrl(n)==p&&n.tg.some(t=>t.p==p&&t.id==id));          // nodes p controls carrying a card
const bonus=()=>G.stab>=8?5:G.stab>=5?3:G.stab>=2?1:0;
const sc=p=>nodesOf(p).length+act(p,'feudal').filter(n=>ctrl(n)==p).length+P[p].res*2+P[p].bv;
const W=p=>(p==ME&&CFG.mode!='pass')?'You':P[p].nm;
const guild=p=>P[p].g.id;
function adj(i,j,p){                                                                  // can an agent of p step from i to j ?
  const a=N[i],b=N[j];
  if(a.nb.includes(j))return true;
  if(P[p].any)return true;
  if(a.a[p]>0&&hasT(p,'genetic',a))return true;
  const bar=act(p,'baron');
  if(bar.some(n=>n.i==i)&&b.era=='Industrial'&&i!=j)return true;
  if(bar.some(n=>n.i==j)&&a.era=='Industrial'&&i!=j)return true;
  return false;
}
const dcost=(p,i)=>0;   // (generic deploy removed: agents come from Agent cards)
const MAJOR=['singularity_ai','climate','storm','reset','plague','titanic','fire','ww1','rewind','tparadox'];   // Temporal Events that cost 1 Stability
function ccost(p,c){
  if(typeof c=='string')c=CB[c];
  let k=c.c;
  if(c.t=='A'&&guild(p)=='guard')k--;
  if(c.t=='A'&&act(p,'centurion').some(n=>ctrl(n)==p))k--;
  if(c.t=='T'&&act(p,'engineer').some(n=>ctrl(n)==p))k--;
  if(c.t=='E'&&P[p].g2.radio)k--;
  if(c.t=='E'&&P[p].free)return 0;
  return Math.max(0,k);
}
const mkdeck=()=>shuffle(CARDS.filter(c=>c.t=='A'||c.t=='T'||c.t=='E').map(c=>c.id));   // MAIN deck = Agent + Technology + Temporal Event only (rule book s3)
const mkpdeck=()=>shuffle(CARDS.filter(c=>c.t=='P').map(c=>c.id));                      // separate PARADOX deck
const toDisc=id=>{(CB[id].t=='P'?G.pdisc:G.disc).push(id)};                              // paradox cards have their own discard pile

function setup(cfg){
  CFG=cfg;np=cfg.np;seedRng(cfg.seed);ME=cfg.mode=='pass'?0:cfg.me;
  N=ND.map((a,i)=>({i,n:a[0],x:a[1],y:a[2],era:a[3],key:a[4],an:a[5],r:a[6],a:Array(np).fill(0),lock:0,pr:0,br:0,tg:[],nb:[]}));
  LK.forEach(([a,b])=>{N[a].nb.push(b);N[b].nb.push(a)});
  P=cfg.seats.map((st,i)=>({e:10,res:0,last:null,hand:[],bv:0,g:GUILDS[st.guild],ai:!!st.ai,nm:st.name,used:{},g2:{fusion:0},free:0,any:0,cp:0,gact:0,fr:0}));
  STARTS[np].forEach((s0,i)=>N[s0].a[i]=1);
  G={round:1,turn:rng()*np|0,act:3,stab:10,mode:null,sel:null,card:null,busy:false,over:false,taken:0,deck:mkdeck(),disc:[],pdeck:mkpdeck(),pdisc:[],px:0,ph:'',adeck:shuffle(CARDS.filter(c=>c.t=='X').map(c=>c.id)),lastCard:null};
  PREV={};$('#log').innerHTML='';
  P.forEach((_,p)=>draw(p,5));
  P.forEach((_,p)=>{                                  // small safeguard: opening hand always holds at least 1 Agent card
    if(!P[p].hand.some(i=>CB[i].t=='A')){const k=G.deck.findIndex(i=>CB[i].t=='A'),h=P[p].hand.findIndex(i=>CB[i].t!='A');if(k>=0&&h>=0){const a=G.deck.splice(k,1)[0],b=P[p].hand.splice(h,1)[0];P[p].hand.push(a);G.deck.push(b);shuffle(G.deck)}}
  });
}
function drawP(p){                                     // draw 1 card from the Paradox deck
  if(!G.pdeck.length){if(!G.pdisc.length)return null;G.pdeck=shuffle(G.pdisc.splice(0))}
  const id=G.pdeck.shift();P[p].hand.push(id);NEWC.push([p,id]);if(p==ME)sfx('draw');return id;
}
function draw(p,n=1){
  const got=[];
  for(let k=0;k<n;k++){
    if(!G.deck.length){if(!G.disc.length)break;G.deck=shuffle(G.disc.splice(0));log('♻ Discard pile reshuffled into the deck')}
    got.push(G.deck.shift());
  }
  P[p].hand.push(...got);got.forEach(id=>NEWC.push([p,id]));if(p==ME&&got.length)sfx('draw')
  return got;
}
function discard(p,id){const i=P[p].hand.indexOf(id);if(i<0)return;P[p].hand.splice(i,1);toDisc(id)}
let AC,MB,SB,REV,DLY,NB,timer,nextT=0,step=0,tension=0;
let musicOn=!!S.music,sfxOn=!!S.sfx,MV=.6*S.mv,SV=.95*S.sv;
const mtof=n=>440*2**((n-69)/12);
const BPM=96,SPB=60/BPM/4;
const PR1=[[57,60,64],[53,57,60],[48,52,55],[55,59,62]];      // Am F C G
const PR2=[[57,60,64],[55,59,62],[53,57,60],[52,56,59]];      // Am G F E
function impulse(sec,dec){const n=AC.sampleRate*sec,b=AC.createBuffer(2,n,AC.sampleRate);for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,dec)}return b}
function nbuf(){if(!NB){NB=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate);const a=NB.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1}return NB}
function ia(){
  if(AC){AC.resume();return}
  AC=new (window.AudioContext||window.webkitAudioContext)();document.body.classList.add('snd');
  const comp=AC.createDynamicsCompressor();comp.threshold.value=-16;comp.ratio.value=4;comp.connect(AC.destination);
  const M=AC.createGain();M.gain.value=.9;M.connect(comp);
  MB=AC.createGain();MB.gain.value=musicOn?MV:0;MB.connect(M);
  SB=AC.createGain();SB.gain.value=sfxOn?SV:0;SB.connect(M);
  REV=AC.createConvolver();REV.buffer=impulse(2.6,2.4);const rg=AC.createGain();rg.gain.value=.4;REV.connect(rg);rg.connect(M);
  DLY=AC.createDelay(1);DLY.delayTime.value=60/BPM*.75;const fb=AC.createGain();fb.gain.value=.36;const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2400;
  DLY.connect(lp);lp.connect(fb);fb.connect(DLY);const dg=AC.createGain();dg.gain.value=.45;lp.connect(dg);dg.connect(M);
  nextT=AC.currentTime+.2;timer=setInterval(sched,90);
}
function tone(o){
  const t=o.t??AC.currentTime,d=o.d??.3,osc=AC.createOscillator(),g=AC.createGain();
  osc.type=o.type||'sine';osc.frequency.setValueAtTime(o.f,t);if(o.f2)osc.frequency.exponentialRampToValueAtTime(o.f2,t+d);if(o.det)osc.detune.value=o.det;
  let n=osc;
  if(o.lp){const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(o.lp,t);if(o.lp2)f.frequency.exponentialRampToValueAtTime(o.lp2,t+d);f.Q.value=o.q||1;osc.connect(f);n=f}
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(o.v??.1,t+(o.a??.01));g.gain.exponentialRampToValueAtTime(.0001,t+d);n.connect(g);
  let out=g;if(o.pan!=null&&AC.createStereoPanner){const p=AC.createStereoPanner();p.pan.value=o.pan;g.connect(p);out=p}
  out.connect(o.bus||SB);
  if(o.rv){const s=AC.createGain();s.gain.value=o.rv;out.connect(s);s.connect(REV)}
  if(o.dl){const s=AC.createGain();s.gain.value=o.dl;out.connect(s);s.connect(DLY)}
  osc.start(t);osc.stop(t+d+.1);
}
function noise(o){
  const t=o.t??AC.currentTime,d=o.d??.3,s=AC.createBufferSource();s.buffer=nbuf();
  const f=AC.createBiquadFilter();f.type=o.type||'bandpass';f.frequency.setValueAtTime(o.f||1000,t);if(o.f2)f.frequency.exponentialRampToValueAtTime(o.f2,t+d);f.Q.value=o.q||1;
  const g=AC.createGain();g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(o.v??.2,t+(o.a??.005));g.gain.exponentialRampToValueAtTime(.0001,t+d);
  s.connect(f);f.connect(g);let out=g;if(o.pan!=null&&AC.createStereoPanner){const p=AC.createStereoPanner();p.pan.value=o.pan;g.connect(p);out=p}
  out.connect(o.bus||SB);if(o.rv){const x=AC.createGain();x.gain.value=o.rv;out.connect(x);x.connect(REV)}
  s.start(t,Math.random());s.stop(t+d+.05);
}
function duck(sec=1.2,to=.25){if(!AC||!musicOn)return;const t=AC.currentTime;MB.gain.cancelScheduledValues(t);MB.gain.setTargetAtTime(MV*to,t,.05);MB.gain.setTargetAtTime(MV,t+sec,.4)}
function setMusic(on){musicOn=on;S.music=on?1:0;saveS();if(typeof syncSet=='function')syncSet();if(AC)MB.gain.setTargetAtTime(on?MV:0,AC.currentTime,.1);$('#mm').classList.toggle('off',!on)}
function setSfx(on){sfxOn=on;S.sfx=on?1:0;saveS();if(typeof syncSet=='function')syncSet();if(AC)SB.gain.setTargetAtTime(on?SV:0,AC.currentTime,.05);$('#ms').classList.toggle('off',!on)}

/* ----- procedural BGM: pads + bass + arp + drums, gets tenser as Stability drops ----- */
function sched(){if(!AC||AC.state!='running')return;while(nextT<AC.currentTime+.4){bgm(step,nextT);nextT+=SPB;step++}}
function bgm(s,t){
  const sp=s%16,b=s>>4,bn=b%4,ch=(((b>>2)&1)?PR2:PR1)[bn],tn=tension,intro=b<2,brk=b%8==7;
  if(sp==0){
    ch.forEach(n=>[-8,8].forEach(dt=>tone({f:mtof(n),t,d:SPB*16*1.1,type:'sawtooth',v:.02,a:1,lp:650+tn*600,lp2:400+tn*300,det:dt,bus:MB,rv:.7})));
    if(tn>.45)tone({f:mtof(ch[0]-24)*1.0595,t,d:SPB*16,type:'sawtooth',v:.035*tn,a:.6,lp:260,bus:MB,rv:.3});
  }
  if(!intro){
    [0,6,10].concat(tn>.3?[3,12]:[]).forEach(x=>{if(sp==x){tone({f:mtof(ch[0]-24),t,d:SPB*3,type:'triangle',v:.17,lp:420,bus:MB});tone({f:mtof(ch[0]-36),t,d:SPB*3,type:'sine',v:.12,bus:MB})}});
  }
  if(!brk&&(sp%2==0||Math.random()<.3+tn*.3)){
    const seq=[0,1,2,1,2,1,2,1],i=seq[(sp>>1)%8],oct=sp>=8?24:12;
    tone({f:mtof(ch[i%3]+oct),t,d:SPB*1.8,type:'triangle',v:intro?.03:.05,lp:2800,bus:MB,dl:.55,rv:.35,pan:Math.sin(s*.6)*.55});
  }
  if(!intro&&!brk){
    if(sp==0||sp==8||(tn>.3&&(sp==4||sp==12)))tone({f:125,f2:42,t,d:.22,type:'sine',v:.34,bus:MB});
    if(sp==4||sp==12)noise({t,d:.14,v:.07,f:1800,q:.8,bus:MB,rv:.3});
  }
  if(!intro&&(sp%4==2||(tn>.5&&sp%2==1)))noise({t,d:.04,v:.035+tn*.02,type:'highpass',f:7000,bus:MB});
  if(tn>.7&&(sp==0||sp==3))tone({f:60,f2:38,t,d:.18,v:.3*tn,bus:MB});               // heartbeat
}
function setTension(){tension=Math.max(0,Math.min(1,1-G.stab/10));}

/* ----- SFX ----- */
const SFX={
  click(){tone({f:950,f2:650,d:.06,type:'square',v:.045,lp:3200})},
  hover(){tone({f:1400,d:.03,type:'sine',v:.02})},
  select(){const t=AC.currentTime;tone({f:520,d:.14,type:'triangle',v:.09,rv:.25});tone({f:780,t:t+.06,d:.16,type:'triangle',v:.07,rv:.3})},
  deploy(){const t=AC.currentTime;noise({f:3200,f2:300,d:.26,v:.14,rv:.3});tone({f:190,f2:55,d:.34,v:.38});tone({f:660,t:t+.12,d:.45,type:'triangle',v:.09,rv:.55,dl:.3});tone({f:990,t:t+.2,d:.55,v:.06,rv:.55});tone({f:1320,t:t+.28,d:.6,v:.04,rv:.6})},
  move(){noise({f:300,f2:3800,d:.4,v:.13,q:2,pan:-.5,rv:.25});tone({f:260,f2:880,d:.38,v:.06,lp:2000})},
  arrive(){tone({f:520,f2:300,d:.14,type:'triangle',v:.1,rv:.3});noise({f:2000,d:.06,v:.06})},
  event(){const t=AC.currentTime;duck(1.6);tone({f:90,f2:28,d:.9,v:.5});noise({f:500,f2:60,d:.9,v:.3,q:.6,rv:.5});tone({f:200,f2:2400,t,d:.35,type:'sawtooth',v:.07,lp:2500,rv:.4});
    [0,.09,.18,.27].forEach((x,i)=>tone({f:mtof(69+i*5),t:t+.15+x,d:.3,type:'square',v:.045,lp:2400,rv:.4,pan:i%2?.5:-.5}))},
  zap(){tone({f:2400,f2:200,d:.18,type:'sawtooth',v:.07,lp:3000,pan:rnd(-.7,.7)});noise({f:4000,f2:800,d:.12,v:.08})},
  erase(){const t=AC.currentTime;duck(2,.2);noise({f:200,f2:6000,d:.9,v:.32,q:1.5,rv:.7});tone({f:900,f2:60,d:.9,type:'sawtooth',v:.1,lp:3000,lp2:200});
    for(let i=0;i<8;i++)noise({t:t+i*.09+rnd(0,.04),d:.05,v:.12,type:'highpass',f:rnd(2500,7000),pan:rnd(-1,1)});
    tone({f:80,f2:30,t:t+.75,d:.6,v:.45})},
  rattle(){const t=AC.currentTime;for(let i=0;i<10;i++){const x=t+i*.075+rnd(0,.03);noise({t:x,d:.05,v:.1,f:rnd(900,2200),q:3,pan:rnd(-.6,.6)});tone({f:rnd(180,300),f2:90,t:x,d:.07,type:'square',v:.04,lp:900})}},
  land(){const t=AC.currentTime;tone({f:140,f2:48,d:.3,v:.5});noise({f:1200,d:.12,v:.15,q:2});tone({f:880,t:t+.05,d:.5,v:.05,rv:.6})},
  tick(){tone({f:rnd(700,1200),d:.04,type:'square',v:.04,lp:2500})},
  para(){const t=AC.currentTime;duck(2.2,.25);tone({f:110,f2:50,d:1.4,type:'sawtooth',v:.2,lp:500,rv:.5});tone({f:117,f2:55,d:1.4,type:'sawtooth',v:.16,lp:500,rv:.5});noise({f:700,f2:80,d:1.2,v:.22,rv:.7});
    tone({f:400,f2:1600,t,d:.9,type:'sine',v:.06,rv:.8,dl:.4})},
  good(){const t=AC.currentTime;[0,4,7,12,16].forEach((k,i)=>tone({f:mtof(72+k),t:t+i*.075,d:.5,type:'triangle',v:.1,rv:.5,dl:.3,pan:(i-2)*.25}))},
  bad(){const t=AC.currentTime;[0,-3,-7,-12].forEach((k,i)=>tone({f:mtof(60+k),t:t+i*.11,d:.5,type:'sawtooth',v:.09,lp:1200,rv:.4}));noise({f:300,f2:60,d:.5,v:.15})},
  lock(){const t=AC.currentTime;tone({f:240,f2:120,d:.12,type:'square',v:.12,lp:1500});noise({t:t+.04,f:2500,d:.1,v:.18,q:4});tone({f:90,t:t+.08,d:.3,v:.3})},
  anomaly(){const t=AC.currentTime;for(let i=0;i<6;i++)tone({f:mtof(64+(i*7)%12),f2:mtof(64+(i*7)%12)*(i%2?1.5:.7),t:t+i*.07,d:.3,type:'sine',v:.07,rv:.6,pan:i%2?.6:-.6});noise({f:1500,f2:300,d:.5,v:.1,rv:.6})},
  res(){const t=AC.currentTime;tone({f:800,f2:1600,d:.2,v:.1,rv:.4});tone({f:1200,f2:2000,t:t+.1,d:.25,v:.08,rv:.5});tone({f:mtof(84),t:t+.2,d:.4,type:'triangle',v:.06,rv:.6})},
  turn(){const t=AC.currentTime;tone({f:mtof(69),d:.25,type:'triangle',v:.1,rv:.4});tone({f:mtof(76),t:t+.13,d:.4,type:'triangle',v:.1,rv:.5})},
  capture(){const t=AC.currentTime;tone({f:mtof(76),d:.3,type:'triangle',v:.08,rv:.5});tone({f:mtof(83),t:t+.07,d:.4,type:'triangle',v:.07,rv:.5})},
  win(){const t=AC.currentTime;duck(5,.3);[0,4,7,12,16,19,24].forEach((k,i)=>{tone({f:mtof(64+k),t:t+i*.13,d:.9,type:'triangle',v:.12,rv:.6,dl:.3});tone({f:mtof(52+k),t:t+i*.13,d:.9,type:'sawtooth',v:.04,lp:1200,rv:.5})});tone({f:mtof(88),t:t+1.1,d:2,v:.08,rv:.8})},
  lose(){const t=AC.currentTime;duck(4,.25);[0,-1,-3,-5,-8].forEach((k,i)=>tone({f:mtof(64+k),t:t+i*.28,d:1,type:'sawtooth',v:.1,lp:900,rv:.6}));tone({f:55,f2:30,t:t+1.2,d:2,v:.4})}
};
SFX.dice=SFX.rattle;
function setVol(k,v){S[k]=v;saveS();MV=.6*S.mv;SV=.95*S.sv;if(AC){MB.gain.setTargetAtTime(musicOn?MV:0,AC.currentTime,.05);SB.gain.setTargetAtTime(sfxOn?SV:0,AC.currentTime,.05)}}
function sfx(n){if(!AC||!sfxOn)return;try{SFX[n]&&SFX[n]()}catch(e){}}

/* =====================================================================
   VISUAL FX  (canvas particles, rings, beams, flying pawns, screen shake)
   ===================================================================== */
const cv=$('#pt'),cx=cv.getContext('2d');let SC=1,DPR=1;
function fit(){const r=$('#in').getBoundingClientRect();DPR=Math.min(2,window.devicePixelRatio||1);cv.width=Math.max(1,r.width*DPR);cv.height=Math.max(1,r.height*DPR);SC=cv.width/BW}
new ResizeObserver(fit).observe($('#in'));fit();
const PT=[],RG=[],BM=[],FL=[];let last=0,looping=false;
function burst(x,y,col,n=18,sp=280,life=.8,g=240,sz=4){n=Math.round(n*S.fx);if(n<1)return;for(let i=0;i<n;i++){const a=Math.random()*6.283,v=sp*rnd(.25,1);PT.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:life*rnd(.6,1),m:life,col,g,s:sz*rnd(.6,1.4)})}kick()}
function ring(x,y,col,max=110,dur=.7,w=6){RG.push({x,y,col,max,l:dur,m:dur,w});kick()}
function beam(a,b,col,dur=.45){BM.push({a,b,col,l:dur,m:dur});kick()}
function fly(a,b,col,dur=.55,pi=0){return new Promise(res=>{FL.push({a,b,col,l:dur,m:dur,res,pi});kick()})}
function kick(){if(!looping){looping=true;last=performance.now();requestAnimationFrame(loop)}}
const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
function loop(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;cx.setTransform(1,0,0,1,0,0);cx.clearRect(0,0,cv.width,cv.height);cx.globalCompositeOperation='lighter';
  for(let i=RG.length-1;i>=0;i--){const r=RG[i];r.l-=dt;if(r.l<=0){RG.splice(i,1);continue}const k=1-r.l/r.m;cx.globalAlpha=(1-k)*.9;cx.strokeStyle=r.col;cx.lineWidth=r.w*SC*(1-k*.6);cx.beginPath();cx.arc(r.x*SC,r.y*SC,r.max*SC*Math.sqrt(k),0,6.283);cx.stroke()}
  for(let i=BM.length-1;i>=0;i--){const b=BM[i];b.l-=dt;if(b.l<=0){BM.splice(i,1);continue}const k=1-b.l/b.m,x1=b.a.x+(b.b.x-b.a.x)*Math.min(1,k*2.2),y1=b.a.y+(b.b.y-b.a.y)*Math.min(1,k*2.2);
    cx.globalAlpha=1-k;cx.strokeStyle=b.col;cx.lineWidth=7*SC*(1-k);cx.lineCap='round';cx.shadowColor=b.col;cx.shadowBlur=18*SC;cx.beginPath();cx.moveTo(b.a.x*SC,b.a.y*SC);
    const mx=(b.a.x+x1)/2+Math.sin(k*30)*12,my=(b.a.y+y1)/2+Math.cos(k*27)*12;cx.lineTo(mx*SC,my*SC);cx.lineTo(x1*SC,y1*SC);cx.stroke();cx.shadowBlur=0}
  for(let i=FL.length-1;i>=0;i--){const f=FL[i];f.l-=dt;const k=Math.min(1,1-f.l/f.m),e=ease(k),x=f.a.x+(f.b.x-f.a.x)*e,y=f.a.y+(f.b.y-f.a.y)*e-Math.sin(k*Math.PI)*70;
    if(Math.random()<.9)PT.push({x:x+rnd(-6,6),y:y+rnd(-6,6),vx:rnd(-40,40),vy:rnd(-40,40),l:.5,m:.5,col:f.col,g:0,s:5});
    cx.globalAlpha=1;const im=IMG.pawn[f.pi<2?f.pi:0];
    if(im&&im.ok){const h=64*SC,w=h*im.naturalWidth/im.naturalHeight;cx.globalCompositeOperation='source-over';if(f.pi>=2)cx.filter=`hue-rotate(${HUE[f.pi]}deg)`;cx.drawImage(im,x*SC-w/2,y*SC-h*.9,w,h);cx.filter='none';cx.globalCompositeOperation='lighter'}
    else{cx.fillStyle=f.col;cx.beginPath();cx.arc(x*SC,y*SC,12*SC,0,6.283);cx.fill()}
    if(f.l<=0){FL.splice(i,1);f.res()}}
  for(let i=PT.length-1;i>=0;i--){const p=PT[i];p.l-=dt;if(p.l<=0){PT.splice(i,1);continue}p.vy+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;const k=p.l/p.m;cx.globalAlpha=k;cx.fillStyle=p.col;cx.beginPath();cx.arc(p.x*SC,p.y*SC,p.s*SC*k+.5,0,6.283);cx.fill()}
  cx.globalAlpha=1;cx.globalCompositeOperation='source-over';
  if(PT.length||RG.length||BM.length||FL.length)requestAnimationFrame(loop);else{looping=false;cx.clearRect(0,0,cv.width,cv.height)}
}
const pos=i=>({x:N[i].x,y:N[i].y});
function shake(cls='shk',ms=500){if(!S.shake)return;const e=$('#bw');e.classList.remove(cls);void e.offsetWidth;e.classList.add(cls);setTimeout(()=>e.classList.remove(cls),ms)}
function flash(col='#fff',ms=450){const f=$('#flash');f.style.background=col;f.style.transition='none';f.style.opacity=.55;void f.offsetWidth;f.style.transition=`opacity ${ms}ms`;f.style.opacity=0}
function fireworks(sec=5){const end=performance.now()+sec*1000;(function f(){if(performance.now()>end)return;const c=R(['#ffd166','#38e8ff','#ff4fa3','#2ee6a6','#b48bff']),x=rnd(150,BW-150),y=rnd(120,BH*.6);ring(x,y,c,90,.7,4);burst(x,y,c,36,330,1.2,260,5);setTimeout(f,rnd(180,420))})()}

function toast(m,c='#fff'){const t=$('#toast');t.textContent=m;t.style.color=c;t.className='';void t.offsetWidth;t.className='s'}
function log(m){const d=document.createElement('div');d.textContent=m;$('#log').appendChild(d);$('#log').scrollTop=1e9}
function pop(i,t,c){const d=document.createElement('div');d.className='pop';d.textContent=t;d.style.cssText=`left:${N[i].x/BW*100}%;top:${N[i].y/BH*100}%;color:${c}`;$('#fx').appendChild(d);setTimeout(()=>d.remove(),1500)}
function pulse(i,col='#fff'){const g=document.querySelector(`.nd[data-i="${i}"]`);if(g){g.classList.remove('pulse');void g.getBoundingClientRect();g.classList.add('pulse');setTimeout(()=>g.classList.remove('pulse'),700)}ring(N[i].x,N[i].y,col,90,.6,5)}


/* =====================================================================
   NEW SFX for cards / guilds
   ===================================================================== */
Object.assign(SFX,{
  draw(){const t=AC.currentTime;noise({f:2600,f2:900,d:.12,v:.1,type:'highpass',pan:-.3});tone({f:700,f2:1100,t,d:.1,type:'triangle',v:.04})},
  flip(){noise({f:4200,f2:1200,d:.09,v:.08,type:'highpass'});tone({f:520,f2:880,d:.08,type:'triangle',v:.05})},
  cardplay(){const t=AC.currentTime;noise({f:1800,f2:500,d:.28,v:.14,q:.6,rv:.3});tone({f:300,f2:120,d:.25,v:.2});tone({f:mtof(76),t:t+.12,d:.5,type:'triangle',v:.07,rv:.6,dl:.3});tone({f:mtof(83),t:t+.2,d:.6,type:'sine',v:.05,rv:.6})},
  attach(){const t=AC.currentTime;tone({f:110,f2:60,d:.25,v:.3});tone({f:mtof(72),t:t+.05,d:.35,type:'square',v:.05,lp:2200,rv:.4});tone({f:mtof(79),t:t+.12,d:.4,type:'square',v:.04,lp:2200,rv:.4})},
  guild(){const t=AC.currentTime;duck(1.8,.35);[0,7,12,19].forEach((k,i)=>tone({f:mtof(55+k),t:t+i*.09,d:1.1,type:'sawtooth',v:.06,lp:1500,rv:.7}));noise({f:300,f2:5000,d:.7,v:.14,q:1,rv:.6});tone({f:mtof(91),t:t+.4,d:1.3,v:.05,rv:.8,dl:.4})},
  steal(){const t=AC.currentTime;tone({f:1600,f2:300,d:.35,type:'sawtooth',v:.07,lp:3000,rv:.4});tone({f:400,f2:1500,t:t+.2,d:.3,type:'triangle',v:.07,rv:.4})},
  shield(){const t=AC.currentTime;tone({f:mtof(60),t,d:.8,type:'sine',v:.12,rv:.6});tone({f:mtof(67),t:t+.05,d:.8,type:'sine',v:.1,rv:.6});tone({f:mtof(72),t:t+.1,d:.9,type:'sine',v:.08,rv:.7});noise({f:5000,f2:1500,d:.5,v:.06,type:'highpass'})},
  select2(){tone({f:660,f2:990,d:.1,type:'triangle',v:.06,rv:.3})}
});

/* =====================================================================
   EFFECT HELPERS
   ===================================================================== */
const E=(p,d)=>{const old=P[p].e;P[p].e=Math.max(0,Math.min(10,old+d));return P[p].e-old};
function prot(n,o,cause){
  if(n.pr>0)return 'Aegis';
  if(hasT(o,'cshield',n)&&cause!='shift')return 'Chrono Shield';
  if(hasT(o,'nano',n)&&['erase','event','para'].includes(cause))return 'Nanotech';
  if(cause=='erase'&&n.br>0&&hasT(o,'bronze',n))return 'Bronze Weapons';
  if(cause=='event'&&act(o,'doctor').some(x=>x.i==n.i))return 'Plague Doctor';
  if(cause=='para'&&act(o,'astronaut').some(x=>x.i==n.i))return 'Astronaut';
  if((cause=='erase'||cause=='event')&&P[o].cp>0)return 'Chrono Protection';
  if(cause=='shift'&&hasT(o,'anchor',n))return 'Temporal Anchor';
  return null;
}
function fxHit(i,o,txt){const n=N[i];pop(i,txt,'#ff3d6e');pulse(i,'#ff3d6e');burst(n.x,n.y,COL[o],26,300,.9,220);sfx('zap')}
function hit(i,o,cause,k=1,txt){
  const n=N[i];if(!n.a[o])return 0;
  const pr=prot(n,o,cause);if(pr){pop(i,pr.toUpperCase(),'#8ef');ring(n.x,n.y,'#8ef',110,.7,6);sfx('lock');return 0}
  const m=Math.min(k,n.a[o]);n.a[o]-=m;
  if(hasT(o,'memory',n)){E(o,m);setTimeout(()=>pop(i,'+'+m+' energy','#ffd166'),300)}
  fxHit(i,o,txt||'-'+m);return m;
}
function loseOwn(p,k=1){let c=0;for(let j=0;j<k;j++){const l=N.filter(n=>n.a[p]>0);if(!l.length)break;const n=R(l);n.a[p]--;fxHit(n.i,p,'-1');c++}return c}
function strongestFoe(p,cause='erase'){                 // best enemy node to hit: {n,o}
  let best=null;N.forEach(n=>others(p).forEach(o=>{if(n.a[o]>0&&!prot(n,o,cause)){const v=n.a[o]*10+(ctrl(n)==o?5:0)+(sc(o)>=sc(p)?1:0);if(!best||v>best.v)best={n,o,v}}}));return best}
function strongest(o,cause='erase'){return N.filter(n=>n.a[o]>0&&!prot(n,o,cause)).sort((a,b)=>b.a[o]-a.a[o]||(ctrl(b)==o)-(ctrl(a)==o))[0]}
function negate(o,why){
  const c=act(o,'codebreaker');
  if(c.length&&!P[o].used.cb){P[o].used.cb=1;pop(c[0].i,'NEGATED','#8ef');ring(c[0].x,c[0].y,'#8ef',150,.8,8);toast('CODEBREAKER NEGATES '+why.toUpperCase(),'#8ef');sfx('shield');log('🛡 Codebreaker negated '+why);return true}
  return false;
}
function drawBest(p,k,n){
  if(G.deck.length<k&&G.disc.length){G.deck.push(...shuffle(G.disc.splice(0)))}
  const top=G.deck.splice(0,k);top.sort((a,b)=>CB[b].c-CB[a].c);const take=top.splice(0,n);G.deck.push(...top);
  P[p].hand.push(...take);take.forEach(id=>NEWC.push([p,id]));if(p==ME&&take.length)sfx('draw');return take;
}
async function forceDiscard(p,k=1,why='Discard'){
  const out=[];
  for(let j=0;j<k&&P[p].hand.length;j++){
    const hand=[...P[p].hand];
    const id=await decide(p,()=>modal(why+': '+(CFG.mode=='pass'?P[p].nm+', ':'')+'choose a card to discard',hand,{mode:'pick',tint:'#ff3d6e'}),()=>[...hand].sort((a,b)=>CB[a].c-CB[b].c)[0]);
    discard(p,id);log(`${W(p)} discarded ${CB[id].n}`);out.push(id);
  }
  return out;
}
function tagit(p,i,id){N[i].tg.push({id,p})}
function cleanTags(){
  N.forEach(n=>{P.forEach((_,p)=>{if(n.a[p]>0)return;const dead=n.tg.filter(t=>t.p==p&&CB[t.id].t=='A');if(dead.length){dead.forEach(t=>toDisc(t.id));n.tg=n.tg.filter(t=>!dead.includes(t))}})});
}
function setLast(p,undo,d){P[p].last={undo,d}}

/* =====================================================================
   CARD / GUILD MODALS, SHOWCASE
   ===================================================================== */
/* ---- decisions: made on the owner's screen, then shared so every client stays identical ---- */
async function decide(p,ui,ai){
  if(P[p].ai)return ai();
  if(!isLocal(p))return await NETtake(p,ai);
  const back=ME;
  if(CFG.mode=='pass'&&ME!=p)await handTo(p);
  const r=await ui();
  if(CFG.mode=='online')NETsend({k:'dec',p,r});
  if(CFG.mode=='pass'&&back!=ME&&!P[back].ai)await handTo(back);
  return r;
}
async function handTo(p){                                // pass-and-play: hide the hand until the right person is looking
  if(CFG.mode!='pass'||ME==p||P[p].ai)return;
  await new Promise(res=>{const o=$('#pass');o.innerHTML=`<div class="bx"><h2 class="o" style="color:${COL[p]}">${P[p].nm}</h2><p>Pass the device to <b>${P[p].nm}</b> (${P[p].g.n}).<br>Everyone else, look away!</p><button id="pass-ok" class="pri">I'm ready</button></div>`;o.className='ov s';sfx('turn');$('#pass-ok').onclick=()=>{o.className='ov';sfx('click');res()}});
  ME=p;handSig='';gSrc='';render();
}
function modal(title,ids,o={}){
  return new Promise(res=>{
    const m=$('#md'),sel=[];m.className='s';m.style.setProperty('--tc',o.tint||'#ffd166');
    const draw=()=>{
      m.innerHTML=`<div class="mb"><h2 class="o">${title}</h2><div class="mg">${ids.length?ids.map((id,k)=>`<div class="mc${sel.includes(k)?' on':''}" data-k="${k}" style="--d:${k*70}ms"><img src="${cimg(CB[id])}" loading="lazy">${sel.includes(k)?`<b>${sel.indexOf(k)+1}</b>`:''}</div>`).join(''):'<p>Nothing here.</p>'}</div>
      <div class="mf">${o.mode=='view'||!ids.length?'<button id="mx">Close</button>':o.mode=='order'?`<small>Click cards in the order you want to draw them (first = top)</small><button id="mx" ${sel.length<ids.length?'disabled':''}>Confirm order</button>`:'<small>Click a card to choose it</small>'}</div></div>`;
      m.querySelectorAll('.mc').forEach(e=>e.onclick=()=>{
        const k=+e.dataset.k;sfx('select2');
        if(o.mode=='pick'){m.className='';res(ids[k]);return}
        if(o.mode=='order'){const j=sel.indexOf(k);j>=0?sel.splice(j,1):sel.push(k);draw()}
      });
      const x=$('#mx');if(x)x.onclick=()=>{m.className='';sfx('click');res(o.mode=='order'?sel.map(k=>ids[k]):null)};
    };
    draw();sfx('flip');
  });
}
async function showCard(id,p,cap,from){
  const c=CB[id],box=$('#sc');
  box.innerHTML=`<div class="cb ${p==ME?'me':'ai'}" style="--tc:${TCOL[c.t]}"><div class="aura"></div><img src="${cimg(c)}"><div class="cap">${c.t=='X'?'Anomaly drawn:':p==ME&&CFG.mode!='pass'?'You play':P[p].nm+' plays'} <b>${c.n}</b>${cap?' → '+cap:''}</div></div>`;
  box.className='s';sfx('cardplay');
  const el=box.querySelector('.cb');
  try{
    if(from){const r=el.getBoundingClientRect(),dx=from.left+from.width/2-(r.left+r.width/2),dy=from.top+from.height/2-(r.top+r.height/2);el.animate([{transform:`translate(${dx}px,${dy}px) scale(.35) rotate(-6deg)`,opacity:.9},{transform:'none',opacity:1}],{duration:520,easing:'cubic-bezier(.2,1.1,.3,1)'})}
    else el.animate([{transform:'translateY(-120px) rotateY(90deg) scale(.5)',opacity:0},{transform:'none',opacity:1}],{duration:520,easing:'cubic-bezier(.2,1.1,.3,1)'});
  }catch(e){}
  await sleep(p!=ME?1500:1050);
  try{await el.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(1.15) translateY(-30px)'}],{duration:260,fill:'forwards'}).finished}catch(e){}
  box.className='';
}
function cardAt(i,id){const n=N[i],c=CB[id];ring(n.x,n.y,TCOL[c.t],150,.8,8);ring(n.x,n.y,'#fff',90,.5,4);burst(n.x,n.y,TCOL[c.t],30,300,1,120,5);pop(i,c.n,TCOL[c.t])}

/* =====================================================================
   DIE ROLLS (with reroll abilities)
   ===================================================================== */
function rerollSrc(p){
  if(guild(p)=='chrono'&&!P[p].used.gr)return ['gr','Chronomancer'];
  if(act(p,'physicist').length&&!P[p].used.qp)return ['qp','Quantum Physicist'];
  if(P[p].g2.pe&&!P[p].used.pe)return ['pe','Paradox Engine'];
  return null;
}
function dieSpin(){const fin=1+rng()*6|0;return new Promise(async res=>{$('#dn').className='roll';sfx('rattle');let r;for(let k=0;k<14;k++){r=k==13?fin:1+Math.random()*6|0;dieFace(r);if(k%2==0)sfx('tick');await sleep(60+k*17)}$('#dn').className='land';dieFace(r);sfx('land');shake('shk',350);res(r)})}
function dieAsk(src){return new Promise(res=>{const b=$('#dq');b.className='s';b.innerHTML=`<button id="rr">Reroll (${src})</button><button id="kp">Keep</button>`;$('#rr').onclick=()=>{b.className='';sfx('click');res(1)};$('#kp').onclick=()=>{b.className='';sfx('click');res(0)}})}
async function dieRoll(p,why,bad,table){
  const wasBusy=G.busy;G.busy=true;render();$('#dice').classList.add('s');$('#dt').textContent=(p==ME&&CFG.mode!='pass'?'':P[p].nm+': ')+why;sfx('para');
  let r=await dieSpin();
  const fq=others(p).find(q=>P[q].fr);
  if(fq!=null&&!bad(r)){P[fq].fr=0;$('#dt').textContent='FORCED REROLL!';toast('DISTORTION: FORCED REROLL','#b48bff');sfx('guild');log('🌀 The Paradoxians force a reroll');await sleep(900);r=await dieSpin()}
  const src=rerollSrc(p);
  if(src&&(!isAI(p)||bad(r))){
    $('#dt').textContent=table?table[r]:'Result: '+r;
    const go=await decide(p,()=>dieAsk(src[1]),()=>1);
    if(go){P[p].used[src[0]]=1;$('#dt').textContent='REROLL ('+src[1]+')';log(`⏪ ${W(p)} rerolled using ${src[1]}`);sfx('res');await sleep(600);r=await dieSpin()}
  }
  $('#dt').textContent=table?table[r]:'Result: '+r;await sleep(1150);$('#dice').classList.remove('s');G.busy=wasBusy;
  return r;
}
async function onParadox(p,quiet){
  if(act(p,'hunter').length){P[p].bv+=2;const n=act(p,'hunter')[0];pop(n.i,'+2 VP','#ffd166')}
  if(guild(p)=='para'){P[p].bv+=1;toast('PARADOXIANS +1 INFLUENCE','#b48bff')}
  P.forEach((_,q)=>{if(guild(q)=='opp'){E(q,1);log(`💱 Opportunists gain 1 energy from the paradox`)}});
  G.px++;
  if(!quiet){const id=drawP(p);if(id){log(`🌀 ${W(p)} drew a Paradox card${p==ME?': '+CB[id].n:''}`);toast('PARADOX CARD DRAWN','#ff3d6e')}}   // rule book s7: Paradox cards come in when a Paradox occurs
}

/* =====================================================================
   CARD EFFECTS  (one entry per card id; signature (player, targetNode, id))
   ===================================================================== */
const nanoAny=n=>P.some((_,q)=>hasT(q,'nano',n));
const lead=n=>{const c=ctrl(n);return c>=0?c:Math.max(0,n.a.findIndex(v=>v>0))};        // who 'owns' a contested node for area damage
const hasAgents=n=>n.a.some(v=>v>0);
const peek=async(p,o,title)=>{if(isLocal(p)&&!isAI(p))await modal(title,[...P[o].hand],{mode:'view',tint:COL[o]});else toast(`${P[p].nm} PEEKS AT ${P[o].nm}'S HAND`,COL[p])};
const PERSIST=['fusion','gunpowder','radio','pengine',...ATT];
const FX={};
const AG=fn=>async(p,t,id)=>{
  const n=N[t],k=ccost(p,id)+0;tagit(p,t,id);
  P[p].last={undo:()=>{n.a[p]--;n.tg=n.tg.filter(x=>x.id!=id);P[p].hand.push(id);E(p,CB[id].c)},d:CB[id].n};
  cardAt(t,id);await place(p,t);if(fn)await fn(p,t,n,id);
};
['overlord','astronaut','codebreaker','diplomat','scribe','overseer','feudal','hunter','doctor','physicist','baron','centurion','spartan','engineer'].forEach(id=>FX[id]=AG());
FX.spy=AG(async p=>{const o=foe(p);await peek(p,o,`Court Spy: ${P[o].nm}'s hand`);draw(p,1)});
FX.crusader=AG(async(p,t,n)=>{const c=n.nb.filter(v=>anyOpp(N[v],p));if(!c.length)return;const v=R(c),o=oppAt(N[v],p);if(negate(o,'crusader strike'))return;await sleep(300);beam(pos(t),pos(v),COL[p],.5);hit(v,o,'erase')});
FX.oracle=AG(async p=>{drawBest(p,2,1)});
FX.merchant=AG(async p=>{draw(p,1)});
FX.correspondent=AG(async p=>{drawBest(p,3,1)});
FX.telegraph=AG(async p=>{P[p].free=1;toast('NEXT EVENT IS FREE','#ff9d3d')});
FX.assassin=AG(async(p,t)=>{const s=strongestFoe(p);if(!s||negate(s.o,'assassination'))return;await sleep(250);beam(pos(t),pos(s.n.i),'#ff3d6e',.5);hit(s.n.i,s.o,'erase')});
FX.traveler=AG(async p=>{P[p].any=1;toast('NEXT MOVE: ANYWHERE','#9b6bff')});
FX.architect=AG(async p=>{G.act++;toast('+1 ACTION','#ffd166')});
FX.viking=AG(async p=>{const r=await dieRoll(p,'Viking Raid!',()=>false);const d=r>=5?2:1,o=foe(p);E(o,-d);toast(`RAID: ${P[o].nm.toUpperCase()} -${d} ENERGY`,'#ff3d6e');sfx('steal')});
// ---- technology ----
const TA=id=>FX[id]=async(p,t)=>{tagit(p,t,id);if(id=='bronze')N[t].br=4;cardAt(t,id);sfx('attach');render()};
ATT.forEach(TA);
FX.fusion=async p=>{E(p,3);P[p].g2.fusion++;toast('FUSION: +3 ENERGY','#ffd166');flash('#ffd166',400)};
FX.gunpowder=async p=>{P[p].g2.gun=1;toast('CHAIN REACTIONS REACH FURTHER','#ff9d3d')};
FX.radio=async p=>{P[p].g2.radio=1;toast('EVENTS COST 1 LESS','#38e8ff')};
FX.pengine=async p=>{P[p].g2.pe=1;toast('PARADOX ENGINE ONLINE','#b48bff')};
FX.internet=async p=>{draw(p,2)};
FX.neural=async p=>{G.act++;toast('+1 ACTION','#ffd166')};
FX.dilation=async p=>{G.act+=2;toast('+2 ACTIONS','#ffd166');shake('glt',500)};
FX.satellite=async p=>{const o=foe(p);await peek(p,o,`Satellite Network: ${P[o].nm}'s hand`);draw(p,1)};
FX.fission=async(p,t)=>{
  P[p].g2.nuked=1;flash('#fff',700);shake('shk',900);sfx('event');
  [t,...N[t].nb].forEach(i=>{const n=N[i];ring(n.x,n.y,'#ffd166',200,1,12);burst(n.x,n.y,'#ff9d3d',40,380,1.1,0,6);P.forEach((_,q)=>{if(n.a[q])hit(i,q,'event',9)})});
  await sleep(900);
};
// ---- temporal events ----
FX.singularity_ai=async(p,t)=>{const n=N[t],o=oppAt(n,p);if(o==null||negate(o,'AI Singularity'))return;if(!prot(n,o,'event')){n.a[o]--;n.a[p]++;cardAt(t,'singularity_ai');beam(pos(t),pos(t),'#ff3d6e',.4);pop(t,'CONVERTED','#ff4fa3');sfx('capture')}else{pop(t,'PROTECTED','#8ef')}};
FX.butterfly=async(p,t)=>{await chain(p,t,false)};
FX.climate=async p=>{
  flash('#ff9d3d',700);shake('shk',800);sfx('event');
  N.filter(hasAgents).forEach(n=>hit(n.i,lead(n),'event'));
  P.forEach((_,q)=>E(q,-2));await sleep(800);await paradox(p,'Climate Catastrophe!');
};
FX.echofuture=async p=>{drawBest(p,5,2)};
FX.contact=async p=>{
  const o=foe(p);if(!P[o].hand.length||!P[p].hand.length)return;
  await peek(p,o,`First Contact: ${P[o].nm}'s hand`);
  const mine=[...P[p].hand].sort((a,b)=>CB[a].c-CB[b].c)[0],theirs=[...P[o].hand].sort((a,b)=>CB[b].c-CB[a].c)[0];
  P[p].hand.splice(P[p].hand.indexOf(mine),1);P[o].hand.splice(P[o].hand.indexOf(theirs),1);P[p].hand.push(theirs);P[o].hand.push(mine);
  NEWC.push([p,theirs],[o,mine]);log(`🤝 ${W(p)} swapped cards with ${W(o)}${p==ME?': got '+CB[theirs].n:''}`);sfx('steal');
};
FX.purge=async p=>{G.stab=Math.min(10,G.stab+2);P[p].bv+=1;toast('STABILITY +2','#2ee6a6');sfx('good');flash('#2ee6a6',500)};
FX.rewind=async p=>{const o=prevP(p),l=P[o].last||P[p].last,w=P[o].last?o:p;if(l){l.undo();P[w].last=null;toast('REWOUND: '+l.d.toUpperCase(),'#9b6bff');shake('glt',800);sfx('erase');log(`⏪ Rewind undid ${W(w)}'s ${l.d}`)}};
FX.tparadox=async p=>{const o=foe(p);if(negate(o,'Temporal Paradox'))return;if(P[o].e>=3){E(o,-3);toast(P[o].nm.toUpperCase()+' LOSES 3 ENERGY','#ff3d6e')}else loseOwn(o,1);sfx('bad')};
FX.storm=async p=>{await paradox(p,'Temporal Storm 1/2');await paradox(p,'Temporal Storm 2/2')};
FX.wall=async p=>{let c=0;N.forEach(n=>{if(n.lock){n.lock=0;c++;pop(n.i,'UNLOCKED','#2ee6a6');ring(n.x,n.y,'#2ee6a6',110,.7)}});P[p].bv+=c;toast(c?`+${c} VP  WALL FALLS`:'WALL FALLS','#2ee6a6');sfx('good');flash('#fff',400)};
FX.fire=async(p,t)=>{const n=N[t],o=oppAt(n,p);if(o!=null&&negate(o,'Great Fire'))return;P.forEach((_,q)=>hit(t,q,'event',9));if(!nanoAny(n)){n.lock=2}cardAt(t,'fire');flash('#ff6a00',600);shake('shk',600);sfx('event');await sleep(500)};
FX.reset=async p=>{flash('#fff',900);shake('glt',1100);sfx('erase');N.forEach(n=>{n.a=Array(np).fill(0)});STARTS[np].forEach((s0,i)=>N[s0].a[i]=1);toast('THE GREAT RESET','#fff');await sleep(900)};
FX.revolution=async p=>{const v=Math.max(1,nodesOf(p).length>>1);P[p].bv+=v;E(foe(p),-1);toast(`+${v} VP  INDUSTRIAL REVOLUTION`,'#ffd166');sfx('good')};
FX.golive=async p=>{P.forEach((_,q)=>draw(q,3));G.act++;toast('EVERYONE DRAWS 3','#38e8ff')};
FX.moon=async p=>{P[p].bv+=3;toast('+3 VP  MOON LANDING','#ffd166');sfx('win');await forceDiscard(foe(p),1,'The Moon Landing: discard 1')};
FX.plague=async p=>{
  toast('THE PLAGUE','#9aff6a');sfx('bad');
  N.forEach(n=>{const w=lead(n);if(n.a[w]>=2)hit(n.i,w,'event')});
  for(const q of [p,...others(p)])await forceDiscard(q,1,'The Plague: discard 1');
};
FX.renaissance=async p=>{others(p).forEach(q=>draw(q,2));draw(p,3);toast('THE RENAISSANCE','#ffd166');sfx('good')};
FX.titanic=async(p,t)=>{const n=N[t],o=oppAt(n,p);if(o!=null&&negate(o,'Titanic'))return;P.forEach((_,q)=>hit(t,q,'event',9));cardAt(t,'titanic');sfx('event');shake('shk',600);await sleep(600);await paradox(p,'The Titanic sinks...')};
FX.loop=async p=>{G.act+=2;toast('+2 ACTIONS','#ffd166');shake('glt',500)};
FX.ww1=async p=>{flash('#ff3d6e',700);shake('shk',900);sfx('event');P.forEach((_,q)=>E(q,-2));N.filter(n=>n.era=='Industrial').forEach(n=>P.forEach((_,q)=>hit(n.i,q,'event',9)));await sleep(800)};
// ---- paradox cards: on roll <= max the effect BACKFIRES instead ----
const PX=(max,good,bad)=>async(p,t,id)=>{
  await onParadox(p,true);
  const r=await dieRoll(p,`Backfire check: 1-${max} backfires`,x=>x<=max);
  if(r<=max){toast('BACKFIRE!','#ff3d6e');flash('#ff1744',500);shake('glt',700);log('💥 '+CB[id].n+' backfired (major paradox: Stability -1)');sfx('bad');G.stab=Math.max(0,G.stab-1);await bad(p,t)}
  else await good(p,t);
};
FX.bootstrap=PX(2,async p=>{const k=G.deck.findIndex(i=>CB[i].t=='T');if(k>=0){const id=G.deck.splice(k,1)[0];P[p].hand.push(id);NEWC.push([p,id]);toast('TECHNOLOGY FOUND: '+CB[id].n,'#ffd166')}},async p=>{E(p,-2)});
FX.causal=PX(2,async p=>{const l=nodesOf(p),n=l.length?l.sort((a,b)=>b.a[p]-a.a[p])[0]:N[STARTS[np][p]];if(n.a[p]<5)await place(p,n.i)},async p=>{loseOwn(p,1)});
FX.cprotect=PX(2,async p=>{P[p].cp=1;toast('AGENTS PROTECTED','#8ef');sfx('shield')},async p=>{draw(foe(p),2)});
FX.fixed=PX(2,async(p,t)=>{const n=N[t];if(!nanoAny(n)){n.lock=2;ring(n.x,n.y,'#ff3d6e',120,.8,8);sfx('lock')}},async(p,t)=>{const n=N[t];n.lock=3;sfx('lock');pop(t,'LOCKED 3','#ff3d6e')});
FX.grandfather=PX(2,async(p,t)=>{const o=oppAt(N[t],p);if(o==null||negate(o,'Grandfather Paradox'))return;hit(t,o,'erase')},async p=>{loseOwn(p,1)});
FX.ontological=PX(2,async p=>{draw(p,3);E(p,3)},async p=>{while(P[p].hand.length)toDisc(P[p].hand.pop());toast('HAND DISCARDED','#ff3d6e')});
FX.pwave=PX(2,async p=>{P.forEach((_,q)=>loseOwn(q,1))},async p=>{loseOwn(p,2)});
FX.polchinski=PX(2,async p=>{G.act++;P[p].any=1;toast('NEXT MOVE: ANYWHERE','#9b6bff')},async p=>{loseOwn(p,1)});
FX.predest=PX(2,async p=>{const o=foe(p);E(o,-2);toast(P[o].nm.toUpperCase()+' REPEATS: -2 ENERGY','#ff3d6e')},async p=>{E(p,-2)});
FX.retro=PX(3,async p=>{const o=prevP(p);if(P[o].last){P[o].last.undo();P[o].last=null;shake('glt',700)}for(const q of P.keys())await forceDiscard(q,1,'Retrocausality: discard 1')},async p=>{await forceDiscard(p,2,'Backfire: discard 2')});
FX.techo=PX(2,async p=>{draw(p,2)},async p=>{draw(foe(p),2)});
FX.fragment=PX(3,async p=>{G.act+=2;toast('+2 ACTIONS','#ffd166');shake('glt',500)},async p=>{E(p,-3);G.act=0;toast('TURN ENDS','#ff3d6e')});
// ---- anomaly cards ----
FX.a_surge=async p=>{const r=await dieRoll(p,'Anomaly Surge',x=>x<=2);if(r>=5){E(p,3);toast('+3 ENERGY','#2ee6a6');sfx('good')}else if(r<=2){E(p,-2);toast('-2 ENERGY','#ff3d6e');sfx('bad')}};
FX.a_storm=async p=>{let c=0;N.forEach(n=>{if(hasAgents(n)){if(hit(n.i,lead(n),'para'))c++}});E(p,Math.min(3,c));flash('#2ee6a6',500);shake('shk',600)};
FX.a_echo=async p=>{const l=G.lastCard;if(l&&!NEED[l]&&FX[l]&&l!='a_echo'){toast('ECHO: '+CB[l].n,'#2ee6a6');await FX[l](p,-1,l)}else{draw(p,2)}};
FX.a_glitch=async p=>{for(const n of N){if(!n.a[p])continue;const m=n.nb.find(v=>anyOpp(N[v],p));if(m!=null){const b=N[m],o=oppAt(b,p);if(prot(n,p,'shift')||prot(b,o,'shift'))continue;n.a[p]--;b.a[p]++;b.a[o]--;n.a[o]++;pop(n.i,'GLITCH','#2ee6a6');pulse(n.i,'#2ee6a6');pulse(m,'#2ee6a6');beam(pos(n.i),pos(m),'#2ee6a6',.5);return}}draw(p,1)};
FX.a_sing=async p=>{E(foe(p),-1);E(p,3);toast('SINGULARITY +3 ENERGY','#2ee6a6');sfx('good')};
FX.a_static=async p=>{P.forEach((_,q)=>{if(P[q].hand.length){const id=R(P[q].hand);discard(q,id);log(`${W(q)} lost ${CB[id].n}`)}});toast('TEMPORAL STATIC','#2ee6a6')};
FX.a_rift=async p=>{if(!G.deck.length&&G.disc.length)G.deck=shuffle(G.disc.splice(0));const id=G.deck.shift();if(!id)return;
  if(CB[id].t=='A'){const c=N.filter(n=>!n.lock&&n.a[p]<5).sort((a,b)=>(b.key-a.key)||(ctrl(b)>=0&&ctrl(b)!=p)-(ctrl(a)>=0&&ctrl(a)!=p))[0]||N[STARTS[np][p]];toast('RIFT: '+CB[id].n+' ARRIVES','#2ee6a6');await AG()(p,c.i,id)}
  else{G.disc.push(id);toast('RIFT: '+CB[id].n+' DISCARDED','#2ee6a6')}};
FX.a_frac=async p=>{await FX.contact(p)};

/* =====================================================================
   CORE ACTIONS
   ===================================================================== */
async function place(p,i){
  const n=N[i],before=ctrl(n);n.a[p]++;
  sfx('deploy');render();ring(n.x,n.y,COL[p],100,.7);ring(n.x,n.y,'#fff',60,.45,3);burst(n.x,n.y,COL[p],22,260,.8,280);
  if(ctrl(n)==p&&before!=p)setTimeout(()=>{sfx('capture');pop(i,'CONTROL','#ffd166')},180);
  const cp=n.tg.find(t=>t.p==p&&t.id=='compass'&&!t.used);
  if(cp&&n.a[p]<5){cp.used=1;await sleep(300);n.a[p]++;pop(i,'COMPASS +1','#ffd166');sfx('capture');render()}
  if(n.an){await sleep(350);await anomalyCard(p,i)}
}
async function deploy(p,i){
  const n=N[i],c=dcost(p,i);if(P[p].e<c||n.lock||n.a[p]>=5)return 0;
  P[p].e-=c;setLast(p,()=>{n.a[p]--;E(p,c)},'deploy at '+n.n);log(`${W(p)} deployed at ${n.n}`);
  await place(p,i);return 1;
}
async function move(p,f,t){
  const a=N[f],b=N[t];if(!a.a[p]||b.lock||!adj(f,t,p))return 0;
  const was=P[p].any;P[p].any=0;
  a.a[p]--;render();sfx('move');await fly(pos(f),pos(t),COL[p],.55,p);b.a[p]++;
  setLast(p,()=>{a.a[p]++;b.a[p]--;P[p].any=was},'move');log(`${W(p)} moved ${a.n} to ${b.n}`);sfx('arrive');render();ring(b.x,b.y,COL[p],90,.5);burst(b.x,b.y,COL[p],14,200,.6,200);
  if(b.an){await sleep(300);await anomalyCard(p,t)}return 1;
}
async function chain(p,i,adds){
  const n=N[i];let ownAdded=0;if(adds&&n.a[p]<5){n.a[p]++;ownAdded=1}
  const maxd=2+(P[p].g2.gun?1:0),plan=[],seen=new Set([i]);let fr=[i];
  for(let d=1;d<=maxd;d++){const nx=[];for(const u of fr)for(const v of N[u].nb){if(seen.has(v)||N[v].lock)continue;seen.add(v);nx.push(v);const ov=oppAt(N[v],p);if(ov!=null&&rng()<[.85,.5,.35][d-1])plan.push({v,from:u,d,o:ov})}fr=nx}
  const hitO=[...new Set(plan.map(r=>r.o))];hitO.forEach(o=>{if(negate(o,'chain reaction'))for(let k=plan.length-1;k>=0;k--)if(plan[k].o==o)plan.splice(k,1)});
  const done=[],blocked=[];
  plan.forEach(r=>{const o=r.o,pr=prot(N[r.v],o,'event');if(pr)blocked.push(r);else{N[r.v].a[o]--;done.push(r);if(hasT(o,'memory',N[r.v]))E(o,1)}});
  setLast(p,()=>{done.forEach(r=>N[r.v].a[r.o]++);if(ownAdded)n.a[p]--},'event');
  log(`⚡ ${W(p)} chain reaction from ${n.n}: ${done.length} enemy agent(s) removed`);
  sfx('event');render();flash(COL[p],500);shake('shk',650);
  ring(n.x,n.y,COL[p],220,.9,10);ring(n.x,n.y,'#fff',150,.65,5);burst(n.x,n.y,COL[p],40,380,1,0,5);
  done.forEach((r,k)=>setTimeout(()=>{beam(pos(r.from),pos(r.v),COL[p],.5);sfx('zap');setTimeout(()=>{pop(r.v,'-1','#ff3d6e');pulse(r.v,'#ff3d6e');burst(N[r.v].x,N[r.v].y,COL[r.o],26,300,.9,220);render()},230)},350+k*260));
  blocked.forEach((r,k)=>setTimeout(()=>{beam(pos(r.from),pos(r.v),'#8ef',.4);pop(r.v,'PROTECTED','#8ef')},350+k*200));
  await sleep(700+(done.length+blocked.length)*260);
  if(done.length>=2){G.stab=Math.max(0,G.stab-1);render();await paradox(p,'Chain reaction paradox!')}
}
async function event(p,i){
  const n=N[i];if(P[p].e<2||ctrl(n)!=p)return 0;P[p].e-=2;await chain(p,i,true);return 1;
}
const eraseCost=p=>3+(others(p).some(q=>act(q,'spartan').length)?1:0);
const canErase=p=>{const o=prevP(p);return G.stab>0&&!!P[o].last&&!act(o,'diplomat').length&&!(P[o].cp>0)&&P[p].e>=eraseCost(p)};   // erase the player who acted just before you
async function erase(p){
  const o=prevP(p);if(!canErase(p))return 0;
  P[p].e-=eraseCost(p);G.stab=Math.max(0,G.stab-1);    // erasing history = major timeline change
  if(negate(o,'Erase')){P[o].last=P[o].last;return 1}
  const l=P[o].last;l.undo();P[o].last=null;log(`🌀 ${W(p)} ERASED ${W(o)}'s ${l.d}`);
  toast('ERASED FROM HISTORY','#ff4fa3');sfx('erase');shake('glt',900);flash('#ffffff',300);render();await sleep(950);
  await paradox(p,'Erasing history risks a paradox...');return 1;
}
async function research(p){                      // rule book s18: 1 action + 1 energy, draw 2, then discard 1
  if(P[p].e<1)return 0;E(p,-1);
  const got=draw(p,2);log(`${W(p)} researched: drew ${got.length} card(s)`);sfx('res');render();
  const e=$('#e'+p);if(e){e.classList.remove('zap');void e.offsetWidth;e.classList.add('zap')}
  const dd=P[p].hand.length?await forceDiscard(p,1,'Research: you drew '+got.length+', now'):[];
  setLast(p,()=>{
    const back=id=>{let j=G.disc.indexOf(id);if(j>=0){G.disc.splice(j,1);return true}j=G.pdisc.indexOf(id);if(j>=0){G.pdisc.splice(j,1);return true}return false};
    E(p,1);
    got.forEach(id=>{const i=P[p].hand.indexOf(id);if(i>=0){P[p].hand.splice(i,1);G.deck.unshift(id)}else if(back(id))G.deck.unshift(id)});
    dd.forEach(id=>{if(!got.includes(id)&&back(id))P[p].hand.push(id)});
  },'research');
  render();return 1;
}
async function anomalyCard(p,i){
  if(!G.adeck.length)G.adeck=shuffle(CARDS.filter(c=>c.t=='X').map(c=>c.id));
  const id=G.adeck.shift();G.adeck.push(id);
  log(`🌀 Anomaly drawn (${W(p)}): ${CB[id].n}`);sfx('anomaly');
  if(i!=null&&i>=0){ring(N[i].x,N[i].y,'#2ee6a6',140,.9,7);burst(N[i].x,N[i].y,'#2ee6a6',24,240,.9,0)}
  const was=G.busy;G.busy=true;await showCard(id,p,'');await FX[id](p,i);
  if(G.stab<=0){E(p,-1);toast('CRITICAL TIMELINE: ANOMALY SURGES (-1 ENERGY)','#ff3d6e');sfx('bad')}   // rule book s33: anomaly effects get stronger
  G.busy=was;
}
const PTX=['','Agent Removed','Timeline Shift','Branch Locked','Anomaly','Paradox Escalates','Paradox Resolved!'];
async function paradox(p,why){
  await onParadox(p);
  let r=await dieRoll(p,why,x=>x!=6&&x!=4,PTX);
  if(G.stab<=0&&r==6)r=5;
  log(`🎲 Paradox die: ${r} - ${PTX[r]} (${W(p)})`);
  const shiftOK=n=>!P.some((_,q)=>prot(n,q,'shift'));
  if(r==1){const own=N.filter(n=>n.a[p]>0&&!prot(n,p,'para'));if(own.length){const n=R(own);n.a[p]--;fxHit(n.i,p,'-1 agent');sfx('bad')}}
  else if(r==2){const c=N.filter(n=>hasAgents(n)&&shiftOK(n));if(c.length){const s=R(c),tl=s.nb.filter(v=>shiftOK(N[v]));if(tl.length){const t=N[R(tl)];[s.a,t.a]=[t.a,s.a];pulse(s.i,'#9b6bff');pulse(t.i,'#9b6bff');beam(pos(s.i),pos(t.i),'#9b6bff',.6);pop(s.i,'SHIFT','#b48bff');sfx('para')}}}
  else if(r==3){const c=N.filter(n=>!n.lock&&!nanoAny(n));if(c.length){const n=R(c);n.lock=2;pop(n.i,'LOCKED','#ff3d6e');ring(n.x,n.y,'#ff3d6e',120,.8,8);burst(n.x,n.y,'#ff3d6e',22,220,.9,300);sfx('lock')}}
  else if(r==4)await anomalyCard(p,null);
  else if(r==5){G.stab=Math.max(0,G.stab-1);toast('PARADOX ESCALATES','#ff3d6e');flash('#ff1744',700);shake('shk',700);sfx('bad')}
  else{P[p].res++;G.stab=Math.min(10,G.stab+1);toast('+2 VP  PARADOX RESOLVED','#2ee6a6');flash('#2ee6a6',600);sfx('good')}
  render();
}

/* ---------- playing a card ---------- */
const handRect=id=>{const e=document.querySelector(`#hand .cd[data-id="${id}"]`);return e?e.getBoundingClientRect():null};
const MAJORX=id=>G.stab<=0&&MAJOR.includes(id);
function canPlay(p,id){
  if(G.turn!=p||G.busy||G.over||G.act<1)return false;
  const k=ccost(p,id);if(P[p].e<k)return false;
  if(MAJORX(id))return false;      // Critical timeline: no major timeline changes
  const nd=NEED[id],o=prevP(p);
  if(nd=='own'&&!nodesOf(p).length)return false;
  if(nd=='opp'&&!N.some(n=>anyOpp(n,p)))return false;
  if(nd=='place'&&!N.some(n=>!n.lock&&n.a[p]<5))return false;
  if(id=='rewind'&&!P[o].last&&!P[p].last)return false;
  if(id=='fission'&&P[p].g2.nuked)return false;
  if((id=='fusion')&&P[p].g2.fusion>0)return false;
  if((id=='gunpowder'&&P[p].g2.gun)||(id=='radio'&&P[p].g2.radio)||(id=='pengine'&&P[p].g2.pe))return false;
  return true;
}
async function playCard(p,id,t){
  const c=CB[id],cost=ccost(p,id);if(!P[p].hand.includes(id)||P[p].e<cost)return 0;
  if(c.t=='E'&&P[p].free)P[p].free=0;
  const from=p==ME?handRect(id):null;
  P[p].e-=cost;P[p].hand.splice(P[p].hand.indexOf(id),1);G.lastCard=id;P[p].last=null;
  log(`${W(p)} played ${c.n} (${TYPE[c.t]}, ${cost} energy)${t>=0?' at '+N[t].n:''}`);
  render();await showCard(id,p,t>=0?N[t].n:'',from);
  await FX[id](p,t,id);
  if(!(c.t=='A'||PERSIST.includes(id)))toDisc(id);
  if(MAJOR.includes(id)&&G.stab>0){G.stab--;toast('MAJOR TEMPORAL EVENT: STABILITY -1','#ff9d3d');log('⚠ Major Temporal Event: Stability -1')}
  render();return 1;
}

/* ---------- guild active abilities (free action, once per turn) ---------- */
function canGuild(p){
  const g=P[p].g,c=g.act.c;if(P[p].gact||P[p].e<c)return false;
  if(g.id=='chrono')return G.deck.length+G.disc.length>0;
  if(g.id=='hist')return G.disc.length>0;
  if(g.id=='opp')return others(p).some(q=>P[q].e>0);
  return true;
}
async function guildAct(p,node){
  if(!canGuild(p))return 0;
  const g=P[p].g;P[p].gact=1;E(p,-g.act.c);
  toast(g.act.n.toUpperCase(),g.col);sfx('guild');flash(g.col,450);log(`✨ ${W(p)} used ${g.n}: ${g.act.n}`);
  if(g.id=='chrono'){
    if(G.deck.length<3&&G.disc.length)G.deck.push(...shuffle(G.disc.splice(0)));
    const top=G.deck.splice(0,3);
    const ord=await decide(p,async()=>(await modal('Foresight: rearrange the top '+top.length+' cards',top,{mode:'order',tint:g.col}))||top,()=>[...top].sort((a,b)=>CB[b].c-CB[a].c));
    G.deck.unshift(...ord);
  }else if(g.id=='guard'){
    const n=N[node];n.pr=2;sfx('shield');ring(n.x,n.y,g.col,170,1,10);ring(n.x,n.y,'#fff',110,.8,5);burst(n.x,n.y,g.col,30,260,1,0,5);pop(node,'AEGIS','#8ef');
  }else if(g.id=='hist'){
    const pile=[...G.disc];
    const id=await decide(p,()=>modal('Archive: recover a card from the discard pile',pile,{mode:'pick',tint:g.col}),()=>[...pile].sort((a,b)=>CB[b].c-CB[a].c)[0]);
    G.disc.splice(G.disc.indexOf(id),1);P[p].hand.push(id);NEWC.push([p,id]);log(`📚 ${W(p)} recovered ${CB[id].n}`);
  }else if(g.id=='opp'){
    const o=others(p).filter(q=>P[q].e>0).sort((a,b)=>P[b].e-P[a].e||a-b)[0];
    E(o,-1);E(p,1);sfx('steal');toast('ENERGY STOLEN FROM '+P[o].nm.toUpperCase(),'#ff6bd6');
  }else if(g.id=='para'){
    P[p].fr=1;toast('NEXT SUCCESSFUL ROLL IS FORCED TO REROLL','#b48bff');
  }
  render();return 1;
}

/* ---------- commands: every action is a small message, so it can be replayed on every screen ---------- */
const CMD={
  card:(p,c)=>playCard(p,c.id,c.t),
  move:(p,c)=>move(p,c.f,c.t),
  evt:(p,c)=>event(p,c.i),
  ers:p=>erase(p),
  res:p=>research(p),
};
async function perform(p,c){                     // run one command for seat p (identical on every client)
  if(G.over)return 0;
  if(c.a=='end'){if(G.turn==p&&!G.busy)await endTurn();return 1}
  if(c.a=='guild'){if(G.busy)return 0;G.busy=true;G.mode=null;let ok=0;try{ok=await guildAct(p,c.n)}finally{G.busy=false}render();return ok}
  if(G.busy||G.turn!=p||G.act<1)return 0;
  G.mode=null;G.card=null;G.pick=null;G.busy=true;let ok=0;
  try{ok=await CMD[c.a](p,c)}finally{G.busy=false}
  cleanTags();
  if(ok)G.act=Math.max(0,G.act-1);render();
  if(ok&&G.act<=0&&!G.over){await sleep(500);await endTurn()}
  return ok;
}
async function submit(p,c){                      // a command from a seat controlled on this screen (human or host-run AI)
  if(CFG.mode=='online')NETsend({k:'cmd',p,c});
  return perform(p,c);
}
const run=fn=>{throw new Error('run() was replaced by submit()')};

/* ---------- turn flow ---------- */
async function endTurn(){
  if(G.over||G.busy)return;cleanTags();G.mode=null;G.card=null;G.pick=null;G.busy=true;render();
  const p=G.turn;
  if(G.stab<=0)log('⚠ Timeline is CRITICAL');
  G.ph='Paradox Check';render();await sleep(450);log(G.px?`Paradox check: ${G.px} paradox(es) occurred this turn`:'Paradox check: timeline holds, no paradox');
  const ex=P[p].hand.length-10;if(ex>0)await forceDiscard(p,ex,'Hand limit is 10: discard '+ex);
  act(p,'scribe').filter(n=>ctrl(n)==p).forEach(n=>{P[p].bv++;pop(n.i,'+1 VP','#ffd166')});
  ctl(p,'electricity').forEach(n=>{if(n.nb.some(v=>ctrl(N[v])==p)){P[p].bv++;pop(n.i,'+1 VP','#ffd166')}});
  P[p].free=0;N.forEach(n=>{if(n.pr>0)n.pr--;if(n.br>0)n.br--});
  G.taken++;
  if(G.taken%np==0){G.round++;N.forEach(n=>n.lock&&n.lock--);P.forEach(q=>q.used={});if(G.round>10){G.busy=false;return finish()}}
  G.busy=false;G.turn=(G.turn+1)%np;await startTurn();
}
async function startTurn(){
  G.act=3;G.px=0;const p=G.turn;P[p].gact=0;P[p].cp=0;P[p].last=null;G.ph='Draw';G.busy=true;
  if(CFG.mode=='pass'&&!P[p].ai&&CFG.seats.filter(s=>!s.ai).length>1){await handTo(p)}
  else if(CFG.mode=='pass'&&!P[p].ai)ME=p;
  const nd=2+(guild(p)=='hist'?1:0)+ctl(p,'press').length;draw(p,nd);
  if(P[p].e<=3){E(p,2);log(`${W(p)} regained 2 energy`)}
  if(nodesOf(p).some(n=>n.key))E(p,1);
  const aq=ctl(p,'aqueduct').length+P[p].g2.fusion;if(aq)E(p,aq);
  const ov=act(p,'overseer').filter(n=>ctrl(n)==p).length;if(ov)E(p,ov);
  const dr=others(p).reduce((s,q)=>s+act(q,'overlord').length,0);if(dr){E(p,-dr);log(`🤖 AI Overlord drains ${dr} energy from ${W(p)}`)}
  G.act+=ctl(p,'steamengine').length;
  if(isAI(p)&&CFG.diff==2){E(p,1)}
  log(`--- Round ${G.round}: ${W(p)=='You'?'your':P[p].nm+"'s"} turn | Phase 1 Draw (drew ${nd}) ---`);toast(p==ME&&CFG.mode!='pass'?'YOUR TURN':P[p].nm.toUpperCase()+"'S TURN",COL[p]);sfx('turn');render();
  await sleep(700);G.ph='Actions';log('Phase 2: Actions (3)');G.busy=false;render();
  if(isAI(p)&&NETauth())aiTurn(p);
}

/* ---------- AI (runs on the host / offline only; its moves are broadcast like any player's) ---------- */
const mostOpp=(n,p)=>Math.max(0,...others(p).map(q=>n.a[q]));
const aiNodeW=(p,n)=>{const c=ctrl(n);return 1+(n.key?2:0)+(c>=0&&c!=p&&n.a[p]+1>=mostOpp(n,p)?3:0)+(c<0?1.5:0)+(n.an?-1:0)+Math.random()*2-(c==p&&n.a[p]>=mostOpp(n,p)+2?3:0)};
function aiCardOpts(p){
  const out=[],e=P[p].e,f=foe(p);
  for(const id of [...P[p].hand]){
    if(!canPlay(p,id))continue;const c=CB[id],nd=NEED[id];let w=({A:4,T:3.2,E:2.6,P:1.8})[c.t],t=-1;
    if(nd=='place'){const l=N.filter(n=>!n.lock&&n.a[p]<5).map(n=>({n,w:aiNodeW(p,n)})).sort((a,b)=>b.w-a.w)[0];t=l.n.i;w+=l.w*.5}
    else if(nd=='own'){const l=nodesOf(p).sort((a,b)=>b.key-a.key||b.a[p]-a.a[p])[0];t=l.i;w+=l.key}
    else if(nd=='opp'){const l=N.filter(n=>anyOpp(n,p)).sort((a,b)=>mostOpp(b,p)-mostOpp(a,p))[0];t=l.i;w+=mostOpp(l,p)*.7}
    else if(nd=='any'){
      if(id=='fixed'){const l=N.filter(n=>ctrl(n)>=0&&ctrl(n)!=p).sort((a,b)=>mostOpp(b,p)-mostOpp(a,p))[0];if(!l)continue;t=l.i}
      else{const l=N.map(n=>({n,v:mostOpp(n,p)*2-n.a[p]*2+(ctrl(n)>=0&&ctrl(n)!=p?2:0)})).sort((a,b)=>b.v-a.v)[0];if(l.v<2)continue;t=l.n.i;w+=l.v*.4}
    }
    if(id=='purge'&&G.stab>7)continue;if(id=='wall'&&!N.some(n=>n.lock))continue;if(id=='rewind'&&!P[prevP(p)].last)continue;
    if(id=='reset'&&sc(p)>=sc(f))continue;if((id=='climate'||id=='ww1')&&sc(p)>=sc(f)-1)continue;if(id=='storm'&&G.stab<4)continue;
    if(id=='moon'||id=='revolution'||id=='renaissance'||id=='golive')w+=1.5;
    if(e-ccost(p,id)<1&&c.c>=3)w-=1.5;
    out.push({w:w+Math.random(),c:{a:'card',id,t}});
  }
  return out;
}
async function aiGuild(p){
  const g=P[p].g,e=P[p].e;if(!canGuild(p))return;
  const ok=({chrono:e>=7&&Math.random()<.25,guard:e>=7&&nodesOf(p).length>1&&Math.random()<.35,hist:e>=6&&Math.random()<.4,opp:e<=8&&Math.random()<.55,para:e>=8&&Math.random()<.25})[g.id];
  if(!ok)return;
  let node=0;if(g.id=='guard'){node=nodesOf(p).sort((a,b)=>b.a[p]-a.a[p])[0].i}
  await submit(p,{a:'guild',n:node});await sleep(800);
}
async function aiTurn(p){
  G.busy=true;render();await sleep(1300);G.busy=false;
  await aiGuild(p);let fails=0;
  while(G.turn==p&&G.act>0&&!G.over){
    const o=[],e=P[p].e;
    if(canErase(p)&&Math.random()<.4)o.push({w:7,c:{a:'ers'}});
    if(e>=2)nodesOf(p).forEach(n=>{const g=n.nb.filter(v=>anyOpp(N[v],p)).length;if(g)o.push({w:3+g*2+Math.random(),c:{a:'evt',i:n.i}})});
    if(e>=1)o.push({w:P[p].hand.length<=3?4.5:P[p].hand.some(i=>CB[i].t=='A')?.4:2.6,c:{a:'res'}});
    N.forEach(n=>{if(n.a[p]>1){const nb=n.nb.filter(v=>!N[v].lock);if(nb.length)o.push({w:.9+Math.random()*2,c:{a:'move',f:n.i,t:AR(nb)}})}});
    o.push(...aiCardOpts(p));
    if(!o.length)break;o.sort((a,b)=>b.w-a.w);const pk=CFG.diff==0?o[Math.floor(Math.random()*Math.min(3,o.length))]:o[0];
    const ok=await submit(p,pk.c);if(!ok&&++fails>3)break;await sleep(900);
  }
  if(G.turn==p&&!G.over){G.busy=false;await sleep(300);await submit(p,{a:'end'})}
}
function finish(){
  G.over=true;G.busy=false;render();
  const b=bonus(),tot=P.map((_,p)=>sc(p)+b),key=P.map((_,p)=>nodesOf(p).filter(n=>n.key).length);
  const order=P.map((_,p)=>p).sort((a,c)=>tot[c]-tot[a]||P[c].e-P[a].e||key[c]-key[a]||a-c);
  const top=order[0],tied=order.filter(q=>tot[q]==tot[top]&&P[q].e==P[top].e&&key[q]==key[top]);   // rule book s36: VP, then energy, then Key Moments, else shared
  const meWin=tied.includes(ME)&&(CFG.mode!='pass');
  const title=CFG.mode=='pass'?(tied.length>1?'SHARED VICTORY':P[top].nm.toUpperCase()+' WINS'):tied.length>1?(tied.includes(ME)?'SHARED VICTORY':'TIMELINE LOST'):top==ME?'VICTORY':'TIMELINE LOST';
  sfx(CFG.mode=='pass'||meWin?'win':'lose');if(CFG.mode=='pass'||meWin)fireworks(6);
  const rows=order.map((q,i)=>`<tr class="${tied.includes(q)?'win':''}"><td>${i+1}</td><td style="color:${COL[q]}">${W(q)==='You'?'You':P[q].nm} <small>${P[q].g.n}</small></td><td>${tot[q]} VP</td><td><small>nodes ${nodesOf(q).length} · paradox ${P[q].res} · energy ${P[q].e}</small></td></tr>`).join('');
  const again=CFG.mode=='online'?'':`<button onclick="location.hash='play';location.reload()">Play Again</button> `;
  $('#ov').innerHTML=`<div class="bx"><h1>${title}</h1><table class="stand">${rows}</table><p>Stability bonus: +${b} each (stability ${G.stab}/10)</p>${again}<button onclick="location.hash='';location.reload()">Main Menu</button></div>`;
  setTimeout(()=>$('#ov').classList.add('s'),meWin||CFG.mode=='pass'?1800:400);
}

/* =====================================================================
   RENDER
   ===================================================================== */
const mineNow=()=>!!G&&G.turn==ME&&isLocal(ME)&&!G.over;
function valid(n){
  const m=G.mode,i=n.i;
  if(m=='mf')return n.a[ME]>0;
  if(m=='mt')return i!=G.sel&&adj(G.sel,i,ME)&&!n.lock;
  if(m=='evt')return ctrl(n)==ME;
  if(m=='gprot')return true;
  if(m=='card'){const nd=NEED[G.card];return nd=='place'?(!n.lock&&n.a[ME]<5):nd=='own'?ctrl(n)==ME:nd=='opp'?anyOpp(n,ME):true}
  return false;
}
const shown={v:[],s:[]};
function countTo(el,from,to){if(from==to){el.textContent=to;return}el.classList.remove('bump');void el.offsetWidth;el.classList.add('bump');const t0=performance.now();(function f(t){const k=Math.min(1,(t-t0)/450);el.textContent=Math.round(from+(to-from)*k);if(k<1)requestAnimationFrame(f)})(t0)}

function render(){
  if(!N)return;
  let h=`<defs><filter id="gl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>${[2,3,4].map(k=>`<filter id="hu${k}"><feColorMatrix type="hueRotate" values="${HUE[k]}"/></filter>`).join('')}</defs>`;
  h+=`<image href="${U(ASSET.board)}" x="0" y="0" width="${BW}" height="${BH}"/>`;
  N.forEach(n=>{
    const c=ctrl(n),hl=G.mode&&valid(n)&&!G.busy,r=n.r;
    h+=`<g class="nd${hl?' hl':''}" data-i="${n.i}"><title>${n.n}${n.key?'  (Key Moment: +1 energy)':''}${n.an?'  (Anomaly Zone)':''}</title>`;
    // subtle overlays ON the board's own coin (no new node graphics)
    if(c>=0)h+=`<circle class="ctl" cx="${n.x}" cy="${n.y}" r="${r+2}" fill="${COL[c]}33" stroke="${COL[c]}" stroke-width="3.5" filter="url(#gl)"/>`;
    if(n.pr>0)h+=`<circle class="shd" cx="${n.x}" cy="${n.y}" r="${r+10}" fill="none" stroke="#8ef" stroke-width="3" stroke-dasharray="7 7"/>`;
    if(n.lock)h+=`<circle cx="${n.x}" cy="${n.y}" r="${r+3}" fill="#00000066" stroke="#ff3d6e" stroke-width="3" stroke-dasharray="5 6"/><text x="${n.x}" y="${n.y+9}" font-size="24" text-anchor="middle">🔒</text>`;
    // cards in play on this node
    const tgs=n.tg.filter(t=>CB[t.id].t!='A'||n.a[t.p]>0);tgs.forEach((t,k)=>{const x=n.x-tgs.length*11+k*22,y=n.y+r+3;h+=`<g><title>${CB[t.id].n}</title><rect x="${x-1}" y="${y-1}" width="22" height="29" rx="3" fill="${COL[t.p]}"/><image href="${cimg(CB[t.id])}" x="${x}" y="${y}" width="20" height="27" preserveAspectRatio="xMidYMid slice"/></g>`});
    const ps=[];n.a.forEach((v,q)=>{if(v)ps.push(q)});
    ps.forEach((p,idx)=>{
      const cnt=n.a[p],m=ps.length,px=n.x-18+(idx-(m-1)/2)*(m>3?30:40),py=n.y-r-50,isNew=cnt>(PREV[n.i+'_'+p]||0),pi=p<2?p:0,im=IMG.pawn[pi];
      h+=`<g class="pw${isNew?' drop':''}" style="transform-origin:${px+18}px ${py+58}px">`;
      h+=`<ellipse cx="${px+18}" cy="${py+60}" rx="20" ry="7" fill="${COL[p]}" opacity=".85" filter="url(#gl)"/>`;
      h+=im&&im.ok?`<image href="${U(ASSET.pawn[pi])}" x="${px}" y="${py}" width="36" height="58" preserveAspectRatio="xMidYMid meet"${p>=2?` filter="url(#hu${p})"`:''}/>`:`<circle cx="${px+18}" cy="${py+36}" r="15" fill="${COL[p]}" stroke="#fff" stroke-width="2"/>`;
      if(cnt>1)h+=`<circle cx="${px+33}" cy="${py+8}" r="12" fill="#0b0d26" stroke="${COL[p]}" stroke-width="3"/><text x="${px+33}" y="${py+13}" font-size="15" font-weight="800" text-anchor="middle" fill="#fff">${cnt}</text>`;
      h+=`</g>`;
    });
    h+=`<circle class="hit" cx="${n.x}" cy="${n.y}" r="${r+1}" fill="transparent"/></g>`;     // click target = the board's own coin
  });
  $('#bd').innerHTML=h;
  N.forEach(n=>{P.forEach((_,p)=>PREV[n.i+'_'+p]=n.a[p])});
  P.forEach((_,p)=>{
    if(!$('#p'+p))return;
    const v=sc(p);countTo($('#v'+p),shown.v[p]||0,v);shown.v[p]=v;
    $('#e'+p).innerHTML=Array.from({length:10},(_,i)=>`<i class="${i<P[p].e?'f':''}"></i>`).join('');
    $('#s'+p).textContent=`Nodes ${nodesOf(p).length} · Para ${P[p].res} · Hand ${P[p].hand.length}`;
    $('#n'+p).innerHTML=`${P[p].ai?'☠':'⌛'} ${W(p)==='You'?'You':P[p].nm} <em>${P[p].g.n.replace('The ','')}</em>`;
    $('#p'+p).style.setProperty('--col',COL[p]);
    $('#p'+p).classList.toggle('on',G.turn==p&&!G.over);
    $('#p'+p).classList.toggle('me',p==ME);
  });
  $('#rnd').textContent=`ROUND ${Math.min(G.round,10)}/10`;$('#sf').style.width=G.stab*10+'%';
  $('#stx').textContent=`Stability ${G.stab}/10${G.stab<=0?' CRITICAL':''}  |  ${G.ph?G.ph+' | ':''}${P[G.turn]?(G.turn==ME&&CFG.mode!='pass'?'Your':P[G.turn].nm+"'s")+' actions: '+G.act:''}`;
  document.body.classList.toggle('crit',G.stab<=0);setTension();
  const my=mineNow()&&!G.busy&&G.act>0,me=P[ME];
  $('#b-dep').disabled=!my||!me.hand.some(id=>CB[id].t=='A'&&canPlay(ME,id));$('#b-mov').disabled=!my;$('#b-evt').disabled=!my||me.e<2||!nodesOf(ME).length;
  $('#b-ers').disabled=!my||!canErase(ME);$('#b-res').disabled=!my||me.e<1;$('#b-end').disabled=!(mineNow()&&!G.busy);
  $('#b-ers small').textContent=eraseCost(ME)+' energy + paradox';
  [['mov','mf'],['evt','evt']].forEach(([b,m])=>$('#b-'+b).classList.toggle('a',G.mode==m||(b=='mov'&&G.mode=='mt')));
  const cardName=G.card?CB[G.card].n:'';
  $('#hint').textContent=G.mode=='mf'?'Choose a node with your agent':G.mode=='mt'?'Choose a connected node to move to':G.mode=='evt'?'Choose a node you control to trigger its Event':G.mode=='gprot'?'Choose a node to protect with Aegis':G.mode=='card'?`${cardName}: choose ${({place:'a node to place your agent',own:'a node you control',opp:'a node with an enemy agent',any:'any node'})[NEED[G.card]]}`:!mineNow()?`${P[G.turn].nm} is acting...`:G.busy?'':CFG.mode=='pass'?`${P[ME].nm}: pick an action or play a card`:'Your turn: pick an action or play a card';
  renderDock();renderHand();
}
let gSrc='';
function renderDock(){
  const g=P[ME].g;
  if(gSrc!=g.id){gSrc=g.id;$('#gimg').src=cimg(g);$('#gp').style.setProperty('--gc',g.col);$('#gn').textContent=g.n;$('#gpas').innerHTML=`<b>Passive</b> ${g.pas}`;$('#gact').innerHTML=`<b>${g.act.n}</b> ${g.act.x}`}
  const ok=mineNow()&&!G.busy&&canGuild(ME);
  const b=$('#ga');b.disabled=!ok;b.textContent=`${g.act.n}  (${g.act.c} energy)`;b.classList.toggle('rdy',ok);b.classList.toggle('a',G.mode=='gprot');
  $('#dkn').textContent=G.deck.length;$('#pdn').textContent=G.pdeck.length;$('#dsn').textContent=G.disc.length;
  const top=G.disc[G.disc.length-1],di=$('#disc img');
  if(top){di.style.display='block';const s=cimg(CB[top]);if(di.dataset.s!=s){di.dataset.s=s;di.src=s}}else di.style.display='none';
}
let handSig='',lastKey='';
function renderHand(){
  const h=P[ME].hand,el=$('#hand'),sig=h.join('|');
  if(sig!=handSig){
    handSig=sig;const n=h.length,fresh=NEWC.splice(0).filter(x=>x[0]==ME).map(x=>x[1]);
    el.innerHTML=h.map((id,k)=>{const t=k-(n-1)/2,sp=n>8?3:4;return `<div class="cd" data-id="${id}" style="--r:${(t*sp).toFixed(1)}deg;--y:${(t*t*(n>8?1.6:2.4)).toFixed(1)}px;--z:${k}" title="${CB[id].n}"><img src="${cimg(CB[id])}" alt="${CB[id].n}" draggable="false"><span class="ct" style="--tc:${TCOL[CB[id].t]}">${ccost(ME,id)}</span></div>`}).join('');
    const dk=$('#deck').getBoundingClientRect();
    fresh.forEach((id,j)=>{const e=el.querySelector(`.cd[data-id="${id}"]`);if(!e)return;const r=e.getBoundingClientRect();
      try{e.animate([{translate:`${dk.left+dk.width/2-(r.left+r.width/2)}px ${dk.top+dk.height/2-(r.top+r.height/2)}px`,scale:'.45',rotate:'0 1 0 90deg',opacity:0},{opacity:1,offset:.2},{translate:'0 0',scale:'1',rotate:'0 1 0 0deg',opacity:1}],{duration:650,delay:j*130,easing:'cubic-bezier(.2,.9,.3,1)',fill:'backwards'});setTimeout(()=>sfx('draw'),j*130+60)}catch(x){}});
  }
  [...el.children].forEach(e=>{const id=e.dataset.id;e.classList.toggle('pl',canPlay(ME,id));e.classList.toggle('sel',G.pick==id);const c=e.querySelector('.ct');if(c)c.textContent=ccost(ME,id)});
  const cb=$('#cbar');
  if(G.pick&&P[ME].hand.includes(G.pick)){
    const id=G.pick,c=CB[id],ok=canPlay(ME,id),why=ok?'':whyNot(id),sig=id+'|'+ok+'|'+ccost(ME,id)+why;
    cb.className='';cb.innerHTML='';
    if(cpvSig!=sig){cpvSig=sig;const v=$('#cpv');v.style.setProperty('--tc',TCOL[c.t]);
      v.innerHTML=`<div class="cpb"><img src="${cimg(c)}" alt="${c.n}"><div class="cpi"><b class="o" style="color:${TCOL[c.t]}">${c.n}</b><small>${TYPE[c.t]} &middot; ${c.era} &middot; <i>${ccost(ME,id)} energy + 1 action</i></small><p>${c.x}</p>${why?`<p class="cpw">${why}</p>`:''}<div class="cbb"><button id="cplay" ${ok?'':'disabled'}>${NEED[id]?'Choose target':'Play card'}</button><button id="ccancel" class="mini">Close</button></div></div></div>`;
      v.classList.add('s');
      $('#cplay').onclick=()=>{const id=G.pick;sfx('select');closePreview();if(!NEED[id]){G.pick=null;submit(ME,{a:'card',id,t:-1})}else{G.mode='card';G.card=id;G.pick=null;render()}};
      $('#ccancel').onclick=()=>{G.pick=null;sfx('click');render()};
    }
  }else{
    closePreview();
    cb.className=G.mode=='card'?'s':'';if(G.mode=='card'){cb.innerHTML=`<div><b style="color:${TCOL[CB[G.card].t]}">${CB[G.card].n}</b> <small>choose a highlighted node on the board</small></div><div class="cbb"><button id="ccancel">Cancel</button></div>`;$('#ccancel').onclick=()=>{G.mode=null;G.card=null;sfx('click');render()}}else cb.innerHTML=''}
}
let cpvSig='';
(function(){const v=document.createElement('div');v.id='cpv';document.body.appendChild(v);v.onclick=e=>{if(e.target==v&&G){G.pick=null;sfx('click');render()}}})();
function closePreview(){cpvSig='';const v=$('#cpv');if(v){v.classList.remove('s');v.innerHTML=''}}
function whyNot(id){                                   // short reason a card can't be played right now
  const nd=NEED[id];
  if(!mineNow()||G.busy)return 'Wait for your turn.';
  if(G.act<1)return 'No actions left this turn.';
  if(P[ME].e<ccost(ME,id))return `Needs ${ccost(ME,id)} energy (you have ${P[ME].e}).`;
  if(MAJORX(id))return 'The timeline is CRITICAL: major timeline changes are blocked until Stability rises.';
  if(nd=='own'&&!nodesOf(ME).length)return 'You must control a node first.';
  if(nd=='opp'&&!N.some(n=>anyOpp(n,ME)))return 'No enemy agent to target.';
  if(nd=='place')return 'No free node to place an agent.';
  if(id=='rewind')return 'There is no recent action to rewind.';
  return 'Already in play or not usable right now.';
}

/* ---------- dice face (uses your Assets/Dice images, falls back to the number) ---------- */
function dieFace(r){const d=$('#dn'),im=DIE[r];d.textContent=r;d.style.background='';d.style.color='';if(im&&im.ok){d.style.background=`url("${im.src}") center/contain no-repeat`;d.style.color='transparent'}}

/* =====================================================================
   INPUT / START
   ===================================================================== */
let chosen=-1;
function buildHud(){
  shown.v=[];
  $('#hud').innerHTML=`<div id="mid"><span id="rnd" class="o">ROUND 1/10</span><div id="sb"><div id="sf"></div></div><small id="stx">Stability 10/10</small></div><div id="pls" style="--np:${np}">${P.map((_,i)=>`<div class="pl" id="p${i}"><b id="n${i}"></b><div class="vp" id="v${i}">0</div><div class="pips" id="e${i}"></div><small id="s${i}"></small></div>`).join('')}</div>`;
}
/* guild carousel. o = {title, taken:[guild indexes already chosen], okLabel(g), onPick(gi), onBack()} */
function showGuildSelect(o){
  o=o||{};const taken=o.taken||[];chosen=-1;
  const gs=$('#gs');gs.className='ov s';$('#pm').className='ov';
  gs.innerHTML=`<h2 class="o">${o.title||'Choose your Guild'}</h2><div class="gl">${GUILDS.map((g,i)=>`<div class="gc${taken.includes(i)?' gone':''}" data-i="${i}" style="--gc:${g.col};--d:${i*110}ms"><img src="${cimg(g)}" alt="${g.n}"><div class="gi"><b class="o">${g.n}</b><p><span>Passive</span>${g.pas}</p><p><span>Active · ${g.act.c} energy</span>${g.act.x}</p><i>"${g.q}"</i></div>${taken.includes(i)?'<em class="tk">TAKEN</em>':''}</div>`).join('')}</div><div class="gbt"><button id="gback" class="mini">&larr; Back</button><button id="gok" disabled>Pick a guild</button></div>`;
  gs.querySelectorAll('.gc').forEach(e=>{
    if(e.classList.contains('gone'))return;
    e.onpointermove=ev=>{const r=e.getBoundingClientRect(),x=(ev.clientX-r.left)/r.width-.5,y=(ev.clientY-r.top)/r.height-.5;e.style.setProperty('--rx',(-y*10)+'deg');e.style.setProperty('--ry',(x*12)+'deg')};
    e.onpointerleave=()=>{e.style.setProperty('--rx','0deg');e.style.setProperty('--ry','0deg')};
    e.onpointerenter=()=>sfx('hover');
    e.onclick=()=>{chosen=+e.dataset.i;gs.querySelectorAll('.gc').forEach(x=>x.classList.toggle('on',x==e));const b=$('#gok');b.disabled=false;b.textContent=(o.okLabel?o.okLabel(GUILDS[chosen]):'Play as '+GUILDS[chosen].n);sfx('guild');burst2(e)};
  });
  $('#gback').onclick=()=>{sfx('click');gs.className='ov';chosen=-1;(o.onBack||backFromGuild)()};
  $('#gok').onclick=()=>{if(chosen<0)return;sfx('select');gs.className='ov';const c=chosen;(o.onPick||(()=>{}))(c)};
}
function burst2(e){const r=e.getBoundingClientRect(),b=document.createElement('div');b.className='sparkle';b.style.cssText=`left:${r.left+r.width/2}px;top:${r.top+r.height/2}px;--gc:${getComputedStyle(e).getPropertyValue('--gc')}`;document.body.appendChild(b);setTimeout(()=>b.remove(),900)}
var startGame=function(cfg){
  setup(cfg);handSig='';gSrc='';buildHud();render();
  const g=P[ME].g;toast(g.n.toUpperCase(),g.col);sfx('guild');
  log(P.map(p=>`${p.nm}: ${p.g.n}${p.ai?' (AI)':''}`).join('  |  '));log('The timeline awaits...');
  log(`${W(G.turn)==='You'?'You take':P[G.turn].nm+' takes'} the First Player marker.`);
  setTimeout(startTurn,1400);
};
$('#mm').onclick=()=>{ia();setMusic(!musicOn);sfx('click')};
$('#ms').onclick=()=>{ia();setSfx(!sfxOn);sfx('click')};
$('#mm').classList.toggle('off',!musicOn);$('#ms').classList.toggle('off',!sfxOn);
const notMine=()=>!G||G.busy||!mineNow();
const md=m=>()=>{if(notMine())return;sfx('click');G.pick=null;G.card=null;G.mode=G.mode==m?null:m;render()};
$('#b-dep').onclick=()=>{if(notMine())return;sfx('click');G.mode=null;G.card=null;G.pick=null;render();const ok=P[ME].hand.filter(id=>CB[id].t=='A'&&canPlay(ME,id));toast(ok.length?'PLAY AN AGENT CARD FROM YOUR HAND':'NO PLAYABLE AGENT CARD - TRY RESEARCH','#38e8ff');$$('#hand .cd').forEach(e=>{if(ok.includes(e.dataset.id)){e.classList.add('hl');setTimeout(()=>e.classList.remove('hl'),3200)}})};
$('#b-mov').onclick=md('mf');$('#b-evt').onclick=md('evt');
$('#b-ers').onclick=()=>{if(notMine())return;sfx('click');submit(ME,{a:'ers'})};$('#b-res').onclick=()=>{if(notMine())return;sfx('click');submit(ME,{a:'res'})};$('#b-end').onclick=()=>{if(notMine())return;sfx('click');submit(ME,{a:'end'})};
$('#ga').onclick=()=>{if(notMine()||!canGuild(ME))return;G.pick=null;G.card=null;if(P[ME].g.id=='guard'){sfx('select');G.mode=G.mode=='gprot'?null:'gprot';render()}else{G.mode=null;submit(ME,{a:'guild',n:0})}};
$('#gimg').onclick=()=>{modal(P[ME].g.n,['G_'+P[ME].g.id],{mode:'view',tint:P[ME].g.col})};
$('#disc').onclick=()=>{if(G.disc&&G.disc.length)modal('Discard pile ('+G.disc.length+')',[...G.disc].reverse(),{mode:'view'})};
document.addEventListener('pointerover',e=>{if(e.target.closest&&e.target.closest('button:not(:disabled)')&&e.pointerType=='mouse')sfx('hover')});
$('#hand').onclick=e=>{
  const c=e.target.closest('.cd');if(!c||notMine())return;
  const id=c.dataset.id;G.mode=null;G.card=null;G.pick=G.pick==id?null:id;sfx('select2');render();
};
$('#bd').onclick=e=>{
  const g=e.target.closest('.nd');if(!g||notMine()||!G.mode)return;
  const i=+g.dataset.i,n=N[i];if(!valid(n)){sfx('bad');return}
  if(G.mode=='evt'){G.mode=null;submit(ME,{a:'evt',i})}
  else if(G.mode=='mf'){G.sel=i;G.mode='mt';sfx('select');render()}
  else if(G.mode=='mt'){const f=G.sel;G.mode=null;submit(ME,{a:'move',f,t:i})}
  else if(G.mode=='gprot'){G.mode=null;submit(ME,{a:'guild',n:i})}
  else if(G.mode=='card'){const id=G.card;G.mode=null;G.card=null;submit(ME,{a:'card',id,t:i})}
};

/* =====================================================================
   NETWORK + GAME SETUP FLOWS  (modes, pass & play, online lobby)
   Online play is "lockstep": every screen runs the same game from the same seed.
   Only small messages travel: commands ({a:'card',...}), private decisions, lobby info.
   Transport: PeerJS (WebRTC, free public signalling) with the host as relay. ?tr=bc uses a BroadcastChannel (testing, two tabs).
   ===================================================================== */
const NET={on:false,host:false,started:false,code:'',conns:[],toHost:null,q:Promise.resolve(),dq:{},wt:{},peer:null,ch:null,tr:(new URLSearchParams(location.search).get('tr')||'peer')};
const NETauth=()=>CFG.mode!='online'||NET.host;
function NETsend(m){                                        // from this screen to everyone else
  if(!NET.on)return;
  if(NET.host)NET.conns.forEach(c=>{try{c.send(m)}catch(e){}});else if(NET.toHost){try{NET.toHost.send(m)}catch(e){}}
}
function NETtake(p,ai){                                     // wait for seat p's decision (made on their screen)
  return new Promise(res=>{const q=NET.dq[p]||(NET.dq[p]=[]);if(q.length)return res(q.shift());(NET.wt[p]=NET.wt[p]||[]).push({res,ai})});
}
const waitReady=async(p)=>{const t0=Date.now();while(!(G&&G.turn==p&&!G.busy&&G.ph=='Actions')&&Date.now()-t0<90000)await new Promise(r=>setTimeout(r,40))};
function NETrecv(m,from){                                   // in-game messages (guests and host)
  if(NET.host&&from)NET.conns.forEach(c=>{if(c!==from)try{c.send(m)}catch(e){}});     // host relays to the other guests
  if(m.k=='cmd'){NET.q=NET.q.then(async()=>{await waitReady(m.p);await perform(m.p,m.c)}).catch(e=>console.error(e))}
  else if(m.k=='dec'){const w=(NET.wt[m.p]||[]);if(w.length)w.shift().res(m.r);else(NET.dq[m.p]||(NET.dq[m.p]=[])).push(m.r)}
  else if(m.k=='drop')seatDropped(m.p);
}
function seatDropped(p){                                    // a player left mid-game: their seat becomes an AI
  if(!P||!P[p]||P[p].ai)return;P[p].ai=true;P[p].nm+=' (AI)';log(`⚠ ${P[p].nm.replace(' (AI)','')} disconnected: an AI takes over`);toast('PLAYER LEFT: AI TAKES OVER','#ff9d3d');
  (NET.wt[p]||[]).splice(0).forEach(w=>w.res(w.ai()));
  render();
  if(NETauth()&&G.turn==p&&!G.over){(async()=>{await waitReady(p);if(G.turn==p&&!G.busy)aiTurn(p)})()}
}

/* ---------- transports ---------- */
const mkConn=(send,close)=>({send,close,onmsg:null,onclose:null,seat:-1});
const TR={
  peer:{
    ok:()=>typeof Peer!='undefined',
    host(code,H){
      const peer=new Peer('cgx-'+code);NET.peer=peer;
      peer.on('open',()=>H.open());peer.on('error',e=>H.err(e.type||String(e)));
      peer.on('connection',c=>{const w=mkConn(m=>c.send(m),()=>c.close());c.on('data',d=>w.onmsg&&w.onmsg(d));c.on('close',()=>w.onclose&&w.onclose());c.on('error',()=>w.onclose&&w.onclose());c.on('open',()=>H.guest(w))});
    },
    join(code,H){
      const peer=new Peer();NET.peer=peer;let done=false;
      const to=setTimeout(()=>{if(!done)H.err('timeout')},12000);
      peer.on('error',e=>{if(!done)H.err(e.type||String(e))});
      peer.on('open',()=>{const c=peer.connect('cgx-'+code,{reliable:true});const w=mkConn(m=>c.send(m),()=>c.close());c.on('data',d=>w.onmsg&&w.onmsg(d));c.on('close',()=>w.onclose&&w.onclose());c.on('open',()=>{done=true;clearTimeout(to);H.open(w)})});
    }
  },
  bc:{
    ok:()=>typeof BroadcastChannel!='undefined',
    host(code,H){
      const ch=new BroadcastChannel('cgbc-'+code);NET.ch=ch;const cs={};
      ch.onmessage=e=>{const m=e.data;if(m.t=='hello'&&!cs[m.gid]){const w=mkConn(d=>ch.postMessage({to:m.gid,d}),()=>{});cs[m.gid]=w;ch.postMessage({to:m.gid,t:'welcome'});H.guest(w)}else if(m.to=='host'&&cs[m.from]&&m.d)cs[m.from].onmsg&&cs[m.from].onmsg(m.d);else if(m.t=='bye'&&cs[m.gid]){cs[m.gid].onclose&&cs[m.gid].onclose();delete cs[m.gid]}};
      setTimeout(()=>H.open(),10);addEventListener('beforeunload',()=>{});
    },
    join(code,H){
      const ch=new BroadcastChannel('cgbc-'+code);NET.ch=ch;const gid='g'+Math.random().toString(36).slice(2);let w=null;
      ch.onmessage=e=>{const m=e.data;if(m.to!=gid)return;if(m.t=='welcome'){w=mkConn(d=>ch.postMessage({to:'host',from:gid,d}),()=>ch.postMessage({t:'bye',gid}));H.open(w)}else if(m.d&&w&&w.onmsg)w.onmsg(m.d)};
      addEventListener('beforeunload',()=>ch.postMessage({t:'bye',gid}));
      ch.postMessage({t:'hello',gid});setTimeout(()=>{if(!w)H.err('timeout')},3000);
    }
  }
};
const TRN=()=>TR[NET.tr]||TR.peer;

/* ---------- screens ---------- */
const PM=()=>$('#pm');
const SETUP={ai:1,hum:2,aip:0,names:['','','','',''],my:(()=>{try{return localStorage.cgName||''}catch(e){return''}})()};
let PMV='modes',LB={humans:[],np:3,mine:0,msg:''};
function pmOpen(v){hideMenu();PM().className='ov s';pmView(v||'modes')}
function pmClose(){PM().className='ov'}
function pmBack(){
  sfx('click');
  if(PMV=='modes'){pmClose();showMenu();return}
  if(PMV=='lobby'){netLeave();pmView('online');return}
  pmView('modes');
}
const segHtml=(k,vals,cur)=>`<div class="seg" data-k="${k}">${vals.map(v=>`<button data-v="${v}" class="${v==cur?'on':''}">${v}</button>`).join('')}</div>`;
function pmView(v){
  PMV=v;const el=PM();el.className='ov s';let h='';
  if(v=='modes'){
    h=`<div class="bx wide"><h2 class="o">Choose how to play</h2><div class="pmg">
      <button class="pmc" data-go="solo"><span class="pi">⌛</span><b>Solo vs AI</b><small>You against 1 to 4 AI guilds</small></button>
      <button class="pmc" data-go="pass"><span class="pi">🤝</span><b>Pass &amp; Play</b><small>2 to 5 friends on this one device</small></button>
      <button class="pmc" data-go="online"><span class="pi">🌐</span><b>Online</b><small>Host or join a room with a code</small></button></div>
      <div class="mf2"><button id="pm-back" class="mini">&larr; Back</button></div></div>`;
  }else if(v=='solo'){
    h=`<div class="bx"><h2 class="o">Solo vs AI</h2><div class="row"><label>AI rivals</label>${segHtml('ai',[1,2,3,4],SETUP.ai)}</div>
      <p class="pmn">${SETUP.ai+1} guilds will fight over the timeline. Rival strength is set in Settings.</p>
      <div class="mf2"><button id="pm-back" class="mini">&larr; Back</button><button id="pm-go" class="pri">Choose your guild</button></div></div>`;
  }else if(v=='pass'){
    SETUP.aip=Math.min(SETUP.aip,5-SETUP.hum);
    h=`<div class="bx"><h2 class="o">Pass &amp; Play</h2><div class="row"><label>Human players</label>${segHtml('hum',[2,3,4,5],SETUP.hum)}</div>
      <div class="row"><label>AI players</label>${segHtml('aip',[...Array(6-SETUP.hum).keys()],SETUP.aip)}</div>
      <div class="pmnames">${Array.from({length:SETUP.hum},(_,i)=>`<label style="color:${COL[i]}">Player ${i+1}<input maxlength="14" data-n="${i}" placeholder="Player ${i+1}" value="${SETUP.names[i].replace(/"/g,'')}"></label>`).join('')}</div>
      <p class="pmn">Each player picks a guild, then hands over the device. Hands are hidden between turns.</p>
      <div class="mf2"><button id="pm-back" class="mini">&larr; Back</button><button id="pm-go" class="pri">Choose guilds</button></div></div>`;
  }else if(v=='online'){
    const ok=TRN().ok();
    h=`<div class="bx"><h2 class="o">Online</h2>
      <div class="pmnames"><label>Your name<input id="pm-myname" maxlength="14" placeholder="Player" value="${SETUP.my.replace(/"/g,'')}"></label></div>
      ${ok?'':'<p class="pmw">Online play needs an internet connection to load the PeerJS helper. Reload the page when you are online.</p>'}
      <div class="pmg two"><div class="pmc static"><b>Host a game</b><small>You get a room code to share</small><button id="pm-host" class="pri" ${ok?'':'disabled'}>Create room</button></div>
      <div class="pmc static"><b>Join a game</b><small>Enter the host's code</small><input id="pm-code" maxlength="5" placeholder="CODE" autocomplete="off"><button id="pm-join" ${ok?'':'disabled'}>Join</button></div></div>
      <p class="pmw" id="pm-msg">${LB.msg||''}</p>
      <div class="mf2"><button id="pm-back" class="mini">&larr; Back</button></div></div>`;
  }else if(v=='lobby'){
    const hum=LB.humans,np=Math.max(LB.np,hum.length),isH=NET.host,allPicked=hum.every(x=>x.guild>=0);
    const rows=Array.from({length:np},(_,i)=>{const x=hum[i];
      if(x){const g=x.guild>=0?GUILDS[x.guild]:null;return `<div class="lrow" style="--col:${COL[i]}"><i></i><b>${x.name}${i==0?' <em>host</em>':''}${i==LB.mine?' <em>you</em>':''}</b><span style="color:${g?g.col:'var(--dim)'}">${g?g.n:'choosing a guild…'}</span></div>`}
      return `<div class="lrow ai" style="--col:${COL[i]}"><i></i><b>AI rival</b><span>random guild</span></div>`}).join('');
    h=`<div class="bx"><h2 class="o">Room <span class="code">${NET.code}</span></h2>
      <p class="pmn">${isH?'Share this code with your friends. They choose Online &rarr; Join.':'Waiting for the host to start the game.'}</p>
      <div class="lobby">${rows}</div>
      ${isH?`<div class="row"><label>Total players (empty seats become AI)</label>${segHtml('np',[2,3,4,5].filter(n=>n>=hum.length),np)}</div>`:''}
      <p class="pmw" id="pm-msg">${LB.msg||''}</p>
      <div class="mf2"><button id="pm-leave" class="mini">Leave</button><button id="pm-copy" class="mini">Copy code</button><button id="pm-guild">${hum[LB.mine]&&hum[LB.mine].guild>=0?'Change guild':'Choose guild'}</button>${isH?`<button id="pm-start" class="pri" ${allPicked&&np>=2?'':'disabled'}>Start game</button>`:''}</div></div>`;
  }
  el.innerHTML=h;
  el.querySelectorAll('.pmc[data-go]').forEach(b=>b.onclick=()=>{sfx('select');pmView(b.dataset.go)});
  el.querySelectorAll('.seg').forEach(g=>g.querySelectorAll('button').forEach(b=>b.onclick=()=>{
    const k=g.dataset.k,val=+b.dataset.v;sfx('select');
    if(k=='np'){LB.np=val;lbBroadcast();pmView('lobby');return}
    SETUP[k]=val;pmView(PMV)}));
  el.querySelectorAll('.pmnames input[data-n]').forEach(i=>i.oninput=()=>{SETUP.names[+i.dataset.n]=i.value});
  const on=(id,f)=>{const e=$('#'+id);if(e)e.onclick=()=>{ia();f()}};
  on('pm-back',pmBack);
  on('pm-go',()=>{sfx('guild');v=='solo'?soloPick():passPick(0,[])});
  on('pm-host',()=>{saveName();netHost()});on('pm-join',()=>{saveName();netJoin(($('#pm-code').value||'').trim().toUpperCase())});
  on('pm-leave',()=>{sfx('click');netLeave();pmView('online')});
  on('pm-copy',()=>{try{navigator.clipboard.writeText(NET.code);LB.msg='Code copied!';$('#pm-msg').textContent=LB.msg}catch(e){}});
  on('pm-guild',lbPick);on('pm-start',lbStart);
  const mn=$('#pm-myname');if(mn)mn.oninput=()=>{SETUP.my=mn.value};
}
function saveName(){try{localStorage.cgName=SETUP.my}catch(e){}}

/* ---------- starting a game ---------- */
const freeGuilds=used=>GUILDS.map((_,i)=>i).filter(i=>!used.includes(i)).sort(()=>Math.random()-.5);
function launch(cfg){pmClose();startGame(cfg)}
const newSeed=()=>(Math.random()*4294967295)>>>0;
function soloPick(){
  showGuildSelect({title:'Choose your Guild',onBack:()=>pmView('solo'),onPick:gi=>{
    const fg=freeGuilds([gi]),n=SETUP.ai;
    const seats=[{name:'You',guild:gi,ai:false},...Array.from({length:n},(_,k)=>({name:n==1?'Rival':'Rival '+(k+1),guild:fg[k],ai:true}))];
    launch({np:n+1,mode:'solo',me:0,seed:newSeed(),diff:S.diff,seats});
  }});
}
function passPick(i,picks){
  const nm=j=>SETUP.names[j].trim()||('Player '+(j+1));
  showGuildSelect({title:`${nm(i)}: choose your Guild`,taken:picks,okLabel:g=>`${nm(i)} plays ${g.n}`,onBack:()=>i?passPick(i-1,picks.slice(0,-1)):pmView('pass'),onPick:gi=>{
    const pk=[...picks,gi];
    if(i+1<SETUP.hum){passPick(i+1,pk);return}
    const fg=freeGuilds(pk),seats=[...pk.map((g,j)=>({name:nm(j),guild:g,ai:false})),...Array.from({length:SETUP.aip},(_,k)=>({name:SETUP.aip==1?'Rival':'Rival '+(k+1),guild:fg[k],ai:true}))];
    launch({np:seats.length,mode:'pass',me:0,seed:newSeed(),diff:S.diff,seats});
  }});
}

/* ---------- online: lobby ---------- */
const roomCode=()=>Array.from({length:5},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random()*32|0]).join('');
function lbPayload(){return {k:'lobby',humans:LB.humans.map(h=>({name:h.name,guild:h.guild})),np:Math.max(LB.np,LB.humans.length)}}
function lbBroadcast(){if(NET.host)NETsend(lbPayload())}
function netHost(){
  NET.on=true;NET.host=true;NET.started=false;NET.conns=[];NET.code=roomCode();LB={humans:[{name:SETUP.my.trim()||'Host',guild:-1}],np:3,mine:0,msg:'Creating room…'};
  pmView('online');$('#pm-msg').textContent='Creating room…';
  TRN().host(NET.code,{
    open:()=>{LB.msg='';pmView('lobby')},
    err:e=>{LB.msg=e=='unavailable-id'?'Room code clash, try again.':'Could not create a room ('+e+').';netLeave();pmView('online')},
    guest:conn=>{
      conn.onmsg=m=>hostRecv(m,conn);
      conn.onclose=()=>hostLost(conn);
    }
  });
}
function hostRecv(m,conn){
  if(m.k=='join'){
    if(NET.started||LB.humans.length>=5){conn.send({k:'full'});return}
    if(NET.conns.includes(conn))return;
    NET.conns.push(conn);LB.humans.push({name:(String(m.name||'').trim().slice(0,14))||('Player '+(LB.humans.length+1)),guild:-1,conn});conn.seat=LB.humans.length-1;
    conn.send({k:'seat',i:conn.seat});lbBroadcast();if(PMV=='lobby')pmView('lobby');
  }else if(m.k=='pick'){
    const h=LB.humans[conn.seat];if(!h)return;if(LB.humans.some((x,i)=>i!=conn.seat&&x.guild==m.g))return;h.guild=m.g;lbBroadcast();if(PMV=='lobby')pmView('lobby');
  }else NETrecv(m,conn);
}
function hostLost(conn){
  const i=NET.conns.indexOf(conn);if(i<0)return;
  if(NET.started){NET.conns.splice(i,1);const seat=conn.seat;NETsend({k:'drop',p:seat});seatDropped(seat);return}
  NET.conns.splice(i,1);LB.humans.splice(conn.seat,1);NET.conns.forEach(c=>{c.seat=LB.humans.findIndex(h=>h.conn===c);c.send({k:'seat',i:c.seat})});
  lbBroadcast();if(PMV=='lobby')pmView('lobby');
}
function netJoin(code){
  if(!/^[A-Z0-9]{5}$/.test(code)){LB.msg='Enter the 5-character room code.';pmView('online');return}
  NET.on=true;NET.host=false;NET.started=false;NET.code=code;LB={humans:[],np:3,mine:-1,msg:'Connecting…'};pmView('online');
  TRN().join(code,{
    err:e=>{LB.msg=e=='peer-unavailable'||e=='timeout'?'Room not found. Check the code.':'Could not connect ('+e+').';netLeave();pmView('online')},
    open:conn=>{
      NET.toHost=conn;conn.send({k:'join',name:SETUP.my.trim()});
      conn.onmsg=m=>{
        if(m.k=='seat'){LB.mine=m.i;ME=m.i;pmView('lobby')}
        else if(m.k=='lobby'){LB.humans=m.humans;LB.np=m.np;if(PMV=='lobby')pmView('lobby')}
        else if(m.k=='full'){LB.msg='That room is full or already started.';netLeave();pmView('online')}
        else if(m.k=='start'){NET.started=true;const cfg=m.cfg;cfg.me=LB.mine;launch(cfg)}
        else NETrecv(m,null);
      };
      conn.onclose=()=>{if(NET.started&&!(G&&G.over))netEnded('The host left the game.');else if(PMV=='lobby'){LB.msg='The host closed the room.';netLeave();pmView('online')}};
    }
  });
}
function netLeave(){
  try{if(NET.toHost)NET.toHost.close()}catch(e){}try{NET.conns.forEach(c=>c.close())}catch(e){}try{NET.peer&&NET.peer.destroy()}catch(e){}try{NET.ch&&NET.ch.close()}catch(e){}
  NET.on=false;NET.host=false;NET.conns=[];NET.toHost=null;NET.peer=null;NET.ch=null;NET.started=false;
}
function netEnded(msg){const o=$('#ov');o.innerHTML=`<div class="bx"><h1>DISCONNECTED</h1><p>${msg}</p><button onclick="location.hash='';location.reload()">Main Menu</button></div>`;o.classList.add('s')}
function lbPick(){
  const taken=LB.humans.map((h,i)=>i!=LB.mine?h.guild:-1).filter(g=>g>=0);
  showGuildSelect({title:'Choose your Guild',taken,okLabel:g=>'Take '+g.n,onBack:()=>pmView('lobby'),onPick:gi=>{
    if(NET.host){LB.humans[0].guild=gi;lbBroadcast()}else NETsend({k:'pick',g:gi});
    pmView('lobby');
  }});
}
function lbStart(){
  const hum=LB.humans,np=Math.max(LB.np,hum.length);if(!hum.every(h=>h.guild>=0))return;
  const fg=freeGuilds(hum.map(h=>h.guild));
  const seats=[...hum.map(h=>({name:h.name,guild:h.guild,ai:false})),...Array.from({length:np-hum.length},(_,k)=>({name:'AI '+(k+1),guild:fg[k],ai:true}))];
  const cfg={np,mode:'online',me:0,seed:newSeed(),diff:S.diff,seats};
  NET.started=true;NETsend({k:'start',cfg});launch(cfg);
}

/* =====================================================================
   MAIN MENU / SETTINGS / PAUSE / HOW TO PLAY / CREDITS
   ===================================================================== */
const OV=id=>$('#'+id);
const openPanel=id=>{OV(id).classList.add('s');sfx('flip')};
const closePanel=id=>{OV(id).classList.remove('s');sfx('click')};
let started=false;

/* ---------- animated menu background (canvas) ---------- */
const mcv=$('#mbg'),mx=mcv.getContext('2d');
let mRun=false,mT=0,mLast=0,mouse={x:.5,y:.5,sx:.5,sy:.5},STAR=[],STRK=[],RIP=[];
const ERA=['#ffd166','#38e8ff','#2ee6a6','#b48bff','#ff4fa3','#ff9d3d'];
function mfit(){const d=Math.min(1.5,devicePixelRatio||1);mcv.width=innerWidth*d;mcv.height=innerHeight*d;mx.setTransform(d,0,0,d,0,0);
  STAR=Array.from({length:Math.round(innerWidth*innerHeight/9000)},()=>({x:Math.random(),y:Math.random(),z:rnd(.15,1),c:R(ERA),t:Math.random()*6}))}
addEventListener('resize',mfit);mfit();
function mDraw(dt){
  const w=innerWidth,h=innerHeight;mT+=dt;
  mouse.sx+=(mouse.x-mouse.sx)*.05;mouse.sy+=(mouse.y-mouse.sy)*.05;
  const px=(mouse.sx-.5),py=(mouse.sy-.5);
  mx.clearRect(0,0,w,h);mx.globalCompositeOperation='lighter';
  // drifting time-dust
  STAR.forEach(s=>{
    s.y-=dt*.012*s.z;if(s.y<-.02){s.y=1.02;s.x=Math.random()}
    const x=(s.x+px*.05*s.z)*w,y=s.y*h,a=(.35+.65*Math.abs(Math.sin(mT*.8*s.z+s.t)))*s.z;
    mx.globalAlpha=a*.8;mx.fillStyle=s.c;mx.beginPath();mx.arc(x,y,.6+s.z*1.8,0,6.283);mx.fill();
    if(s.z>.8){mx.globalAlpha=a*.15;mx.beginPath();mx.arc(x,y,7,0,6.283);mx.fill()}
  });
  // great clock
  const cxx=w*.5+px*-30,cyy=h*.47+py*-20,Rr=Math.min(w*.52,h*.5);
  mx.save();mx.translate(cxx,cyy);
  mx.lineWidth=2;mx.strokeStyle='#ffd166';
  [[1,.35],[.92,.2],[.62,.18]].forEach(([k,a])=>{mx.globalAlpha=a;mx.beginPath();mx.arc(0,0,Rr*k,0,6.283);mx.stroke()});
  // minute ticks
  for(let i=0;i<60;i++){const a=i/60*6.283,l=i%5?8:20;mx.globalAlpha=i%5?.18:.4;mx.beginPath();mx.moveTo(Math.cos(a)*Rr*.92,Math.sin(a)*Rr*.92);mx.lineTo(Math.cos(a)*(Rr*.92-l),Math.sin(a)*(Rr*.92-l));mx.stroke()}
  // counter-rotating gear ring
  mx.save();mx.rotate(-mT*.12);mx.globalAlpha=.22;mx.strokeStyle='#38e8ff';
  for(let i=0;i<36;i++){const a=i/36*6.283;mx.beginPath();mx.moveTo(Math.cos(a)*Rr*.7,Math.sin(a)*Rr*.7);mx.lineTo(Math.cos(a)*Rr*.76,Math.sin(a)*Rr*.76);mx.lineWidth=5;mx.stroke()}
  mx.lineWidth=1.5;mx.beginPath();mx.arc(0,0,Rr*.7,0,6.283);mx.stroke();mx.restore();
  mx.save();mx.rotate(mT*.07);mx.globalAlpha=.18;mx.strokeStyle='#b48bff';mx.setLineDash([3,14]);mx.lineWidth=3;mx.beginPath();mx.arc(0,0,Rr*.48,0,6.283);mx.stroke();mx.restore();
  // hands
  const hand=(a,l,wd,col,al)=>{mx.globalAlpha=al;mx.strokeStyle=col;mx.lineWidth=wd;mx.lineCap='round';mx.shadowColor=col;mx.shadowBlur=18;mx.beginPath();mx.moveTo(0,0);mx.lineTo(Math.sin(a)*Rr*l,-Math.cos(a)*Rr*l);mx.stroke();mx.shadowBlur=0};
  hand(mT*.05,.5,6,'#ffd166',.5);hand(mT*.6,.78,3.5,'#ffd166',.55);hand(mT*3.2,.86,1.5,'#ff4fa3',.7);
  // era orbs on an orbit
  ERA.slice(0,5).forEach((c,i)=>{const a=mT*(.18+i*.045)+i*1.26,r=Rr*(.56+i*.05);
    mx.globalAlpha=.3;mx.strokeStyle=c;mx.lineWidth=3;mx.beginPath();mx.arc(0,0,r,a-.6,a);mx.stroke();
    mx.globalAlpha=.95;mx.fillStyle=c;mx.shadowColor=c;mx.shadowBlur=22;mx.beginPath();mx.arc(Math.cos(a)*r,Math.sin(a)*r,6,0,6.283);mx.fill();mx.shadowBlur=0});
  // pulsing hub + ripples
  mx.globalAlpha=.55+.25*Math.sin(mT*2);mx.fillStyle='#ffd166';mx.shadowColor='#ffd166';mx.shadowBlur=30;mx.beginPath();mx.arc(0,0,7,0,6.283);mx.fill();mx.shadowBlur=0;
  if(Math.floor(mT*.4)!=Math.floor((mT-dt)*.4))RIP.push({r:10,a:.5});
  RIP.forEach(q=>{q.r+=dt*Rr*.28;q.a-=dt*.12;mx.globalAlpha=Math.max(0,q.a);mx.strokeStyle='#ffd166';mx.lineWidth=2;mx.beginPath();mx.arc(0,0,q.r,0,6.283);mx.stroke()});
  for(let i=RIP.length-1;i>=0;i--)if(RIP[i].a<=0)RIP.splice(i,1);
  mx.restore();
  // timeline streaks
  if(Math.random()<dt*1.1)STRK.push({x:Math.random()*w,y:-20,vx:rnd(-60,60),vy:rnd(260,520),l:1,c:R(ERA)});
  STRK.forEach(s=>{s.x+=s.vx*dt;s.y+=s.vy*dt;s.l-=dt*.32;
    const g=mx.createLinearGradient(s.x,s.y,s.x-s.vx*.35,s.y-s.vy*.35);g.addColorStop(0,s.c);g.addColorStop(1,'#0000');
    mx.globalAlpha=Math.max(0,s.l)*.7;mx.strokeStyle=g;mx.lineWidth=2;mx.beginPath();mx.moveTo(s.x,s.y);mx.lineTo(s.x-s.vx*.35,s.y-s.vy*.35);mx.stroke()});
  for(let i=STRK.length-1;i>=0;i--)if(STRK[i].l<=0||STRK[i].y>h+40)STRK.splice(i,1);
  mx.globalAlpha=1;mx.globalCompositeOperation='source-over';
}
function mloop(t){if(!mRun)return;const dt=Math.min(.05,(t-mLast)/1000||0);mLast=t;mDraw(dt);requestAnimationFrame(mloop)}
function mStart(){if(mRun||!S.bg)return;mRun=true;mLast=performance.now();requestAnimationFrame(mloop)}
function mStop(){mRun=false;mx.clearRect(0,0,innerWidth,innerHeight)}
addEventListener('pointermove',e=>{mouse.x=e.clientX/innerWidth;mouse.y=e.clientY/innerHeight;const m=$('#mnimg');if(m&&OV('mn').classList.contains('s')){m.style.setProperty('--px',(mouse.x-.5)*-24+'px');m.style.setProperty('--py',(mouse.y-.5)*-16+'px')}});

/* floating card art behind the menu */
function buildMenuArt(){
  $('#mnimg').style.backgroundImage=`url("${U(ASSET.board)}")`;
  const pool=shuffle(CARDS.filter(c=>c.t!='X')).slice(0,6),box=$('#mnfc');
  box.innerHTML=pool.map((c,i)=>{const left=i%2==0,x=left?rnd(1,13):rnd(80,92),y=8+Math.floor(i/2)*29+rnd(-3,3);
    return `<img src="${cimg(c)}" alt="" style="left:${x}%;top:${y}%;--r:${rnd(-14,14).toFixed(1)}deg;--d:${rnd(7,12).toFixed(1)}s;--dl:${(-i*1.7).toFixed(1)}s;--w:${rnd(110,150).toFixed(0)}px">`}).join('');
}
function showMenu(){OV('mn').classList.add('s');document.body.classList.remove('playing');mStart()}
function hideMenu(){OV('mn').classList.remove('s');mStop()}

/* ---------- settings ---------- */
function buildSettings(){
  const seg=(k,opts)=>`<div class="seg" data-k="${k}">${opts.map(([l,v])=>`<button data-v="${v}">${l}</button>`).join('')}</div>`;
  const tgl=k=>`<button class="tgl" data-k="${k}"><i></i></button>`;
  OV('st').innerHTML=`<div class="bx wide"><h2 class="o">Settings</h2>
  <div class="grp"><h3>Audio</h3>
   <div class="row"><label>Music</label>${tgl('music')}</div>
   <div class="row"><label>Music volume</label><input type="range" min="0" max="100" data-v="mv"><output></output></div>
   <div class="row"><label>Sound effects</label>${tgl('sfx')}</div>
   <div class="row"><label>SFX volume</label><input type="range" min="0" max="100" data-v="sv"><output></output></div></div>
  <div class="grp"><h3>Visuals</h3>
   <div class="row"><label>Visual effects</label>${seg('fx',[['Off',0],['Low',.5],['Full',1]])}</div>
   <div class="row"><label>Screen shake</label>${tgl('shake')}</div>
   <div class="row"><label>Animated menu background</label>${tgl('bg')}</div>
   <div class="row"><label>Fullscreen</label><button id="s-fs" class="mini">Toggle</button></div></div>
  <div class="grp"><h3>Gameplay</h3>
   <div class="row"><label>Rival difficulty</label>${seg('diff',[['Easy',0],['Normal',1],['Hard',2]])}</div></div>
  <div class="mf2"><button id="s-reset" class="mini">Reset to defaults</button><button id="s-close">Back</button></div></div>`;
  const p=OV('st');
  p.querySelectorAll('input[type=range]').forEach(r=>{
    r.oninput=()=>{setVol(r.dataset.v,r.value/100);r.nextElementSibling.textContent=r.value+'%';r.style.setProperty('--p',r.value+'%')};
    r.onchange=()=>{ia();sfx(r.dataset.v=='sv'?'capture':'select')};
  });
  p.querySelectorAll('.tgl').forEach(b=>b.onclick=()=>{ia();const k=b.dataset.k;
    if(k=='music')setMusic(!S.music);else if(k=='sfx')setSfx(!S.sfx);else{S[k]=S[k]?0:1;saveS();if(k=='bg'){S.bg?(OV('mn').classList.contains('s')&&mStart()):mStop()}}
    sfx('click');syncSet()});
  p.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{ia();S[b.parentNode.dataset.k]=+b.dataset.v;saveS();sfx('select');syncSet()});
  $('#s-fs').onclick=()=>{sfx('click');try{document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()}catch(e){}};
  $('#s-reset').onclick=()=>{Object.assign(S,DEF);saveS();setVol('mv',S.mv);setVol('sv',S.sv);setMusic(true);setSfx(true);if(OV('mn').classList.contains('s'))mStart();sfx('guild');syncSet()};
  $('#s-close').onclick=closeSettings;
  syncSet();
}
function syncSet(){
  const p=OV('st');if(!p||!p.querySelector('.tgl'))return;
  p.querySelectorAll('.tgl').forEach(b=>b.classList.toggle('on',!!S[b.dataset.k]));
  p.querySelectorAll('.seg').forEach(g=>g.querySelectorAll('button').forEach(b=>b.classList.toggle('on',+b.dataset.v===+S[g.dataset.k])));
  p.querySelectorAll('input[type=range]').forEach(r=>{const v=Math.round(S[r.dataset.v]*100);r.value=v;r.nextElementSibling.textContent=v+'%';r.style.setProperty('--p',v+'%')});
  $('#mm').classList.toggle('off',!S.music);$('#ms').classList.toggle('off',!S.sfx);
}
let setFrom='mn';
function openSettings(from){setFrom=from;if(from=='pz')OV('pz').classList.remove('s');if(from=='mn')OV('mn').classList.add('dim');openPanel('st')}
function closeSettings(){OV('st').classList.remove('s');sfx('click');if(setFrom=='pz')OV('pz').classList.add('s');OV('mn').classList.remove('dim')}

/* ---------- how to play / credits / pause ---------- */
$('#ht').innerHTML=`<div class="bx wide"><h2 class="o">How to Play</h2><div class="htg">
<div><h3>Goal</h3><p>Lead your Guild through 10 rounds. Score VP for every node you control, +2 VP for each Paradox you resolve, plus a Stability bonus at the end.</p></div>
<div><h3>Your turn: Draw, Actions, Paradox Check</h3><p>Draw 2 cards, then take <b>3 actions</b>: <b>Deploy Agent</b> (play an Agent card), <b>Move Agent</b>, <b>Trigger Event</b> (2 energy, chain reaction from a node you control), <b>Use Technology</b> / <b>Temporal Event</b> (play the card), <b>Erase</b> your rival's last action (3 energy, rolls the Paradox Die), or <b>Research</b> (1 energy: draw 2, discard 1). Click the coins on the board to choose targets.</p></div>
<div><h3>Control</h3><p>The player with the most agents on a node controls it; a tie means nobody does. Big medallions are Key Moments: +1 energy each turn. The Anomaly Zone draws an Anomaly card.</p></div>
<div><h3>Cards</h3><p>The main deck holds only <b>Agent</b>, <b>Technology</b> and <b>Temporal Event</b> cards: you start with 5, draw 2 each turn and may hold 10. <b>Paradox</b> cards sit in their own deck; you draw one whenever you cause a Paradox. They are strong but can backfire on a roll of 1-2. <b>Anomaly</b> cards are drawn when an agent enters an Anomaly Zone.</p></div>
<div><h3>Stability</h3><p>Starts at 10. Erase, major Temporal Events, backfiring Paradox cards, big chain reactions and Paradox Die 5 lower it. At 0 the timeline is <b>Critical</b>: anomalies hit harder and Erase / major Temporal Events are blocked.</p></div>
<div><h3>Paradox Die</h3><p>1 Agent removed · 2 Timeline Shift · 3 Branch locked · 4 Anomaly · 5 Stability -1 · 6 Paradox resolved (+2 VP).</p></div>
<div><h3>2 to 5 players</h3><p>Play <b>solo</b> against 1-4 AI guilds, <b>pass &amp; play</b> on one device (hands are hidden between turns), or <b>online</b>: one player hosts and shares a 5-letter room code. Every guild plays for itself. Effects that target &ldquo;the rival&rdquo; hit the leading opponent, and Erase undoes the action of the player just before you.</p></div>
<div><h3>Guilds</h3><p>Each guild has a passive power and an active power (costs energy, once per turn, no action needed). Click your guild board to enlarge it.</p></div></div>
<div class="mf2"><button id="ht-close">Back</button></div></div>`;
$('#cr').innerHTML=`<div class="bx"><h2 class="o">ChronoGuild</h2><p class="o" style="color:var(--gold);letter-spacing:2px">Every Era Has its Price.</p><p>A game by <b>Varda Studios</b><br>Board, card, guild, agent and dice art by Varda Studios<br>Web edition: HTML, CSS and JavaScript with procedural music and sound</p><div class="mf2"><button id="cr-close">Back</button></div></div>`;
$('#pz').innerHTML=`<div class="bx"><h2 class="o">Paused</h2><div class="mnb"><button id="pz-res" class="pri">Resume</button><button id="pz-ht">How to Play</button><button id="pz-set">Settings</button><button id="pz-rs">Restart Game</button><button id="pz-q">Quit to Main Menu</button></div></div>`;
function openPause(){if(!started||G.over)return;PAUSED=CFG.mode!='online';$('#pz-rs').style.display=CFG.mode=='online'?'none':'';openPanel('pz')}
function closePause(){PAUSED=false;closePanel('pz')}
$('#pz-res').onclick=closePause;
$('#pz-ht').onclick=()=>{OV('pz').classList.remove('s');openPanel('ht');OV('ht').dataset.from='pz'};
$('#pz-set').onclick=()=>openSettings('pz');
$('#pz-rs').onclick=()=>{location.hash='play';location.reload()};
$('#pz-q').onclick=()=>{location.hash='';location.reload()};
$('#ht-close').onclick=()=>{closePanel('ht');if(OV('ht').dataset.from=='pz'){OV('pz').classList.add('s')}else OV('mn').classList.remove('dim');OV('ht').dataset.from=''};
$('#cr-close').onclick=()=>{closePanel('cr');OV('mn').classList.remove('dim')};
$('#mp').onclick=()=>{ia();PAUSED?closePause():openPause()};

/* ---------- main menu buttons ---------- */
$('#m-play').onclick=()=>{ia();sfx('guild');pmOpen('modes')};
$('#m-how').onclick=()=>{ia();OV('mn').classList.add('dim');OV('ht').dataset.from='';openPanel('ht')};
$('#m-set').onclick=()=>{ia();openSettings('mn')};
$('#m-cr').onclick=()=>{ia();OV('mn').classList.add('dim');openPanel('cr')};
document.addEventListener('pointerdown',()=>ia(),{once:false});
document.addEventListener('keydown',e=>{
  if(e.key!='Escape')return;
  if(OV('st').classList.contains('s')){closeSettings();return}
  if(OV('ht').classList.contains('s')){$('#ht-close').click();return}
  if(OV('cr').classList.contains('s')){$('#cr-close').click();return}
  if(OV('pz').classList.contains('s')){closePause();return}
  if(OV('pass').classList.contains('s'))return;
  if(OV('gs').classList.contains('s')){$('#gback').click();return}
  if(OV('pm').classList.contains('s')){pmBack();return}
  if(OV('mn').classList.contains('s')||!started)return;
  if(OV('md').classList.contains('s')||G.over)return;
  if(G.mode||G.pick||G.card){G.mode=null;G.card=null;G.pick=null;render();return}
  openPause();
});
function backFromGuild(){sfx('click');OV('gs').className='ov';chosen=-1;pmOpen('modes')}

/* ---------- boot ---------- */
buildSettings();buildMenuArt();
const _sg=startGame;startGame=function(cfg){started=true;document.body.classList.add('playing');mStop();hideMenu();pmClose();_sg(cfg)};
if(location.hash=='#play'){history.replaceState(null,'',location.pathname);pmOpen('modes')}else showMenu();