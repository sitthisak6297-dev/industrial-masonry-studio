import {mountWpc} from './wpc.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const $ = id => document.getElementById(id);
const press = (id,on) => $(id).setAttribute('aria-pressed',String(on));
const click = (id,fn) => $(id).addEventListener('click',fn);
const mount=$('model'), scene=new T.Scene(), camera=new T.PerspectiveCamera(43,1,.035,110);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:false});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.toneMapping=T.AgXToneMapping;
mount.append(renderer.domElement);
const orbit=new OrbitControls(camera,renderer.domElement);
Object.assign(orbit,{enableDamping:true,dampingFactor:.16,enablePan:true,screenSpacePanning:true,zoomToCursor:true,zoomSpeed:.76,minDistance:.025,maxDistance:42,maxPolarAngle:Math.PI-.001});
camera.near=.015;camera.updateProjectionMatrix();
const canvasNav=renderer.domElement, safe=camera.position.clone(), aimSafe=orbit.target.clone(), rayNav=new T.Raycaster();
let navigating=false,queueNav=0,pxNav,pyNav;
orbit.addEventListener('start',()=>navigating=true);
canvasNav.addEventListener('pointermove',e=>{if(e.buttons||e.pointerType==='touch')navigating=true},true);
orbit.addEventListener('change',()=>{
 const delta=camera.position.clone().sub(safe),len=delta.length();
 if(navigating&&len>1e-7){
 rayNav.set(safe,delta.normalize());rayNav.far=len+.016;
 const meshes=[];scene.traverseVisible(o=>{if(o.isMesh&&!o.isHelper&&o.material?.visible!==false)meshes.push(o)});
 if(rayNav.intersectObjects(meshes,false).length){camera.position.copy(safe);orbit.target.copy(aimSafe);camera.lookAt(aimSafe);queueNav=0;}
 }
 safe.copy(camera.position);aimSafe.copy(orbit.target);
});
canvasNav.addEventListener('wheel',e=>{
 if(!e.isTrusted)return;
 e.preventDefault();e.stopImmediatePropagation();pxNav=e.clientX;pyNav=e.clientY;
 const r=canvasNav.getBoundingClientRect(),f=camera.getWorldDirection(new T.Vector3());
 rayNav.far=42;rayNav.setFromCamera({x:2*(pxNav-r.left)/r.width-1,y:1-2*(pyNav-r.top)/r.height},camera);
 const visible=[];scene.traverseVisible(o=>{if(o.isMesh&&o.material?.visible!==false)visible.push(o)});
 const hit=rayNav.intersectObjects(visible,false)[0];
 if(hit){orbit.target.copy(camera.position).addScaledVector(f,Math.max(.025,hit.point.clone().sub(camera.position).dot(f)));aimSafe.copy(orbit.target);}
 if(queueNav*e.deltaY<0)queueNav=0;queueNav=T.MathUtils.clamp(queueNav+e.deltaY*([1,16,300][e.deltaMode]||1),-450,450);easeNav();
},{capture:true,passive:false});
canvasNav.addEventListener('pointerdown',()=>queueNav=0);
document.addEventListener('click',()=>{queueNav=0;navigating=false;orbit.enableDamping=false;orbit.update();orbit.enableDamping=true},true);
function easeNav(){
 if(Math.abs(queueNav)<.35)return;
 const dy=queueNav*.32;queueNav-=dy;
 canvasNav.dispatchEvent(new WheelEvent('wheel',{clientX:pxNav,clientY:pyNav,deltaY:dy,cancelable:true}));
}
const views={
 Isometric:[[-7.7,4.7,-7],[0,1.6,0]],
 Front:[[0,2.1,-9.6],[0,1.55,0]],
 Rear:[[0,2.1,9.6],[0,1.55,0]],
 Side:[[-7.1,2.95,0],[0,1.6,0]],
 Interior:[[-.85,1.49,2.1],[-.78,1.48,-.45]],
 Roof:[[-3.5,8,-3],[0,2.35,0]]
};
let active='Isometric';
function view(name){
 active=name;
 const [pos,aim]=views[name];orbit.target.fromArray(aim);camera.position.fromArray(pos);
 if (camera.aspect<1 && name!=='Interior') camera.position.sub(orbit.target).multiplyScalar(Math.min(1.9,1/camera.aspect)).add(orbit.target);
 orbit.update();$('viewName').textContent=name;
 document.querySelectorAll('[data-view]').forEach(n=>n.setAttribute('aria-pressed',String(n.dataset.view===name)));
}
for(const name of Object.keys(views)){
 const button=document.createElement('button');button.textContent=name;button.dataset.view=name;
 button.onclick=()=>view(name);document.querySelector('.views').append(button);
}
function resize(){
 camera.aspect=mount.clientWidth/mount.clientHeight;camera.updateProjectionMatrix();
 renderer.setSize(mount.clientWidth,mount.clientHeight,false);
}
new ResizeObserver(resize).observe(mount);resize();view(active);
click('resetCamera',()=>view('Isometric'));
const ambient=new T.HemisphereLight(0xf1f7ff,0xb5a393,2.25);scene.add(ambient);
const key=new T.DirectionalLight(0xfff4e8,2.4);key.position.set(-4,8,-5);key.castShadow=true;
Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.2,far:25});
key.shadow.mapSize.set(1536,1536);key.shadow.normalBias=.018;key.shadow.bias=-.0001;scene.add(key);
const fill=new T.DirectionalLight(0xdeebff,.85);fill.position.set(3,4,6);scene.add(fill);
const tvLight=new T.SpotLight(0xe6ab73,0,4,1.05,.85,1.7);
tvLight.position.set(-.78,1.48,-.30);tvLight.target.position.set(-.78,.65,1.45);scene.add(tvLight,tvLight.target);
const daylight=new T.Color('#f3f4f5'),nightlight=new T.Color('#263442');
scene.background=daylight.clone();
let night=false,mix=0,cinema=false,lights=[true,true],brightness=1,power=false,doorsOpen=false;
const lamps=[],tubes=[],pivots=[],courses=[];
let model,screen;
function mode(value){
 night=value;cinema=false;press('day',!night);press('night',night);press('cinema',false);
}
click('day',()=>mode(false));click('night',()=>mode(true));mode(false);
function updateLights(){
 for(let i=0;i<2;i++){
  press('tube'+(i+1),lights[i]);
  if(tubes[i])tubes[i].material.emissiveIntensity=lights[i]?1.45*brightness:0;
  if(lamps[i])lamps[i].intensity=lights[i]?12*brightness:0;
 }
}
click('allOn',()=>{lights=[true,true];updateLights()});
click('allOff',()=>{lights=[false,false];updateLights()});
for(let i=0;i<2;i++)click('tube'+(i+1),()=>{lights[i]=!lights[i];updateLights()});
$('brightness').oninput=event=>{brightness=+event.target.value/100;$('level').textContent=event.target.value+'%';updateLights()};
let stage=0,count=0,running=false,progress=0,wpc;
let puTime=0,puRunning=false;
const decoration=[];
const puLabels=['ผนังฉาบแล้ว','ตีแนว','ชิ้นตัด 45°','ยิงกาว','ติดตั้ง','เก็บรอยต่อ','ตกแต่งเสร็จ'];
function puPhase(t){return t>=1?6:t>=.91?5:t>=.48?4:t>=.33?3:t>=.21?2:t>=.09?1:0}
function updatePu(){
 const p=stage===5?1:puTime, phase=puPhase(p);
 const show=!wpc?.isB()&&stage>=4&&puVisibility.checked;
 for(const o of decoration){
  const group=o.userData.pu_group,i=o.userData.pu_index??0;
  const install=(p-.48)/.43*14-i;
  o.visible=show&&(group==='piece'?(phase===2||phase>=5||(phase===4&&install>0)):group==='mark'?phase===1:phase===3||(phase===4&&install<1));
  if(group==='piece')o.position.z=phase===2?.23+.012*(i%3):phase===4?.17*(1-T.MathUtils.clamp(install,0,1)):0;
 }
 puProgress.value=p*100;
 puStep.value=stage<3?'รอขั้นตอนฉาบ':puLabels[stage===3?0:phase];
 renderer.shadowMap.needsUpdate=true;
}
puVisibility.onchange=updatePu;
click('puPlay',()=>{if(puTime>=1||stage!==4)puTime=0;construction(4,168);puRunning=true;});
click('puPause',()=>{puRunning=false});
click('puReset',()=>{puRunning=false;puTime=0;construction(4,168)});
click('puBefore',()=>{puRunning=false;puTime=0;construction(3,168)});
click('puAfter',()=>{puRunning=false;puTime=1;construction(5,168)});
puProgress.oninput=e=>{puRunning=false;puTime=+e.target.value/100;construction(puTime===1?5:4,168)};
click('puDetail',()=>{orbit.target.set(2.76,2.31,-1.29);camera.position.set(2.19,2.14,-.54);orbit.update();viewName.textContent='PU Detail'});
function construction(next,countValue){
 stage=next;count=countValue;renderer.shadowMap.needsUpdate=true;if(stage<4)puRunning=false;updatePu();
 for(const o of courses) o.visible=o.userData.group==='plaster'?stage>=3:o.userData.installation_frame<=count+1;
 document.querySelectorAll('[data-stage]').forEach(o=>o.setAttribute('aria-pressed',String(+o.dataset.stage===stage)));
 wpc?.sync(stage,count);$('progress').value=count/168*100;$('pieceCount').value=count+' / 168';
}
$('stages').onclick=e=>{
 const value=e.target.dataset.stage;if(value===undefined)return;
 running=false;puRunning=false;const n=+value;if(n===4)puTime=0;if(n===5)puTime=1;construction(n,n===0?0:n===1?(count>0&&count<168?count:42):168);
};
$('progress').oninput=e=>{running=false;const n=Math.round(+e.target.value*1.68);construction(n===0?0:n===168?2:1,n)};
click('play',()=>{progress=count===168?0:count;running=true;construction(1,Math.floor(progress))});
click('pause',()=>{running=false});click('reset',()=>{running=false;construction(0,0)});
construction(0,0);
click('cabinet',()=>{
 doorsOpen=!doorsOpen;press('cabinet',doorsOpen);$('cabinet').textContent=doorsOpen?'ปิดตู้ดับเพลิง':'เปิดตู้ดับเพลิง';
});
const video=document.createElement('video');
video.playsInline=true;video.preload='metadata';video.volume=.7;
let fileUrl,hasFile=false;
const videoCanvas=document.createElement('canvas');videoCanvas.width=32;videoCanvas.height=18;
const ctx=videoCanvas.getContext('2d',{willReadFrequently:true});
const videoTexture=new T.VideoTexture(video);
videoTexture.colorSpace=T.SRGBColorSpace;videoTexture.flipY=false;
const idleTexture=new T.TextureLoader().load('./assets/screen.png');
idleTexture.colorSpace=T.SRGBColorSpace;idleTexture.flipY=false;
const offMaterial=new T.MeshBasicMaterial({color:0x080a0c});
const idleMaterial=new T.MeshBasicMaterial({map:idleTexture,toneMapped:false});
const movieMaterial=new T.MeshBasicMaterial({map:videoTexture,toneMapped:false});
const movieFit={value:new T.Vector2(1,1)};
movieMaterial.onBeforeCompile=shader=>{
 shader.uniforms.movieFit=movieFit;
 shader.fragmentShader='uniform vec2 movieFit;\n'+shader.fragmentShader.replace('#include <map_fragment>',
 `vec2 videoUV=(vMapUv-.5)/movieFit+.5;
 vec4 pixel=texture2D(map,clamp(videoUV,0.,1.));
 #ifdef DECODE_VIDEO_TEXTURE
 pixel=sRGBTransferEOTF(pixel);
 #endif
 float inside=step(0.,videoUV.x)*step(videoUV.x,1.)*step(0.,videoUV.y)*step(videoUV.y,1.);
 diffuseColor*=mix(vec4(.004,.005,.006,1.),pixel,inside);`);
};
function updateTV(){
 if(screen)screen.material=power?(hasFile&&video.readyState>=2?movieMaterial:idleMaterial):offMaterial;
 press('power',power);$('power').textContent=power?'ปิด TV':'เปิด TV';
}
function setPower(value){power=value;if(!power)video.pause();updateTV()}
click('power',()=>setPower(!power));
$('file').onchange=()=>{
 const file=$('file').files[0];if(!file)return;
 video.pause();if(fileUrl)URL.revokeObjectURL(fileUrl);
 fileUrl=URL.createObjectURL(file);video.src=fileUrl;lastVideoTime=-1;hasFile=true;$('filename').textContent=file.name;video.load();setPower(true);
};
video.onerror=()=>{$('filename').textContent='เบราว์เซอร์เปิดไฟล์นี้ไม่ได้';hasFile=false;updateTV()};
function playVideo(reset=false){
 if(!hasFile)return;
 setPower(true);if(reset)video.currentTime=0;
 video.play().catch(()=>{$('filename').textContent='กดเล่นอีกครั้งหรือเลือกไฟล์ MP4 ที่รองรับ'});
}
click('vplay',()=>playVideo());click('vpause',()=>video.pause());click('replay',()=>playVideo(true));
click('vstop',()=>{video.pause();if(hasFile)video.currentTime=0});
$('volume').oninput=e=>{video.volume=+e.target.value};
$('mute').onchange=e=>{video.muted=e.target.checked};
$('loop').onchange=e=>{video.loop=e.target.checked};
$('seek').oninput=e=>{if(Number.isFinite(video.duration))video.currentTime=+e.target.value/1000*video.duration};
function time(t){return Number.isFinite(t)?Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'):'0:00'}
function timing(){
 $('time').value=time(video.currentTime)+' / '+time(video.duration);
 $('seek').value=Number.isFinite(video.duration)&&video.duration>0?video.currentTime/video.duration*1000:0;
}
for(const evt of ['timeupdate','loadedmetadata','seeked'])video.addEventListener(evt,timing);
click('cinema',()=>{mode(true);cinema=true;press('cinema',true);lights=[false,false];updateLights();setPower(true);view('Interior')});
const screenColor=new T.Color('#d88453'),average=new T.Color();
let sampledAt=-1e3,lastVideoTime=-1;
function sampleVideo(now){
 if(!hasFile||video.readyState<2||now-sampledAt<125||lastVideoTime===video.currentTime)return;
 sampledAt=now;lastVideoTime=video.currentTime;
 const w=32,h=18,f=Math.min(w/video.videoWidth,h/video.videoHeight);
 movieFit.value.set(video.videoWidth*f/w,video.videoHeight*f/h);
 ctx.fillStyle='#06070a';ctx.fillRect(0,0,w,h);
 ctx.drawImage(video,(w-video.videoWidth*f)/2,(h-video.videoHeight*f)/2,video.videoWidth*f,video.videoHeight*f);
 updateTV();
 const data=ctx.getImageData(0,0,w,h).data;
 let r=0,g=0,b=0,n=0;
 for(let y=1;y<h;y+=2)for(let x=1;x<w;x+=2){
  const i=4*(y*w+x);r+=data[i];g+=data[i+1];b+=data[i+2];n++;
 }
 average.setRGB(r/n/255,g/n/255,b/n/255,T.SRGBColorSpace);screenColor.copy(average);
}
wpc=mountWpc({scene,camera,orbit,renderer,construction,stop:()=>{running=false;puRunning=false}});
window.addEventListener("design-change",e=>{$("puBom").hidden=e.detail==="B";$("wpcBom").hidden=e.detail!=="B";});
const loader=new GLTFLoader();
const ready=Promise.all([loader.loadAsync('./assets/industrial-masonry.glb'),loader.loadAsync('./assets/pu-decoration.glb')]).then(([gltf,puAsset])=>{
 scene.add(puAsset.scene);
 puAsset.scene.traverse(o=>{if(o.userData.pu_group){decoration.push(o);o.castShadow=o.userData.pu_group==='piece';o.receiveShadow=true;}});
 model=gltf.scene;scene.add(model);
 const moving=[];
 model.traverse(o=>{
  if(o.userData.group==='block'&&o.isMesh){
   o.material=o.material.clone();
   const seed=[...o.name].reduce((n,c)=>Math.imul(n,31)+c.charCodeAt(0)|0,0);
   o.material.color.multiplyScalar(.91+(seed>>>0)%15/100);
  }
  if(o.isMesh){
   if(o.name==='Street'){o.material=o.material.clone();Object.assign(o.material,{polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:4});}
   o.receiveShadow=true;o.castShadow=o.name!=='Street'&&!o.name.startsWith('Glass');
  }
  if(['block','mortar','plaster'].includes(o.userData.group))courses.push(o);
  if(o.userData.door_side)moving.push(o);
  if(o.userData.group==='screen'){screen=o;updateTV()}
  if(o.userData.group==='tube'){
   const i=o.userData.tube_index;o.material=o.material.clone();o.material.emissive.setHex(0xe9f2ff);tubes[i]=o;
   const pt=new T.PointLight(0xeaf3ff,0,5,1.8);o.getWorldPosition(pt.position);pt.position.y-=.055;
   scene.add(pt);lamps[i]=pt;
  }
 });
 if(moving.length){
  const cabinet=moving[0].parent;
  for(const sign of [-1,1]){
   const pivot=new T.Group();pivot.position.set(sign*.559,.18,.262);cabinet.add(pivot);
   for(const part of moving.filter(o=>o.userData.door_side===sign))pivot.attach(part);
   pivots.push([pivot,sign]);
  }
 }
 construction(stage,count);updateLights();$('health').textContent='พร้อมตรวจรับ · 168 ชิ้น';
 window.studio={state:()=>({stage,count,night,cinema,lights:[...lights],power,doorsOpen,active,courses:courses.length,meshTime:video.currentTime,fps,videoPaused:video.paused,videoDuration:video.duration,videoVolume:video.volume,videoMuted:video.muted,videoLoop:video.loop,decodedAudioBytes:video.webkitAudioDecodedByteCount??null,camera:camera.position.toArray(),pivots:pivots.map(([p])=>p.rotation.y),brightness,lamps:lamps.map(p=>p.intensity),screen:!!screen,wpc:wpc.state(),triangles:renderer.info.render.triangles,puPhase:puPhase(puTime),puParts:decoration.filter(o=>o.visible&&o.userData.pu_group==="piece").length,puTotal:decoration.filter(o=>o.userData.pu_group==="piece").length})};
}).catch(error=>{$('health').textContent='โหลดโมเดลไม่สำเร็จ';console.error(error)});
let last=performance.now(),fps=0,frames=0,measure=last;
function tick(now){
 const dt=Math.min(1,(now-last)/1000);last=now;
 if(++frames && now-measure>=1000){fps=frames*1000/(now-measure);frames=0;measure=now}
 wpc.tick(dt); if(puRunning){puTime=Math.min(1,puTime+dt/18);if(puTime===1){puRunning=false;construction(5,168)}else updatePu()}
 if(running){
  progress+=dt*15*+$('speed').value;const n=Math.min(168,Math.floor(progress));
  if(n!==count)construction(n===168?2:1,n);
  if(n===168)running=false;
 }
 mix=T.MathUtils.damp(mix,night?1:0,4,dt);
 scene.background.copy(daylight).lerp(nightlight,mix);ambient.intensity=T.MathUtils.lerp(2.25,.36,mix);
 key.intensity=T.MathUtils.lerp(2.4,.24,mix);fill.intensity=T.MathUtils.lerp(.85,.17,mix);
 for(const [pivot,sign] of pivots){
  const target=doorsOpen?sign*1.46:0;
  if(Math.abs(pivot.rotation.y-target)>.002){
   pivot.rotation.y=T.MathUtils.damp(pivot.rotation.y,target,8,dt);
   renderer.shadowMap.needsUpdate=true;
  }
 }
 if(power)sampleVideo(now);
 tvLight.color.lerp(screenColor,1-Math.exp(-5*dt));
 tvLight.intensity=T.MathUtils.damp(tvLight.intensity,power?(cinema?4.8:1.45)*(.6+(.2126*screenColor.r+.7152*screenColor.g+.0722*screenColor.b)):0,5,dt);
 easeNav();orbit.update();renderer.render(scene,camera);requestAnimationFrame(tick);
}
requestAnimationFrame(tick);









