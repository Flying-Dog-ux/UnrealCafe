const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

export function createLightRise({ host = document.getElementById('app'), duration = 1700, reducedMotion = false } = {}) {
  const veil = document.createElement('div');
  veil.className = 'light-veil';
  veil.setAttribute('aria-hidden', 'true');

  const halo = document.createElement('span');
  halo.className = 'light-veil__halo';
  veil.append(halo);
  host.append(veil);

  let played = false;

  function play() {
    if (played) return Promise.resolve();
    played = true;

    if (reducedMotion) {
      veil.remove();
      return Promise.resolve();
    }

    const haloAnim = halo.animate(
      [
        { opacity: 0,    transform: 'scale(0.35)' },
        { opacity: 0.95, transform: 'scale(0.95)', offset: 0.45 },
        { opacity: 0,    transform: 'scale(1.7)' },
      ],
      { duration: duration + 500, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'forwards' }
    );

    const veilAnim = veil.animate(
      [
        { opacity: 1 },
        { opacity: 1, offset: 0.25 },   // 先压住，让光晕先亮
        { opacity: 0 },
      ],
      { duration, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }
    );

    return veilAnim.finished
      .catch(() => {})
      .then(() => {
        haloAnim.cancel();
        veilAnim.cancel();
        veil.remove();
      });
  }

  return { play, destroy: () => veil.remove() };
}