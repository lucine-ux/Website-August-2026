/* 60 second sample player on the Deep Reset audio pages.
   Markup: <div class="ap-sample" data-sample="audio/samples/too-much.mp3"> ... </div> */
(function () {
  function fmt(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  document.querySelectorAll('.ap-sample[data-sample]').forEach(function (box) {
    var audio = new Audio(); audio.preload = 'none'; audio.src = box.getAttribute('data-sample');
    var btn = box.querySelector('.ap-sample__play'), bar = box.querySelector('.ap-sample__bar span');
    var cur = box.querySelector('[data-cur]'), dur = box.querySelector('[data-dur]'), sent = false;
    audio.addEventListener('loadedmetadata', function () { if (isFinite(audio.duration)) dur.textContent = fmt(audio.duration); });
    audio.addEventListener('timeupdate', function () {
      cur.textContent = fmt(audio.currentTime);
      if (audio.duration) bar.style.width = (audio.currentTime / audio.duration * 100) + '%';
    });
    audio.addEventListener('play', function () { box.classList.add('playing'); btn.setAttribute('aria-label', 'Pause the sample'); });
    audio.addEventListener('pause', function () { box.classList.remove('playing'); btn.setAttribute('aria-label', 'Play a 1 minute sample'); });
    audio.addEventListener('ended', function () { audio.currentTime = 0; });
    btn.addEventListener('click', function () {
      if (audio.paused) {
        var p = audio.play(); if (p && p.catch) p.catch(function () {});
        if (!sent) { sent = true; try { if (window.gtag) gtag('event', 'sample_play', { item_id: box.getAttribute('data-item') }); } catch (e) {} }
      } else audio.pause();
    });
  });
})();
