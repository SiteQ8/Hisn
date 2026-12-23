// The four things the review asks for, each added to the draft with a tick. The drawing, the count and the areas of the framework follow.
// Hisn itself worked out the sixteen answers, one for each state of the file.
(function () {
  'use strict';
  var fig = document.getElementById('draft'), ticks = fig.querySelectorAll('.adds input'), now = fig.querySelector('.now'), all = JSON.parse(now.getAttribute('data-all')), areas = fig.querySelectorAll('.areas li');
  function go() {
    var i = 0;
    ticks.forEach(function (t) { fig.classList.toggle('w' + t.value, t.checked); if (t.checked) i |= 1 << (t.value - 1); });
    if (now.textContent !== all[i][0]) now.textContent = all[i][0];
    areas.forEach(function (a) { a.classList.toggle('named', all[i][1].indexOf(a.getAttribute('data-r')) > -1); });
  }
  fig.classList.add('live');
  ticks.forEach(function (t) { t.addEventListener('change', go); });
  addEventListener('pageshow', go);
})();
