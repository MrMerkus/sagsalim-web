(() => {
  const destinations = { app: 'app/', apk: 'sagsalim.apk' };
  const siteRoot = new URL('.', document.currentScript.src);
  document.querySelectorAll('[data-target]').forEach((link) => {
    link.href = new URL(destinations[link.dataset.target], siteRoot);
    link.hidden = false;
  });

  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const canObserve = 'IntersectionObserver' in window;

  function playback(area, button, update) {
    let visible = false;
    let paused = false;

    const refresh = () => {
      button.hidden = !motion.matches || !canObserve;
      const label = paused ? button.dataset.resume : button.dataset.pause;
      if (button.classList.contains('pause-icon')) {
        button.setAttribute('aria-label', label);
        button.toggleAttribute('data-paused', paused);
      } else {
        button.textContent = label;
      }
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
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      slide.toggleAttribute('data-active', i === current);
      if (i === current) {
        slide.removeAttribute('aria-hidden');
        photoButtons[i].setAttribute('aria-current', 'true');
      } else {
        slide.setAttribute('aria-hidden', 'true');
        photoButtons[i].removeAttribute('aria-current');
      }
    });
  }

  stage.querySelector('.photo-ui').hidden = false;
  const pauseGallery = playback(stage, document.querySelector('[data-gallery-pause]'), (running) => {
    stage.toggleAttribute('data-motion', running);
    window.clearInterval(timer);
    if (running) timer = window.setInterval(() => {
      const next = (current + 1) % slides.length;
      if ([...slides[next].querySelectorAll('img')].every((image) => image.naturalWidth > 0)) showPhoto(next);
    }, 4600);
  });
  const go = (index) => {
    pauseGallery(true);
    showPhoto(index);
  };
  photoButtons.forEach((button, i) => button.addEventListener('click', () => go(i)));
  document.querySelector('[data-prev]').addEventListener('click', () => go(current - 1));
  document.querySelector('[data-next]').addEventListener('click', () => go(current + 1));
  stage.addEventListener('keydown', (event) => {
    if (event.target !== stage) return;
    const move = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: slides.length - 1 }[event.key];
    if (move === undefined) return;
    event.preventDefault();
    go(move);
  });
  let swipe = null;
  stage.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' || event.target.closest('button')) return;
    swipe = { x: event.clientX, y: event.clientY };
  });
  stage.addEventListener('pointerup', (event) => {
    if (!swipe) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) go(current + (dx < 0 ? 1 : -1));
  });
  stage.addEventListener('pointercancel', () => { swipe = null; });

  /* Örnek parkur: kamera sırayla Can, Aslı ve Ece'ye yaklaşır; her kişide kısa bir durum gösterilir. */
  const demo = document.querySelector('[data-demo]');
  const svg = demo.querySelector('[data-svg]');
  const track = demo.querySelector('[data-track]');
  const branch = demo.querySelector('[data-branch]');
  const markers = [...demo.querySelectorAll('[data-runner]')];
  const rows = [...demo.querySelectorAll('[data-person]')].map((row) => ({
    row,
    label: row.querySelector('.runner-status'),
    mark: row.querySelector('.mark'),
  }));
  const events = [...demo.querySelectorAll('[data-event]')];
  const demoPause = demo.querySelector('[data-demo-pause]');
  const sceneControls = demo.querySelector('.scene-buttons');
  const sceneButtons = [...sceneControls.querySelectorAll('[data-scene]')];

  const W = 420;
  const H = 304;
  const ZOOM = 200;
  const overview = { x: W / 2, y: H / 2, w: W };
  // Kişi sırası: 0 Deniz, 1 Mert, 2 Ece, 3 Aslı, 4 Can, 5 Duru.
  const fractions = [.06, .15, .27, .58, .45, .72];
  const CAN = 4;
  const steps = [
    { focus: null, hold: 2400, button: 0, can: 0 },
    { focus: CAN, hold: 3200, button: 1, can: 1 },
    { focus: 3, hold: 3000, button: 2, can: 1 },
    { focus: 2, hold: 1900, button: 3, can: 1 },
    { focus: 2, hold: 2800, button: 3, can: 1 },
  ];
  const stillStep = 0;
  const travel = 1700;
  const pan = 1100;
  const motionOk = () => motion.matches && canObserve;
  let length;
  let fork;
  let branchLength;
  let step = 0;
  let view = { ...overview };
  let canAt = 0;
  let timeout = null;
  let tween = null;

  const spots = [];
  const place = (i, point) => markers[i].setAttribute('transform', `translate(${point.x.toFixed(1)} ${point.y.toFixed(1)})`);
  const canPoint = (t) => {
    const p = branch.getPointAtLength(branchLength * t);
    return { x: p.x + fork.x, y: p.y + fork.y };
  };
  const setView = (v) => {
    view = v;
    const h = v.w * H / W;
    const x = Math.min(Math.max(v.x - v.w / 2, 0), W - v.w);
    const y = Math.min(Math.max(v.y - h / 2, 0), H - h);
    svg.setAttribute('viewBox', `${x.toFixed(1)} ${y.toFixed(1)} ${v.w.toFixed(1)} ${h.toFixed(1)}`);
  };
  const ease = (t) => (t < .5 ? 4 * t ** 3 : 1 - ((-2 * t + 2) ** 3) / 2);
  const run = (ms, frame, done) => {
    if (tween) cancelAnimationFrame(tween);
    tween = null;
    if (!ms) { frame(1); if (done) done(); return; }
    const t0 = performance.now();
    const loop = (now) => {
      const p = Math.min(1, (now - t0) / ms);
      frame(ease(p));
      if (p < 1) tween = requestAnimationFrame(loop);
      else { tween = null; if (done) done(); }
    };
    tween = requestAnimationFrame(loop);
  };

  function statusOf(person, s) {
    if (person === CAN && s >= 1) return 'off';
    if (person === 3 && s >= 2) return 'help';
    if (person === 2 && s === 3) return 'idle';
    if (person === 2 && s === 4) return 'help';
    return 'on';
  }

  function apply(s) {
    const focus = steps[s].focus;
    demo.dataset.step = String(s);
    branch.setAttribute('visibility', steps[s].can ? 'visible' : 'hidden');
    markers.forEach((marker, i) => {
      const status = statusOf(i, s);
      const shape = status === 'idle' ? 'help' : status;
      const { row, label, mark } = rows[i];
      marker.dataset.mark = row.dataset.mark = mark.dataset.mark = shape;
      label.textContent = demo.dataset[status];
      marker.toggleAttribute('data-focus', i === focus);
      row.toggleAttribute('data-focus', i === focus);
      marker.toggleAttribute('data-beacon', i === focus && shape === 'help');
    });
    events.forEach((event, i) => { event.hidden = i !== s; });
    sceneButtons.forEach((button, i) => {
      if (i === steps[s].button) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
  }

  function target(s) {
    const focus = steps[s].focus;
    if (focus === null) return overview;
    const point = focus === CAN ? canPoint(1) : spots[focus];
    return { x: point.x, y: point.y, w: ZOOM };
  }

  function show(s, animate) {
    step = s;
    apply(s);
    const to = target(s);
    const from = { ...view };
    const wantCan = steps[s].can;
    const canFrom = canAt;
    const moves = animate && motionOk();
    run(moves ? pan : 0, (p) => {
      setView({ x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p, w: from.w + (to.w - from.w) * p });
    }, () => {
      if (steps[s].focus === CAN && canFrom < wantCan && moves) {
        run(travel, (p) => { canAt = canFrom + (wantCan - canFrom) * p; place(CAN, canPoint(canAt)); });
      }
    });
    if (!(moves && steps[s].focus === CAN && canFrom < wantCan)) {
      canAt = wantCan;
      place(CAN, wantCan ? canPoint(1) : spots[CAN]);
    }
  }

  const advance = () => {
    const next = (step + 1) % steps.length;
    if (next === 0) {
      canAt = 0;
      place(CAN, spots[CAN]);
    }
    show(next, true);
    timeout = window.setTimeout(advance, steps[next].hold + pan + (next === 1 ? travel : 0));
  };

  if (typeof track.getTotalLength === 'function' && typeof track.getPointAtLength === 'function') {
    length = track.getTotalLength();
    branchLength = branch.getTotalLength();
    fork = track.getPointAtLength(length * fractions[CAN]);
    branch.setAttribute('transform', `translate(${fork.x} ${fork.y})`);
    fractions.forEach((f, i) => {
      spots[i] = track.getPointAtLength(length * f);
      place(i, spots[i]);
    });
    show(stillStep, false);
    const pauseDemo = playback(demo, demoPause, (running) => {
      demo.toggleAttribute('data-running', running);
      window.clearTimeout(timeout);
      timeout = null;
      sceneControls.hidden = false;
      if (running) timeout = window.setTimeout(advance, steps[step].hold);
      else if (tween) { cancelAnimationFrame(tween); tween = null; show(step, false); }
    });
    sceneButtons.forEach((button, i) => button.addEventListener('click', () => {
      pauseDemo(true);
      show(i, true);
    }));
  }

  /* Üç spor: telefonlar sırayla öne çıkar, harita yumuşakça yakınlaşıp uzaklaşır; hareket azaltılmışsa durağan kalır. */
  const phones = document.querySelector('[data-phones]');
  if (phones) {
    const row = phones.querySelector('[data-phone-row]');
    const controls = phones.querySelector('[data-phones-controls]');
    const sportButtons = [...controls.querySelectorAll('[data-sport]')];
    const items = [...phones.querySelectorAll('[data-phone]')].map((el) => {
      const route = el.querySelector('[data-route]');
      const a = Number(el.dataset.from);
      const b = Number(el.dataset.to);
      return { el, route, len: route.getTotalLength(), zoom: Number(el.dataset.zoom), a, b, rest: (a + b) / 2,
        world: el.querySelector('[data-world]'), marker: el.querySelector('[data-marker]') };
    });
    const VW = 200;
    const VH = 300;
    const TURN = 7600;
    const smooth = (t) => t * t * (3 - 2 * t);
    let active = -1;
    let elapsed = 0;
    let frame = 0;
    let lastNow = 0;

    const draw = (item, t, p) => {
      const pt = item.route.getPointAtLength(item.len * t);
      const z = 1 + (item.zoom - 1) * p;
      const vx = VW / 2 + (pt.x - VW / 2) * p;
      const vy = VH / 2 + (pt.y - VH / 2) * p;
      item.world.setAttribute('transform', `translate(${(VW / 2 - z * vx).toFixed(2)} ${(VH / 2 - z * vy).toFixed(2)}) scale(${z.toFixed(3)})`);
      item.marker.setAttribute('transform', `translate(${pt.x.toFixed(2)} ${pt.y.toFixed(2)}) scale(${(1 / z ** .8).toFixed(3)})`);
    };
    const settle = (i) => {
      active = i;
      items.forEach((item, k) => {
        item.el.toggleAttribute('data-active', k === i);
        if (k !== i) draw(item, item.rest, 0);
      });
      sportButtons.forEach((button, k) => (k === i ? button.setAttribute('aria-current', 'true') : button.removeAttribute('aria-current')));
      if (row.scrollWidth > row.clientWidth + 2) {
        const el = items[i].el;
        row.scrollTo({ left: el.offsetLeft - (row.clientWidth - el.clientWidth) / 2, behavior: motion.matches ? 'smooth' : 'auto' });
      }
    };
    const tick = (now) => {
      elapsed += Math.min(now - lastNow, 100);
      lastNow = now;
      if (elapsed >= TURN) {
        elapsed = 0;
        settle((active + 1) % items.length);
      }
      const u = elapsed / TURN;
      const p = u < .3 ? smooth(u / .3) : u < .78 ? 1 : smooth((1 - u) / .22);
      const item = items[active];
      draw(item, item.a + (item.b - item.a) * smooth(u), p);
      frame = requestAnimationFrame(tick);
    };

    items.forEach((item) => draw(item, item.rest, 0));
    controls.hidden = false;
    const pausePhones = playback(phones, phones.querySelector('[data-phones-pause]'), (running) => {
      phones.toggleAttribute('data-running', running);
      cancelAnimationFrame(frame);
      if (!running) return;
      if (active < 0) settle(0);
      lastNow = performance.now();
      frame = requestAnimationFrame(tick);
    });
    sportButtons.forEach((button, i) => button.addEventListener('click', () => {
      pausePhones(true);
      elapsed = 0;
      settle(i);
      draw(items[i], items[i].rest, 1);
    }));
  }

  const notice = document.querySelector('#kvkk');
  const showNotice = () => {
    if (location.hash === '#kvkk') notice.open = true;
  };
  window.addEventListener('hashchange', showNotice);
  document.querySelector('a[href="#kvkk"]').addEventListener('click', () => { notice.open = true; });
  showNotice();
})();
