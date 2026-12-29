// Digits that sparkle behind the mouse cursor.
// A small nod to the SNARC effect: small digits drift to the left,
// large digits drift to the right.
(function () {
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion || !document.body || !document.body.animate) return;

  var colors = ['#2b2b2b', '#6b645a', '#2f4b7c']; // atrament, szary, akcent
  var lastTime = 0, lastX = -100, lastY = -100, live = 0;

  document.addEventListener('pointermove', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse') return; // no sparkles on touch screens
    if (e.target && e.target.closest && e.target.closest('.pw-stage')) return; // the tiling has its own ink trail
    var now = Date.now();
    var moved = Math.abs(e.clientX - lastX) + Math.abs(e.clientY - lastY);
    if (now - lastTime < 45 || moved < 14 || live > 40) return;
    lastTime = now; lastX = e.clientX; lastY = e.clientY;

    var digit = Math.floor(Math.random() * 10);
    var spark = document.createElement('span');
    spark.className = 'digit-spark';
    spark.setAttribute('aria-hidden', 'true');
    spark.textContent = digit;
    spark.style.left = e.clientX + 'px';
    spark.style.top = e.clientY + 'px';
    spark.style.color = colors[Math.floor(Math.random() * colors.length)];
    spark.style.fontSize = (11 + Math.random() * 9).toFixed(1) + 'px';
    document.body.appendChild(spark);
    live++;

    var dx = (digit - 4.5) * 7 + (Math.random() - 0.5) * 10; // SNARC: small left, large right
    var dy = 16 + Math.random() * 22;
    var turn = (Math.random() - 0.5) * 60;
    var animation = spark.animate([
      { transform: 'translate(-50%, -50%) scale(1)', opacity: 0.9 },
      { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) scale(0.5) rotate(' + turn + 'deg)', opacity: 0 }
    ], { duration: 800 + Math.random() * 500, easing: 'cubic-bezier(.2,.6,.4,1)' });
    animation.onfinish = function () {
      spark.remove();
      live--;
    };
  }, { passive: true });
})();
