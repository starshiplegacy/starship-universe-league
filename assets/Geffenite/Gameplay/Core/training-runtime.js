import * as THREE from "three";
import { PlayerController } from "../Player/player-controller.js";
import { ThirdPersonCamera } from "../Camera/third-person-camera.js";

const host = document.getElementById("game");
const stateLabel = document.getElementById("state");
const loadStatus = document.getElementById("load-status");
const startOverlay = document.getElementById("start");
const beginButton = document.getElementById("begin");
const pauseButton = document.getElementById("pause");
const exitButton = document.getElementById("exit");
const messageLabel = document.getElementById("message");
const characterNameLabel = document.getElementById("character-name");
const attackEffects = [];

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x91a9bd);
scene.fog = new THREE.Fog(0x91a9bd, 45, 115);
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 250);
const renderer = new THREE.WebGLRenderer({ antialias:true, powerPreference:"high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
host.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xe6f2ff, 0x39434a, 2.1));
const sun = new THREE.DirectionalLight(0xffe4bd, 2.5);
sun.position.set(-18, 35, 12);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -35; sun.shadow.camera.right = 35;
sun.shadow.camera.top = 35; sun.shadow.camera.bottom = -35;
scene.add(sun);

function material(color, roughness=0.9) {
  return new THREE.MeshStandardMaterial({color, roughness});
}
function box(name, x, y, z, sx, sy, sz, color) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz), material(color));
  mesh.name = name;
  mesh.position.set(x,y,z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// Original greybox arena: it does not load the unverified Training GLB.
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60,60), material(0x52665c));
floor.rotation.x = -Math.PI/2;
floor.receiveShadow = true;
scene.add(floor);
const grid = new THREE.GridHelper(60, 30, 0xd2bd8b, 0x77877d);
grid.position.y = 0.012;
scene.add(grid);
const wallMaterial = 0x344b4d;
box("north-wall",0,2,-30,60,4,1,wallMaterial);
box("south-wall",0,2,30,60,4,1,wallMaterial);
box("west-wall",-30,2,0,1,4,60,wallMaterial);
box("east-wall",30,2,0,1,4,60,wallMaterial);

// Simple obstacle lane and practice targets.
box("low-platform",-7,0.45,-5,5,0.9,3,0x8b795d);
box("step-one",1,0.25,-8,3,0.5,3,0x8b795d);
box("step-two",5,0.55,-8,3,1.1,3,0x8b795d);
for (let i=0;i<3;i++) {
  const target = new THREE.Mesh(new THREE.CylinderGeometry(0.65,0.65,2.4,16), material([0xb68c54,0x9e6255,0x668b9d][i]));
  target.position.set(-9+i*9,1.2,-17);
  target.castShadow = true;
  scene.add(target);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.7,16,12), material(0xd8c49a));
  cap.position.set(-9+i*9,2.5,-17);
  cap.castShadow = true;
  scene.add(cap);
}
const spawnMarker = new THREE.Mesh(new THREE.RingGeometry(0.8,1.05,48), new THREE.MeshBasicMaterial({color:0xe3c98d,side:THREE.DoubleSide}));
spawnMarker.rotation.x = -Math.PI/2;
spawnMarker.position.set(0,0.025,8);
scene.add(spawnMarker);

const characterSelect = document.getElementById("character-select");
const chosenAreborn = sessionStorage.getItem("geffeniteAreborn");
const characterKey = chosenAreborn ? chosenAreborn.toLowerCase().replace(/[^a-z0-9]/g,"") : "";
if (characterSelect && [...characterSelect.options].some(option => option.value === characterKey)) characterSelect.value = characterKey;
const player = new PlayerController(scene, characterSelect?.value || "charlotte");
if (chosenAreborn) {
  characterNameLabel.textContent = chosenAreborn.toUpperCase();
  messageLabel.textContent = chosenAreborn + " · Zona de entrenamiento de prueba";
}
const followCamera = new ThirdPersonCamera(camera, renderer.domElement, player.root);
let paused = false;
let loaded = false;
let lastTime = performance.now();

