import * as T from "./three-lite.js";
export function start(host,{TRACK_CHG,FIELD,QUAL,carTex}){
const $=id=>host.querySelector("[data-r3='"+id+"']");
let alive=true;



// ---- path + speed profile (same model as the app)
const N=TRACK_CHG.length;const S=[0];for(let i=1;i<N;i++)S.push(S[i-1]+Math.hypot(TRACK_CHG[i][0]-TRACK_CHG[i-1][0],TRACK_CHG[i][1]-TRACK_CHG[i-1][1]));
const hd=i=>{const a=TRACK_CHG[(i-2+N)%N],b=TRACK_CHG[(i+2)%N];return Math.atan2(b[1]-a[1],b[0]-a[0]);};
let cv=TRACK_CHG.map((_,i)=>{let d=hd(i)-hd((i-3+N)%N);while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return Math.abs(d);});
for(let k=0;k<3;k++)cv=cv.map((_,i)=>(cv[(i-2+N)%N]+cv[(i-1+N)%N]+cv[i]+cv[(i+1)%N]+cv[(i+2)%N])/5);
const TRK_FEAT=[[0.0185, 0.85], [0.0337, 0.9], [0.1356, 0.93], [0.2328, 0.85], [0.2451, 0.9], [0.2639, 0.86], [0.3153, 0.95], [0.3675, 0.85], [0.3798, 0.97], [0.3904, 0.9], [0.6821, 0.93], [0.7217, 0.96], [0.7454, 0.9], [0.7552, 0.93], [0.932, 0.98], [0.9915, 0.95]];const v=cv.map(c=>1/(1+6*c));{const LL=S[N-1];TRK_FEAT.forEach(([f,k])=>{for(let i=0;i<N;i++){let d=Math.abs(S[i]/LL-f);d=Math.min(d,1-d);v[i]*=1-(1-k)*Math.exp(-((d/0.012)**2));}});}const tau=[0];for(let i=1;i<N;i++)tau.push(tau[i-1]+(S[i]-S[i-1])/((v[i]+v[i-1])/2));const TT=tau[N-1];
const JUMPS=[[TRK_FEAT[0][0],TRK_FEAT[1][0],3.2],[TRK_FEAT[3][0],TRK_FEAT[4][0],3.6],[TRK_FEAT[7][0],TRK_FEAT[9][0],4.2]];
function airAt(f){for(const [a,b,h] of JUMPS){if(f>=a&&f<=b){const t=(f-a)/(b-a);return 4*h*t*(1-t);}}return 0;}
function pitchAt(f){for(const [a,b,h] of JUMPS){if(f>=a&&f<=b){const t=(f-a)/(b-a);return (1-2*t)*0.28;}}return 0;}
function posAt(u){u=((u%1)+1)%1;const tt=u*TT;let lo=0,hi=N-1;while(hi-lo>1){const m=(lo+hi)>>1;if(tau[m]<=tt)lo=m;else hi=m;}const f=(tt-tau[lo])/((tau[hi]-tau[lo])||1);const a=TRACK_CHG[lo],b=TRACK_CHG[hi];return{x:a[0]+(b[0]-a[0])*f,z:a[1]+(b[1]-a[1])*f,h:Math.atan2(b[1]-a[1],b[0]-a[0]),f:(S[lo]+(S[hi]-S[lo])*f)/S[N-1]};}
// ---- scene: units = map units; centre the map at origin
const CX=180,CZ=106;
const stage=$("stage");const R=new T.WebGLRenderer({antialias:true});R.setPixelRatio(Math.min(devicePixelRatio,2));R.outputColorSpace=T.SRGBColorSpace;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;stage.appendChild(R.domElement);
const scene=new T.Scene();scene.background=new T.Color(0x05070a);scene.fog=new T.Fog(0x05070a,420,900);
const cam=new T.PerspectiveCamera(42,4/3,1,2000);
scene.add(new T.HemisphereLight(0xdfe9ff,0x1a2230,1.1));const sun=new T.DirectionalLight(0xffffff,1.6);sun.position.set(-120,260,160);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-230,right:230,top:160,bottom:-160,near:10,far:700});scene.add(sun);
const tex=new T.TextureLoader().load("track_chargers.jpg");tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
const ground=new T.Mesh(new T.PlaneGeometry(390.6,243.2),new T.MeshStandardMaterial({map:tex,roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.set(-15.2+195.3-CX,0,-15.2+121.6-CZ);ground.receiveShadow=true;scene.add(ground);
const base=new T.Mesh(new T.BoxGeometry(398,6,251),new T.MeshStandardMaterial({color:0x0e1218}));base.position.set(ground.position.x,-3.05,ground.position.z);scene.add(base);
// racing line
{const pts=TRACK_CHG.filter((_,i)=>i%2===0).map(p=>new T.Vector3(p[0]-CX,0.25,p[1]-CZ));const g=new T.BufferGeometry().setFromPoints(pts.concat([pts[0]]));const l=new T.Line(g,new T.LineDashedMaterial({color:0xffffff,dashSize:3,gapSize:3,transparent:true,opacity:.55}));l.computeLineDistances();scene.add(l);}
// start line
{const a=TRACK_CHG[0],b=TRACK_CHG[3];const ang=Math.atan2(b[1]-a[1],b[0]-a[0]);const m=new T.Mesh(new T.BoxGeometry(1.2,0.3,14),new T.MeshBasicMaterial({color:0xffffff}));m.position.set(a[0]-CX,0.2,a[1]-CZ);m.rotation.y=-ang;scene.add(m);}
// ---- my buggy (stylised, scaled up for visibility)
const OUT={"w": 512, "h": 366, "pts": [[0.043, 1.0], [0.043, 0.9809], [0.0273, 0.9672], [0.0195, 0.9454], [0.0156, 0.8907], [0.0, 0.8825], [0.0137, 0.8825], [0.0195, 0.8743], [0.0195, 0.8443], [0.0391, 0.8251], [0.0527, 0.7978], [0.0801, 0.7951], [0.0957, 0.7787], [0.0996, 0.7213], [0.0801, 0.6885], [0.0898, 0.6448], [0.0879, 0.6038], [0.041, 0.6011], [0.0195, 0.6175], [0.0, 0.6202], [0.0, 0.582], [0.0449, 0.5738], [0.0508, 0.5601], [0.0508, 0.5082], [0.0, 0.5027], [0.0, 0.4672], [0.0488, 0.4672], [0.0664, 0.4536], [0.0645, 0.4044], [0.0742, 0.3934], [0.0898, 0.347], [0.0938, 0.2568], [0.0859, 0.224], [0.0352, 0.2213], [0.0, 0.2077], [0.0, 0.0847], [0.0137, 0.0847], [0.0273, 0.0683], [0.2129, 0.0628], [0.2246, 0.0847], [0.2344, 0.1667], [0.2285, 0.1694], [0.2246, 0.235], [0.2344, 0.2377], [0.2363, 0.265], [0.3203, 0.2623], [0.332, 0.2732], [0.4453, 0.2678], [0.4492, 0.276], [0.4941, 0.276], [0.502, 0.2623], [0.5469, 0.2596], [0.5527, 0.2514], [0.6074, 0.2377], [0.6094, 0.2295], [0.6113, 0.2377], [0.7012, 0.235], [0.707, 0.2459], [0.7656, 0.2486], [0.7812, 0.2295], [0.7812, 0.1585], [0.7383, 0.1448], [0.7305, 0.0984], [0.7344, 0.0437], [0.748, 0.0328], [0.8164, 0.0246], [0.8184, 0.0027], [0.9395, 0.0027], [0.9492, 0.1148], [0.9395, 0.1339], [0.9004, 0.1448], [0.9004, 0.1967], [0.9141, 0.2432], [0.916, 0.3689], [0.9297, 0.3743], [0.9355, 0.4153], [0.9395, 0.5738], [0.9277, 0.5765], [0.9355, 0.7377], [0.9238, 0.7514], [0.9238, 0.7923], [0.959, 0.806], [0.9746, 0.8306], [0.9824, 0.8634], [0.9492, 0.9809], [0.9492, 1.0], [0.7871, 1.0], [0.7871, 0.9809], [0.7773, 0.9781], [0.7676, 0.9617], [0.7578, 0.9098], [0.7578, 0.8497], [0.7988, 0.7951], [0.7988, 0.7459], [0.7871, 0.7158], [0.7793, 0.6612], [0.7383, 0.6667], [0.7246, 0.694], [0.7207, 0.7186], [0.709, 0.7295], [0.6309, 0.7404], [0.5977, 0.7295], [0.5547, 0.735], [0.457, 0.724], [0.2383, 0.7295], [0.2363, 0.8005], [0.2461, 0.8033], [0.2324, 0.9262], [0.2207, 0.9481], [0.1426, 0.9781], [0.1406, 1.0]]};
const CAR_L=8;const CAR_W=CAR_L*OUT.h/OUT.w;
function buggy(){const g=new T.Group();
 const sh=new T.Shape();OUT.pts.forEach((p,i)=>{const x=(p[0]-.5)*CAR_L,y=(p[1]-.5)*CAR_W;i?sh.lineTo(x,y):sh.moveTo(x,y);});
 const geo=new T.ExtrudeGeometry(sh,{depth:1.0,bevelEnabled:true,bevelThickness:.25,bevelSize:.15,bevelSegments:2});
 // map cap UVs from shape coords to the photo
 const uv=geo.attributes.uv,pos=geo.attributes.position;for(let i=0;i<uv.count;i++){uv.setXY(i,pos.getX(i)/CAR_L+.5,pos.getY(i)/CAR_W+.5);}
 const tex=new T.TextureLoader().load(carTex);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
 const top=new T.MeshStandardMaterial({map:tex,transparent:true,alphaTest:.35,roughness:.45,metalness:.1});
 const side=new T.MeshStandardMaterial({color:0x1b1530,roughness:.7});
 const m=new T.Mesh(geo,[top,side]);m.rotation.x=-Math.PI/2;m.position.y=0.4;m.castShadow=true;g.add(m);
 // clear rear wing as a thin translucent card
 const wing=new T.Mesh(new T.BoxGeometry(1.4,0.15,CAR_W*0.82),new T.MeshStandardMaterial({color:0xdfe7ef,transparent:true,opacity:.45,roughness:.2}));wing.position.set(-CAR_L*0.5+0.5,2.4,0);g.add(wing);
 return g;}
const D=FIELD.map((d,i)=>{const t=d.t.map(Number);const c=[];t.reduce((a,x)=>{c.push(a+x);return a+x},0);return{n:d.n,t,c,p:d.p,me:d.n.toLowerCase().replace(/\s+/g," ")==="jordan clune",g:i};});
const ME=D.findIndex(d=>d.me);
{const used={};D.forEach(d=>{const parts=d.n.trim().split(/\s+/);const sur=(parts[parts.length-1]||d.n).toUpperCase().replace(/[^A-Z]/g,"");let c=sur.slice(0,3);if(used[c])c=(parts[0][0]+sur.slice(0,2)).toUpperCase();used[c]=1;d.code=c;});}
// fastest lap so far (excluding lap 1 start lap) at time T
const FL=[];D.forEach((d,i)=>d.t.forEach((x,k)=>{if(k>0)FL.push({T:d.c[k],t:x,i});}));FL.sort((a,b)=>a.T-b.T);
let gapMode="int";
D.forEach((d,i)=>{let m;if(d.me){m=buggy();}else{m=new T.Group();const puck=new T.Mesh(new T.CylinderGeometry(2.4,2.4,1.6,20),new T.MeshStandardMaterial({color:i===0?0xffc83d:0xffd23f,roughness:.5}));puck.position.y=0.9;puck.castShadow=true;m.add(puck);}scene.add(m);d.obj=m;});
// "YOU" marker
const youTag=(()=>{const c=document.createElement("canvas");c.width=128;c.height=64;const x=c.getContext("2d");x.fillStyle="#1a8cff";x.fillRect(14,10,100,40);x.fillStyle="#fff";x.font="900 30px 'Michroma',sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText("YOU",64,31);const t=new T.TextureLoader();const tx=new (Object.getPrototypeOf(tex).constructor)(c);tx.needsUpdate=true;tx.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.PlaneGeometry(10,5),new T.MeshBasicMaterial({map:tx,transparent:true,depthTest:false}));m.renderOrder=10;scene.add(m);return m;})();
// ---- timing
const Tmax=Math.max(...D.map(d=>d.c[d.c.length-1]));
const prog=(d,T)=>{const c=d.c;if(T>=c[c.length-1])return c.length-c[c.length-1]/1e6;let k=0;while(c[k]<=T)k++;const s0=k?c[k-1]:0;return k+(T-s0)/d.t[k];};
const lapsAt=(d,T)=>{let k=0;while(k<d.c.length&&d.c[k]<=T)k++;return k;};
const standing=T=>D.map((d,i)=>{const k=lapsAt(d,T);const pp=k&&d.p&&d.p[k-1]?d.p[k-1]:(k?100+d.c[k-1]:1000+d.g);return{i,k,pp};}).sort((a,b)=>b.k-a.k||a.pp-b.pp);
const MYEV=[];{const M=D[ME];for(let k=1;k<M.c.length;k++){const a=M.p[k-1],b=M.p[k];if(!a||!b||a===b)continue;const pa=(j,kk)=>D[j].p&&D[j].p[kk]?D[j].p[kk]:999;const who=D.map((_,j)=>j).filter(j=>j!==ME&&(b<a?(pa(j,k-1)<a&&pa(j,k)>b):(pa(j,k-1)>a&&pa(j,k)<b)));MYEV.push({T:M.c[k],lap:k+1,from:a,to:b,who:who.map(j=>D[j].n.split(" ")[0])});}}
// ---- camera views
const OC=new T.OrbitControls(cam,R.domElement);OC.enableDamping=true;OC.maxPolarAngle=Math.PI*0.47;OC.minDistance=25;OC.maxDistance=650;
let view="stand";
function setView(vw){view=vw;host.querySelectorAll("[data-view]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.view===vw));
 if(vw==="stand"){cam.position.set(0,250,265);OC.target.set(0,0,-4);}
 if(vw==="top"){cam.position.set(0,330,1);OC.target.set(0,0,0);}
 OC.enabled=vw!=="chase";OC.update();}
host.querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>setView(b.dataset.view));setView("stand");
function resize(){const w=stage.clientWidth,h=stage.clientHeight;R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();}addEventListener("resize",resize);resize();
// ---- loop
let lastFL=null,prevFLT=0,flT=-99,lastTower=0;let Tn=0,playing=false,last=0,speed=1,prevT=0,banT=-99,lastBoard=0;const ban=$("ban");
const fmt=t=>{const m=Math.floor(t/60),x=t-m*60;return m+":"+(x<10?"0":"")+x.toFixed(1)};
function update(force){
 const P=D.map(d=>prog(d,Tn));
 D.forEach((d,i)=>{const fin=Tn>=d.c[d.c.length-1];const p=posAt(fin?0:P[i]-Math.floor(P[i]));const air=fin?0:airAt(p.f);d.obj.position.set(p.x-CX,air,p.z-CZ);d.obj.rotation.set(0,-p.h,0);if(d.me&&air>0)d.obj.rotateZ(pitchAt(p.f));d.obj.visible=!fin||d.me;if(fin&&!d.me)d.obj.visible=false;d.pos=p;});
 const me=D[ME].pos;{const dist=cam.position.distanceTo(new T.Vector3(me.x-CX,0,me.z-CZ));const sc=Math.max(0.6,dist/140);youTag.scale.set(sc,sc,sc);youTag.visible=false;youTag.position.set(me.x-CX,6+5*sc,me.z-CZ);youTag.quaternion.copy(cam.quaternion);const b=D[ME].obj;const bs=Math.max(1,dist/190);b.scale.set(bs,bs,bs);D.forEach(d=>{if(!d.me){const ps=Math.max(1,dist/200);d.obj.scale.set(ps,ps,ps);}});}
 if(view==="chase"){const back=26,up=14;const tx=me.x-CX-Math.cos(me.h)*back,tz=me.z-CZ-Math.sin(me.h)*back;cam.position.lerp(new T.Vector3(tx,up,tz),force?1:0.3);cam.lookAt(me.x-CX+Math.cos(me.h)*6,2,me.z-CZ+Math.sin(me.h)*6);}
 const SD=standing(Tn);const order=SD.map(x=>x.i);const KK={};SD.forEach(x=>KK[x.i]=x.k);const MAXL=Math.max(...D.map(d=>d.c.length));const L=D[order[0]];
 $("clock").textContent=`Lap ${Math.min((KK[order[0]]||0)+1,MAXL)} of ${MAXL} · ${fmt(Math.min(Tn,Tmax))}`;
 if(!force&&!QUAL)MYEV.forEach(e=>{if(e.T>prevT&&e.T<=Tn){const w=e.who.join(" and ");const up=e.to<e.from;ban.textContent=up?`Lap ${e.lap}: up to P${e.to}${w?" on "+w:""}`:`Lap ${e.lap}: down to P${e.to}${w?", "+w+" got by":""}`;ban.className="ban on"+(up?"":" lost");banT=Tn;}});
 if(force)ban.className="ban";if(Tn-banT>3)ban.className="ban";prevT=Tn;
 const now=performance.now();if(force||now-lastBoard>250){lastBoard=now;$("board").innerHTML=order.map((i,k)=>{const d=D[i];const kk=KK[i]||0;let g="";if(k&&kk){if(kk<(KK[order[0]]||0)&&Tn>=d.c[d.c.length-1]){const dl=KK[order[0]]-kk;g="+"+dl+" lap"+(dl>1?"s":"");}else{const x=d.c[kk-1]-L.c[kk-1];g=x>0?"+"+x.toFixed(1):"";}}return `<li class="${d.me?"me":""}"><span class="p">${k+1}</span><span class="n">${d.n}</span><span class="g">${g}</span></li>`}).join("");}
 $("scrub").value=Math.round(Math.min(Tn/Tmax,1)*1000);
 // ---- broadcast overlay
 $("lapbox").innerHTML=`<small>LAP</small>${Math.min((KK[order[0]]||0)+1,MAXL)}/${MAXL}`;
 let fl=null;for(const f of FL){if(f.T>Tn)break;if(!fl||f.t<fl.t)fl=f;}
 if(fl&&fl!==lastFL&&!force&&fl.T>prevFLT){$("flb").textContent=`FASTEST LAP · ${D[fl.i].code} ${fl.t.toFixed(3)}`;$("flb").className="flbadge on";flT=Tn;}
 if(fl){lastFL=fl;prevFLT=fl.T;}if(Tn-flT>3.5)$("flb").className="flbadge";
 if(force||now-lastTower>250){lastTower=now;
  const rows=order.map((i,k)=>{const d=D[i];const kk=KK[i]||0;let g="";
   if(k===0)g=gapMode==="int"?"Interval":"Leader";
   else if(kk){const ref=gapMode==="int"?D[order[k-1]]:L;const rk=KK[ref===L?order[0]:order[k-1]]||0;
     if(kk<rk&&Tn>=d.c[d.c.length-1]){const dl=rk-kk;g="+"+dl+"L";}else{const x=d.c[kk-1]-ref.c[Math.min(kk,ref.c.length)-1];g=x>0?"+"+x.toFixed(1):"";}}
   return `<div class="r${d.me?" me":""}${fl&&fl.i===i?" fl":""}"><span class="p">${k+1}</span><span class="tbar"></span><span class="c">${d.code}</span><span class="g">${k===0?"":g}</span></div>`;});
  const meK=order.indexOf(ME);let show=rows.map((r,k)=>k);if(rows.length>10){show=[...Array(7).keys()];[meK-1,meK,meK+1].forEach(k=>{if(k>=0&&k<rows.length&&!show.includes(k))show.push(k);});show.sort((a,b)=>a-b);}
  $("tower").innerHTML=`<div class="hd2" data-r3="gm"><span>${gapMode==="int"?"INTERVAL":"TO LEADER"}</span><span>⇄</span></div>`+show.map(k=>rows[k]).join("");
  $("gm").onclick=()=>{gapMode=gapMode==="int"?"lead":"int";update(true);};}
 // name tags: car ahead and behind me, plus me
 const meK2=order.indexOf(ME);const W=stage.clientWidth,H=stage.clientHeight;let th="";
 [[meK2-1,"ahead"],[meK2+1,"behind"],[meK2,"mine"]].forEach(([k,cls])=>{if(k<0||k>=order.length)return;const j=order[k];const d=D[j];if(Tn>=d.c[d.c.length-1]&&!d.me)return;
  const v=new T.Vector3(d.obj.position.x,d.me?7:5,d.obj.position.z).project(cam);if(v.z>1)return;const x=(v.x+1)/2*W,y=(1-v.y)/2*H;if(x<0||x>W||y<0||y>H)return;
  let gap="";const kk=KK[j]||0,mk=KK[ME]||0;if(cls!=="mine"&&kk&&mk){const kx=Math.min(kk,mk);const x2=Math.abs(d.c[kx-1]-D[ME].c[kx-1]);gap=(cls==="ahead"?"-":"+")+x2.toFixed(1);}
  th+=`<div class="ntag ${cls}" style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px"><b>${cls==="mine"?"P"+(k+1)+" "+d.code:d.code}</b>${gap?`<i>${gap}</i>`:""}</div>`;});
 $("tags").innerHTML=th;
}
function frame(ts){if(!alive)return;requestAnimationFrame(frame);if(playing){const dt=last?(ts-last)/1000:0;last=ts;const near=!QUAL&&MYEV.some(e=>Tn>e.T-2.2&&Tn<e.T+1.2);Tn+=dt*(near?Math.min(speed,1):speed);if(Tn>=Tmax){Tn=Tmax;playing=false;$("play").textContent="Replay";}update();}if(view!=="chase")OC.update();if(!playing)update(true);R.render(scene,cam);}
$("play").onclick=()=>{if(playing){playing=false;$("play").textContent="Play";return;}if(Tn>=Tmax){Tn=0;update(true);}playing=true;last=0;$("play").textContent="Pause";};
$("scrub").oninput=e=>{Tn=e.target.value/1000*Tmax;update(true);};
$("spd").onchange=e=>speed=+e.target.value;
{const lb=$("lapbox"),tw=$("tower");lb.style.pointerEvents="auto";lb.style.cursor="pointer";lb.title="Show or hide the timing tower";lb.onclick=()=>{tw.style.display=tw.style.display==="none"?"":"none";};}update(true);requestAnimationFrame(frame);

return ()=>{alive=false;removeEventListener("resize",resize);try{OC.dispose();R.dispose();R.forceContextLoss();}catch(_){}};
}
