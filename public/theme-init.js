(function () {
  try {
    var pref = localStorage.getItem('motolucro_theme') || 'auto';
    var isDark =
      pref === 'dark' ||
      (pref !== 'light' &&
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);
    var root = document.documentElement;
    root.classList.toggle('dark', isDark);
    root.style.colorScheme = isDark ? 'dark' : 'light';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isDark ? '#0E0F11' : '#F3F5F7');
  } catch (e) {
    // fallback silencioso
  }
})();
