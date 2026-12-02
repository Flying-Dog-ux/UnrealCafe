import * as THREE from 'three';

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const damp = (current, target, lambda, dt) => current + (target - current) * (1 - Math.exp(-lambda * dt));

/**
 * A small purpose-built camera rig:
 * - authored overview pose (matches the Blender camera)
 * - gentle pointer parallax + breathing while browsing
 * - cinematic tween into a side/top cup close-up and back
 */
export class CameraRig {
  constructor(camera, { reducedMotion = false } = {}) {
    this.camera = camera;
    this.reducedMotion = reducedMotion;
    this.mode = 'overview';
    this.basePosition = new THREE.Vector3(1.8, 3.3, 2.45);
    this.baseTarget = new THREE.Vector3(0.5, 1.7, -1.2);
    this.baseFov = 42.5;

    this.position = this.basePosition.clone();
    this.target = this.baseTarget.clone();
    this.fov = this.baseFov;

    this.focusPose = null;
    this.holdPose = null;
    this.tween = null;
    this.time = 0;
    this.pointer = new THREE.Vector2();
    this.smoothPointer = new THREE.Vector2();
    this.enabled = true;

    this._boundPointerMove = (event) => {
      this.pointer.set((event.clientX / window.innerWidth) * 2 - 1, -((event.clientY / window.innerHeight) * 2 - 1));
    };
    window.addEventListener('pointermove', this._boundPointerMove, { passive: true });
  }

  setBasePose(position, target, fov) {
    this.basePosition.copy(position);
    this.baseTarget.copy(target);
    this.baseFov = fov;
    if (this.mode === 'overview' && !this.tween) {
      this.camera.position.copy(this.basePosition);
      this._lookAt(this.baseTarget);
      this.camera.fov = this.baseFov;
      this.camera.updateProjectionMatrix();
    }
  }

  /** Start slightly low/close and settle into the reference composition. */
  intro() {
    if (this.reducedMotion) return;
    const start = this.basePosition.clone().add(new THREE.Vector3(0.4, 0.15, 0.88));
    const startTarget = this.baseTarget.clone().add(new THREE.Vector3(0.12, -0.02, 0.12));
    this.currentPos = start;
    this.currentTarget = startTarget;
    this.camera.position.copy(start);
    this._lookAt(startTarget);
    this.camera.fov = this.baseFov + 3.4;
    this.camera.updateProjectionMatrix();
    this._tween(
      { position: this.basePosition, target: this.baseTarget, fov: this.baseFov },
      2.8,
      'overview',
    );
  }

  focus(pose, duration = 1.25) {
    this.mode = 'focus';
    this.holdPose = null;
    this.focusPose = {
      position: pose.position.clone(),
      target: pose.target.clone(),
      fov: pose.fov,
    };
    this._tween(this.focusPose, duration, 'focus');
  }

  /**
   * Hold an arbitrary pose (used by the shelf instrument). Unlike `focus`,
   * this is not tied to a cup: the caller can re-hold a slightly different
   * pose at any time (e.g. when the viewport changes or the camera follows
   * the prop that was just struck).
   */
  hold(pose, duration = 1.3) {
    this.mode = 'hold';
    this.focusPose = null;
    this.holdPose = {
      position: pose.position.clone(),
      target: pose.target.clone(),
      fov: pose.fov,
    };
    this._tween(this.holdPose, duration, 'hold');
  }

  /** The pose the rig is currently settling into, if any. */
  _activePose() {
    if (this.mode === 'focus') return this.focusPose;
    if (this.mode === 'hold') return this.holdPose;
    return null;
  }

  /** Jump straight to a held pose (used when restoring the notes table). */
  snapTo(pose) {
    this.mode = 'hold';
    this.focusPose = null;
    this.holdPose = {
      position: pose.position.clone(),
      target: pose.target.clone(),
      fov: pose.fov,
    };
    this.tween = null;
    this.position.copy(this.holdPose.position);
    this.target.copy(this.holdPose.target);
    this.fov = this.holdPose.fov;
    this.camera.position.copy(this.position);
    this._lookAt(this.target);
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
  }

  /**
   * A short impact shake (used when a barrage lands on a jar). It is purely
   * additive: the camera keeps easing toward its pose, we just wobble the
   * final position for a few frames.
   */
  kick(strength = 0.014, duration = 0.24) {
    if (this.reducedMotion) return;
    this.kickAmp = Math.max(this.kickAmp ?? 0, strength);
    this.kickDuration = Math.max(0.12, duration);
    this.kickTime = 0;
    this.kickPhase = Math.random() * Math.PI * 2;
  }

