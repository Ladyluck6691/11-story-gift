notepad js\sg(function () {
  var GHOST_LIFT = 1.03;

  var bound = null, prev = '', lastT = '', raf = 0;

  function urlOf(v) {
    var m = /url\(["']?(.*?)["']?\)/.exec(v || '');
    return m ? m[1] : '';
  }

  function track(art) {
    if (raf) cancelAnimationFrame(raf);
    (function loop() {
      lastT = getComputedStyle(art).transform;
      raf = requestAnimationFrame(loop);
    })();
  }

  function drop(g) {
    if (g && g.parentNode) g.parentNode.removeChild(g);
  }

  function makeGhost(art, stage, u) {
    var old = stage.querySelectorAll('.stage__ghost');
    for (var i = 0; i < old.length; i++) drop(old[i]);

    var cs = getComputedStyle(art);
    var az = parseInt(cs.zIndex, 10);

    var g = art.cloneNode(false);
    g.removeAttribute('id');
    g.setAttribute('aria-hidden', 'true');
    g.className = 'stage__art stage__ghost';
    g.textContent = '';

    g.style.position = 'absolute';
    g.style.top = '0';
    g.style.left = '0';
    g.style.width = '100%';
    g.style.height = '100%';
    g.style.margin = '0';
    g.style.zIndex = String(isNaN(az) ? 5 : az + 1);
    g.style.backgroundImage = 'url("' + u + '")';
    g.style.backgroundSize = cs.backgroundSize;
    g.style.backgroundPosition = cs.backgroundPosition;
    g.style.transform = lastT || 'none';
    g.style.transformOrigin = cs.transformOrigin;
    g.style.filter = 'brightness(' + GHOST_LIFT + ') saturate(1.03)';
    g.style.opacity = '1';
    g.style.pointerEvents = 'none';

    stage.insertBefore(g, art.nextSibling);

    setTimeout(function () { drop(g); }, 2900);
  }

  function bind() {
    var art = document.querySelector('.stage__art');
    if (!art || art === bound) return;
    bound = art;
    prev = urlOf(art.style.backgroundImage);
    track(art);

    new MutationObserver(function () {
      var next = urlOf(art.style.backgroundImage);
      if (next === prev) return;
      var stage = art.parentNode;
      if (prev && stage) makeGhost(art, stage, prev);
      prev = next;
    }).observe(art, { attributes: true, attributeFilter: ['style'] });
  }

  bind();
  setInterval(bind, 700);
}());