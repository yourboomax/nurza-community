import {useEffect,useRef} from 'react'

// A translucent thread field and a small glass sphere share a moving light.
// No video download, frame sequence or pointer tracking on the document.
const vertex=`
attribute vec2 position;
varying vec2 uv;
void main(){uv=position*.5+.5;gl_Position=vec4(position,0.,1.);}`
const head=`
precision highp float;
varying vec2 uv;
uniform float time;
uniform float dark;
uniform vec2 size;
uniform vec2 focus;
float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))))-.5;}
float bell(float x){return exp(-x*x);}
float sq(float x){return x*x;}
`

const orb=`
void main(){
 vec2 p=(uv-.5)*2.05;
 float a=time*.24+focus.x*.15;
 float r=length(p);
 float z=sqrt(max(.0,1.-r*r));
 float edge=1.-smoothstep(.993,1.,r);
 vec3 n=normalize(vec3(p,z+.001));
 vec3 q=vec3(n.x,n.y,n.z);
 q.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz;
 float flow=sin(q.x*3.1+sin(q.z*2.8+time*.25)+time*.29);
 float t=n.y+.37*flow+.16*q.z+.25*sin(4.*q.z-2.*q.x+time*.24);
 vec3 violet=vec3(.48,.115,.92);
 vec3 color=mix(vec3(.25,.046,.555),violet,smoothstep(-1.,-.46,t));
 color=mix(color,vec3(.744,.473,1.),smoothstep(-.54,.25,t));
 color=mix(color,vec3(.951,.863,1.),smoothstep(.08,.77,t));
 color=mix(color,vec3(.91,.58,.998),.95*bell((t+.78)*4.2)*smoothstep(-1.,.36,n.x));
 color=mix(color,vec3(.43,.17,.96),.75*bell((t-.30)*5.)*smoothstep(0.,.78,n.y));
 float band=bell((t+.21)*5.)+.74*bell((t-.67)*8.)+.5*bell((t+.95)*11.);
 color+=.12*band;
 color+=vec3(.962,.836,1.)*(.12+.32*band)*(.5+.5*sin(t*86.+4.*sin(7.*q.y)))*bell(1.7*t);
 color=mix(color,vec3(.99,.966,1.),.58*bell((t+.12)*10.));
 color+=vec3(.84,.72,.67)*(.5*bell((n.y-.44)*2.4)*bell((n.x+.44)*2.7)+.24*bell((r-.94)*24.));
 color+=.16*pow(1.-z,1.6)+.026*grain(gl_FragCoord.xy);
 gl_FragColor=vec4(color,edge);
}`

const silk=`
// Evaluate cross-sections of four translucent sheets. Warp and weft follow
// the same moving surface, including at the crests where the cloth folds.
void main(){
 float u=uv.x;
 float x=u-.5;
 float y=uv.y;
 float t=time*.23;
 float shift=.047*focus.x+.032*focus.y;
 float edge=pow(abs(x)*2.,1.75);
 float ridge=.31+.235*edge+.092*cos(u*6.7+t*.61)+.035*sin(u*12.+t)+shift;
 float depth=.135+.168*edge+.026*sin(u*11.-t);
 float base=(ridge-y)/depth;
 vec3 sky=mix(vec3(.966,.931,1.),vec3(.081,.047,.112),dark);
 vec3 violet=mix(vec3(.61,.31,.975),vec3(.465,.164,.815),dark);
 vec3 deep=mix(vec3(.343,.118,.672),vec3(.102,.022,.22),dark);
 vec3 pool=mix(vec3(.773,.53,.99),vec3(.625,.32,.897),dark);
 vec3 glow=mix(vec3(.998,.923,1.),vec3(.847,.659,1.),dark);
 vec3 iris=mix(vec3(.71,.476,.989),vec3(.388,.135,.724),dark);
 float haze=clamp(.5+.48*base,.0,1.);
 vec3 c=mix(sky,violet,.68*haze);
 c=mix(c,iris,.22*bell((x-.35)*3.));
 c+=.1*bell((base+.22)*2.5);
 for(int i=0;i<5;i++){
   float k=float(i);
   float phase=u*(5.5+1.3*k)+2.25*k+t*(.97-.28*k);
   float wave=.102*sin(phase)+.044*cos(phase*1.64-t*.5+k)+.046*sin(4.1*u+k*2.4+t);
   float h=.395+edge*.236-k*.078+wave+shift;
   float span=.16+.12*(.5+.5*cos(phase-1.43));
   float d=(h-y)/span;
   float shade=.5+.5*sin(1.9*phase-1.18*d+.7*k);
   float bend=.5+.5*cos(phase+.88*d-.8);
   float taper=clamp(1.-sq(d-.45)*.32,0.,1.);
   vec3 ink=mix(violet,pool,shade);
   ink=mix(ink,deep,.7*(1.-bend)*(.4+.6*shade)+.17*k/4.);
   ink=mix(ink,iris,clamp(.63*bell((x+.42)*2.6)*bend+.17*cos(phase),0.,.85));
   float w=bell((d-.04)*3.2);
   ink=mix(ink,glow,w*(.32+.58*shade));
   ink=mix(ink,glow,.34*bell((d-.46)*7.5)*bend);
   float fibres=(d+.017*sin(d*14.+phase))*(100.+30.*bend)+7.*cos(phase+.72*d);
   float line=pow(.5+.5*cos(fibres),5.);
   float thread=(.03+.16*shade)*(line-.12)*taper;
   ink+=thread+.25*bell(d*62.)+.105*bell((d-.03)*105.);
   float opacity=(.5+.47*bend)*smoothstep(-.27,.066,d);
   c=mix(c,ink,opacity);
   c+=glow*(.15+.21*shade)*bell((d+.02)*8.);
 }
 float light=bell((x-.186)*4.0)*bell((y-.24)*4.);
 c+=vec3(.118,.058,.122)*light;
 c+=.038*grain(gl_FragCoord.xy);
 float alpha=1.-smoothstep(.25+.19*edge,.86+.08*edge,y);
 gl_FragColor=vec4(c,alpha);
}`