  _applyKick(dt) {
    if (this.kickTime == null || this.kickAmp == null) return;
    if (this.kickTime >= this.kickDuration) {
      this.kickAmp = 0;
      return;
    }
    this.kickTime += dt;
    const k = 1 - Math.min(1, this.kickTime / this.kickDuration);
    const decay = k * k;
    const wobble = Math.sin(this.kickTime * 62 + this.kickPhase) * decay;
    const side = Math.cos(this.kickTime * 47 + this.kickPhase) * decay * 0.6;
    this.camera.position.x += wobble * this.kickAmp;
    this.camera.position.y += side * this.kickAmp * 0.7;
  }

  unfocus(duration = 1.1) {
    this.mode = 'overview';
    this.focusPose = null;
    this.holdPose = null;
    this._tween(
      {
        position: this._overviewPosition(new THREE.Vector3()),
        target: this._overviewTarget(new THREE.Vector3()),
        fov: this.baseFov,
      },
      duration,
      'overview',
    );
  }

  snapToOverview() {
    this.mode = 'overview';
    this.focusPose = null;
    this.holdPose = null;
    this.tween = null;
    this.position.copy(this.basePosition);
    this.target.copy(this.baseTarget);
    this.fov = this.baseFov;
    this.camera.position.copy(this.position);
    this._lookAt(this.target);
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
  }

  update(dt) {
    this.time += dt;
    this.smoothPointer.x = damp(this.smoothPointer.x, this.pointer.x, 3.2, dt);
    this.smoothPointer.y = damp(this.smoothPointer.y, this.pointer.y, 3.2, dt);

    if (this.tween) {
      const elapsed = (performance.now() - this.tween.startedAt) / 1000;
      const raw = Math.min(1, elapsed / this.tween.duration);
      this.tween.time = elapsed;
      const t = easeInOutCubic(raw);
      this.position.lerpVectors(this.tween.from.position, this.tween.to.position, t);
      this.target.lerpVectors(this.tween.from.target, this.tween.to.target, t);
      this.fov = THREE.MathUtils.lerp(this.tween.from.fov, this.tween.to.fov, t);
      if (raw >= 1) {
        this.tween = null;
        const pose = this._activePose();
        this.position.copy(pose ? pose.position : this._overviewPosition(new THREE.Vector3()));
        this.target.copy(pose ? pose.target : this._overviewTarget(new THREE.Vector3()));
      }
    } else if (this._activePose()) {
      const pose = this._activePose();
      this.position.lerp(pose.position, 1 - Math.exp(-1.6 * dt));
      this.target.lerp(pose.target, 1 - Math.exp(-1.6 * dt));
      this.fov = damp(this.fov, pose.fov, 2.8, dt);
    } else if (this.enabled) {
      const breathe = this.reducedMotion ? 0 : Math.sin(this.time * 0.22) * 0.018;
      const drift = this.reducedMotion ? 0 : Math.cos(this.time * 0.17) * 0.012;
      this.position.lerp(this._overviewPosition(new THREE.Vector3()), 1 - Math.exp(-2.4 * dt));
      this.position.y += breathe;
      this.position.x += drift;
      this.target.lerp(this._overviewTarget(new THREE.Vector3()), 1 - Math.exp(-2.6 * dt));
      this.fov = damp(this.fov, this.baseFov, 2.4, dt);
    }

    this.camera.position.copy(this.position);
    this._lookAt(this.target);
    this._applyKick(dt);
    if (Math.abs(this.camera.fov - this.fov) > 0.001) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }
  }

  _overviewPosition(out) {
    const amount = this.reducedMotion ? 0 : 0.085;
    return out.copy(this.basePosition).add(new THREE.Vector3(this.smoothPointer.x * amount, this.smoothPointer.y * -0.032, 0));
  }

  _overviewTarget(out) {
    const amount = this.reducedMotion ? 0 : 0.05;
    return out.copy(this.baseTarget).add(new THREE.Vector3(this.smoothPointer.x * amount, this.smoothPointer.y * -0.018, 0));
  }

  _lookAt(target) {
    this.camera.lookAt(target);
  }

  _tween(to, duration, mode) {
    if (this.reducedMotion) duration = Math.min(duration, 0.2);
    this.tween = {
      time: 0,
      startedAt: performance.now(),
      duration: Math.max(0.001, duration),
      from: {
        position: this.camera.position.clone(),
        target: this.target.clone(),
        fov: this.camera.fov,
      },
      to: {
        position: to.position.clone(),
        target: to.target.clone(),
        fov: to.fov,
      },
    };
    this.mode = mode;
  }

  dispose() {
    window.removeEventListener('pointermove', this._boundPointerMove);
  }
}
