(() => {
      'use strict';

      const canvas = document.getElementById('sky');
      const ctx = canvas.getContext('2d', { alpha: false });
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const params = new URLSearchParams(window.location.search);
      const recipient = (params.get('a') || '').trim().slice(0, 24);
      const screens = ['intro', 'letter', 'scene'].map(id => document.getElementById(id));
      const random = (min, max) => min + Math.random() * (max - min);
      const colors = ['#ff6f80', '#ffd477', '#76e6ba', '#83cfff', '#fff4d9', '#c5a5ff'];
      let width = 0, height = 0, dpr = 1, stars = [], snow = [], sparks = [];
      let phase = 0, lastTime = 0, elapsed = 0, shootingStars = [];

      const title = document.getElementById('letterTitle');
      const nameAccent = document.getElementById('nameAccent');
      if (recipient) {
        title.textContent = `Buon Natale, ${recipient}`;
        nameAccent.textContent = `, ${recipient}`;
        document.title = `Buon Natale, ${recipient} · da Luca`;
      } else {
        nameAccent.textContent = '';
      }

      function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        stars = Array.from({ length: Math.min(180, Math.round(width * height / 6500)) }, () => ({
          x: random(0, width), y: random(0, height * .77), r: random(.35, 1.5), twinkle: random(0, Math.PI * 2), alpha: random(.35, .9)
        }));
        snow = Array.from({ length: Math.min(210, Math.round(width / 5)) }, () => ({
          x: random(0, width), y: random(0, height), r: random(.7, 2.7), speed: random(12, 38), drift: random(-8, 8), phase: random(0, 8)
        }));
      }

      function circle(x, y, radius, color, glow = 0, alpha = 1) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        if (glow > 0) { ctx.shadowBlur = glow; ctx.shadowColor = color; }
        ctx.beginPath();
        ctx.arc(x, y, Math.max(.2, radius), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      function drawAurora(time) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const bands = [
          { color: 'rgba(40, 205, 157, .13)', y: .22, amp: 39, speed: .00012 },
          { color: 'rgba(78, 114, 255, .13)', y: .28, amp: 50, speed: -.00009 },
          { color: 'rgba(173, 99, 245, .10)', y: .18, amp: 28, speed: .00016 }
        ];
        bands.forEach((band, index) => {
          const grad = ctx.createLinearGradient(0, height * band.y - 85, 0, height * band.y + 110);
          grad.addColorStop(0, 'rgba(0,0,0,0)');
          grad.addColorStop(.52, band.color);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          for (let x = -20; x <= width + 30; x += 18) {
            const y = height * band.y + Math.sin(x * .006 + time * band.speed + index) * band.amp + Math.sin(x * .014 - time * .00012) * 17;
            if (x === -20) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.lineTo(width + 30, height * .52);
          ctx.lineTo(-20, height * .52);
          ctx.closePath();
          ctx.fill();
        });
        ctx.restore();
      }

      function drawMountains() {
        const layers = [
          { base: .72, amp: 55, color: '#263c62', phase: 0 },
          { base: .79, amp: 38, color: '#8fa7c5', phase: 2 },
          { base: .87, amp: 27, color: '#e0e9f4', phase: 4 }
        ];
        layers.forEach(layer => {
          ctx.beginPath();
          ctx.moveTo(0, height);
          for (let x = 0; x <= width + 12; x += 12) {
            const y = height * layer.base + Math.sin(x * .005 + layer.phase) * layer.amp + Math.sin(x * .012 + layer.phase) * layer.amp * .24;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(width, height);
          ctx.closePath();
          ctx.fillStyle = layer.color;
          ctx.fill();
        });
      }

      function drawPine(x, ground, scale, color, alpha = 1) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x, ground - scale * 2.55);
        ctx.lineTo(x - scale * .74, ground - scale * .7);
        ctx.lineTo(x - scale * .38, ground - scale * .82);
        ctx.lineTo(x - scale, ground - scale * .08);
        ctx.lineTo(x + scale, ground - scale * .08);
        ctx.lineTo(x + scale * .38, ground - scale * .82);
        ctx.lineTo(x + scale * .74, ground - scale * .7);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#4c4a4b';
        ctx.fillRect(x - scale * .09, ground - scale * .12, scale * .18, scale * .28);
        ctx.restore();
      }

      function drawCabin(x, y, scale, time) {
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = '#182a43';
        ctx.fillRect(0, -scale * .72, scale, scale * .72);
        ctx.beginPath();
        ctx.moveTo(-scale * .14, -scale * .7);
        ctx.lineTo(scale * .5, -scale * 1.28);
        ctx.lineTo(scale * 1.14, -scale * .7);
        ctx.closePath();
        ctx.fillStyle = '#e6edf5';
        ctx.fill();
        const glow = .72 + Math.sin(time * .002 + x) * .12;
        ctx.fillStyle = `rgba(255, 190, 94, ${glow})`;
        ctx.shadowBlur = 18;
        ctx.shadowColor = '#ffc66e';
        ctx.fillRect(scale * .18, -scale * .53, scale * .2, scale * .23);
        ctx.fillRect(scale * .63, -scale * .53, scale * .2, scale * .23);
        ctx.restore();
      }

      function drawTree(time) {
        const cx = width * .5;
        const base = height * .91;
        const treeH = Math.min(height * .47, width * .47, 510);
        const treeW = Math.min(width * .29, treeH * .57, 245);
        const top = base - treeH;

        // Ombra sulla neve e tronco.
        ctx.save();
        ctx.fillStyle = 'rgba(16, 33, 54, .38)';
        ctx.beginPath(); ctx.ellipse(cx, base + 3, treeW * .78, 13, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#76513d';
        ctx.fillRect(cx - treeW * .075, base - 4, treeW * .15, treeH * .15);

        // Chioma a livelli, con sfumatura profonda.
        for (let i = 0; i < 5; i++) {
          const y = top + treeH * (i * .145);
          const bottom = y + treeH * .27;
          const half = treeW * (.19 + i * .16);
          const grad = ctx.createLinearGradient(cx - half, y, cx + half, bottom);
          grad.addColorStop(0, i % 2 ? '#0d684f' : '#0a5946');
          grad.addColorStop(.55, '#08704f');
          grad.addColorStop(1, '#063c39');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(cx, y);
          ctx.lineTo(cx - half, bottom);
          ctx.quadraticCurveTo(cx, bottom + treeH * .035, cx + half, bottom);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(137, 226, 174, .18)';
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(cx, y + 8); ctx.lineTo(cx - half * .8, bottom - 2); ctx.stroke();
        }

        // Fili luminosi a spirale e decorazioni.
        for (let row = 0; row < 5; row++) {
          const y1 = top + treeH * (row * .145 + .105);
          const y2 = y1 + treeH * .105;
          const maxHalf = treeW * (.13 + row * .145);
          ctx.beginPath();
          ctx.moveTo(cx - maxHalf, y1);
          ctx.bezierCurveTo(cx - maxHalf * .48, y1 + treeH * .07, cx + maxHalf * .48, y2 - treeH * .015, cx + maxHalf, y2);
          ctx.strokeStyle = 'rgba(255, 215, 142, .75)';
          ctx.lineWidth = 1.7;
          ctx.shadowBlur = 7;
          ctx.shadowColor = '#ffd58c';
          ctx.stroke();
          ctx.shadowBlur = 0;
          for (let j = 0; j < 8; j++) {
            const u = (j + .35) / 8;
            const bx = cx - maxHalf + (maxHalf * 2) * u;
            const by = y1 + (y2 - y1) * u + Math.sin(u * Math.PI) * treeH * .035;
            const blink = .7 + .3 * Math.sin(time * .0035 + row * 2 + j * 1.7);
            const bulb = colors[(row * 3 + j * 2) % colors.length];
            circle(bx, by, j % 3 === 0 ? 3.1 : 2.2, bulb, 10, blink);
          }
        }
        for (let i = 0; i < 14; i++) {
          const yy = top + treeH * (.22 + (i % 5) * .125);
          const spread = treeW * ((yy - top) / treeH) * .82;
          const xx = cx + Math.sin(i * 5.7) * spread;
          circle(xx, yy, 3.2, i % 2 ? '#f5c66f' : '#e66c78', 8, .95);
        }

        // Stella in cima.
        const starY = top - 15;
        ctx.save();
        ctx.translate(cx, starY);
        ctx.rotate(Math.sin(time * .0012) * .08);
        ctx.shadowBlur = 28;
        ctx.shadowColor = '#ffdb8d';
        ctx.fillStyle = '#ffe4a4';
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = i * Math.PI / 5 - Math.PI / 2;
          const radius = i % 2 ? 7 : 18;
          ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
        }
        ctx.closePath(); ctx.fill();
        ctx.restore();
        ctx.restore();
      }

      function drawShootingStars(dt) {
        if (!reduceMotion && Math.random() < dt * .12 && shootingStars.length < 3) {
          shootingStars.push({ x: random(width * .08, width * .9), y: random(height * .08, height * .38), vx: random(360, 560), vy: random(110, 190), life: 0, max: random(.65, .95) });
        }
        for (let i = shootingStars.length - 1; i >= 0; i--) {
          const star = shootingStars[i];
          star.life += dt;
          star.x += star.vx * dt;
          star.y += star.vy * dt;
          const alpha = Math.max(0, 1 - star.life / star.max);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = '#fff0c7';
          ctx.lineWidth = 2;
          ctx.shadowBlur = 12;
          ctx.shadowColor = '#ffe3a2';
          ctx.beginPath();
          ctx.moveTo(star.x, star.y);
          ctx.lineTo(star.x - star.vx * .12, star.y - star.vy * .12);
          ctx.stroke();
          ctx.restore();
          if (star.life > star.max || star.x > width + 60 || star.y > height * .7) shootingStars.splice(i, 1);
        }
      }

      function drawMoon() {
        const mx = width * .83, my = height * .25, r = Math.min(width, height) * .055;
        const glow = ctx.createRadialGradient(mx, my, 1, mx, my, r * 3.2);
        glow.addColorStop(0, 'rgba(255, 238, 195, .23)');
        glow.addColorStop(1, 'rgba(255, 238, 195, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(mx, my, r * 3.2, 0, Math.PI * 2); ctx.fill();
        circle(mx, my, r, '#fff0c9', 18, .94);
      }

      function burst(x, y, amount = 76) {
        const color = colors[Math.floor(random(0, colors.length))];
        for (let i = 0; i < amount; i++) {
          const angle = random(0, Math.PI * 2);
          const speed = random(50, 230);
          sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: random(.7, 1.35), maxLife: 1.35, color, size: random(1.1, 3.2), gravity: random(25, 65) });
        }
        if (sparks.length > 950) sparks.splice(0, sparks.length - 950);
      }

      function drawSparks(dt) {
        for (let i = sparks.length - 1; i >= 0; i--) {
          const p = sparks[i];
          p.life -= dt;
          if (p.life <= 0) { sparks.splice(i, 1); continue; }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += p.gravity * dt;
          p.vx *= Math.pow(.985, dt * 60);
          const alpha = Math.min(1, p.life / .35) * Math.min(1, p.life / p.maxLife * 1.8);
          circle(p.x, p.y, p.size, p.color, 7, alpha);
        }
      }

      function drawFrame(timestamp) {
        const dt = lastTime ? Math.min((timestamp - lastTime) / 1000, .04) : .016;
        lastTime = timestamp;
        elapsed += dt;
        const motion = reduceMotion ? .22 : 1;
        const t = elapsed * motion;

        const background = ctx.createLinearGradient(0, 0, 0, height);
        background.addColorStop(0, '#050c20');
        background.addColorStop(.55, '#142849');
        background.addColorStop(1, '#344d78');
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, width, height);

        stars.forEach(star => {
          const alpha = star.alpha * (.55 + .45 * Math.sin(t * 1.7 + star.twinkle));
          circle(star.x, star.y, star.r, '#fff8e9', 0, alpha);
        });
        drawAurora(timestamp * motion);
        drawShootingStars(dt);
        drawMoon();
        drawMountains();

        const ground = height * .89;
        const pineScale = Math.max(19, Math.min(width * .045, height * .09));
        for (let i = 0; i < 11; i++) {
          const x = (i / 10) * width + (i % 2 ? -14 : 14);
          const scale = pineScale * (.65 + (i % 3) * .23);
          drawPine(x, ground + (i % 2) * 8, scale, i % 2 ? '#102f3c' : '#143d45', .82);
        }
        const cabinScale = Math.min(width * .075, 72);
        drawCabin(width * .105, height * .82, cabinScale, timestamp);
        drawCabin(width * .79, height * .83, cabinScale * .82, timestamp + 500);
        drawTree(timestamp);

        snow.forEach(flake => {
          flake.y += flake.speed * dt * motion;
          flake.x += (flake.drift + Math.sin(t + flake.phase) * 7) * dt;
          if (flake.y > height + 5) { flake.y = -7; flake.x = random(0, width); }
          if (flake.x < -5) flake.x = width + 5;
          if (flake.x > width + 5) flake.x = -5;
          circle(flake.x, flake.y, flake.r, '#fff', flake.r > 2 ? 3 : 0, .68);
        });
        drawSparks(dt);
        requestAnimationFrame(drawFrame);
      }

      function goTo(nextPhase) {
        phase = nextPhase;
        screens.forEach((screen, index) => {
          const active = index === nextPhase;
          screen.classList.toggle('is-active', active);
          screen.setAttribute('aria-hidden', String(!active));
        });
        document.getElementById('sceneBottom').classList.toggle('hidden', nextPhase !== 2);
        document.getElementById('cornerNote').classList.toggle('hidden', nextPhase !== 2);
        if (nextPhase === 2) {
          burst(width * .22, height * .39, 65);
          setTimeout(() => burst(width * .78, height * .32, 75), 420);
        }
      }

      document.getElementById('openGift').addEventListener('click', event => {
        const button = event.currentTarget;
        if (button.disabled) return;
        button.disabled = true;
        document.getElementById('intro').classList.add('is-opening');
        startMusic();
        window.setTimeout(() => goTo(1), 390);
      });
      document.getElementById('enterScene').addEventListener('click', () => goTo(2));
      document.getElementById('fireworkButton').addEventListener('click', () => {
        burst(random(width * .15, width * .85), random(height * .18, height * .52), 100);
        setTimeout(() => burst(random(width * .2, width * .8), random(height * .2, height * .48), 65), 230);
      });
      canvas.addEventListener('pointerdown', event => {
        if (phase !== 2) return;
        burst(event.clientX, event.clientY, 82);
      });

      // Jingle Bells è un brano di pubblico dominio. La traccia locale usa un arrangiamento
      // originale di campanellini e accompagnamento, così non servono servizi esterni.
      const music = document.getElementById('christmasMusic');
      const musicButton = document.getElementById('musicButton');
      const musicLabel = musicButton.querySelector('span');
      music.volume = 0.42;
      let musicOn = false;

      function syncMusicUI() {
        musicOn = !music.paused && !music.ended;
        musicButton.setAttribute('aria-pressed', String(musicOn));
        musicButton.classList.toggle('music-playing', musicOn);
        musicLabel.textContent = musicOn ? 'Pausa Jingle Bells' : 'Jingle Bells · attiva';
      }

      async function startMusic() {
        try {
          // Il tentativo iniziale parte al caricamento; se il browser blocca l'autoplay,
          // il click su "Apri il tuo regalo" è il gesto che sblocca la riproduzione.
          await music.play();
          syncMusicUI();
          return true;
        } catch (error) {
          syncMusicUI();
          return false;
        }
      }

      music.addEventListener('play', syncMusicUI);
      music.addEventListener('pause', syncMusicUI);
      music.addEventListener('ended', syncMusicUI);

      musicButton.addEventListener('click', async () => {
        if (music.paused) {
          const started = await startMusic();
          if (!started) musicLabel.textContent = 'Tocca per attivare Jingle Bells';
        } else {
          music.pause();
        }
        syncMusicUI();
      });

      // Prova l'autoplay immediatamente: sarà attivo sui browser che lo consentono.
      // In Chrome/Safari con autoplay sonoro bloccato, partirà al primo tap sul regalo.
      startMusic();

      document.getElementById('shareButton').addEventListener('click', async () => {
        const name = window.prompt('A chi vuoi dedicare questi auguri?');
        if (!name || !name.trim()) return;
        const url = new URL(window.location.href);
        url.searchParams.set('a', name.trim().slice(0, 24));
        try {
          await navigator.clipboard.writeText(url.toString());
          const button = document.getElementById('shareButton');
          const original = button.innerHTML;
          button.textContent = '✓ Link copiato!';
          window.setTimeout(() => { button.innerHTML = original; }, 2200);
        } catch (error) {
          window.prompt('Copia questo link e invialo:', url.toString());
        }
      });

      window.addEventListener('resize', resize, { passive: true });
      resize();
      requestAnimationFrame(drawFrame);
    })();
