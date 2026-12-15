import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { getCharacterConfig } from "./character-roster.js";
const WALK_SPEED = 6.5;
const RUN_SPEED = 10.5;
const JUMP_SPEED = 7.2;
const GRAVITY = 22;
const ARENA_LIMIT = 27;
const TURN_SPEED = 2.4;

export class PlayerController {
  constructor(scene, characterId = "charlotte") {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.position.set(0, 0, 8);
    this.scene.add(this.root);
    this.model = null;
    this.characterId = characterId;
    this.character = getCharacterConfig(characterId);
    this.mixer = null;
    this.animationActions = new Map();
    this.activeAction = null;
    this.locomotionAction = null;
    this.locomotionName = "idle";
    this.animationClips = this.character.animations;
    this.velocityY = 0;
    this.grounded = true;
    this.heading = 0;
    this.ready = false;
    this.keys = new Set();
    this.touchKeys = new Set();
    this.forward = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.move = new THREE.Vector3();
    this.moveVelocity = new THREE.Vector3();
    this.moveTarget = new THREE.Vector3();
    this._onKeyDown = event => {
      const key = event.key.toLowerCase();
      const physicalKey = event.code === "Comma" ? "comma" : event.code === "Period" ? "period" : key;
      if (["arrowup","arrowdown","arrowleft","arrowright"," ","shift","r","q","w","e","h","z","x","1","3",",",".","comma","period"].includes(physicalKey)) event.preventDefault();
      this.keys.add(physicalKey);
    };
    this._onKeyUp = event => {
      const key = event.key.toLowerCase();
      const physicalKey = event.code === "Comma" ? "comma" : event.code === "Period" ? "period" : key;
      this.keys.delete(physicalKey);
    };
    window.addEventListener("keydown", this._onKeyDown);
    window.addEventListener("keyup", this._onKeyUp);
    window.addEventListener("blur", () => { this.keys.clear(); this.touchKeys.clear(); });
  }