function setPaused(value) {
  paused = value;
  pauseButton.textContent = paused ? "CONTINUAR" : "PAUSAR";
  stateLabel.textContent = paused ? "Pausado" : "En entrenamiento";
  if (paused && document.pointerLockElement) document.exitPointerLock();
}
pauseButton.addEventListener("click",()=>setPaused(!paused));
exitButton.addEventListener("click",()=>{ location.href = "../../references/mp.html"; });
beginButton.addEventListener("click",async()=>{
  if (!loaded) return;
  startOverlay.hidden = true;
  setPaused(false);
  await followCamera.lock();
});
function triggerAttack(kind) {
  if (!loaded || paused || !startOverlay.hidden) return;
  const settings = {
    passive: { label:"Ataque pasivo · Q", radius:0.72, duration:0.62, forward:0.9, count:12 },
    hybrid: { label:"Ataque híbrido · W", radius:1.25, duration:0.82, forward:1.2, count:22 },
    aggressive: { label:"Ataque agresivo · E", radius:1.9, duration:1.05, forward:1.7, count:34 },
    tiny: { label:"Hechizo diminuto · H", radius:0.38, duration:0.42, forward:0.65, count:8 }
  };
  const config=settings[kind]; if(!config)return;
  const animationKey={passive:"passive",hybrid:"hybrid",aggressive:"aggressive",tiny:"tiny"}[kind];
  player.playAnimation(player.animationClips[animationKey]);
  const magic=player.character.magic||{motif:"arcane-runes",color:0x9b8bdf,accent:0xffffff};
  const primary=new THREE.Color(magic.color),secondary=new THREE.Color(magic.accent);
  messageLabel.textContent=config.label+" · "+player.character.name+" · "+magic.motif;
  const direction=new THREE.Vector3(-Math.sin(followCamera.yaw),0,-Math.cos(followCamera.yaw));
  const origin=player.root.position.clone().addScaledVector(direction,config.forward); origin.y+=1.05;
  const root=new THREE.Group();root.position.copy(origin);root.rotation.y=followCamera.yaw;scene.add(root);
  const materials=[];
  const addMaterial=(color,opacity=0.9)=>{const m=new THREE.MeshBasicMaterial({color,transparent:true,opacity,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});materials.push(m);return m};
  const ringCount=magic.motif==="sonic-tide"?3:kind==="aggressive"?2:1;
  const rings=[];
  for(let i=0;i<ringCount;i++){
    const ring=new THREE.Mesh(new THREE.TorusGeometry(config.radius*(0.55+i*0.22),0.035+(kind==="aggressive"?0.025:0),8,64),addMaterial(i%2?secondary:primary,0.85));
    ring.rotation.x=Math.PI/2;ring.position.y=-0.72+i*0.22;root.add(ring);rings.push(ring);
  }
  const core=new THREE.Mesh(new THREE.SphereGeometry(config.radius*0.36,16,12),addMaterial(secondary,0.9));
  core.position.set(0,0,-0.12);root.add(core);
  const shards=[],crystal=["frost-tide","prismatic-crystal"].includes(magic.motif),petal=magic.motif==="faerie-bloom",flame=magic.motif==="foxfire";
  for(let i=0;i<config.count;i++){
    const angle=(i/config.count)*Math.PI*2,spread=config.radius*(0.55+Math.random()*0.8);
    const geo=crystal?new THREE.OctahedronGeometry(0.09+Math.random()*0.11):petal?new THREE.TetrahedronGeometry(0.08+Math.random()*0.1):flame?new THREE.ConeGeometry(0.07+Math.random()*0.08,0.22+Math.random()*0.2,6):new THREE.SphereGeometry(0.045+Math.random()*0.07,7,6);
    const shard=new THREE.Mesh(geo,addMaterial(i%3===0?secondary:primary,0.95));
    shard.position.set(Math.cos(angle)*spread,(Math.random()-0.5)*1.2,-Math.sin(angle)*spread);
    shard.rotation.set(Math.random()*Math.PI,Math.random()*Math.PI,Math.random()*Math.PI);root.add(shard);
    shards.push({mesh:shard,velocity:new THREE.Vector3(Math.cos(angle)*(0.9+Math.random()*1.5),0.5+Math.random()*1.6,-Math.sin(angle)*(0.9+Math.random()*1.5)),spin:(Math.random()-0.5)*7});
  }
  const bolts=[];
  if(["arcane-runes","cyber-arc","starlight"].includes(magic.motif)){
    for(let b=0;b<(kind==="aggressive"?5:2);b++){
      const pts=[],x=(Math.random()-0.5)*config.radius*1.5,z=-0.2-b*0.08;pts.push(new THREE.Vector3(x,0.2,z));
      for(let n=1;n<6;n++)pts.push(new THREE.Vector3(x+(Math.random()-0.5)*0.65,n*0.32,z-Math.random()*0.18));
      const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),addMaterial(b%2?secondary:primary,0.95));root.add(line);bolts.push(line);
    }
  }
  attackEffects.push({root,rings,core,shards,bolts,materials,duration:config.duration,elapsed:0});
}
window.addEventListener("keydown",event=>{
  const key=event.key.toLowerCase();
  if (key==="r") player.reset();
  if (key==="q" && !event.repeat) triggerAttack("passive");
  if (key==="w" && !event.repeat) triggerAttack("hybrid");
  if (key==="e" && !event.repeat) triggerAttack("aggressive");
  if (key==="h" && !event.repeat) triggerAttack("tiny");
  if (key==="escape" && !startOverlay.hidden) return;
  if (key==="escape" && loaded) setPaused(true);
});
document.querySelectorAll("[data-action]").forEach(button=>{button.addEventListener("pointerdown",event=>{event.preventDefault();triggerAttack(button.dataset.action);});});
document.querySelectorAll("[data-move]").forEach(button=>{
  const key=button.dataset.move;
  const down=event=>{event.preventDefault();player.setTouchKey(key,true)};
  const up=event=>{event.preventDefault();player.setTouchKey(key,false)};
  button.addEventListener("pointerdown",down);
  button.addEventListener("pointerup",up);
  button.addEventListener("pointerleave",up);
  button.addEventListener("pointercancel",up);
});

