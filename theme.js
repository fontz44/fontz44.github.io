/* ============================================================
   主题切换 · 全息纸白 / 深空
   默认浅色；选择会保存在本机 localStorage
   ============================================================ */

(function () {
  'use strict';

  var KEY = 'site-theme';
  var NAME_PREFIX = 'site-theme:';

  function readStoredTheme() {
    var saved = null;
    try {
      saved = window.localStorage.getItem(KEY);
    } catch (err) {
      saved = null;
    }
    if (!saved && typeof window.name === 'string' && window.name.indexOf(NAME_PREFIX) === 0) {
      saved = window.name.slice(NAME_PREFIX.length);
    }
    return saved === 'dark' || saved === 'light' ? saved : null;
  }

  var stored = readStoredTheme() || 'light';

  if (stored === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
  }

  function currentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  function syncButton(button) {
    var dark = currentTheme() === 'dark';
    button.textContent = dark ? '纸白' : '深空';
    button.setAttribute('aria-pressed', dark ? 'true' : 'false');
    button.setAttribute('title', dark ? '切换到全息纸白主题' : '切换到深空主题');
  }

  function setTheme(theme) {
    if (theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    try {
      window.localStorage.setItem(KEY, theme);
    } catch (err) {
      /* 本地存储不可用时继续使用 window.name */
    }
    try {
      window.name = NAME_PREFIX + theme;
    } catch (err) {
      /* 忽略 */
    }
    document.documentElement.dispatchEvent(new CustomEvent('themechange', {
      detail: { theme: theme }
    }));
  }

  function ensureStoredTheme() {
    var saved = readStoredTheme();
    if (saved === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else if (saved === 'light') {
      document.documentElement.removeAttribute('data-theme');
    }
  }

  function addToggle() {
    ensureStoredTheme();
    var navWrap = document.querySelector('.nav-wrap');
    if (!navWrap) return;

    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'theme-toggle';
    button.setAttribute('aria-label', '切换配色主题');
    syncButton(button);

    button.addEventListener('click', function () {
      setTheme(currentTheme() === 'dark' ? 'light' : 'dark');
      syncButton(button);
    });

    var nav = navWrap.querySelector('.nav');
    if (nav && nav.nextSibling) {
      navWrap.insertBefore(button, nav.nextSibling);
    } else {
      navWrap.appendChild(button);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', addToggle);
  } else {
    addToggle();
  }
})();