function attach(canvas:HTMLCanvasElement,sphere:boolean){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,premultipliedAlpha:false,preserveDrawingBuffer:false})
 if(!gl)return
 const program=gl.createProgram()!
 for(const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,head+(sphere?orb:silk)]] as const){
   const s=gl.createShader(type)!
   gl.shaderSource(s,code);gl.compileShader(s)
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);gl.deleteProgram(program);return}
   gl.attachShader(program,s);gl.deleteShader(s)
 }
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return}
 const buf=gl.createBuffer()
 gl.bindBuffer(gl.ARRAY_BUFFER,buf)
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
 const position=gl.getAttribLocation(program,'position')
 gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0)
 gl.useProgram(program)
 const loc=(name:string)=>gl.getUniformLocation(program,name)
 const t=loc('time'),size=loc('size'),dark=loc('dark'),focus=loc('focus')
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let raf=0,last=0,elapsed=0,visible=false,x=0,y=0,targetX=0,targetY=0
 function draw(now:number,force=false){
   if(!force)raf=0
   if(!visible||document.hidden)return
   if(!reduced.matches&&document.documentElement.dataset.motion!=='reduce'&&!raf)raf=requestAnimationFrame(draw)
   if(!force&&now-last<1000/36)return
   elapsed+=Math.min((now-last)/1000,.067);last=now
   x+=(targetX-x)*.06;y+=(targetY-y)*.06
   gl!.uniform2f(focus,x,y);gl!.uniform1f(t,elapsed)
   gl!.uniform1f(dark,document.documentElement.dataset.theme==='dark'?1:0)
   gl!.drawArrays(gl!.TRIANGLES,0,3)
   if(!canvas.hasAttribute('data-ready')){
     canvas.dataset.ready='true'
     canvas.removeAttribute('data-still')
   }
 }
 function resize(){
   const w=canvas.clientWidth,h=canvas.clientHeight
   if(w===0||h===0)return
   const dpr=Math.min(devicePixelRatio,sphere?3:1.5,Math.sqrt(1296000/(w*h)))
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
   gl!.viewport(0,0,canvas.width,canvas.height)
   gl!.uniform2f(size,canvas.width,canvas.height);refresh()
 }
 function move(e:PointerEvent){targetX=e.clientX/innerWidth-.5;targetY=e.clientY/innerHeight-.5}
 function refresh(){if(raf)cancelAnimationFrame(raf);raf=0;draw(performance.now(),true)}
 const observe=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh()})
 const box=new ResizeObserver(resize),theme=new MutationObserver(refresh)
 observe.observe(canvas);box.observe(canvas);theme.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-motion']})
 document.addEventListener('visibilitychange',refresh)
 window.addEventListener('pointermove',move,{passive:true})
 reduced.addEventListener('change',refresh)
 resize()
 return ()=>{cancelAnimationFrame(raf);box.disconnect();observe.disconnect();theme.disconnect()
   document.removeEventListener('visibilitychange',refresh);window.removeEventListener('pointermove',move);reduced.removeEventListener('change',refresh)
   gl.deleteBuffer(buf);gl.deleteProgram(program)
 }
}

export function Current({sphere=false}:{sphere?:boolean}){
 const ref=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{
  const canvas=ref.current!
  // Only request a static frame on devices without a working WebGL context.
  function start(){
    const cleanup=attach(canvas,sphere)
    if(!cleanup&&!sphere)canvas.dataset.still='true'
    return cleanup
  }
  let stop=start()
  const lost=(event:Event)=>{
    event.preventDefault()
    stop?.()
    canvas.removeAttribute('data-ready')
    if(!sphere)canvas.dataset.still='true'
  }
  const restored=()=>{stop=start()}
  canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('webglcontextrestored',restored)
  return ()=>{stop?.();canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',restored)}
 },[sphere])
 return <span aria-hidden="true" className={sphere?'orb':'current'}><canvas ref={ref}/></span>
}
