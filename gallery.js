const gallery = document.querySelector('main');
const cards = [...gallery.children];
const count = cards.length;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let position = 0, target = 0, frame, lastTime, snapTimer, drag;
let heights, gap, step, smallScale;

function measure() {
  heights = cards.map(card => card.offsetHeight);
  const height = Math.min(...heights);
  const halfScreen = gallery.clientHeight / 2;
  // Keep the wrap point outside even a tall phone viewport.
  smallScale = Math.min(.74, Math.max(.5, halfScreen / height - .78));
  gap = Math.max(16, cards[0].offsetWidth * 27 / 984,
    (halfScreen - height * (.5 + smallScale)) / 2 + 2);
  step = height * (1 + smallScale) / 2 + gap;
  paint();
}

function paint() {
  // Wrap the most distant card while it is outside the visible area.
  const layout = cards.map((card, i) => {
    const distance = i - position - count * Math.round((i - position) / count);
    const weight = (1 + Math.cos(Math.min(1, Math.abs(distance)) * Math.PI)) / 2;
    const scale = smallScale + (1 - smallScale) * weight;
    return { card, distance, scale, height: heights[i] * scale };
  }).sort((a,b) => a.distance - b.distance);

  // Anchor the two cards crossing the center, then stack their neighbours.
  const index = layout.findIndex(item => item.distance > 0) - 1;
  const spacing = i => (layout[i].height + layout[i+1].height) / 2 + gap;
  let y = layout[index].distance * spacing(index);
  for (let i = index - 1; i >= 0; i--) y -= spacing(i);
  layout.forEach(({card, scale}, i) => {
    card.style.transform = `translate(-50%, calc(-50% + ${y}px)) scale(${scale})`;
    if (i < count - 1) y += spacing(i);
  });
}

function animate(time) {
  const dt = Math.max(0, Math.min(64, time - lastTime));
  lastTime = time;
  position += (target - position) * (1 - Math.exp(-dt / (drag ? 42 : 110)));
  if (Math.abs(target - position) < .0005 || reduced.matches) position = target;
  paint();
  frame = position === target ? null : requestAnimationFrame(animate);
}

function move(next) {
  clearTimeout(snapTimer);
  target = next;
  if (!frame) {
    lastTime = performance.now();
    frame = requestAnimationFrame(animate);
  }
}

window.addEventListener('wheel', event => {
  if (event.ctrlKey || !event.deltaY || drag) return;
  event.preventDefault();
  const unit = [1, 20, step][event.deltaMode];
  const delta = event.deltaY * unit;
  move(target + delta / Math.min(step * 1.25, 450));
  snapTimer = setTimeout(() => {
    const nearest = Math.round(target);
    move(Math.abs(target - nearest) > .21 && (target - nearest) * delta > 0
      ? nearest + Math.sign(delta) : nearest);
  }, 130);
}, { passive: false });

let dragged = false;
window.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  move(position);
  dragged = false;
  drag = { start: event.clientY, origin: position };
});
window.addEventListener('pointermove', event => {
  if (!drag || !event.isPrimary) return;
  const dy = drag.start - event.clientY;
  if (Math.abs(dy) > 5) dragged = true;
  if (dragged) {
    move(drag.origin + .8 * dy / step);
  }
});
function release(event) {
  if (!drag || !event.isPrimary) return;
  const delta = target - drag.origin;
  move(Math.round(target + Math.sign(delta) * Math.min(.25, Math.abs(delta))));
  drag = null;
}
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);
window.addEventListener('click', event => {
  if (dragged && event.detail) event.preventDefault();
}, true);
window.addEventListener('keydown', event => {
  const direction = { ArrowDown: 1, ArrowUp: -1, PageDown: 1, PageUp: -1 }[event.key];
  if (!direction || event.metaKey || event.altKey || event.ctrlKey) return;
  event.preventDefault();
  move(Math.round(target) + direction);
});
gallery.addEventListener('focusin', event => {
  if (!event.target.matches(':focus-visible')) return;
  const index = cards.indexOf(event.target);
  move(index + count * Math.round((position - index) / count));
});
measure();
new ResizeObserver(measure).observe(gallery);
document.fonts.ready.then(measure);
