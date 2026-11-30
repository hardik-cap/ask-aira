/* Muted preview loops on the customer-story films (30 Nov, user, after
   attio.com/customers/granola: "they play muted and different version of same
   video, so it makes users click the frame"). Each .stfilm__loop carries its
   clip in data-src; nothing downloads until the frame is on screen.
   - Plays only while at least a quarter of the frame is visible and the tab
     is in front; pauses otherwise.
   - Pauses while the lightbox is open (video.js sets body.modal-open), so the
     preview never runs under the full film.
   - Fades in over the poster once the first frame is ready (.is-on).
   - Never runs under prefers-reduced-motion or Save-Data: the poster stays.
   Script off: the poster and the play pill, as before. */
(function () {
  var loops = [].slice.call(document.querySelectorAll('.stfilm__loop[data-src]'));
  if (!loops.length) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (navigator.connection && navigator.connection.saveData) return;
  if (!('IntersectionObserver' in window)) return;

  loops.forEach(function (v) {
    var visible = false;
    v.muted = true;

    function shouldPlay() {
      return visible && !document.hidden && !document.body.classList.contains('modal-open');
    }
    function sync() {
      if (shouldPlay()) {
        if (!v.getAttribute('src')) { v.src = v.getAttribute('data-src'); }
        var p = v.play();
        if (p && p.catch) p.catch(function () {});
      } else if (!v.paused) {
        v.pause();
      }
    }

    v.addEventListener('playing', function () { v.classList.add('is-on'); });

    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      sync();
    }, { threshold: 0.25 }).observe(v);

    document.addEventListener('visibilitychange', sync);
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  });
})();