try {
  await player.load();
  loaded = true;
  loadStatus.textContent = `${player.character.name} está listo/a. El escenario es una arena de prueba original; el mapa Training existente sigue pendiente de revisión de licencia.`;
  characterNameLabel.textContent = player.character.name.toUpperCase();
  messageLabel.textContent = `${player.character.name} · Zona de entrenamiento de prueba`;
  beginButton.disabled = false;
  stateLabel.textContent = `${player.character.name} listo/a para entrenar`;
} catch (error) {
  console.error(error);
  loadStatus.textContent = `No se pudo cargar ${player.character.name}: ` + (error?.message || "error desconocido") + ". Comprueba que el archivo GLB esté disponible y que la página se sirva por HTTP/HTTPS.";
  beginButton.disabled = true;
  stateLabel.textContent = "Error al cargar el personaje";
}
beginButton.disabled = !loaded;

characterSelect?.addEventListener("change", async () => {
  if (!startOverlay.hidden) {
    loaded = false;
    beginButton.disabled = true;
    characterSelect.disabled = true;
    loadStatus.textContent = `Cargando ${characterSelect.selectedOptions[0].text}…`;
    try {
      await player.load(characterSelect.value);
      loaded = true;
      loadStatus.textContent = `${player.character.name} está listo/a. Sus animaciones se reproducirán si existen en su GLB.`;
      characterNameLabel.textContent = player.character.name.toUpperCase();
      messageLabel.textContent = `${player.character.name} · Zona de entrenamiento de prueba`;
      stateLabel.textContent = `${player.character.name} listo/a para entrenar`;
    } catch (error) {
      console.error(error);
      loadStatus.textContent = `No se pudo cargar ${player.character.name}: ${error?.message || "error desconocido"}`;
      stateLabel.textContent = "Error al cargar el personaje";
    } finally {
      characterSelect.disabled = false;
      beginButton.disabled = !loaded;
    }
  }
});

function animate(now) {
  requestAnimationFrame(animate);
  const delta = Math.min((now-lastTime)/1000,0.05);
  lastTime = now;
  if (!paused && loaded && startOverlay.hidden) player.update(delta,followCamera.yaw);
  for(let i=attackEffects.length-1;i>=0;i--){
    const effect=attackEffects[i];effect.elapsed+=delta;
    const p=Math.min(effect.elapsed/effect.duration,1),fade=1-p;
    effect.root.rotation.y+=delta*(1.2+p*2.2);
    effect.core.scale.setScalar(0.7+p*1.9);effect.core.material.opacity=0.9*fade;
    effect.rings.forEach((ring,index)=>{ring.scale.setScalar(0.8+p*(2.2+index*.35));ring.material.opacity=.82*fade;ring.rotation.z+=delta*(index%2?1.8:-1.8)});
    effect.shards.forEach(s=>{s.mesh.position.addScaledVector(s.velocity,delta);s.mesh.rotation.x+=s.spin*delta;s.mesh.rotation.y+=s.spin*.7*delta;s.mesh.material.opacity=.95*fade});
    effect.bolts.forEach(line=>{line.material.opacity=.95*fade});
    if(p>=1){scene.remove(effect.root);effect.root.traverse(o=>{o.geometry?.dispose()});effect.materials.forEach(m=>m.dispose());attackEffects.splice(i,1)}
  }
  followCamera.update(delta);
  renderer.render(scene,camera);
}
requestAnimationFrame(animate);

window.addEventListener("resize",()=>{
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);
});
