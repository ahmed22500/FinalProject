(function () {
  var toggle = document.getElementById('nav-toggle');
  var overlay = document.getElementById('nav-overlay');
  var sideNav = document.getElementById('side-nav');
  if (!toggle || !overlay || !sideNav) return;

  var mq = window.matchMedia('(max-width: 1024px)');

  function openNav() {
    sideNav.classList.add('is-open');
    overlay.classList.add('is-visible');
    overlay.setAttribute('aria-hidden', 'false');
    toggle.setAttribute('aria-expanded', 'true');
    document.body.classList.add('nav-open');
  }

  function closeNav() {
    sideNav.classList.remove('is-open');
    overlay.classList.remove('is-visible');
    overlay.setAttribute('aria-hidden', 'true');
    toggle.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('nav-open');
  }

  function onToggleClick() {
    if (sideNav.classList.contains('is-open')) closeNav();
    else openNav();
  }

  toggle.addEventListener('click', onToggleClick);
  overlay.addEventListener('click', closeNav);

  sideNav.querySelectorAll('a').forEach(function (link) {
    link.addEventListener('click', function () {
      if (mq.matches) closeNav();
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeNav();
  });

  function onMqChange() {
    if (!mq.matches) closeNav();
  }
  if (mq.addEventListener) mq.addEventListener('change', onMqChange);
  else if (mq.addListener) mq.addListener(onMqChange);
})();
