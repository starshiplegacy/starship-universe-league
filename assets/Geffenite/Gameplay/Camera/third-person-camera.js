import * as THREE from "three";

export class ThirdPersonCamera {
  constructor(camera, canvas, target) {
    this.camera = camera;
    this.canvas = canvas;
    this.target = target;
    this.yaw = 0;
    this.pitch = 0.22;
    this.targetYaw = 0;
    this.targetPitch = 0.22;
    this.distance = 7.5;
    this.mode = "third";
    this.minDistance = 3.5;
    this.maxDistance = 12;
    this.dragging = false;
    this.lookTarget = new THREE.Vector3();
    this.desiredPosition = new THREE.Vector3();
    this._onMouseMove = event => {
      if (document.pointerLockElement !== this.canvas) return;
      this.targetYaw -= event.movementX * 0.0025;
      this.targetPitch = THREE.MathUtils.clamp(this.targetPitch - event.movementY * 0.0018, -0.15, 0.8);
    };
    this._touchPointerId = null;
    this._lastTouch = null;
    this._onTouchStart = event => {
      if (event.pointerType !== "touch") return;
      this._touchPointerId = event.pointerId;
      this._lastTouch = {x:event.clientX,y:event.clientY};
      this.canvas.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    };
    this._onTouchMove = event => {
      if (event.pointerType !== "touch" || event.pointerId !== this._touchPointerId || !this._lastTouch) return;
      const dx = event.clientX - this._lastTouch.x;
      const dy = event.clientY - this._lastTouch.y;
      this.targetYaw -= dx * 0.0048;
      this.targetPitch = THREE.MathUtils.clamp(this.targetPitch - dy * 0.0032, -0.15, 0.8);
      this._lastTouch = {x:event.clientX,y:event.clientY};
      event.preventDefault();
    };
    this._onTouchEnd = event => {
      if (event.pointerId !== this._touchPointerId) return;
      this._touchPointerId = null;
      this._lastTouch = null;
    };
    this._onWheel = event => {
      this.distance = THREE.MathUtils.clamp(this.distance + Math.sign(event.deltaY) * 0.7, this.minDistance, this.maxDistance);
    };
    this._onKeyDown = event => {
      const key = event.key.toLowerCase();
      if (key === "1") this.setMode("first");
      if (key === "3") this.setMode("third");
      if (key === "z") this.zoom(-0.8);
      if (key === "x") this.zoom(0.8);
      // Rotate the camera around the character; never rotate the character itself.
      if (event.code === "Comma") this.targetYaw -= 0.08;
      if (event.code === "Period") this.targetYaw += 0.08;
    };
    this._onContext = event => event.preventDefault();
    window.addEventListener("mousemove", this._onMouseMove);
    this.canvas.addEventListener("wheel", this._onWheel, {passive:true});
    this.canvas.addEventListener("pointerdown", this._onTouchStart, {passive:false});
    this.canvas.addEventListener("pointermove", this._onTouchMove, {passive:false});
    this.canvas.addEventListener("pointerup", this._onTouchEnd);
    this.canvas.addEventListener("pointercancel", this._onTouchEnd);
    window.addEventListener("keydown", this._onKeyDown);
    this.canvas.addEventListener("contextmenu", this._onContext);
  }

  setMode(mode) {
    this.mode = mode === "first" ? "first" : "third";
  }

  zoom(amount) {
    this.distance = THREE.MathUtils.clamp(this.distance + amount, this.minDistance, this.maxDistance);
  }

  async lock() {
    if (this.canvas.requestPointerLock) {
      try { await this.canvas.requestPointerLock(); } catch {}
    }
  }

  update(delta) {
    const p = this.target.position;
    if (this.mode === "first") {
      this.desiredPosition.set(p.x, p.y + 1.55, p.z);
      const direction = new THREE.Vector3(
        -Math.sin(this.yaw) * Math.cos(this.pitch),
        Math.sin(this.pitch),
        -Math.cos(this.yaw) * Math.cos(this.pitch)
      );
      this.lookTarget.copy(this.desiredPosition).add(direction);
    } else {
      this.lookTarget.set(p.x, p.y + 1.15, p.z);
      const horizontal = Math.cos(this.pitch) * this.distance;
      this.desiredPosition.set(
        p.x + Math.sin(this.yaw) * horizontal,
        p.y + 1.15 + Math.sin(this.pitch) * this.distance,
        p.z + Math.cos(this.yaw) * horizontal
      );
    }
    const yawDelta=Math.atan2(Math.sin(this.targetYaw-this.yaw),Math.cos(this.targetYaw-this.yaw));
    this.yaw+=yawDelta*(1-Math.exp(-13*delta));
    this.pitch=THREE.MathUtils.lerp(this.pitch,this.targetPitch,1-Math.exp(-13*delta));
    this.camera.position.lerp(this.desiredPosition, 1 - Math.exp(-7.5 * delta));
    this.camera.lookAt(this.lookTarget);
  }

  dispose() {
    window.removeEventListener("mousemove", this._onMouseMove);
    window.removeEventListener("keydown", this._onKeyDown);
    this.canvas.removeEventListener("wheel", this._onWheel);
    this.canvas.removeEventListener("pointerdown", this._onTouchStart);
    this.canvas.removeEventListener("pointermove", this._onTouchMove);
    this.canvas.removeEventListener("pointerup", this._onTouchEnd);
    this.canvas.removeEventListener("pointercancel", this._onTouchEnd);
    this.canvas.removeEventListener("contextmenu", this._onContext);
  }
}