/* Free ADHD breathwork session, Wed 6 Jan 2027, 1pm Sydney.
   Swaps the sign up blocks by itself, so nobody has to edit the site on the day:
   before it ends   the normal sign up block
   6 to 13 Jan      "the replay is up" wording, same sign up form
   after 13 Jan 1pm the blocks disappear
   Mark up: data-fs="before", data-fs="replay", data-fs="live" (hide the whole block at the end). */
(function () {
  var ENDS = Date.parse('2027-01-06T03:15:00Z');   // 2:15pm Sydney
  var DOWN = Date.parse('2027-01-13T02:00:00Z');   // 1pm Sydney
  var now = Date.now();
  var phase = now < ENDS ? 'before' : (now < DOWN ? 'replay' : 'after');
  document.querySelectorAll('[data-fs]').forEach(function (el) {
    var k = el.getAttribute('data-fs');
    el.hidden = k === 'live' ? phase === 'after' : k === 'after' ? phase !== 'after' : k !== phase;
    if (el.hidden) { el.style.display = 'none'; }
  });
})();
