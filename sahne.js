(() => {
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const canObserve = 'IntersectionObserver' in window;

  function playback(area, button, update) {
    let visible = false;
    let paused = false;

    const refresh = () => {
      button.hidden = !motion.matches || !canObserve;
      button.textContent = paused ? button.dataset.resume : button.dataset.pause;
      update(motion.matches && visible && !paused && !document.hidden);
    };
    const setPaused = (value) => {
      paused = value;
      refresh();
    };
    button.addEventListener('click', () => setPaused(!paused));
    motion.addEventListener('change', refresh);
    document.addEventListener('visibilitychange', refresh);
    if (canObserve) {
      new IntersectionObserver(([entry]) => {
        visible = entry.intersectionRatio >= .2;
        refresh();
      }, { threshold: .2 }).observe(area);
    }
    refresh();
    return setPaused;
  }

  const stage = document.querySelector('.photo-stage');
  const slides = [...stage.querySelectorAll('.slide')];
  const photoButtons = [...document.querySelectorAll('[data-slide]')];
  let current = 0;
  let timer;

  function showPhoto(index) {
    current = index;
    slides.forEach((slide, i) => {
      slide.toggleAttribute('data-active', i === index);
      if (i === index) {
        slide.removeAttribute('aria-hidden');
        photoButtons[i].setAttribute('aria-current', 'true');
      } else {
        slide.setAttribute('aria-hidden', 'true');
        photoButtons[i].removeAttribute('aria-current');
      }
    });
  }

  document.querySelector('.gallery-buttons').hidden = false;
  const pauseGallery = playback(stage, document.querySelector('[data-gallery-pause]'), (running) => {
    stage.toggleAttribute('data-motion', running);
    window.clearInterval(timer);
    if (running) timer = window.setInterval(() => showPhoto((current + 1) % slides.length), 4600);
  });
  photoButtons.forEach((button, i) => button.addEventListener('click', () => {
    pauseGallery(true);
    showPhoto(i);
  }));

  const demo = document.querySelector('[data-demo]');
  const track = demo.querySelector('[data-track]');
  const branch = demo.querySelector('[data-branch]');
  const markers = [...demo.querySelectorAll('[data-runner]')];
  const roster = [...demo.querySelectorAll('[data-person]')].map((row) => ({
    row,
    label: row.querySelector('.runner-status'),
    mark: row.querySelector('.mark'),
  }));
  const events = [...demo.querySelectorAll('[data-event]')];
  const demoPause = demo.querySelector('[data-demo-pause]');
  const cycle = 11400;
  const offAt = 3150;
  const idleAt = 5650;
  const helpAt = 8150;
  const offsets = [.052, .145, .24, .36, .555, .68];
  const advance = .000023;
  let length;
  let branchLength;
  let fork;
  let elapsed = 0;
  let previous = null;
  let frame = null;
  let phase = -1;

  function renderExample(time, staticFrame = false) {
    const next = time < offAt ? 0 : time < idleAt ? 1 : time < helpAt ? 2 : 3;
    track.style.strokeDashoffset = staticFrame ? '0' : String(.27 * Math.max(0, 1 - time / 1600));

    markers.forEach((marker, i) => {
      const leaving = i === 3 && next > 0;
      const asking = i === 2 && next === 3;
      const distance = length * (offsets[i] + Math.min(time, asking ? helpAt : cycle) * advance);
      const point = leaving
        ? branch.getPointAtLength(branchLength * Math.min(1, (time - offAt) / (idleAt - offAt)))
        : track.getPointAtLength(distance);
      marker.setAttribute('transform', `translate(${point.x + (leaving ? fork.x : 0)} ${point.y + (leaving ? fork.y : 0)})`);
      marker.toggleAttribute('data-beacon', asking && !staticFrame && time < helpAt + 1250);
    });

    if (next === phase) return;
    phase = next;
    demo.dataset.phase = String(phase);
    branch.setAttribute('visibility', next ? 'visible' : 'hidden');
    events.forEach((event, i) => { event.hidden = i !== phase; });
    markers.forEach((marker, i) => {
      const status = i === 3 && phase ? (phase === 1 ? 'off' : 'idle') : i === 2 && phase === 3 ? 'help' : 'on';
      const shape = status === 'idle' ? 'help' : status;
      const { row, label, mark } = roster[i];
      marker.dataset.mark = row.dataset.mark = mark.dataset.mark = shape;
      label.textContent = demo.dataset[status];
    });
  }

  function tick(now) {
    if (previous !== null) elapsed = (elapsed + now - previous) % cycle;
    previous = now;
    renderExample(elapsed);
    frame = requestAnimationFrame(tick);
  }

  if (typeof track.getTotalLength === 'function' && typeof track.getPointAtLength === 'function') {
    length = track.getTotalLength();
    branchLength = branch.getTotalLength();
    fork = track.getPointAtLength(length * (offsets[3] + offAt * advance));
    branch.setAttribute('transform', `translate(${fork.x} ${fork.y})`);
    track.style.strokeDasharray = '1';
    playback(demo, demoPause, (running) => {
      demo.toggleAttribute('data-running', running);
      if (!motion.matches || !canObserve) {
        renderExample(helpAt + 400, true);
      } else {
        renderExample(elapsed);
      }
      if (running && frame === null) {
        frame = requestAnimationFrame(tick);
      } else if (!running) {
        if (frame !== null) cancelAnimationFrame(frame);
        frame = previous = null;
      }
    });
  }

  const notice = document.querySelector('#kvkk');
  const showNotice = () => {
    if (location.hash === '#kvkk') notice.open = true;
  };
  window.addEventListener('hashchange', showNotice);
  document.querySelector('a[href="#kvkk"]').addEventListener('click', () => { notice.open = true; });
  showNotice();
})();
