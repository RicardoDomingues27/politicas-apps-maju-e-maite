(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var native = window.AndroidApp && window.AndroidApp.isApp && window.AndroidApp.isApp();
  var THEMES = window.THEMES || [];

  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function img(theme, name) { return 'img/cartas/' + theme.pasta + '/' + name + '.webp'; }

  /* ---------- compra única ---------- */
  /* versão web de testes: tudo liberado (use ?lock=1 para ver o bloqueio e a área dos pais) */
  var premium = native ? !!window.AndroidApp.isPremium() : (location.search.indexOf('lock=1') < 0);
  window.__premium = function (b) { premium = !!b; if (b) { $('gateMsg').textContent = ''; closeGate(); renderThemes(); } };
  window.__gateMsg = function (t) { $('gateMsg').textContent = t; $('setMsg').textContent = t; };

  /* ---------- som sintetizado ---------- */
  var actx = null, soundOn = lsGet('som', '1') === '1';
  function tone(f, t0, d, type, vol) {
    if (!soundOn) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'sine'; o.frequency.value = f;
      var t = actx.currentTime + t0;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + d + 0.05);
    } catch (e) {}
  }
  var snd = {
    flip: function () { tone(520, 0, .09, 'triangle', .2); },
    ok: function () { tone(660, 0, .14, 'sine'); tone(880, .1, .2, 'sine'); },
    no: function () { tone(220, 0, .18, 'triangle', .18); },
    tap: function () { tone(600, 0, .08, 'triangle', .2); },
    place: function () { tone(480, 0, .1, 'square', .1); },
    win: function () { [523, 659, 784, 1047, 784, 1047].forEach(function (f, i) { tone(f, i * .13, .25, 'triangle', .28); }); },
    draw: function () { tone(392, 0, .2, 'triangle'); tone(330, .2, .3, 'triangle'); },
    buzz: function () { tone(180, 0, .22, 'sawtooth', .22); tone(130, .2, .32, 'sawtooth', .22); },
    cheer: function () { [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, i * .07, .22, 'triangle', .25); }); }
  };
  /* música de fundo (arquivo próprio, em laço); começa no primeiro toque */
  var music = null, musicStarted = false;
  function musicOn() {
    if (!soundOn) return;
    try { music = music || new Audio('audio/musica.mp3'); music.loop = true; music.volume = 0.3; var p = music.play(); if (p && p.catch) p.catch(function () {}); musicStarted = true; } catch (e) {}
  }
  function musicOff() { try { if (music) music.pause(); } catch (e) {} }
  document.addEventListener('pointerdown', function () { if (!musicStarted) musicOn(); }, { once: false });
  document.addEventListener('visibilitychange', function () { if (document.hidden) musicOff(); else if (musicStarted) musicOn(); });
  window.__androidPause = function () { musicOff(); hush(); if (window.__help) window.__help.stop(); };
  window.__music = function (low) { if (music) music.volume = low ? 0.08 : 0.3; };
  function paintSound() { $('bSnd').classList.toggle('off', !soundOn); }
  $('bSnd').addEventListener('click', function () { soundOn = !soundOn; lsSet('som', soundOn ? '1' : '0'); paintSound(); if (soundOn) { musicOn(); snd.tap(); } else musicOff(); });
  paintSound();

  /* ---------- navegação ---------- */
  var SCREENS = ['splash', 'menu', 'themes', 'levels', 'game', 'vmode', 'vsets', 'velha', 'quiz'];
  var stack = ['menu'], current = 'splash';
  function show(id) { if (window.__help) window.__help.rest(); SCREENS.forEach(function (s) { $(s).hidden = s !== id; }); current = id; }
  function go(id) { stack.push(id); show(id); }
  function back() {
    if (!$('gate').hidden) { closeGate(); return true; }
    if (!$('win').hidden) $('win').hidden = true;
    if (current === 'menu' || current === 'splash') return false;
    stack.pop(); var to = stack[stack.length - 1] || 'menu';
    if (to === 'game' || to === 'velha' || to === 'quiz') to = stack[stack.length - 2] || 'menu';
    show(to); if (to === 'menu') stack = ['menu'];
    return true;
  }
  document.querySelectorAll('[data-back]').forEach(function (b) { b.addEventListener('click', function () { snd.tap(); back(); }); });
  window.__androidBack = function () { return back(); };
  setTimeout(function () { if (current === 'splash') show('menu'); }, 2600);

  /* ---------- menu ---------- */
  var openFor = 'mem';
  $('goMem').addEventListener('click', function () { snd.tap(); openFor = 'mem'; renderThemes(); go('themes'); });
  $('goVelha').addEventListener('click', function () { snd.tap(); go('vmode'); });
  $('goSombra').addEventListener('click', function () { snd.tap(); if (!premium) { openGate(); return; } startQuiz('sombra'); go('quiz'); });
  $('goContar').addEventListener('click', function () { snd.tap(); if (!premium) { openGate(); return; } startQuiz('contar'); go('quiz'); });
  $('goGate').addEventListener('click', function () { snd.tap(); openGate(true); });

  /* ---------- temas da memória ---------- */
  var theme = null;
  function isOpen(t) { return t.free || premium; }
  function lockHTML() { return '<span class="lk"><img src="img/ui/cadeado.webp" alt=""></span>'; }
  function renderThemes() {
    var g = $('themeGrid'); g.innerHTML = '';
    THEMES.forEach(function (t) {
      var b = document.createElement('button');
      b.className = 'island' + (isOpen(t) ? '' : ' locked');
      b.innerHTML = '<img class="art" src="img/ilhas/' + t.id + '.webp" alt="">' + (isOpen(t) ? '' : lockHTML());
      b.addEventListener('click', function () {
        snd.tap();
        if (!isOpen(t)) { openGate(); return; }
        theme = t; $('levelIsland').src = 'img/ilhas/' + t.id + '.webp'; go('levels');
      });
      g.appendChild(b);
    });
  }

  /* ---------- memória ---------- */
  document.querySelectorAll('[data-pairs]').forEach(function (b) {
    b.addEventListener('click', function () { snd.tap(); go('game'); startMemory(parseInt(b.getAttribute('data-pairs'), 10)); });
  });
  var pairsN = 4, first = null, lock = false, moves = 0, found = 0;
  function startMemory(pairs) {
    if (pairs) pairsN = pairs;
    first = null; lock = false; moves = 0; found = 0; $('hudMoves').textContent = '0';
    var items = shuffle(theme.itens.slice()).slice(0, pairsN);
    var deck = shuffle(items.concat(items));
    var board = $('board'); board.innerHTML = '';
    deck.forEach(function (name) {
      var c = document.createElement('div');
      c.className = 'card'; c.setAttribute('data-n', name); c.setAttribute('role', 'button'); c.setAttribute('aria-label', 'Carta');
      c.innerHTML = '<div class="in"><div class="face back"><img src="img/ui/costas.webp" alt=""></div><div class="face front"><img src="' + img(theme, name) + '" alt=""></div></div>';
      c.addEventListener('click', function () { flip(c); });
      board.appendChild(c);
    });
    layoutBoard(deck.length);
  }
  function layoutBoard(n) {
    var b = $('board'), W = b.clientWidth, H = b.clientHeight, gap = Math.min(W, H) * 0.02, best = { s: 0, c: 2 };
    for (var c = 2; c <= n; c++) {
      var r = Math.ceil(n / c), s = Math.min((W - gap * (c - 1)) / c, (H - gap * (r - 1)) / r);
      if (s > best.s) best = { s: s, c: c };
    }
    var s = Math.floor(best.s * 0.96);
    b.style.gridTemplateColumns = 'repeat(' + best.c + ',' + s + 'px)'; b.style.gridAutoRows = s + 'px'; b.style.gap = gap + 'px';
  }
  window.addEventListener('resize', function () { if (!$('game').hidden) layoutBoard($('board').children.length); });
  function flip(c) {
    if (lock || c.classList.contains('up') || c.classList.contains('done')) return;
    c.classList.add('up'); snd.flip();
    if (!first) { first = c; return; }
    moves++; $('hudMoves').textContent = moves;
    var a = first; first = null;
    if (a.getAttribute('data-n') === c.getAttribute('data-n')) {
      setTimeout(function () { a.classList.add('done'); c.classList.add('done'); snd.ok(); }, 380);
      found++; if (found === pairsN) setTimeout(function () {
        var st = moves <= pairsN + 2 ? 3 : moves <= pairsN * 2 ? 2 : 1;
        showWin('', '⭐'.repeat(st) + '☆'.repeat(3 - st), function () { startMemory(); }, 'trofeu');
      }, 1100);
    } else {
      lock = true;
      setTimeout(function () { a.classList.remove('up'); c.classList.remove('up'); snd.no(); lock = false; }, 950);
    }
  }
  $('bRestart').addEventListener('click', function () { snd.tap(); startMemory(); });

  /* ---------- vitória ---------- */
  var again = null;
  function showWin(title, stars, onAgain, imgName) {
    $('winImg').src = 'img/ui2/' + (imgName || 'trofeu') + '.webp'; $('winS').textContent = stars; again = onAgain;
    var conf = $('confetti'); conf.innerHTML = ''; var em = ['⭐', '🎈', '✨', '🌈', '🔵'];
    for (var i = 0; i < 26; i++) {
      var e = document.createElement('i'); e.textContent = em[i % em.length];
      e.style.left = Math.random() * 100 + '%'; e.style.fontSize = 18 + Math.random() * 26 + 'px';
      e.style.animationDuration = 2.4 + Math.random() * 2.4 + 's'; e.style.animationDelay = Math.random() * 1.2 + 's';
      conf.appendChild(e);
    }
    $('win').hidden = false; snd.win(); if (window.__help) window.__help.rest();
  }
  $('winAgain').addEventListener('click', function () { $('win').hidden = true; snd.tap(); if (again) again(); });
  $('winHome').addEventListener('click', function () { $('win').hidden = true; snd.tap(); stack = ['menu']; show('menu'); });

  /* ---------- jogo da velha (peças: coração/estrela grátis; personagens só na versão paga) ---------- */
  var BALL = '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="25" fill="#2f8cff" stroke="#1456b8" stroke-width="3"/><ellipse cx="23" cy="21" rx="8" ry="5" fill="#fff" opacity=".6" transform="rotate(-35 23 21)"/></svg>';
  var STAR = '<svg viewBox="0 0 64 64"><path d="M32 5l8.5 17.6 19.3 2.6-14 13.4 3.5 19.2L32 48.8 14.7 57.8l3.5-19.2-14-13.4 19.3-2.6z" fill="#ffc72c" stroke="#c98a00" stroke-width="3" stroke-linejoin="round"/><ellipse cx="25" cy="23" rx="4.5" ry="3" fill="#fff" opacity=".6" transform="rotate(-30 25 23)"/></svg>';
  var PAIRS = { bichos: ['coelho', 'gato'], frutas: ['maca', 'banana'], fazenda: ['vaca', 'porco'], veiculos: ['carro', 'aviao'], mar: ['golfinho', 'baleia'], princesas: ['princesa', 'unicornio'], dinos: ['trex', 'tricerato'] };
  var SETS = [{ id: 'classic', nome: 'Bola e estrela', free: true, a: BALL, b: STAR }];
  THEMES.forEach(function (t) {
    var p = PAIRS[t.id]; if (!p || t.itens.indexOf(p[0]) < 0) return;
    SETS.push({ id: t.id, nome: t.nome, free: false, a: '<img src="' + img(t, p[0]) + '" alt="">', b: '<img src="' + img(t, p[1]) + '" alt="">' });
  });
  var CX = [13.7, 39.0, 64.3], CY = [15.5, 40.5, 65.2];
  var set = SETS[0], vb = [], turn = 1, mode = '2p', over = false, scores = [0, 0], busy = false;
  var LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  function piece(p) { return p === 1 ? set.a : set.b; }
  document.querySelectorAll('[data-mode]').forEach(function (b) {
    b.addEventListener('click', function () { snd.tap(); mode = b.getAttribute('data-mode'); renderSets(); go('vsets'); });
  });
  function renderSets() {
    var g = $('setGrid'); g.innerHTML = '';
    SETS.forEach(function (s) {
      var open = s.free || premium, b = document.createElement('button');
      b.className = 'setc' + (open ? '' : ' locked');
      b.innerHTML = '<img class="frame" src="img/ui3/cartao.webp" alt=""><div class="pair"><span>' + s.a + '</span><span>' + s.b + '</span></div>' + (open ? '' : lockHTML());
      b.addEventListener('click', function () {
        snd.tap(); if (!open) { openGate(); return; }
        set = s; scores = [0, 0]; go('velha'); newVelha();
      });
      g.appendChild(b);
    });
  }
  function digs(n) { return String(n).split('').map(function (c) { return '<img src="img/num/' + c + '.webp" alt="">'; }).join(''); }
  function paintTurn() {
    $('sc1').innerHTML = set.a; $('sc2').innerHTML = set.b;
    $('turnPc').innerHTML = over ? '' : piece(turn);
    $('turn').style.visibility = over ? 'hidden' : 'visible';
    $('n1').innerHTML = digs(scores[0]); $('n2').innerHTML = digs(scores[1]);
  }
  function newVelha() {
    vb = [0,0,0,0,0,0,0,0,0]; turn = 1; over = false; busy = false;
    var el = $('vboard'); el.innerHTML = '';
    for (var i = 0; i < 9; i++) (function (i) {
      var c = document.createElement('button'); c.className = 'cell'; c.setAttribute('aria-label', 'Casa ' + (i + 1));
      c.style.left = CX[i % 3] + '%'; c.style.top = CY[Math.floor(i / 3)] + '%';
      c.addEventListener('click', function () { play(i); }); el.appendChild(c);
    })(i);
    paintTurn();
  }
  function winnerOf(b) { for (var i = 0; i < LINES.length; i++) { var l = LINES[i]; if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]]) return { p: b[l[0]], l: l }; } return null; }
  function play(i) {
    if (over || busy || vb[i]) return;
    if (mode !== '2p' && turn === 2) return;
    put(i);
    if (!over && mode !== '2p' && turn === 2) { busy = true; setTimeout(function () { busy = false; put(ai()); }, 650); }
  }
  function put(i) {
    vb[i] = turn; $('vboard').children[i].innerHTML = piece(turn); snd.place();
    var w = winnerOf(vb);
    if (w) {
      over = true; scores[w.p - 1]++; w.l.forEach(function (k) { $('vboard').children[k].classList.add('w'); }); paintTurn();
      setTimeout(function () { showWin('', '', newVelha, mode !== '2p' && w.p === 2 ? 'triste' : 'trofeu'); }, 900); return;
    }
    if (vb.every(function (x) { return x; })) { over = true; paintTurn(); snd.draw(); setTimeout(function () { showWin('', '🤝', newVelha, 'estrela'); }, 700); return; }
    turn = turn === 1 ? 2 : 1; paintTurn();
  }
  function empties(b) { var r = []; b.forEach(function (x, i) { if (!x) r.push(i); }); return r; }
  function findWin(p) { var e = empties(vb); for (var k = 0; k < e.length; k++) { vb[e[k]] = p; var w = winnerOf(vb); vb[e[k]] = 0; if (w) return e[k]; } return null; }
  function minimax(b, max, d) {
    var w = winnerOf(b); if (w) return w.p === 2 ? 10 - d : d - 10;
    var e = empties(b); if (!e.length) return 0;
    var best = max ? -99 : 99;
    e.forEach(function (i) { b[i] = max ? 2 : 1; var s = minimax(b, !max, d + 1); b[i] = 0; best = max ? Math.max(best, s) : Math.min(best, s); });
    return best;
  }
  function ai() {
    var e = empties(vb);
    if (mode === 'easy') { var m = findWin(2); if (m !== null && Math.random() < .5) return m; return e[Math.floor(Math.random() * e.length)]; }
    var best = -99, pick = e[0];
    e.forEach(function (i) { vb[i] = 2; var s = minimax(vb, false, 0); vb[i] = 0; if (s > best) { best = s; pick = i; } });
    return pick;
  }

  /* ---------- minijogos: sombras e contar (só na versão paga) ---------- */
  var qKind = 'sombra', qRound = 0, qMiss = 0, QN = 8, qLock = false;
  function pool() {
    var out = []; THEMES.forEach(function (t) { if (isOpen(t)) t.itens.forEach(function (n) { out.push({ t: t, n: n, src: img(t, n) }); }); });
    return out;
  }
  function startQuiz(kind) { qKind = kind; qRound = 0; qMiss = 0; nextQ(); }
  function nextQ() {
    qLock = false; qRound++;
    var dots = ''; for (var d = 1; d <= QN; d++) dots += '<i' + (d < qRound ? ' class="on"' : '') + '></i>'; $('qProg').innerHTML = dots; $('qSad').hidden = true;
    var stage = $('qStage'), opts = $('qOpts'); stage.innerHTML = ''; opts.innerHTML = '';
    var p = shuffle(pool()), target = p[0];
    if (qKind === 'sombra') {
      stage.className = 'q-stage sil'; stage.innerHTML = '<div class="plat"><img class="base" src="img/ui3/nuvem.webp" alt=""><div class="on"><img src="' + target.src + '" alt=""></div></div>';
      shuffle(p.slice(0, 3)).forEach(function (o) {
        var b = document.createElement('button'); b.className = 'q-opt'; b.innerHTML = '<div class="plat"><img class="base" src="img/ui3/nuvem.webp" alt=""><div class="on"><img src="' + o.src + '" alt=""></div></div>';
        b.addEventListener('click', function () { answer(b, o === target, function () { stage.classList.add('show'); }); });
        opts.appendChild(b);
      });
    } else {
      var n = 1 + Math.floor(Math.random() * 5);
      stage.className = 'q-stage count'; var items = ''; for (var i = 0; i < n; i++) items += '<img src="' + target.src + '" alt="">';
      stage.innerHTML = '<div class="plat"><img class="base" src="img/ui3/nuvem.webp" alt=""><div class="on">' + items + '</div></div>';
      var nums = [n]; while (nums.length < 3) { var x = 1 + Math.floor(Math.random() * 5); if (nums.indexOf(x) < 0) nums.push(x); }
      shuffle(nums).forEach(function (v, vi) {
        var b = document.createElement('button'); b.className = 'q-opt num'; b.innerHTML = String(v).split('').map(function (c) { return '<img class="dg" src="img/num/' + c + '.webp" alt="">'; }).join('');
        b.addEventListener('click', function () { answer(b, v === n); });
        opts.appendChild(b);
      });
    }
  }
  function answer(btn, ok, reveal) {
    if (qLock) return; snd.tap();
    if (btn.classList.contains('dim')) return;
    if (!ok) {
      qMiss++; btn.classList.add('no'); btn.insertAdjacentHTML('beforeend', '<img class="mark" src="img/ui2/errado.webp" alt="">');
      var fl = $('flash'); fl.hidden = true; void fl.offsetWidth; fl.hidden = false; setTimeout(function () { fl.hidden = true; }, 650);
      $('qStage').classList.remove('shake'); void $('qStage').offsetWidth; $('qStage').classList.add('shake');
      var sad = $('qSad'); sad.hidden = false; setTimeout(function () { sad.hidden = true; }, 1100);
      snd.buzz(); try { if (navigator.vibrate) navigator.vibrate([90, 50, 90]); } catch (e) {}
      setTimeout(function () { btn.classList.remove('no'); btn.classList.add('dim'); }, 650);
      return;
    }
    qLock = true; btn.classList.add('yes'); btn.insertAdjacentHTML('beforeend', '<img class="mark" src="img/ui2/certo.webp" alt="">'); snd.ok(); snd.cheer(); if (reveal) reveal();
    setTimeout(function () {
      if (qRound >= QN) { var st = qMiss <= 1 ? 3 : qMiss <= 4 ? 2 : 1; showWin('', '⭐'.repeat(st) + '☆'.repeat(3 - st), function () { startQuiz(qKind); }, 'estrela'); }
      else nextQ();
    }, 1000);
  }

  /* ---------- área dos pais: conta simples, depois o pagamento único ---------- */
  var gateAns = '', gateA = 0, gateToSettings = false;
  function openGate(settings) {
    gateToSettings = settings === true; $('gate3').hidden = true;
    var a = 6 + Math.floor(Math.random() * 5), b = 5 + Math.floor(Math.random() * 5);
    gateA = a + b; gateAns = ''; $('gateQ').textContent = a + ' + ' + b + ' = ?'; $('gateAns').innerHTML = '&nbsp;';
    $('gateMsg').textContent = ''; $('gate1').hidden = false; $('gate2').hidden = true; $('gate').hidden = false;
    pointX(false); watchKid();
  }
  function closeGate() { $('gate').hidden = true; hush(); stopWatch(); }
  /* ajuda só para criança: conta errada, toques soltos ou parada sem responder.
     O adulto que responde a conta não vê nem ouve nada. */
  var idle = null, strays = 0, lastSay = 0;
  function watchKid() { strays = 0; lastSay = 0; waitIdle(); }
  function waitIdle() { clearTimeout(idle); idle = setTimeout(helpKid, 8000); }
  function stopWatch() { clearTimeout(idle); }
  function helpKid() {
    if ($('gate').hidden || $('gate1').hidden) return;
    pointX(true);
    if (Date.now() - lastSay > 9000) { lastSay = Date.now(); sayParents(); }
  }
  function strayTap() { strays++; if (strays >= 2) helpKid(); }
  $('gate').addEventListener('pointerdown', function (e) {
    if ($('gate1').hidden || e.target.closest('#gateClose')) return;
    waitIdle(); if (!e.target.closest('#gateKeys button')) strayTap();
  });
  /* criança que entrou sem querer: a voz explica e a mãozinha aponta o X */
  var voice = null;
  function sayParents() {
    if (window.__help && !window.__help.isOn()) return;
    try {
      voice = voice || new Audio('audio/pais.mp3'); voice.currentTime = 0; voice.onended = function () { if (music) music.volume = 0.3; };
      if (music) music.volume = 0.08;
      var p = voice.play(); if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }
  function hush() { try { if (voice) voice.pause(); if (music) music.volume = 0.3; } catch (e) {} }
  function pointX(on) { $('gatePoint').hidden = !on; $('gateClose').classList.toggle('call', on); }
  $('gateClose').addEventListener('click', function () { snd.tap(); closeGate(); });
  (function keys() {
    var k = $('gateKeys'); k.innerHTML = '';
    ['1','2','3','4','5','6','7','8','9','⌫','0','✔'].forEach(function (t) {
      var b = document.createElement('button'); b.textContent = t;
      if (t === '⌫') b.className = 'del'; if (t === '✔') b.className = 'okk';
      b.addEventListener('click', function () {
        snd.tap();
        if (t === '⌫') gateAns = gateAns.slice(0, -1);
        else if (t === '✔') {
          if (parseInt(gateAns, 10) === gateA) {
            hush(); pointX(false); stopWatch();
            if (gateToSettings) { showSettings(); return; }
            if (premium) { closeGate(); return; }
            showBuy(); return;
          }
          gateAns = ''; snd.no(); helpKid();
        } else if (gateAns.length < 2) gateAns += t; else strayTap();
        $('gateAns').innerHTML = gateAns || '&nbsp;';
      });
      k.appendChild(b);
    });
  })();
  function showBuy() {
    $('gate1').hidden = true; $('gate3').hidden = true; $('gate2').hidden = false;
    var p = native ? window.AndroidApp.price() : ''; $('gatePrice').textContent = p || 'R$ 29,90';
  }
  /* ---------- configurações (só depois da conta) ---------- */
  function paintSettings() {
    $('setSndV').textContent = soundOn ? 'Ligado' : 'Desligado';
    $('setVozV').textContent = window.__help.isOn() ? 'Ligado' : 'Desligado';
    $('setBuyV').textContent = premium ? 'Tudo desbloqueado ✓' : 'Pagamento único';
  }
  function showSettings() {
    $('gate1').hidden = true; $('gate2').hidden = true; $('gate3').hidden = false;
    $('privText').hidden = true; $('setMsg').textContent = ''; paintSettings();
  }
  $('setBuy').addEventListener('click', function () { snd.tap(); if (!premium) showBuy(); });
  $('setRestore').addEventListener('click', function () { snd.tap(); if (native) window.AndroidApp.restore(); else $('setMsg').textContent = 'Disponível no aplicativo da Google Play.'; });
  $('setSnd').addEventListener('click', function () { $('bSnd').click(); paintSettings(); });
  $('setVoz').addEventListener('click', function () { snd.tap(); window.__help.toggle(); if (!window.__help.isOn()) hush(); paintSettings(); });
  $('setPriv').addEventListener('click', function () { snd.tap(); $('privText').hidden = !$('privText').hidden; });
  $('buyBtn').addEventListener('click', function () { if (native) window.AndroidApp.buy(); else $('gateMsg').textContent = 'A compra está disponível no aplicativo da Google Play.'; });
  $('restoreBtn').addEventListener('click', function () { if (native) window.AndroidApp.restore(); else $('gateMsg').textContent = 'Disponível no aplicativo da Google Play.'; });


  /* ---------- versão web: versão fixa, procurar atualização e jogar offline ---------- */
  var VER = window.APP_VERSION || '?', verBtn = $('verBtn'), verTxt = $('verTxt'), newVer = null, verTimer = null;
  function verLabel() { verBtn.classList.remove('new'); verTxt.textContent = 'Versão ' + VER + ' · 🔄 Atualizar'; }
  function verSay(t, ms) { verTxt.textContent = t; clearTimeout(verTimer); if (ms) verTimer = setTimeout(function () { newVer ? verNew() : verLabel(); }, ms); }
  function verNew() { verBtn.classList.add('new'); verTxt.textContent = '🆕 Versão ' + newVer + ' · Toque para instalar'; }
  function checkVersion(quiet) {
    if (!/^https?:$/.test(location.protocol)) { if (!quiet) verSay('Abra pelo site para atualizar', 3000); return; }
    if (!quiet) verSay('Procurando…');
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.versao && j.versao !== VER) { newVer = j.versao; verNew(); }
      else if (!quiet) verSay('Versão ' + VER + ' · ✓ em dia', 2500);
    }).catch(function () { if (!quiet) verSay('Sem internet', 2500); });
  }
  function installNew() {
    verSay('Atualizando…');
    var done = function () { location.reload(); }, p = [];
    if (navigator.serviceWorker) p.push(navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); }));
    if (window.caches) p.push(caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }));
    Promise.all(p).then(done, done);
  }
  if (!native) {
    verBtn.hidden = false;
    verBtn.addEventListener('click', function () { if (newVer) installNew(); else checkVersion(false); });
    verLabel(); checkVersion(true);
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(function () {});
  }

  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
})();
