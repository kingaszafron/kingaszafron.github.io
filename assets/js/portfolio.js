// Academic portfolio (_layouts/portfolio.html):
// - long lists show their first few entries plus a "Show more" button,
// - a link to a folded section (e.g. /portfolio/#employment) unfolds it.
(function () {
  var root = document.getElementById('portfolio');
  if (!root) return;

  var lists = root.querySelectorAll('.entries[data-limit]');
  for (var i = 0; i < lists.length; i++) setUp(lists[i]);

  function setUp(list) {
    var limit = parseInt(list.getAttribute('data-limit'), 10) || 3;
    var entries = [];
    for (var c = list.firstElementChild; c; c = c.nextElementSibling)
      if (c.classList.contains('entry')) entries.push(c);
    if (entries.length <= limit + 1) return;   // a button for one hidden entry is not worth it

    var extra = entries.slice(limit);
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'show-more';
    list.parentNode.insertBefore(btn, list.nextSibling);

    function show(open) {
      for (var j = 0; j < extra.length; j++) extra[j].hidden = !open;
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.textContent = open ? 'Show less' : 'Show ' + extra.length + ' more';
    }
    show(false);

    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') !== 'true';
      show(open);
      // after folding, keep the button on screen instead of leaving the reader far below it
      if (!open && btn.getBoundingClientRect().top < 0) btn.scrollIntoView({ block: 'center' });
    });
  }

  function openFromHash() {
    var id = decodeURIComponent(location.hash.slice(1));
    var el = id && document.getElementById(id);
    if (el && el.tagName === 'DETAILS' && !el.open) el.open = true;
  }
  openFromHash();
  window.addEventListener('hashchange', openFromHash);
})();
