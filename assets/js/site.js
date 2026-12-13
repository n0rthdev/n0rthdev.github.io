// Small script of the site frame: the color mode switch (light / auto / dark). It uses the same
// key and attribute as the CV pages (localStorage "theme", data-bs-theme on <html>), so a choice
// made on one side holds on the other. The first paint is handled by an inline script in head.html.
(function () {
  'use strict';
  var root = document.documentElement;
  var media = window.matchMedia('(prefers-color-scheme: dark)');

  function stored() {
    try { return localStorage.getItem('theme') || 'auto'; } catch (e) { return 'auto'; }
  }

  function apply(value) {
    var dark = value === 'dark' || (value === 'auto' && media.matches);
    root.setAttribute('data-bs-theme', dark ? 'dark' : 'light');
    if (value === 'auto') root.setAttribute('data-theme-auto', 'true');
    else root.removeAttribute('data-theme-auto');
    document.querySelectorAll('[data-theme-switch] button').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-theme-value') === value ? 'true' : 'false');
    });
  }

  function init() {
    apply(stored());
    document.querySelectorAll('[data-theme-switch] button').forEach(function (b) {
      b.addEventListener('click', function () {
        var value = b.getAttribute('data-theme-value');
        try { localStorage.setItem('theme', value); } catch (e) {}
        apply(value);
      });
    });
    media.addEventListener('change', function () { if (stored() === 'auto') apply('auto'); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
