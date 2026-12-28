import * as T from "./three-lite.js";
// Proportions (mm). XB4 figures from XRAY's manual where stated (front driveshaft 84, rear dogbone 117, 2 mm chassis,
// 13.2 mm shock bodies, 2 mm anti-roll bars). Wheelbase, track and tyre sizes are approximate class values.
const DIMS={
 xb4c27:{wb:282,tf:252,tr:250,df:100,dr:100,wf:60,wr:64,chW:98,chL:262,k:"buggy"},
 xt2c28:{wb:283,tf:246,tr:250,df:104,dr:104,wf:46,wr:64,chW:98,chL:262,k:"truck"},
 xb8e27:{wb:324,tf:296,tr:298,df:110,dr:110,wf:82,wr:82,chW:126,chL:318,k:"buggy"},
 xt8e24:{wb:332,tf:302,tr:304,df:112,dr:112,wf:82,wr:82,chW:126,chL:326,k:"buggy"}
};
const num=(v,d)=>{const x=parseFloat(String(v==null?"":v).replace(",",".").replace(/[\u2212\u2013]/g,"-"));return isFinite(x)?x:d;};
export function readSetup(s,exag){
  s=s||{};
  return {
    rhF:num(s.rh_f,18),rhR:num(s.rh_r,17),
    cF:num(s.camber_f,0)*exag,cR:num(s.camber_r,0)*exag,
    tF:num(s.toe_f,0)*exag,tR:num(s.toe_r,0)*exag,
    abF:num(s.arb_f,2),abR:num(s.arb_r,2),
    lay:/lay/i.test(s.mount||""),
    caster:num(s.caster,9),
    set:{rh:s.rh_f!=null&&s.rh_f!=="",cam:s.camber_f!=null&&s.camber_f!=="",toe:s.toe_f!=null&&s.toe_f!==""}
  };
}
const rad=d=>d*Math.PI/180;
export function start(host,opt){
  const V=T.Vector3;
  const dim=DIMS[opt.carId]||DIMS.xb4c27;
  const stage=host.querySelector("[data-c3='stage']");
  const hud=host.querySelector("[data-c3='hud']");
  let alive=true,exag=4,ghostOn=false,bodyOn=true,sig="",raf=0;
  const W=()=>stage.clientWidth||320,H=()=>stage.clientHeight||240;
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.setSize(W(),H());renderer.setClearColor(0x141922,1);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  stage.appendChild(renderer.domElement);
  const scene=new T.Scene();
  const cam=new T.PerspectiveCamera(32,W()/H(),10,4000);
  scene.fog=new T.Fog(0x141922,900,1900);scene.add(new T.HemisphereLight(0xffffff,0x303844,0.85));
  const sun=new T.DirectionalLight(0xffffff,1.0);sun.position.set(220,420,180);sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);const sc=sun.shadow.camera;sc.left=-300;sc.right=300;sc.top=300;sc.bottom=-300;sc.near=50;sc.far=1200;
  scene.add(sun);
  // ground with grid
  {const c=document.createElement("canvas");c.width=c.height=512;const g=c.getContext("2d");g.fillStyle="#141922";g.fillRect(0,0,512,512);
   g.strokeStyle="#2a3342";g.lineWidth=2;for(let i=0;i<=512;i+=32){g.beginPath();g.moveTo(i,0);g.lineTo(i,512);g.stroke();g.beginPath();g.moveTo(0,i);g.lineTo(512,i);g.stroke();}
   const tx=new T.CanvasTexture(c);tx.wrapS=tx.wrapT=1000;tx.repeat.set(30,30);
   const gr=new T.Mesh(new T.PlaneGeometry(3000,3000),new T.MeshStandardMaterial({map:tx,roughness:1}));
   gr.rotation.x=-Math.PI/2;gr.receiveShadow=true;scene.add(gr);}
  // texture for body decal
  let decal=null;
  try{const l=new T.TextureLoader();decal=l.load(opt.tex,t=>{t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;});}catch(_){}
  const M={
    tyre:new T.MeshStandardMaterial({color:0x15171b,roughness:0.95}),
    rim:new T.MeshStandardMaterial({color:0xe8e8ea,roughness:0.4,metalness:0.3}),
    chas:new T.MeshStandardMaterial({color:0x1b1d22,roughness:0.45,metalness:0.6}),
    alu:new T.MeshStandardMaterial({color:0x8d939c,roughness:0.35,metalness:0.8}),
    arm:new T.MeshStandardMaterial({color:0x23252b,roughness:0.6,metalness:0.2}),
    purple:new T.MeshStandardMaterial({color:0x7d3bd6,roughness:0.35,metalness:0.1}),
    pink:new T.MeshStandardMaterial({color:0xff4fb0,roughness:0.4}),
    shock:new T.MeshStandardMaterial({color:0xc9a227,roughness:0.3,metalness:0.8}),
    spring:new T.MeshStandardMaterial({color:0xd0d4da,roughness:0.5,metalness:0.6}),
    batt:new T.MeshStandardMaterial({color:0x2c6bd1,roughness:0.6}),
    motor:new T.MeshStandardMaterial({color:0x9aa0a8,roughness:0.3,metalness:0.8}),
    ghost:new T.MeshBasicMaterial({color:0xff7a3d,wireframe:true,transparent:true,opacity:0.55})
  };
  const box=(w,h,d,m,x,y,z,par)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;(par).add(o);return o;};
  const cyl=(r,len,m,par,seg)=>{const o=new T.Mesh(new T.CylinderGeometry(r,r,len,seg||20),m);o.castShadow=true;par.add(o);return o;};
  // bar between two world points
  const link=(a,b,th,m,par,round)=>{const d=new V().subVectors(b,a);const len=d.length();if(len<0.01)return;
    const o=round?new T.Mesh(new T.CylinderGeometry(th/2,th/2,len,12),m):new T.Mesh(new T.BoxGeometry(len,th,th),m);
    const mid=new V().addVectors(a,b).multiplyScalar(0.5);o.position.copy(mid);
    d.normalize();o.quaternion.setFromUnitVectors(round?new V(0,1,0):new V(1,0,0),d);o.castShadow=true;par.add(o);};
  const car=new T.Group();scene.add(car);
  const ghostG=new T.Group();scene.add(ghostG);
  function build(p,root,ghost){
    const mat=k=>ghost?M.ghost:M[k];
    const wb=dim.wb;
    // chassis frame
    const ch=new T.Group();
    const thy=(p.rhF+p.rhR)/2+1,pitch=Math.atan2(p.rhF-p.rhR,wb*0.85);
    ch.position.set(0,thy,0);ch.rotation.z=pitch;root.add(ch);ch.updateMatrixWorld(true);
    const cw=(x,y,z)=>new V(x,y,z).applyMatrix4(ch.matrixWorld);
    // plate
    {const sh=new T.Shape();const L=dim.chL/2,Wd=dim.chW/2;
     sh.moveTo(-L,-Wd*0.55);sh.lineTo(-L*0.62,-Wd);sh.lineTo(L*0.55,-Wd);sh.lineTo(L,-Wd*0.5);sh.lineTo(L,Wd*0.5);sh.lineTo(L*0.55,Wd);sh.lineTo(-L*0.62,Wd);sh.lineTo(-L,Wd*0.55);sh.lineTo(-L,-Wd*0.55);
     const g=new T.ExtrudeGeometry(sh,{depth:2,bevelEnabled:false});const m=new T.Mesh(g,mat("chas"));m.rotation.x=-Math.PI/2;m.position.y=-1;m.castShadow=true;ch.add(m);}
    if(!ghost){
      // battery, servo, motor, gearboxes, driveline
      box(138,26,47,M.batt,2,15,-0,ch);
      box(40,12,22,M.arm,wb/2-48,8,-38,ch);
      const mo=cyl(17,48,M.motor,ch,24);mo.rotation.x=Math.PI/2;mo.position.set(-wb/2+66,20,40);
      box(24,22,26,M.alu,-wb/2+66,12,12,ch);
      box(48,30,62,M.arm,wb/2-6,14,0,ch);box(48,34,62,M.arm,-wb/2+8,16,0,ch);
      const dl=cyl(3,wb-60,M.alu,ch,10);dl.rotation.z=Math.PI/2;dl.position.set(0,7,0);
      box(150,2,14,M.chas,0,36,0,ch);        // top brace
      box(12,28,dim.chW*0.8,M.alu,wb/2-34,14,0,ch);box(12,32,dim.chW*0.8,M.alu,-wb/2+34,16,0,ch);
    }
    // axles
    [[1,dim.df,dim.wf,dim.tf,p.cF,p.tF,p.rhF,p.abF,"f"],[-1,dim.dr,dim.wr,dim.tr,p.cR,p.tR,p.rhR,p.abR,"r"]].forEach(([ax,d,w,tw,cam,toe,rh,ab,id])=>{
      const hx=ax*wb/2,R=d/2;
      [1,-1].forEach(s=>{
        const th=rad(cam),lift=R*Math.cos(th)+(w/2)*Math.abs(Math.sin(th));
        const wg=new T.Group();wg.rotation.order="YXZ";
        wg.position.set(hx,lift,s*tw/2);wg.rotation.x=s*th;wg.rotation.y=s*rad(toe);
        const ty=cyl(R,w,mat("tyre"),wg,32);ty.rotation.x=Math.PI/2;
        if(!ghost){const rm=cyl(R*0.62,w+1,M.rim,wg,24);rm.rotation.x=Math.PI/2;
          for(let i=0;i<14;i++){const a=i/14*Math.PI*2;const pin=box(3,5,w+2,M.tyre,Math.cos(a)*R,Math.sin(a)*R,0,wg);pin.rotation.z=a;}}
        root.add(wg);
        if(ghost)return;
        wg.updateMatrixWorld(true);
        const hubIn=new V(0,0,-s*(w/2+8)).applyMatrix4(wg.matrixWorld);
        const hubLo=new V(0,-18,-s*(w/2+8)).applyMatrix4(wg.matrixWorld);
        const hubUp=new V(0,22,-s*(w/2+8)).applyMatrix4(wg.matrixWorld);
        // lower arm (two legs)
        const iz=s*(dim.chW/2-6);
        link(cw(hx+34,2,iz),hubLo,4,M.arm,root);link(cw(hx-34,2,iz),hubLo,4,M.arm,root);
        // camber link
        link(cw(hx+ax*-6,48,s*34),hubUp,3,M.alu,root);
        // hub block
        link(hubLo,hubUp,7,M.alu,root);
        // shock
        const lo=new V().copy(hubLo).lerp(cw(hx,2,iz),0.45);lo.y+=4;
        const topX=p.lay?hx+ax*-46:hx+ax*-10;const topY=p.lay?40:58;
        const up=cw(topX,topY,s*34);
        const dir=new V().subVectors(up,lo);const len=dir.length();
        const mid=new V().addVectors(up,lo).multiplyScalar(0.5);
        const q=new T.Group();q.position.copy(mid);q.quaternion.setFromUnitVectors(new V(0,1,0),dir.clone().normalize());root.add(q);
        const body=cyl(6.6,len*0.62,M.shock,q,16);body.position.y=len*0.18;
        const spr=cyl(9,len*0.5,M.spring,q,16);spr.position.y=-len*0.04;
        const sp2=cyl(9.4,len*0.06,M.alu,q,16);sp2.position.y=len*0.22;
        // anti-roll bar
        if(s===1){const a=cw(hx+ax*-34,10,tw/2-w/2-28),b=cw(hx+ax*-34,10,-(tw/2-w/2-28));
          link(a,b,Math.max(1.5,ab*1.6),M.pink,root,true);}
      });
    });
    // body
    if(!ghost&&bodyOn){
      const bg=new T.Group();ch.add(bg);const BW=Math.min(dim.tf-dim.wf-20,dim.chW*1.55);
      const s=new T.Shape();s.moveTo(-dim.chL*0.47,8);s.lineTo(-dim.chL*0.47,30);s.lineTo(-dim.chL*0.30,50);s.lineTo(dim.chL*0.05,52);s.lineTo(dim.chL*0.28,30);s.lineTo(dim.chL*0.5,10);s.lineTo(-dim.chL*0.47,8);
      const bm=new T.MeshStandardMaterial({color:0x7d3bd6,roughness:0.35,transparent:true,opacity:0.92});
      const g=new T.ExtrudeGeometry(s,{depth:BW,bevelEnabled:false});const m=new T.Mesh(g,bm);m.position.set(0,0,-BW/2);m.castShadow=true;bg.add(m);
      if(decal){const dm=new T.Mesh(new T.PlaneGeometry(dim.chL*0.4,BW*0.8),new T.MeshBasicMaterial({map:decal,transparent:true}));
        dm.rotation.x=-Math.PI/2;dm.rotation.z=-Math.PI/2;dm.position.set(-dim.chL*0.13,51.4,0);bg.add(dm);}
      const wing=new T.Mesh(new T.BoxGeometry(34,2,BW),M.pink);wing.position.set(-dim.chL*0.5-6,62,0);wing.rotation.z=-0.2;bg.add(wing);
      box(2,30,BW,M.pink,-dim.chL*0.5-6,64,0,bg);
    }
  }
  function clear(g){while(g.children.length)g.remove(g.children[0]);}
  function apply(){
    const cur=opt.get(),prev=opt.getPrev&&opt.getPrev();
    const key=JSON.stringify([cur,ghostOn?prev:0,exag,bodyOn]);
    if(key===sig)return;sig=key;
    const p=readSetup(cur,exag);
    clear(car);build(p,car,false);
    clear(ghostG);if(ghostOn&&prev){build(readSetup(prev,exag),ghostG,true);}
    const r=readSetup(cur,1);
    const f=(v,u)=>(v>0?"+":"")+(Math.round(v*100)/100)+u;
    hud.innerHTML=`<div><b>Front</b> ride ${r.rhF} mm · camber ${f(num(cur.camber_f,0),"°")} · toe ${f(num(cur.toe_f,0),"°")} · bar ${r.abF} mm</div>`+
      `<div><b>Rear</b> ride ${r.rhR} mm · camber ${f(num(cur.camber_r,0),"°")} · toe ${f(num(cur.toe_r,0),"°")} · bar ${r.abR} mm</div>`+
      `<div class="mut">Shocks ${r.lay?"laydown":"standard"} · angles drawn ×${exag}${(!r.set.rh||!r.set.cam)?" · blank fields drawn as default or 0":""}</div>`;
  }
  // orbit
  const ctl=new T.OrbitControls(cam,renderer.domElement);ctl.enableDamping=true;ctl.dampingFactor=0.12;ctl.enablePan=false;ctl.minDistance=180;ctl.maxDistance=1200;ctl.maxPolarAngle=Math.PI/2-0.03;
  const VIEWS={"3q":[560,330,470],"front":[760,110,0],"side":[0,110,760],"top":[1,880,0],"rear":[-760,130,0]};
  const saved=start._cam;
  const setView=n=>{const v=VIEWS[n];cam.position.set(v[0],v[1],v[2]);ctl.target.set(0,22,0);ctl.update();};
  if(saved){cam.position.set(...saved.p);ctl.target.set(...saved.t);ctl.update();}else setView("3q");
  host.querySelectorAll("[data-c3v]").forEach(b=>b.onclick=()=>{setView(b.dataset.c3v);});
  const ex=host.querySelector("[data-c3='exag']"),gh=host.querySelector("[data-c3='ghost']"),bo=host.querySelector("[data-c3='body']");
  if(ex){ex.value=exag;ex.oninput=()=>{exag=+ex.value;apply();const l=host.querySelector("[data-c3='exagv']");if(l)l.textContent="×"+exag;};}
  if(gh){gh.onclick=()=>{ghostOn=!ghostOn;gh.setAttribute("aria-pressed",ghostOn);apply();};}
  if(bo){bo.onclick=()=>{bodyOn=!bodyOn;bo.setAttribute("aria-pressed",bodyOn);sig="";apply();};}
  function loop(){if(!alive)return;raf=requestAnimationFrame(loop);
    const w=W(),h=H();if(renderer.domElement.width!==Math.floor(w*renderer.getPixelRatio())){renderer.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix();}
    apply();ctl.update();renderer.render(scene,cam);}
  cam.aspect=W()/H();cam.updateProjectionMatrix();
  loop();
  return function stop(){alive=false;cancelAnimationFrame(raf);start._cam={p:[cam.position.x,cam.position.y,cam.position.z],t:[ctl.target.x,ctl.target.y,ctl.target.z]};
    try{ctl.dispose&&ctl.dispose();renderer.dispose();renderer.forceContextLoss&&renderer.forceContextLoss();}catch(_){}
    if(renderer.domElement.parentNode)renderer.domElement.parentNode.removeChild(renderer.domElement);};
}
