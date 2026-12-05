/* ============================================================
   共享动态层 · 克制科幻
   滚动渐显 / 双曲视差 / 卡片微倾 / 点击涟漪 / 页面转场
   尊重 prefers-reduced-motion；不引入任何外部库或网络请求
   ============================================================ */

(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) return;

  document.documentElement.classList.add('has-motion');

  /* ---------- 顶部滚动进度：一条青绿色的测地线 ---------- */

  var progress = document.createElement('div');
  progress.className = 'scroll-progress';
  progress.setAttribute('aria-hidden', 'true');
  var progressFill = document.createElement('i');
  progress.appendChild(progressFill);
  document.body.insertBefore(progress, document.body.firstChild);

  var progressFrame = 0;

  function updateProgress() {
    progressFrame = 0;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var value = max > 0 ? window.scrollY / max : 0;
    value = Math.max(0, Math.min(1, value));
    progressFill.style.transform = 'scaleX(' + value.toFixed(4) + ')';
  }

  function scheduleProgress() {
    if (progressFrame) return;
    progressFrame = window.requestAnimationFrame(updateProgress);
  }

  window.addEventListener('scroll', scheduleProgress, { passive: true });
  window.addEventListener('resize', scheduleProgress);
  updateProgress();

  /* ---------- 首页标题：逐字浮入 ---------- */

  var heroTitle = document.querySelector('.hero h1');
  if (heroTitle) {
    var titleText = heroTitle.textContent.trim();
    heroTitle.textContent = '';
    heroTitle.setAttribute('aria-label', titleText);
    Array.prototype.forEach.call(titleText, function (character, index) {
      var span = document.createElement('span');
      span.className = 'char';
      span.setAttribute('aria-hidden', 'true');
      span.style.setProperty('--i', index);
      span.textContent = character === ' ' ? '\u00A0' : character;
      heroTitle.appendChild(span);
    });
  }

  /* ---------- 滚动渐显 ---------- */

  var groups = [
    ['main .section .eyebrow, main .section .section-title, main .section .lead, main .stars-section .eyebrow, main .stars-section .section-title, main .stars-section .lead', 30],
    ['.card-grid .card', 90],
    ['.ability-grid .ability', 80],
    ['.about-grid > *', 100],
    ['.timeline-item', 90],
    ['.direction', 80],
    ['.route-step', 80],
    ['.ideal', 0],
    ['.purpose', 0],
    ['.occam', 0],
    ['.contact-card', 0],
    ['.star-row .star', 25]
  ];

  var revealItems = [];

  groups.forEach(function (group) {
    var selector = group[0];
    var step = group[1];
    Array.prototype.forEach.call(document.querySelectorAll(selector), function (element, index) {
      element.classList.add('reveal');
      element.style.setProperty('--reveal-delay', Math.min(index * step, 360) + 'ms');
      revealItems.push(element);
    });
  });

  var timelines = Array.prototype.slice.call(document.querySelectorAll('.timeline'));

  if ('IntersectionObserver' in window) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

    revealItems.forEach(function (element) {
      observer.observe(element);
    });

    var timelineObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        timelineObserver.unobserve(entry.target);
      });
    }, { threshold: 0.08 });

    timelines.forEach(function (timeline) {
      timelineObserver.observe(timeline);
    });
  } else {
    revealItems.forEach(function (element) {
      element.classList.add('is-visible');
    });
    timelines.forEach(function (timeline) {
      timeline.classList.add('is-visible');
    });
  }

  /* ---------- 卡片：指针跟随的微倾斜与青绿薄光 ---------- */

  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  if (finePointer) {
    Array.prototype.forEach.call(document.querySelectorAll('.card'), function (card) {
      card.addEventListener('pointermove', function (event) {
        var rect = card.getBoundingClientRect();
        var px = (event.clientX - rect.left) / rect.width;
        var py = (event.clientY - rect.top) / rect.height;
        px = Math.max(0, Math.min(1, px));
        py = Math.max(0, Math.min(1, py));
        card.style.setProperty('--ry', ((px - 0.5) * 6).toFixed(2) + 'deg');
        card.style.setProperty('--rx', ((0.5 - py) * 5).toFixed(2) + 'deg');
        card.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
        card.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      }, { passive: true });

      card.addEventListener('pointerleave', function () {
        card.style.setProperty('--ry', '0deg');
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--mx', '50%');
        card.style.setProperty('--my', '50%');
      });
    });
  }

  /* ---------- 首页头像：轻微视差 ---------- */

  var hero = document.querySelector('.hero');

  if (hero && finePointer) {
    hero.addEventListener('pointermove', function (event) {
      var rect = hero.getBoundingClientRect();
      var x = ((event.clientX - rect.left) / rect.width - 0.5) * 12;
      var y = ((event.clientY - rect.top) / rect.height - 0.5) * 10;
      hero.style.setProperty('--parallax-x', x.toFixed(1) + 'px');
      hero.style.setProperty('--parallax-y', y.toFixed(1) + 'px');
    }, { passive: true });

    hero.addEventListener('pointerleave', function () {
      hero.style.setProperty('--parallax-x', '0px');
      hero.style.setProperty('--parallax-y', '0px');
    });
  }

  /* ---------- 点击涟漪 ---------- */

  document.addEventListener('pointerdown', function (event) {
    if (event.button !== 0) return;
    var tag = event.target && event.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    var ripple = document.createElement('span');
    ripple.className = 'tap-ripple';
    ripple.style.left = event.clientX + 'px';
    ripple.style.top = event.clientY + 'px';
    document.body.appendChild(ripple);
    window.setTimeout(function () {
      if (ripple.parentNode) ripple.parentNode.removeChild(ripple);
    }, 700);
  }, { passive: true });

  /* ---------- 站内页面转场 ---------- */

  var leaving = false;

  document.addEventListener('click', function (event) {
    if (leaving || event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var link = event.target && event.target.closest ? event.target.closest('a[href]') : null;
    if (!link) return;
    if (link.target && link.target !== '_self') return;
    if (link.hasAttribute('download')) return;

    var href = link.getAttribute('href');
    if (!href || href.charAt(0) === '#' || href.indexOf('mailto:') === 0 || href.indexOf('tel:') === 0) return;
    if (href.indexOf('http://') === 0 || href.indexOf('https://') === 0) return;

    var url;
    try {
      url = new URL(link.href, window.location.href);
    } catch (err) {
      return;
    }

    if (!/\.html$/i.test(url.pathname)) return;
    if (url.pathname === window.location.pathname) return;

    event.preventDefault();
    leaving = true;
    document.body.classList.add('is-leaving');
    window.setTimeout(function () {
      window.location.href = url.href;
    }, 170);
  });

  window.addEventListener('pageshow', function () {
    leaving = false;
    document.body.classList.remove('is-leaving');
  });
})();