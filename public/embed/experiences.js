/*
 * AnamayOS website experiences: drop-in cards for anamaya.com (or any site).
 *
 * Usage (codes in the order you want them, or a whole section):
 *   <div data-anamaya-experiences="TO-03,AC-02,TR-01"></div>
 *   <div data-anamaya-experiences data-section="tours"></div>
 *   <script src="https://ao.anamaya.com/embed/experiences.js" defer></script>
 *
 * Every detail (name, photo/slideshow/video, price, description) is read live from
 * AnamayOS Incidentals. The cards draw in a frame that grows to fit, so the host
 * page's own styles can't break them. Sections: restaurant, transportation, spa,
 * tours, activities. See AnamayOS docs/experiences.md.
 */
(function () {
  var script = document.currentScript;
  var ORIGIN = script ? new URL(script.src).origin : 'https://ao.anamaya.com';
  var n = 0;
  var frames = {};

  window.addEventListener('message', function (e) {
    if (e.origin !== ORIGIN || !e.data || e.data.type !== 'ao-experiences-height') return;
    var f = frames[e.data.frame];
    if (f) f.style.height = e.data.height + 'px';
  });

  function mount(el) {
    if (el.getAttribute('data-ao-mounted')) return;
    el.setAttribute('data-ao-mounted', '1');
    var id = 'aoe' + (++n);
    var q = [];
    var codes = (el.getAttribute('data-anamaya-experiences') || '').replace(/\s+/g, '');
    var section = el.getAttribute('data-section');
    if (codes) q.push('codes=' + encodeURIComponent(codes));
    if (section) q.push('section=' + encodeURIComponent(section));
    q.push('frame=' + id);
    var f = document.createElement('iframe');
    f.src = ORIGIN + '/embed/experiences?' + q.join('&');
    f.title = 'Experiences';
    f.loading = 'lazy';
    f.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
    f.style.cssText = 'display:block;width:100%;height:480px;border:0;background:transparent;overflow:hidden';
    f.setAttribute('scrolling', 'no');
    frames[id] = f;
    el.appendChild(f);
  }

  function run() {
    var els = document.querySelectorAll('[data-anamaya-experiences]');
    for (var i = 0; i < els.length; i++) mount(els[i]);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
