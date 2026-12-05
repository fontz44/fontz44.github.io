/* ============================================================
   奥卡姆 Occam · 本地个人智能体
   问 / 行 / 记 / 学
   全部数据仅保存在本机 localStorage，页面不发起任何网络请求
   ============================================================ */

(function () {
  'use strict';

  var STORE_KEY = 'occam.v1';
  var root = document.getElementById('occam');
  if (!root) return;

  function $(id) {
    return document.getElementById(id);
  }

  function defaults() {
    return { tasks: [], notes: [], progress: {}, chat: [] };
  }

  function loadState() {
    var data = defaults();
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      if (!raw) return data;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return data;
      data.tasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
      data.notes = Array.isArray(parsed.notes) ? parsed.notes : [];
      data.progress = parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : {};
      data.chat = Array.isArray(parsed.chat) ? parsed.chat : [];
      return data;
    } catch (err) {
      return data;
    }
  }

  var state = loadState();

  function save() {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (err) {
      /* 本地存储不可用时，操作仍可在当前页面继续 */
    }
  }

  var toastTimer = 0;

  function toast(message) {
    var el = $('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      el.classList.remove('show');
    }, 2200);
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function pad(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function ymd(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  function startOfDay(date) {
    var d = new Date(date.getTime());
    d.setHours(0, 0, 0, 0);
    return d;
  }

  /* ---------- 标签页 ---------- */

  var tabs = Array.prototype.slice.call(root.querySelectorAll('.tab'));

  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      activateTab(tab.getAttribute('data-tab'));
    });
    tab.addEventListener('keydown', function (event) {
      var key = event.key;
      if (key !== 'ArrowRight' && key !== 'ArrowLeft' && key !== 'Home' && key !== 'End') return;
      event.preventDefault();
      var index = tabs.indexOf(tab);
      var next = index;
      if (key === 'ArrowRight') next = (index + 1) % tabs.length;
      if (key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
      if (key === 'Home') next = 0;
      if (key === 'End') next = tabs.length - 1;
      tabs[next].focus();
      activateTab(tabs[next].getAttribute('data-tab'));
    });
  });

  function activateTab(name) {
    tabs.forEach(function (tab) {
      var active = tab.getAttribute('data-tab') === name;
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
      tab.tabIndex = active ? 0 : -1;
    });
    Array.prototype.forEach.call(root.querySelectorAll('.panel'), function (panel) {
      panel.classList.toggle('active', panel.id === 'panel-' + name);
    });
    if (name === 'study') {
      window.setTimeout(function () {
        resizeStarMap();
        startStarMapAnimation();
      }, 0);
    } else {
      stopStarMapAnimation();
    }
  }

  /* ---------- 问 · 咨询意见 ---------- */

  var chatLog = $('chat-log');
  var chatForm = $('chat-form');
  var chatInput = $('chat-input');
  var GREETING = '我是奥卡姆。先给结论，再给理由，最多三条。可以从下方高频问题开始，也可以直接问我。';

  var KB = [
    {
      keys: ['学习', '方法', '效率', '自学', '读书', '背'],
      answer: '先给结论：先搭骨架，再填细节，最后用输出倒逼输入。\n1. 用问题清单划边界，只学能立刻用上的部分。\n2. 每天做一个最小可验证的例子，不要停在看视频。\n3. 每周写一页总结，把不会的地方讲清楚。'
    },
    {
      keys: ['考研', '研究生', '升学', '院校', '导师'],
      answer: '先给结论：以「智能信号处理与无线通信」为主线，倒排三年。\n1. 大一守住高数、C 语言与英语四级 550+，把电赛集训队当作实践入口。\n2. 大二拿下华为 HCIA，尽早进实验室，用真实项目校准方向。\n3. 大三冲电赛国赛与实习，同时锁定目标院校、导师与专业课。'
    },
    {
      keys: ['电赛', '竞赛', '比赛', '国赛', '集训', '备赛'],
      answer: '先给结论：电赛拼的是「模块化能力 + 现场调试纪律」。\n1. 先确定一个主攻方向（控制、信号或电源），把常用电路做成可复用模块。\n2. 每周做一次限时模拟题，按四天三夜的流程压缩演练。\n3. 建立排错清单：先测量、再假设、最后改代码，所有改动留记录。'
    },
    {
      keys: ['编程', '代码', 'python', 'c语言', 'c++', '入门', '计算机', '语法'],
      answer: '先给结论：编程入门最快的路，是写能运行的小项目。\n1. 语法只学够用，遇到问题再查文档，避免把教程看完就停下。\n2. 从二十行以内的小程序开始：计算器、文件整理、串口读数。\n3. 每次报错先读英文原文，再最小化复现，最后把修复写进笔记。'
    }
  ];

  function answer(question) {
    var q = question.toLowerCase();
    var best = null;
    var bestScore = 0;
    KB.forEach(function (item) {
      var score = 0;
      item.keys.forEach(function (key) {
        if (q.indexOf(key) !== -1) score += 1;
      });
      if (score > bestScore) {
        bestScore = score;
        best = item;
      }
    });
    if (best) return best.answer;
    return '先给结论：把问题拆到最小可验证的一步。\n1. 写清目标与约束，只保留真正必要的条件。\n2. 做一次最小实验，用结果替代猜测。\n3. 记录结论与下一次动作，然后继续迭代。';
  }

  function appendMessage(role, text) {
    if (!chatLog) return;
    var div = document.createElement('div');
    div.className = 'msg ' + (role === 'user' ? 'user' : 'agent');
    div.textContent = text;
    chatLog.appendChild(div);
  }

  function renderChat() {
    if (!chatLog) return;
    chatLog.textContent = '';
    appendMessage('agent', GREETING);
    state.chat.forEach(function (message) {
      appendMessage(message.role === 'user' ? 'user' : 'agent', message.text);
    });
    chatLog.scrollTop = chatLog.scrollHeight;
  }

  function ask(question) {
    var text = (question || '').trim();
    if (!text) return;
    state.chat.push({ role: 'user', text: text, time: Date.now() });
    state.chat.push({ role: 'agent', text: answer(text), time: Date.now() });
    if (state.chat.length > 40) state.chat = state.chat.slice(-40);
    save();
    renderChat();
  }

  if (chatForm) {
    chatForm.addEventListener('submit', function (event) {
      event.preventDefault();
      if (!chatInput) return;
      var value = chatInput.value;
      chatInput.value = '';
      ask(value);
      chatInput.focus();
    });
  }

  var quick = $('quick-questions');
  if (quick) {
    quick.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-q]');
      if (!btn) return;
      ask(btn.getAttribute('data-q'));
    });
  }

  /* ---------- 行 · 计划日程 ---------- */

  var weekView = $('week-view');
  var weekLabel = $('week-label');
  var taskForm = $('task-form');
  var taskInput = $('task-input');
  var taskDate = $('task-date');
  var todoList = $('todo-list');
  var weekOffset = 0;
  var DOW = ['一', '二', '三', '四', '五', '六', '日'];

  function mondayOf(date) {
    var d = startOfDay(date);
    var day = d.getDay();
    var diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return d;
  }

  function renderWeek() {
    if (!weekView) return;
    var base = startOfDay(new Date());
    base.setDate(base.getDate() + weekOffset * 7);
    var monday = mondayOf(base);
    var sunday = new Date(monday.getTime());
    sunday.setDate(monday.getDate() + 6);
    if (weekLabel) {
      weekLabel.textContent = (monday.getMonth() + 1) + '月' + monday.getDate() + '日 — ' + (sunday.getMonth() + 1) + '月' + sunday.getDate() + '日';
    }
    weekView.textContent = '';
    var today = ymd(new Date());

    for (var i = 0; i < 7; i++) {
      var d = new Date(monday.getTime());
      d.setDate(monday.getDate() + i);
      var key = ymd(d);
      var cell = document.createElement('div');
      cell.className = 'day' + (key === today ? ' today' : '');
      cell.setAttribute('role', 'button');
      cell.setAttribute('tabindex', '0');
      cell.setAttribute('data-date', key);
      cell.setAttribute('aria-label', (d.getMonth() + 1) + '月' + d.getDate() + '日，点击预填任务日期');

      var dow = document.createElement('span');
      dow.className = 'dow';
      dow.textContent = '周' + DOW[i];
      var num = document.createElement('div');
      num.className = 'num';
      num.textContent = d.getDate();
      cell.appendChild(dow);
      cell.appendChild(num);

      state.tasks.filter(function (task) {
        return task.date === key;
      }).forEach(function (task) {
        var mini = document.createElement('div');
        mini.className = 'mini' + (task.done ? ' done' : '');
        mini.textContent = task.text;
        cell.appendChild(mini);
      });

      weekView.appendChild(cell);
    }
  }

  function pickDate(value) {
    if (taskDate) taskDate.value = value;
    if (taskInput) taskInput.focus();
  }

  if (weekView) {
    weekView.addEventListener('click', function (event) {
      var cell = event.target.closest('.day');
      if (cell) pickDate(cell.getAttribute('data-date'));
    });
    weekView.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      var cell = event.target.closest('.day');
      if (!cell) return;
      event.preventDefault();
      pickDate(cell.getAttribute('data-date'));
    });
  }

  var prevWeekBtn = $('week-prev');
  var nextWeekBtn = $('week-next');
  if (prevWeekBtn) {
    prevWeekBtn.addEventListener('click', function () {
      weekOffset -= 1;
      renderWeek();
    });
  }
  if (nextWeekBtn) {
    nextWeekBtn.addEventListener('click', function () {
      weekOffset += 1;
      renderWeek();
    });
  }

  function renderTasks() {
    if (!todoList) return;
    todoList.textContent = '';
    if (!state.tasks.length) {
      var empty = document.createElement('li');
      empty.className = 'todo-empty';
      empty.textContent = '还没有任务。添加一条，或一键导入四年里程碑。';
      todoList.appendChild(empty);
      return;
    }

    var sorted = state.tasks.slice().sort(function (a, b) {
      if (!!a.done !== !!b.done) return a.done ? 1 : -1;
      var ad = a.date || '9999-99-99';
      var bd = b.date || '9999-99-99';
      return ad < bd ? -1 : ad > bd ? 1 : 0;
    });

    sorted.forEach(function (task) {
      var li = document.createElement('li');
      li.className = 'todo' + (task.done ? ' done' : '');
      li.setAttribute('data-id', task.id);

      var checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = !!task.done;
      checkbox.setAttribute('aria-label', '完成：' + task.text);

      var txt = document.createElement('span');
      txt.className = 'txt';
      txt.textContent = task.text;

      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'del';
      del.textContent = '×';
      del.setAttribute('aria-label', '删除：' + task.text);

      li.appendChild(checkbox);
      li.appendChild(txt);

      if (task.date) {
        var due = document.createElement('span');
        due.className = 'due';
        due.textContent = task.date.slice(5).replace('-', '.');
        li.appendChild(due);
      }

      li.appendChild(del);
      todoList.appendChild(li);
    });
  }

  if (taskForm) {
    taskForm.addEventListener('submit', function (event) {
      event.preventDefault();
      if (!taskInput) return;
      var text = taskInput.value.trim();
      if (!text) return;
      state.tasks.push({
        id: uid(),
        text: text,
        done: false,
        date: taskDate ? taskDate.value : ''
      });
      taskInput.value = '';
      if (taskDate) taskDate.value = '';
      save();
      renderTasks();
      renderWeek();
      toast('任务已添加');
    });
  }

  if (todoList) {
    todoList.addEventListener('change', function (event) {
      if (event.target.type !== 'checkbox') return;
      var li = event.target.closest('.todo');
      if (!li) return;
      var task = state.tasks.find(function (item) {
        return item.id === li.getAttribute('data-id');
      });
      if (!task) return;
      task.done = event.target.checked;
      save();
      renderTasks();
      renderWeek();
    });

    todoList.addEventListener('click', function (event) {
      var del = event.target.closest('.del');
      if (!del) return;
      var li = del.closest('.todo');
      if (!li) return;
      var id = li.getAttribute('data-id');
      state.tasks = state.tasks.filter(function (task) {
        return task.id !== id;
      });
      save();
      renderTasks();
      renderWeek();
    });
  }

  var MILESTONES = [
    { text: '英语四级 550+（大一）', date: '2026-12-20' },
    { text: '华为 HCIA（大二）', date: '2027-06-20' },
    { text: '电赛国赛（大三）', date: '2028-08-20' },
    { text: '考研：智能信号处理与无线通信（大四）', date: '2029-12-20' }
  ];

  var importBtn = $('import-milestones');
  if (importBtn) {
    importBtn.addEventListener('click', function () {
      var added = 0;
      MILESTONES.forEach(function (milestone) {
        var exists = state.tasks.some(function (task) {
          return task.text === milestone.text;
        });
        if (exists) return;
        state.tasks.push({
          id: uid(),
          text: milestone.text,
          done: false,
          date: milestone.date
        });
        added += 1;
      });
      save();
      renderTasks();
      renderWeek();
      toast(added ? '已导入 ' + added + ' 个里程碑' : '里程碑已存在');
    });
  }

  /* ---------- 记 · 心得笔记 ---------- */

  var noteForm = $('note-form');
  var noteInput = $('note-input');
  var tagPicker = $('tag-picker');
  var noteList = $('note-list');
  var selectedTags = [];

  if (tagPicker) {
    tagPicker.addEventListener('click', function (event) {
      var chip = event.target.closest('[data-tag]');
      if (!chip) return;
      var tag = chip.getAttribute('data-tag');
      var index = selectedTags.indexOf(tag);
      if (index === -1) selectedTags.push(tag);
      else selectedTags.splice(index, 1);
      chip.setAttribute('aria-pressed', index === -1 ? 'true' : 'false');
    });
  }

  function formatTime(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function renderNotes() {
    if (!noteList) return;
    noteList.textContent = '';
    if (!state.notes.length) {
      var empty = document.createElement('li');
      empty.className = 'todo-empty';
      empty.textContent = '还没有笔记。写下第一条心得吧。';
      noteList.appendChild(empty);
      return;
    }

    state.notes.slice().sort(function (a, b) {
      return b.time - a.time;
    }).forEach(function (note) {
      var li = document.createElement('li');
      li.className = 'note';
      li.setAttribute('data-id', note.id);

      var meta = document.createElement('div');
      meta.className = 'meta';
      var time = document.createElement('span');
      time.textContent = formatTime(note.time);
      meta.appendChild(time);

      (note.tags || []).forEach(function (tag) {
        var tagEl = document.createElement('span');
        tagEl.className = 'tag';
        tagEl.textContent = tag;
        meta.appendChild(tagEl);
      });

      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'del';
      del.textContent = '删除';
      del.setAttribute('aria-label', '删除这条笔记');
      meta.appendChild(del);

      var text = document.createElement('p');
      text.textContent = note.text;

      li.appendChild(meta);
      li.appendChild(text);
      noteList.appendChild(li);
    });
  }

  if (noteForm) {
    noteForm.addEventListener('submit', function (event) {
      event.preventDefault();
      if (!noteInput) return;
      var text = noteInput.value.trim();
      if (!text) return;
      state.notes.push({
        id: uid(),
        text: text,
        tags: selectedTags.slice(),
        time: Date.now()
      });
      noteInput.value = '';
      selectedTags = [];
      if (tagPicker) {
        Array.prototype.forEach.call(tagPicker.querySelectorAll('[data-tag]'), function (chip) {
          chip.setAttribute('aria-pressed', 'false');
        });
      }
      save();
      renderNotes();
      toast('笔记已保存');
    });
  }

  if (noteList) {
    noteList.addEventListener('click', function (event) {
      var del = event.target.closest('.del');
      if (!del) return;
      var li = del.closest('.note');
      if (!li) return;
      var id = li.getAttribute('data-id');
      state.notes = state.notes.filter(function (note) {
        return note.id !== id;
      });
      save();
      renderNotes();
    });
  }

  /* ---------- 学 · 多维学习 ---------- */

  var NODES = [
    { id: 'comm', name: '通信工程', group: '主线', x: 0.50, y: 0.50, r: 24, desc: '无线通信与信号处理的主轴，面向 5G/6G。' },
    { id: 'wireless', name: '无线通信', group: '主线', x: 0.26, y: 0.29, r: 15, desc: '空口技术、链路预算与 5G/6G 系统。' },
    { id: 'signal', name: '信号处理', group: '主线', x: 0.74, y: 0.29, r: 15, desc: '从傅里叶到自适应滤波，把信号变成可读的信息。' },
    { id: 'future', name: '5G/6G', group: '主线', x: 0.14, y: 0.50, r: 14, desc: '面向未来的无线系统与网络架构。' },
    { id: 'ai', name: '人工智能', group: '支线 · AI', x: 0.86, y: 0.50, r: 16, desc: '第二技能：用模型理解信号与数据。' },
    { id: 'aisp', name: '智能信号处理', group: '支线 · AI', x: 0.72, y: 0.74, r: 14, desc: 'AI 与通信的交叉地带。' },
    { id: 'math', name: '数学基础', group: '支线 · 基础', x: 0.50, y: 0.82, r: 14, desc: '高数、线代与几何，是重训直觉的工具。' },
    { id: 'read', name: '阅读', group: '支线 · 人文', x: 0.28, y: 0.74, r: 14, desc: '左手科技，右手人文。' },
    { id: 'write', name: '写作', group: '支线 · 人文', x: 0.12, y: 0.84, r: 13, desc: '把压缩过的思想，重新展开成句子。' },
    { id: 'philo', name: '哲学', group: '支线 · 人文', x: 0.38, y: 0.92, r: 13, desc: '追问语言与世界的边界。' }
  ];

  var EDGES = [
    ['comm', 'wireless'],
    ['comm', 'signal'],
    ['comm', 'future'],
    ['comm', 'ai'],
    ['comm', 'math'],
    ['ai', 'aisp'],
    ['ai', 'math'],
    ['comm', 'read'],
    ['read', 'write'],
    ['read', 'philo']
  ];

  var DEFAULT_PROGRESS = {
    comm: 40, wireless: 25, signal: 30, future: 12, ai: 30,
    aisp: 18, math: 45, read: 60, write: 30, philo: 25
  };

  NODES.forEach(function (node) {
    if (typeof state.progress[node.id] !== 'number') {
      state.progress[node.id] = DEFAULT_PROGRESS[node.id];
    }
  });

  var map = $('star-map');
  var mapCtx = map ? map.getContext('2d') : null;
  var mapW = 0;
  var mapH = 0;
  var mapDpr = 1;
  var hitAreas = [];
  var selectedId = 'comm';
  var hoverId = null;
  var mapTime = 0;
  var mapRaf = 0;
  var mapLastDraw = 0;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var GROUP_COLORS = {
    '主线': '#06b6d4',
    '支线 · AI': '#7c3aed',
    '支线 · 人文': '#ec4899',
    '支线 · 基础': '#f59e0b'
  };
  var STAR_COLORS = ['#06b6d4', '#2563eb', '#7c3aed', '#ec4899', '#f59e0b'];
  var STARS = [];

  function rgba(hex, alpha) {
    var value = hex.replace('#', '');
    var r = parseInt(value.substring(0, 2), 16);
    var g = parseInt(value.substring(2, 4), 16);
    var b = parseInt(value.substring(4, 6), 16);
    return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
  }

  (function seedStars() {
    for (var i = 0; i < 26; i++) {
      var fx = Math.abs(Math.sin((i + 1) * 12.9898) * 43758.5453) % 1;
      var fy = Math.abs(Math.sin((i + 1) * 78.233) * 12345.6789) % 1;
      STARS.push({
        x: fx,
        y: fy,
        phase: (i % 7) * 0.9,
        color: STAR_COLORS[i % STAR_COLORS.length]
      });
    }
  })();

  function statusOf(value) {
    if (value < 20) return '探索中';
    if (value < 50) return '进行中';
    if (value < 80) return '深耕中';
    return '已掌握';
  }

  function nodePos(node) {
    var index = NODES.indexOf(node);
    var driftX = reduceMotion ? 0 : Math.sin(mapTime * 0.55 + index * 1.7) * 2.6;
    var driftY = reduceMotion ? 0 : Math.cos(mapTime * 0.45 + index * 1.3) * 2.1;
    return {
      x: 34 + node.x * (mapW - 68) + driftX,
      y: 22 + node.y * (mapH - 44) + driftY
    };
  }

  function drawStarMap(now) {
    if (!map || !mapCtx || !mapW || !mapH) return;
    mapTime = reduceMotion ? 0 : (now || 0) / 1000;
    var time = mapTime;
    var ctx = mapCtx;
    var isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    ctx.clearRect(0, 0, mapW, mapH);

    var cx = mapW / 2;
    var cy = mapH / 2;
    var maxR = Math.min(mapW, mapH) * 0.46;

    STARS.forEach(function (star) {
      var alpha = reduceMotion ? 0.07 : 0.04 + 0.1 * (0.5 + 0.5 * Math.sin(time * 0.8 + star.phase));
      ctx.fillStyle = rgba(star.color, alpha.toFixed(3));
      ctx.beginPath();
      ctx.arc(star.x * mapW, star.y * mapH, 1.1, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.save();
    ctx.lineWidth = 1;
    for (var k = 1; k <= 6; k++) {
      var breathing = reduceMotion ? 0 : Math.sin(time * 0.6 + k * 0.8) * 0.012;
      var rr = maxR * Math.tanh(k * 0.36 + breathing);
      ctx.strokeStyle = rgba(STAR_COLORS[(k - 1) % STAR_COLORS.length], 0.16);
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.stroke();
    }
    var drift = reduceMotion ? 0 : time * 0.02;
    for (var a = 0; a < 12; a++) {
      var ang = (a / 12) * Math.PI * 2 + drift;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * maxR * 0.08, cy + Math.sin(ang) * maxR * 0.08);
      ctx.lineTo(cx + Math.cos(ang) * maxR, cy + Math.sin(ang) * maxR);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    EDGES.forEach(function (edge) {
      var from = NODES.find(function (node) { return node.id === edge[0]; });
      var to = NODES.find(function (node) { return node.id === edge[1]; });
      if (!from || !to) return;
      var p1 = nodePos(from);
      var p2 = nodePos(to);
      var mx = (p1.x + p2.x) / 2;
      var my = (p1.y + p2.y) / 2;
      var dx = p2.x - p1.x;
      var dy = p2.y - p1.y;
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      var active = edge.indexOf(selectedId) !== -1;
      var bend = active ? 14 : 7;
      var controlX = mx - (dy / len) * bend;
      var controlY = my + (dx / len) * bend;
      var edgeColor = GROUP_COLORS[from.group] || '#06b6d4';

      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.quadraticCurveTo(controlX, controlY, p2.x, p2.y);
      ctx.setLineDash(active ? [5, 7] : [2, 10]);
      ctx.lineDashOffset = reduceMotion ? 0 : -time * (active ? 18 : 8);
      ctx.strokeStyle = rgba(edgeColor, active ? 0.72 : 0.24);
      ctx.lineWidth = active ? 1.4 : 1;
      ctx.stroke();
    });
    ctx.restore();

    hitAreas = [];
    NODES.forEach(function (node) {
      var p = nodePos(node);
      var selected = node.id === selectedId;
      var hovered = node.id === hoverId;
      var radius = node.r * (mapW < 420 ? 0.8 : 1);
      var nodeColor = GROUP_COLORS[node.group] || '#06b6d4';

      if (selected && !reduceMotion) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius + 5 + Math.sin(time * 2.2) * 2, 0, Math.PI * 2);
        ctx.strokeStyle = rgba(nodeColor, 0.45);
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else if (hovered) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius + 4, 0, Math.PI * 2);
        ctx.strokeStyle = rgba(nodeColor, 0.42);
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = selected ? rgba(nodeColor, 0.18) : (isDark ? 'rgba(9, 15, 34, 0.84)' : 'rgba(255, 255, 255, 0.78)');
      ctx.fill();
      ctx.strokeStyle = selected ? nodeColor : rgba(nodeColor, 0.55);
      ctx.lineWidth = selected ? 1.8 : 1.1;
      ctx.stroke();

      if (node.id === 'comm') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
        ctx.fillStyle = nodeColor;
        ctx.fill();
      }

      if (selected && !reduceMotion) {
        var orbit = time * 1.4;
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(orbit) * (radius + 8), p.y + Math.sin(orbit) * (radius + 8), 1.8, 0, Math.PI * 2);
        ctx.fillStyle = rgba(nodeColor, 0.95);
        ctx.fill();
      }

      ctx.font = (mapW < 420 ? '11px' : '12px') + ' "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = selected ? (isDark ? '#F2FAFF' : '#07111F') : (isDark ? 'rgba(234, 246, 255, 0.72)' : 'rgba(7, 17, 31, 0.64)');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(node.name, p.x, p.y + radius + 6);

      hitAreas.push({ id: node.id, x: p.x, y: p.y, r: radius + 10 });
    });
  }

  function resizeStarMap() {
    if (!map || !mapCtx) return;
    var rect = map.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    mapW = rect.width;
    mapH = rect.height;
    mapDpr = Math.min(window.devicePixelRatio || 1, 2);
    map.width = Math.round(mapW * mapDpr);
    map.height = Math.round(mapH * mapDpr);
    mapCtx.setTransform(mapDpr, 0, 0, mapDpr, 0, 0);
    drawStarMap(performance.now());
  }

  function mapLoop(now) {
    mapRaf = window.requestAnimationFrame(mapLoop);
    if (document.hidden) return;
    if (now - mapLastDraw < 33) return;
    mapLastDraw = now;
    drawStarMap(now);
  }

  function startStarMapAnimation() {
    if (!map || reduceMotion) {
      drawStarMap(performance.now());
      return;
    }
    if (mapRaf) return;
    mapLastDraw = 0;
    mapRaf = window.requestAnimationFrame(mapLoop);
  }

  function stopStarMapAnimation() {
    if (mapRaf) {
      window.cancelAnimationFrame(mapRaf);
      mapRaf = 0;
    }
  }

  function hitNode(x, y) {
    for (var i = hitAreas.length - 1; i >= 0; i--) {
      var area = hitAreas[i];
      var dx = x - area.x;
      var dy = y - area.y;
      if (dx * dx + dy * dy <= area.r * area.r) return area.id;
    }
    return null;
  }

  function selectNode(id) {
    var node = NODES.find(function (item) { return item.id === id; });
    if (!node) return;
    selectedId = id;
    var value = Math.round(state.progress[id] || 0);
    var statusEl = $('node-status');
    var nameEl = $('node-name');
    var descEl = $('node-desc');
    var percentEl = $('node-percent');
    var barEl = $('node-bar');
    var rangeEl = $('node-range');
    if (statusEl) statusEl.textContent = node.group + ' · ' + statusOf(value);
    if (nameEl) nameEl.textContent = node.name;
    if (descEl) descEl.textContent = node.desc;
    if (percentEl) percentEl.textContent = value + '%';
    if (barEl) barEl.style.width = value + '%';
    if (rangeEl) {
      rangeEl.value = value;
      rangeEl.setAttribute('aria-label', '调整「' + node.name + '」的学习进度');
    }
    drawStarMap(performance.now());
  }

  if (map) {
    map.addEventListener('click', function (event) {
      var rect = map.getBoundingClientRect();
      var id = hitNode(event.clientX - rect.left, event.clientY - rect.top);
      if (id) selectNode(id);
    });

    map.addEventListener('pointermove', function (event) {
      var rect = map.getBoundingClientRect();
      var id = hitNode(event.clientX - rect.left, event.clientY - rect.top);
      if (id !== hoverId) {
        hoverId = id;
        map.style.cursor = id ? 'pointer' : 'default';
        drawStarMap(performance.now());
      }
    });

    map.addEventListener('pointerleave', function () {
      hoverId = null;
      map.style.cursor = 'default';
      drawStarMap(performance.now());
    });

    map.addEventListener('keydown', function (event) {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      var index = NODES.findIndex(function (node) { return node.id === selectedId; });
      var next = event.key === 'ArrowRight'
        ? (index + 1) % NODES.length
        : (index - 1 + NODES.length) % NODES.length;
      selectNode(NODES[next].id);
    });

    if (window.ResizeObserver) {
      new ResizeObserver(resizeStarMap).observe(map);
    } else {
      window.addEventListener('resize', resizeStarMap);
    }
  }

  var range = $('node-range');
  if (range) {
    range.addEventListener('input', function () {
      var value = Number(range.value);
      state.progress[selectedId] = value;
      var node = NODES.find(function (item) { return item.id === selectedId; });
      var statusEl = $('node-status');
      var percentEl = $('node-percent');
      var barEl = $('node-bar');
      if (statusEl && node) statusEl.textContent = node.group + ' · ' + statusOf(value);
      if (percentEl) percentEl.textContent = value + '%';
      if (barEl) barEl.style.width = value + '%';
      drawStarMap(performance.now());
      save();
    });
  }

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) mapLastDraw = 0;
  });

  document.documentElement.addEventListener('themechange', function () {
    drawStarMap(performance.now());
  });
  /* ---------- 导出 JSON 备份 ---------- */

  var exportBtn = $('export-data');
  if (exportBtn) {
    exportBtn.addEventListener('click', function () {
      var payload = {
        app: 'Occam',
        version: 1,
        exportedAt: new Date().toISOString(),
        data: state
      };
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = 'occam-backup-' + ymd(new Date()) + '.json';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1500);
      toast('已导出 JSON 备份');
    });
  }

  /* ---------- 初始化 ---------- */

  renderChat();
  renderTasks();
  renderWeek();
  renderNotes();
  resizeStarMap();
  selectNode('comm');

  var initialTab = (window.location.hash || '').replace(/^#/, '');
  if (initialTab && ['ask', 'plan', 'note', 'study'].indexOf(initialTab) !== -1) {
    activateTab(initialTab);
  }
})();