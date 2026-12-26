// Self-contained for static HTML and Next.js. Render stars only in the sky;
// the character artwork and all navigation stay ordinary HTML.
import { initCharacterMotion } from "./character-motion.mjs";
export function initSceneEffects(scene) {
  if (!scene) return () => {};
  const routes = {"#projects":"legacyProjects","#writing":"legacyWriting","#about":"legacyAbout"};
  const redirect = () => {
    const key = routes[window.location.hash];
    if (scene.classList.contains("night-home") && key && scene.dataset[key]) window.location.replace(scene.dataset[key]);
  };
  redirect();
  window.addEventListener("hashchange", redirect);
  const clean = [];
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const motion = window.matchMedia("(pointer: fine)");
  const toggle=scene.querySelector(".night-motion-toggle");
  let userPaused=false;
  try{userPaused=sessionStorage.getItem("dae-motion-paused")==="1";}catch{}
  const paused=()=>reduced.matches||userPaused;
  const update=()=>{
    scene.dataset.motionPaused=String(paused());
    if(toggle){toggle.hidden=false;toggle.disabled=reduced.matches;toggle.querySelector("span:first-child").textContent=paused()?"▶":"Ⅱ";toggle.querySelector("span:last-child").textContent=reduced.matches?"已减少动效":userPaused?"继续动效":"暂停动效";}
    if(paused()){scene.style.setProperty("--scene-x","0");scene.style.setProperty("--scene-y","0");}
    scene.dispatchEvent(new Event("scene-motion-change"));
  };
  const toggleMotion=()=>{if(reduced.matches)return;userPaused=!userPaused;try{sessionStorage.setItem("dae-motion-paused",userPaused?"1":"0");}catch{}update();};
  if(toggle){toggle.addEventListener("click",toggleMotion);reduced.addEventListener("change",update);update();clean.push(()=>{toggle.removeEventListener("click",toggleMotion);reduced.removeEventListener("change",update);});}
  clean.push(initCharacterMotion(scene));
  const pointer = (e) => {
    if (paused() || !motion.matches) return;
    const rect = scene.getBoundingClientRect();
    scene.style.setProperty("--scene-x",((e.clientX-rect.left)/rect.width-.5).toFixed(3));
    scene.style.setProperty("--scene-y",((e.clientY-rect.top)/rect.height-.5).toFixed(3));
  };
  const reset = () => {scene.style.setProperty("--scene-x","0");scene.style.setProperty("--scene-y","0");};
  scene.addEventListener("pointermove", pointer, {passive:true});
  scene.addEventListener("pointerleave", reset);
  clean.push(()=>{scene.removeEventListener("pointermove",pointer);scene.removeEventListener("pointerleave",reset);window.removeEventListener("hashchange",redirect);});
  const canvas = scene.querySelector(".night-stars");
  if (!canvas) return () => clean.forEach(fn=>fn());
  let gl;
  try {gl = canvas.getContext("webgl",{alpha:true,antialias:false,premultipliedAlpha:false,powerPreference:"low-power"});} catch {return ()=>clean.forEach(fn=>fn());}
  if(!gl)return ()=>clean.forEach(fn=>fn());
  const vs="attribute vec2 p; void main(){gl_Position=vec4(p,0.,1.);}";
  const fs=`precision mediump float;
  uniform vec2 res; uniform float time;
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float meteor(vec2 uv,vec2 start,float phase,float period){
    float t=mod(time+phase,period); float life=1.35;
    if(t>life)return 0.;
    vec2 velocity=vec2(-.29,-.18); vec2 head=start+velocity*t;
    vec2 d=normalize(velocity); vec2 v=uv-head;
    float along=dot(v,d); float off=abs(dot(v,vec2(-d.y,d.x)));
    float tail=smoothstep(-.19,0.,along)*(1.-smoothstep(0.,.006,along));
    float core=exp(-off*850.)*tail;
    float glow=exp(-off*95.)*tail*.15;
    float dotglow=exp(-length(v)*380.)*.8;
    return (core+glow+dotglow)*smoothstep(0.,.14,t)*(1.-smoothstep(life-.25,life,t));
  }
  void main(){
    vec2 uv=gl_FragCoord.xy/res.xy;vec2 p=uv; p.x*=res.x/res.y;
    vec2 grid=p*53.; vec2 cell=floor(grid);vec2 q=fract(grid)-.5;
    float h=hash(cell);vec2 jitter=vec2(hash(cell+3.),hash(cell+9.))-.5;
    float star=exp(-length(q-jitter*.72)*23.)*step(.97,h)*(.25+.23*sin(time*.7+h*200.));
    float sky=smoothstep(.43,.78,uv.y);float starAlpha=star*sky;
    float m=meteor(p,vec2(res.x/res.y*.57,.92),0.8,11.)+meteor(p,vec2(res.x/res.y*.34,.83),4.,17.);
    float a=clamp(starAlpha+m*sky,0.,.95);
    gl_FragColor=vec4(.76,.88,1.,a);
  }`;
  const shaders=[];
  const compile=(type,source)=>{const s=gl.createShader(type);if(!s)throw new Error("shader");gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);throw new Error("compile");}shaders.push(s);return s;};
  let program,buffer;
  try {program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,vs));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error("link");gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);const p=gl.getAttribLocation(program,"p");gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);}catch {shaders.forEach(s=>gl.deleteShader(s));if(program)gl.deleteProgram(program);if(buffer)gl.deleteBuffer(buffer);return ()=>clean.forEach(fn=>fn());}
  const res=gl.getUniformLocation(program,"res"),time=gl.getUniformLocation(program,"time");
  let raf=0,last=0,start=performance.now(),visible=true,disposed=false;
  function resize(){const rect=canvas.getBoundingClientRect();const scale=Math.min(1,900/Math.max(1,rect.width));canvas.width=Math.max(1,Math.round(rect.width*scale));canvas.height=Math.max(1,Math.round(rect.height*scale));gl.viewport(0,0,canvas.width,canvas.height);gl.uniform2f(res,canvas.width,canvas.height);}
  function tick(now){raf=0;if(disposed||!visible||document.hidden||paused()||gl.isContextLost())return;if(now-last>=32){last=now;gl.uniform1f(time,(now-start)/1000);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);}raf=requestAnimationFrame(tick);}
  function sync(){if(disposed)return;if(!visible||document.hidden||paused()||gl.isContextLost()){if(raf)cancelAnimationFrame(raf);raf=0;canvas.style.visibility="hidden";}else {canvas.style.visibility="";if(!raf)raf=requestAnimationFrame(tick);}}
  const observer=new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);sync();});
  observer.observe(scene);
  const ro=new ResizeObserver(resize);ro.observe(canvas);resize();
  document.addEventListener("visibilitychange",sync);reduced.addEventListener("change",sync);scene.addEventListener("scene-motion-change",sync);
  canvas.addEventListener("webglcontextlost",sync);
  canvas.dataset.webgl="active";sync();
  return ()=>{disposed=true;if(raf)cancelAnimationFrame(raf);observer.disconnect();ro.disconnect();document.removeEventListener("visibilitychange",sync);reduced.removeEventListener("change",sync);scene.removeEventListener("scene-motion-change",sync);canvas.removeEventListener("webglcontextlost",sync);gl.deleteBuffer(buffer);shaders.forEach(s=>gl.deleteShader(s));gl.deleteProgram(program);delete canvas.dataset.webgl;clean.forEach(fn=>fn());};
}