  async load(characterId = this.characterId) {
    this.characterId = characterId;
    this.character = getCharacterConfig(characterId);
    this.animationClips = this.character.animations;
    if (this.mixer) this.mixer.stopAllAction();
    if (this.model) {
      this.root.remove(this.model);
      this.model = null;
      this.animationActions.clear();
      this.activeAction = null;
      this.locomotionAction = null;
    }
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const modelUrl = new URL(`../../characters/${this.character.model}`, import.meta.url).href;
    const gltf = await loader.loadAsync(modelUrl);
    const model = gltf.scene;
    const initialBounds = new THREE.Box3().setFromObject(model);
    const size = initialBounds.getSize(new THREE.Vector3());
    if (!Number.isFinite(size.y) || size.y < 0.001) throw new Error(`El modelo de ${this.character.name} no tiene una altura válida.`);
    model.scale.setScalar(1.8 / size.y);
    const bounds = new THREE.Box3().setFromObject(model);
    const center = bounds.getCenter(new THREE.Vector3());
    const min = bounds.min;
    model.position.set(-center.x, -min.y, -center.z);
    model.traverse(node => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
      }
    });
    this.root.add(model);
    this.model = model;
    this.mixer = new THREE.AnimationMixer(model);
    for (const clip of (gltf.animations || [])) {
      const action = this.mixer.clipAction(clip);
      this.animationActions.set(clip.name, action);
      this.animationActions.set(clip.name.toLowerCase(), action);
    }
    this.mixer.addEventListener("finished", event => {
      if (this.activeAction !== event.action) return;
      event.action.fadeOut(0.18);
      this.activeAction = null;
      // Resume the current movement state as soon as a one-shot clip ends.
      this.updateLocomotion(this.locomotionName);
    });
    this.ready = true;
    return gltf.animations || [];
  }

  playAnimation(name, { loop = false, fade = 0.16 } = {}) {
    if (typeof name !== "string" || !name) return false;
    const action = this.animationActions.get(name) || this.animationActions.get(name.toLowerCase());
    if (!action) {
      console.warn(`Animación no encontrada en ${this.character.model}: ${name}`);
      return false;
    }
    if (this.activeAction && this.activeAction !== action) {
      this.activeAction.fadeOut(fade);
    }
    if (this.locomotionAction && this.locomotionAction !== action) {
      this.locomotionAction.fadeOut(fade);
      this.locomotionAction = null;
    }
    action.reset();
    action.enabled = true;
    action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    action.clampWhenFinished = !loop;
    action.fadeIn(fade).play();
    this.activeAction = action;
    return true;
  }

  updateLocomotion(name) {
    this.locomotionName = name;
    if (this.activeAction) return;
    const clipName = this.animationClips[name];
    if (typeof clipName !== "string" || !clipName) return;
    const next = this.animationActions.get(clipName) || this.animationActions.get(clipName.toLowerCase());
    if (!next || this.locomotionAction === next) return;
    if (this.locomotionAction) this.locomotionAction.fadeOut(0.18);
    next.reset().setLoop(THREE.LoopRepeat, Infinity);
    next.fadeIn(0.18).play();
    this.locomotionAction = next;
  }

  playDamage() {
    return this.playAnimation(this.animationClips.damage);
  }

  playVictory() {
    return this.playAnimation(this.animationClips.victory, { loop: true });
  }

  setTouchKey(key, pressed) {
    const mappedKey = key === "sprint" ? "shift" : key;
    if (pressed) this.touchKeys.add(mappedKey);
    else this.touchKeys.delete(mappedKey);
  }

  isDown(...keys) {
    return keys.some(key => this.keys.has(key) || this.touchKeys.has(key));
  }

  update(delta, cameraYaw) {
    if (!this.ready) return;
    const forwardInput = Number(this.isDown("arrowup","forward")) - Number(this.isDown("arrowdown","back"));
    const sideInput = Number(this.isDown("arrowright","right")) - Number(this.isDown("arrowleft","left"));
    this.forward.set(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
    this.right.set(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
    this.move.set(0,0,0).addScaledVector(this.forward, forwardInput).addScaledVector(this.right, sideInput);
    if (this.move.lengthSq() > 1) this.move.normalize();
    const speed = this.isDown("shift") ? RUN_SPEED : WALK_SPEED;
    this.moveTarget.copy(this.move).multiplyScalar(speed);
    const response = this.moveTarget.lengthSq() > 0.001 ? 13 : 18;
    this.moveVelocity.lerp(this.moveTarget, 1 - Math.exp(-response * delta));
    this.root.position.addScaledVector(this.moveVelocity, delta);
    this.root.position.x = THREE.MathUtils.clamp(this.root.position.x, -ARENA_LIMIT, ARENA_LIMIT);
    this.root.position.z = THREE.MathUtils.clamp(this.root.position.z, -ARENA_LIMIT, ARENA_LIMIT);

    // Character facing follows the eased velocity instead of snapping between directions.
    if (this.moveVelocity.lengthSq() > 0.025) {
      const targetHeading = Math.atan2(this.moveVelocity.x, this.moveVelocity.z);
      const angleDifference = Math.atan2(Math.sin(targetHeading - this.root.rotation.y), Math.cos(targetHeading - this.root.rotation.y));
      this.root.rotation.y += angleDifference * (1 - Math.exp(-TURN_SPEED * 3.2 * delta));
    }
    if (this.isDown(" ","jump") && this.grounded) {
      this.velocityY = JUMP_SPEED;
      this.grounded = false;
      if (this.animationClips.jump) this.playAnimation(this.animationClips.jump);
    }
    this.velocityY -= GRAVITY * delta;
    this.root.position.y += this.velocityY * delta;
    if (this.root.position.y <= 0) {
      this.root.position.y = 0;
      this.velocityY = 0;
      this.grounded = true;
    }
    // Keep the desired base pose updated even while a temporary animation is playing.
    // When that clip ends, the controller can return to the correct state (idle/walk/run).
    const moving = this.moveVelocity.lengthSq() > 0.16;
    this.updateLocomotion(moving ? (this.isDown("shift") ? "run" : "walk") : "idle");
    this.mixer?.update(delta);
  }

  reset() {
    this.root.position.set(0,0,8);
    this.root.rotation.set(0,0,0);
    this.velocityY = 0;
    this.moveVelocity.set(0,0,0);
    this.moveTarget.set(0,0,0);
    this.grounded = true;
  }

  dispose() {
    window.removeEventListener("keydown", this._onKeyDown);
    window.removeEventListener("keyup", this._onKeyUp);
    this.keys.clear();this.touchKeys.clear();
    this.scene.remove(this.root);
  }
}