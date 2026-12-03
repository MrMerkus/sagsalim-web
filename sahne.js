(() => {
  const root = document.documentElement;
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const toggle = document.querySelector('.motion-toggle');
  const help = document.querySelector('.help-trigger');

  if ('IntersectionObserver' in window && CSS.supports('offset-path', 'url("#parkur")')) {
    const observer = new IntersectionObserver((entries) => {
      for (const { target, intersectionRatio } of entries) {
        target.closest('[data-scene]').toggleAttribute('data-visible', intersectionRatio >= 0.2);
      }
    }, { threshold: 0.2 });
    for (const map of document.querySelectorAll('[data-scene] .map')) observer.observe(map);

    const update = () => {
      root.toggleAttribute('data-motion', motion.matches);
      toggle.hidden = help.hidden = !motion.matches;
    };
    update();
    motion.addEventListener('change', update);

    toggle.addEventListener('click', () => {
      const paused = root.toggleAttribute('data-paused');
      toggle.textContent = paused ? toggle.dataset.resume : toggle.dataset.pause;
    });

    const announcement = document.createElement('span');
    announcement.className = 'sr-only';
    announcement.setAttribute('role', 'status');
    help.after(announcement);
    help.addEventListener('click', () => {
      if (help.hasAttribute('aria-disabled')) return;
      const scene = help.closest('[data-scene]');
      scene.setAttribute('data-help', '');
      help.setAttribute('aria-disabled', 'true');
      announcement.textContent = scene.querySelector('.help-preview strong').textContent;
    });
  }

  const gallery = document.querySelector('.gallery');
  const photos = Array.from(gallery.querySelectorAll('img[data-src]'));
  const manifest = new URL('hazir.json', new URL(photos[0].dataset.src, document.baseURI));
  fetch(manifest).then((response) => response.json()).then(async (ready) => {
    if (ready !== true) return;
    await Promise.all(photos.map((photo) => {
      photo.src = photo.dataset.src;
      return photo.decode();
    }));
    gallery.hidden = false;
  }).catch(() => { /* A partial gallery stays hidden. */ });
})();
