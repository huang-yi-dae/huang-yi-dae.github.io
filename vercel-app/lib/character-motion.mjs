// A localized 2.5D WebGL effect for the actual side-profile illustration.
// No full Live2D rig, tracking, or network API. The CSS background is the fallback.
export function initCharacterMotion() {
  const scene=document.querySelector(".night-home");
  if(!scene)return ()=>{};
  const art=scene.querySelector(".night-image"),canvas=scene.querySelector(".character-motion"),button=scene.querySelector(".pet-head"),status=scene.querySelector(".pet-feedback");
  if(!art||!canvas||!button)return ()=>{};
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  const baseSize=[1672,941];
  const now=()=>performance.now();
  let started=now(),petAt=-Infinity,lastTouch=-Infinity,petTimer=0,disposed=false,visible=true,raf=0,lastFrame=0,gl,program,buffer,resolutionUniform,coverUniform,timeUniform,petTimeUniform,ready=false;
  const shaders=[],textures=[];
  const paused=()=>reduced.matches||scene.dataset.motionPaused==="true";
  function fit(){
    const rect=art.getBoundingClientRect(), w=Math.max(1,rect.width),h=Math.max(1,rect.height);
    const position=getComputedStyle(art).backgroundPosition.split(/\s+/).map(p=>parseFloat(p)/100);
    const x=Number.isFinite(position[0])?position[0]:.7, y=Number.isFinite(position[1])?position[1]:.5;
    const scale=Math.max(w/baseSize[0],h/baseSize[1]), dw=baseSize[0]*scale,dh=baseSize[1]*scale;
    return {rect,w,h,dw,dh,scale,ox:(dw-w)*x,oy:(dh-h)*y};
  }
  function layout(){
    const f=fit(),sr=scene.getBoundingClientRect();
    // The touch target follows the hair above the face, not the entire illustration.
    const x=f.rect.left-sr.left+1195*f.scale-f.ox, y=f.rect.top-sr.top+180*f.scale-f.oy;
    const x2=x+320*f.scale,y2=y+134*f.scale;
    const left=Math.max(0,x),top=Math.max(0,y),right=Math.min(sr.width,x2),bottom=Math.min(sr.height,y2);
    button.style.left=left+"px";button.style.top=top+"px";
    button.style.width=Math.max(0,right-left)+"px";button.style.height=Math.max(0,bottom-top)+"px";
    // The artwork is decorative until a meaningful tappable area is available.
    button.hidden=right-left<44||bottom-top<44;
    if(!gl||!program||!ready)return;
    const scale=Math.min(1,1450/f.w,1000/f.h);
    canvas.width=Math.max(1,Math.round(f.w*scale));canvas.height=Math.max(1,Math.round(f.h*scale));
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.useProgram(program);
    gl.uniform2f(resolutionUniform,canvas.width,canvas.height);
    gl.uniform4f(coverUniform,f.w/f.dw,f.h/f.dh,f.ox/f.dw,f.oy/f.dh);
  }
  function pet(origin){
    const t=now();
    if(origin!=="click"&&(t-lastTouch<1800||paused()))return;
    if(origin==="click"&&t-lastTouch<200)return;
    lastTouch=t;petAt=t;
    button.dataset.petting="true";
    if(status)status.textContent=paused()?"已轻触人物，动效已关闭。":ready?"她轻轻闭上了眼睛。":"已轻触人物。";
    clearTimeout(petTimer);
    petTimer=window.setTimeout(()=>{delete button.dataset.petting;if(status)status.textContent="";},1250);
  }
  const click=()=>pet("click");
  let lastPointer=null;
  const pointerMove=e=>{
    if(e.pointerType!=="mouse"||e.buttons>1)return;
    if(lastPointer&&Math.hypot(e.clientX-lastPointer[0],e.clientY-lastPointer[1])>5)pet("stroke");
    lastPointer=[e.clientX,e.clientY];
  };
  const pointerLeave=()=>{lastPointer=null;};
  button.addEventListener("click",click);
  button.addEventListener("pointermove",pointerMove,{passive:true});
  button.addEventListener("pointerleave",pointerLeave);
  const ro=new ResizeObserver(layout);ro.observe(scene);ro.observe(art);layout();
  function sync(){
    if(disposed)return;
    if(paused()||!visible||document.hidden||!ready||gl?.isContextLost()){
      if(raf)cancelAnimationFrame(raf);raf=0;canvas.style.visibility="hidden";
    }else{
      canvas.style.visibility="visible";
      if(!raf)raf=requestAnimationFrame(tick);
    }
  }
  function tick(t){
    raf=0;
    if(disposed||paused()||!visible||document.hidden||!ready||gl.isContextLost()){sync();return;}
    if(t-lastFrame>=38){
      lastFrame=t;
      gl.uniform1f(timeUniform,(t-started)/1000);
      gl.uniform1f(petTimeUniform,Math.min(10,Math.max(0,(t-petAt)/1000)));
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }
    raf=requestAnimationFrame(tick);
  }
  const observer=new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);sync();});observer.observe(scene);
  document.addEventListener("visibilitychange",sync);
  scene.addEventListener("scene-motion-change",sync);
  reduced.addEventListener("change",sync);
  const lost=()=>{ready=false;delete canvas.dataset.characterMotion;sync();};
  canvas.addEventListener("webglcontextlost",lost);
  const load=(src)=>new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=src;});
  async function prepare(){
    try{
      // Image texture paths are local to the website and shared by both builds.
      const [base,blink]=await Promise.all([load("/scene-assets/night.webp"),load("/scene-assets/blink-eye.png")]);
      if(disposed)return;
      gl=canvas.getContext("webgl",{alpha:false,antialias:false,premultipliedAlpha:false,powerPreference:"low-power"});
      if(!gl)return;
      const vsrc="attribute vec2 p; void main(){gl_Position=vec4(p,0.,1.);}";
      const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision?"highp":"mediump";
      const fsrc=`precision ${precision} float;
      uniform vec2 resolution; uniform vec4 cover; uniform float time; uniform float petTime;
      uniform sampler2D baseTex; uniform sampler2D eyelidTex;
      float area(vec2 p, vec2 c, vec2 r){return 1.-smoothstep(.25,1.,length((p-c)/r));}
      void main(){
        vec2 uv=vec2(gl_FragCoord.x/resolution.x,1.-gl_FragCoord.y/resolution.y);
        uv=uv*cover.xy+cover.zw;
        vec2 original=uv*vec2(1672.,941.);
        vec2 p=original;
        float pet=smoothstep(0.,.12,petTime)*(1.-smoothstep(.73,1.16,petTime));
        float wind=sin(time*.93+.4);
        float hairTop=area(p,vec2(1280.,208.),vec2(190.,60.));
        float hairRight=area(p,vec2(1496.,450.),vec2(95.,115.));
        float hairLeft=area(p,vec2(1152.,450.),vec2(75.,90.));
        float shoulder=area(p,vec2(1440.,734.),vec2(230.,225.));
        float head=area(p,vec2(1348.,330.),vec2(265.,208.));
        // Displacements are expressed in source-image pixels, not a rigid head turn.
        p.x+=(hairRight*2.1+hairLeft*1.5+hairTop*.85)*wind;
        p.y+=hairTop*.8*sin(time*1.14)+hairRight*.65*sin(time*.8+1.);
        p.y+=shoulder*2.3*sin(time*1.32);
        p.y-=pet*head*2.2;
        p.x+=pet*hairTop*sin(petTime*13.)*1.9;
        vec4 base=texture2D(baseTex,p/vec2(1672.,941.));
        float tick=mod(time+3.7,7.9);
        float blink=smoothstep(0.,.09,tick)*(1.-smoothstep(.12,.27,tick));
        float petBlink=smoothstep(0.,.13,petTime)*(1.-smoothstep(.68,.94,petTime));
        blink=max(blink,petBlink);
        vec2 eyelid=(p-vec2(1255.,297.))/vec2(90.,75.);
        float inside=step(0.,eyelid.x)*step(eyelid.x,1.)*step(0.,eyelid.y)*step(eyelid.y,1.);
        vec4 closed=texture2D(eyelidTex,clamp(eyelid,0.,1.));
        gl_FragColor=vec4(mix(base.rgb,closed.rgb,closed.a*inside*blink),1.);
      }`;
      const compile=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);throw new Error("character shader");}shaders.push(s);return s;};
      program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,vsrc));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fsrc));gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error("character shader link");
      gl.useProgram(program);
      buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
      const p=gl.getAttribLocation(program,"p");gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);
      function makeTexture(image,unit,name){
        const texture=gl.createTexture();textures.push(texture);gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
        gl.uniform1i(gl.getUniformLocation(program,name),unit);return texture;
      }
      makeTexture(base,0,"baseTex");makeTexture(blink,1,"eyelidTex");resolutionUniform=gl.getUniformLocation(program,"resolution");coverUniform=gl.getUniformLocation(program,"cover");timeUniform=gl.getUniformLocation(program,"time");petTimeUniform=gl.getUniformLocation(program,"petTime");
      ready=true;canvas.dataset.characterMotion="active";started=now();layout();sync();
    }catch{ready=false;sync();}
  }
  // No GPU allocation while the system asks for reduced motion.
  let preparing=false;
  const maybePrepare=()=>{if(!paused()&&!preparing&&!gl&&!disposed){preparing=true;prepare();}};
  scene.addEventListener("scene-motion-change",maybePrepare);
  reduced.addEventListener("change",maybePrepare);maybePrepare();
  return ()=>{
    disposed=true;clearTimeout(petTimer);if(raf)cancelAnimationFrame(raf);
    ro.disconnect();observer.disconnect();document.removeEventListener("visibilitychange",sync);scene.removeEventListener("scene-motion-change",sync);scene.removeEventListener("scene-motion-change",maybePrepare);reduced.removeEventListener("change",sync);reduced.removeEventListener("change",maybePrepare);
    canvas.removeEventListener("webglcontextlost",lost);button.removeEventListener("click",click);button.removeEventListener("pointermove",pointerMove);button.removeEventListener("pointerleave",pointerLeave);button.hidden=true;
    if(gl){if(buffer)gl.deleteBuffer(buffer);textures.forEach(t=>gl.deleteTexture(t));shaders.forEach(s=>gl.deleteShader(s));if(program)gl.deleteProgram(program);}
    canvas.style.visibility="hidden";delete canvas.dataset.characterMotion;
  };
}
