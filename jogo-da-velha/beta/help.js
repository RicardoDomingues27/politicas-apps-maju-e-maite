/* Ajuda para a criança: só aparece se ela ficar parada ou tocar à toa.
   Fala curta (botão próprio liga/desliga) + dedinho apontando o que fazer. */
(function () {
  var $ = function (i) { return document.getElementById(i); };
  var WAIT = 7000, AGAIN = 14000;
  var on = true; try { on = localStorage.getItem('fala') !== '0'; } catch (e) {}
  var audio = new Audio(), timer = null, cycle = null, strays = [], last = '';
  var finger = document.createElement('div');
  finger.className = 'finger'; finger.hidden = true; finger.textContent = '👆'; finger.setAttribute('aria-hidden', 'true');
  document.body.appendChild(finger);

  function all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  /* o que dizer e para onde apontar, conforme a tela */
  function scene() {
    if (!$('gate').hidden) return null;
    if (!$('win').hidden) return ['denovo', [$('winAgain')]];
    var s = all('main.screen').filter(function (m) { return !m.hidden; })[0];
    if (!s) return null;
    switch (s.id) {
      case 'menu': return ['menu', [$('goMem'), $('goVelha')]];
      case 'themes': return ['temas', [document.querySelector('#themeGrid .island:not(.locked)')]];
      case 'levels': return ['niveis', [document.querySelector('[data-pairs="4"]')]];
      case 'game': return [document.querySelector('#board .card.up:not(.done)') ? 'carta2' : 'carta1', [document.querySelector('#board .card:not(.up):not(.done)')]];
      case 'vmode': return ['modo', all('[data-mode]')];
      case 'vsets': return ['pecas', [document.querySelector('#setGrid .setc:not(.locked)')]];
      case 'velha': var c = all('#vboard .cell').filter(function (x) { return !x.innerHTML; }); return ['velha', [c.indexOf($('vboard').children[4]) >= 0 ? $('vboard').children[4] : c[0]]];
      case 'quiz': return [$('qStage').classList.contains('count') ? 'contar' : 'sombra', all('#qOpts .q-opt:not(.dim)')];
    }
    return null;
  }
  function point(el) {
    var r = el.getBoundingClientRect();
    finger.style.left = (r.left + r.width / 2) + 'px';
    finger.style.top = Math.min(r.top + r.height * 0.55, window.innerHeight - 70) + 'px';
    finger.hidden = false;
  }
  function stop() {
    clearTimeout(timer); clearInterval(cycle); finger.hidden = true;
    if (!audio.paused) audio.pause();
    if (window.__music) window.__music(false);
  }
  function say(name) {
    if (!on) return;
    audio.src = 'audio/fala/' + name + '.mp3';
    audio.onended = function () { if (window.__music) window.__music(false); };
    if (window.__music) window.__music(true);
    var p = audio.play(); if (p && p.catch) p.catch(function () {});
  }
  function help() {
    var sc = scene(); stop();
    if (sc && !document.hidden) {
      var els = sc[1].filter(Boolean), i = 0;
      if (els.length) {
        point(els[0]); say(sc[0]); last = sc[0];
        if (els.length > 1) cycle = setInterval(function () { i = (i + 1) % els.length; point(els[i]); }, 1300);
      }
    }
    timer = setTimeout(help, AGAIN);
  }
  function rest(ms) { stop(); timer = setTimeout(help, ms || WAIT); }

  /* tocou em algo: some a ajuda e recomeça a contar. 3 toques no vazio em 8 s: ajuda na hora */
  document.addEventListener('pointerdown', function (e) {
    if (e.target.closest('#bVoz')) return;
    var useful = e.target.closest('button, .card, #gate');
    rest();
    if (useful) { strays = []; return; }
    var now = Date.now(); strays = strays.filter(function (t) { return now - t < 8000; }); strays.push(now);
    if (strays.length >= 3) { strays = []; help(); }
  }, true);
  window.addEventListener('resize', function () { rest(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else rest(); });

  function paint() { $('bVoz').classList.toggle('off', !on); }
  window.__help = {
    isOn: function () { return on; },
    toggle: function () { on = !on; try { localStorage.setItem('fala', on ? '1' : '0'); } catch (e) {} if (!on) audio.pause(); paint(); },
    stop: stop, rest: rest, now: help
  };
  $('bVoz').addEventListener('click', function () { window.__help.toggle(); });
  paint(); rest(WAIT + 2600);
})();
