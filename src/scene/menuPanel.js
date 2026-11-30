import * as THREE from 'three';
import { CSS3DObject, CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js';
import { SECTIONS_FALLBACK } from '../data/sections.js';
import './menu.css';

/**
 * One cup, one shot, one floating name.
 *
 * The menu is pure type hanging directly above the rim of the selected cup —
 * no plate, no panel. CSS3DRenderer keeps it a real object in the 3D scene on a
 * vertical plane, and the whole block is a single route link.
 */
export class CupMenu {
  constructor({ container, camera, sections = SECTIONS_FALLBACK, cups = [], onNavigate } = {}) {
    this.container = container;
    this.camera = camera;
    this.sections = sections;
    this.cups = cups;
    this.onNavigate = onNavigate;

    this.active = false;
    this.activeCup = 0;
    this.anchor = new THREE.Vector3();

    this.cssScene = new THREE.Scene();
    this.renderer = new CSS3DRenderer();
    this.renderer.domElement.className = 'cup-menu-layer';
    this.renderer.domElement.style.position = 'absolute';
    this.renderer.domElement.style.inset = '0';
    this.renderer.domElement.style.pointerEvents = 'none';
    container.appendChild(this.renderer.domElement);

    this.build();
    this.resize();
  }

  build() {
    const element = document.createElement('div');
    element.className = 'cup-feature-wrap';

    const feature = document.createElement('div');
    feature.className = 'cup-feature';
    feature.innerHTML = `
      <a class="cup-feature__link" href="/" data-route="">
        <span class="cup-feature__eyebrow"><i class="cup-feature__cup">CUP 01</i><i>UNREAL CAFE · ROOMS</i></span>
        <span class="cup-feature__zh" data-feature-zh>想法提案</span>
        <span class="cup-feature__en" data-feature-en>IDEAS</span>
        <span class="cup-feature__line" aria-hidden="true"></span>
        <span class="cup-feature__go">进入这间未完工的房间 <i aria-hidden="true">→</i></span>
      </a>
    `;
    element.appendChild(feature);
    this.element = element;
    this.feature = feature;
    this.link = feature.querySelector('.cup-feature__link');
    this.zh = feature.querySelector('[data-feature-zh]');
    this.en = feature.querySelector('[data-feature-en]');
    this.eyebrowCup = feature.querySelector('.cup-feature__cup');

    this.link.addEventListener('click', (event) => {
      const section = this.sections?.[this.activeCup];
      if (!section) return;
      this.onNavigate?.(section.slug, event);
    });

    this.object = new CSS3DObject(element);
    this.object.visible = false;
    this.cssScene.add(this.object);
  }

  setSections(sections) {
    if (!sections?.length) return;
    this.sections = sections;
    this.updateContent();
  }

  setContent(index) {
    const section = this.sections?.[index];
    if (!section) return;
    this.zh.textContent = section.title;
    this.en.textContent = section.latin;
    this.eyebrowCup.textContent = `CUP ${section.no}`;
    this.link.href = `/${section.slug}`;
    this.link.dataset.route = section.slug;
    this.link.setAttribute('aria-label', `${section.title}，${section.latin}，进入未完工的房间`);
    this.feature.style.setProperty('--cup-accent', section.accent);
  }

  updateContent() {
    this.setContent(this.activeCup);
  }

  open({ cupIndex = 0, instant = false } = {}) {
    this.active = true;
    this.activeCup = cupIndex;
    this.object.visible = true;
    this.element.style.display = 'block';
    this.feature.style.pointerEvents = 'auto';
    this.setContent(cupIndex);
    this.resize();
    this.update();

    if (instant) {
      this.feature.classList.add('is-visible');
      return;
    }
    requestAnimationFrame(() => {
      if (this.active) this.feature.classList.add('is-visible');
      window.setTimeout(() => {
        if (this.active) this.link.focus({ preventScroll: true });
      }, 360);
    });
  }

  /** Swap the name while the camera glides to another cup. */
  switchTo(index) {
    if (!this.active) {
      this.open({ cupIndex: index });
      return;
    }
    this.activeCup = index;
    this.feature.classList.remove('is-visible');
    window.setTimeout(() => {
      if (!this.active || this.activeCup !== index) return;
      this.setContent(index);
      this.feature.classList.add('is-visible');
    }, 180);
  }

  close() {
    if (!this.active) return;
    this.active = false;
    this.feature.classList.remove('is-visible');
    this.feature.style.pointerEvents = 'none';
    document.activeElement?.blur?.();
    window.setTimeout(() => {
      if (this.active) return;
      this.object.visible = false;
      this.element.style.display = 'none';
    }, 420);
  }

  resize() {
    this.cssWidth = window.innerWidth < 760 ? 300 : 480;
    this.element.style.width = `${this.cssWidth}px`;
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.update();
  }

  update() {
    if (!this.active) return;
    const cup = this.cups[this.activeCup];
    if (!cup) return;

    // Hang the type just above that cup's rim.
    this.anchor.set(cup.position.x, cup.position.y + 0.13, cup.position.z + 0.03);
    this.object.position.copy(this.anchor);

    const yaw = Math.atan2(this.camera.position.x - this.anchor.x, this.camera.position.z - this.anchor.z);
    this.object.rotation.set(0, yaw, 0);

    const distance = this.camera.position.distanceTo(this.anchor);
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const visibleHeight = 2 * distance * Math.tan(vFov / 2);
    const visibleWidth = visibleHeight * this.camera.aspect;
    const fraction = this.camera.aspect < 1.3 ? 0.8 : 0.46;
    const worldWidth = visibleWidth * fraction;
    this.object.scale.setScalar(worldWidth / this.cssWidth);

    this.renderer.render(this.cssScene, this.camera);
  }

  isOpen() {
    return this.active;
  }

  dispose() {
    this.element.remove();
    this.renderer.domElement.remove();
    this.cssScene.clear();
    this.object = null;
  }
}
