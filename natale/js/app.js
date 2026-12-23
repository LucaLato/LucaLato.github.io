(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const audio = $('jingleBells');
  const musicToggle = $('musicToggle');
  const musicIcon = $('musicIcon');
  let musicWanted = true;
  let currentDedication = {
    sender: 'Luca',
    recipient: '',
    message: 'Che il tuo Natale sia pieno di luce, calore, sorrisi sinceri e momenti da ricordare. E che il nuovo anno ti porti tante belle sorprese!',
    photo: ''
  };
  let photoDataUrl = '';
  let snowEnabled = true;
  let scratchContext = null;
  let scratchDrawing = false;
  let scratchMoves = 0;
  let scratchDone = false;
  let toastTimer = 0;
  let wishTimer = 0;
  const fireworks = [];
  const snow = [];
  const stars = [];
  const fxCanvas = $('fx-canvas');
  const fx = fxCanvas.getContext('2d');

  // --------------------------
  // Small UI helpers
  // --------------------------
  function showToast(message) {
    const toast = $('toast');
    toast.textContent = message;
    toast.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('show'), 2900);
  }

  function showWishToast(message) {
    const toast = $('wishToast');
    toast.textContent = message;
    toast.classList.add('show');
    window.clearTimeout(wishTimer);
    wishTimer = window.setTimeout(() => toast.classList.remove('show'), 3600);
  }

  function showScene(sceneId) {
    document.querySelectorAll('.scene').forEach((scene) => {
      const active = scene.id === sceneId;
      scene.classList.toggle('is-active', active);
      scene.setAttribute('aria-hidden', active ? 'false' : 'true');
    });
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  }

  function startMusic() {
    if (!musicWanted) return;
    const promise = audio.play();
    if (promise && typeof promise.then === 'function') {
      promise.then(() => {
        musicToggle.setAttribute('aria-label', 'Metti in pausa la musica');
        musicToggle.title = 'Metti in pausa la musica';
        musicIcon.textContent = '♫';
        musicToggle.classList.add('is-playing');
      }).catch(() => {
        musicToggle.setAttribute('aria-label', 'Avvia Jingle Bells');
        musicToggle.title = 'Tocca per avviare Jingle Bells';
        musicToggle.classList.remove('is-playing');
      });
    }
  }

  function toggleMusic() {
    if (audio.paused) {
      musicWanted = true;
      startMusic();
    } else {
      musicWanted = false;
      audio.pause();
      musicIcon.textContent = '♪';
      musicToggle.classList.remove('is-playing');
      musicToggle.setAttribute('aria-label', 'Riprendi la musica');
      musicToggle.title = 'Riprendi la musica';
    }
  }

  musicToggle.addEventListener('click', toggleMusic);
  // Browser permitting, Jingle Bells starts on page load. If autoplay is blocked,
  // it starts on the first intentional interaction (for example opening the gift).
  startMusic();
  document.addEventListener('pointerdown', () => {
    if (musicWanted && audio.paused) startMusic();
  }, { once: true, passive: true });

  // --------------------------
  // Dedication data in the URL fragment (no server / no database)
  // --------------------------
  function bytesToBase64Url(bytes) {
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function base64UrlToBytes(value) {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function encodeDedication(payload) {
    const clean = {
      v: 1,
      sender: String(payload.sender || 'Qualcuno').trim().slice(0, 32),
      recipient: String(payload.recipient || 'Una persona speciale').trim().slice(0, 32),
      message: String(payload.message || '').trim().slice(0, 420),
      photo: payload.photo || ''
    };
    const bytes = new TextEncoder().encode(JSON.stringify(clean));
    return 'd=' + bytesToBase64Url(bytes);
  }

  function decodeDedication() {
    const match = window.location.hash.match(/^#d=([A-Za-z0-9_-]+)$/);
    if (!match) return null;
    try {
      const decoded = new TextDecoder().decode(base64UrlToBytes(match[1]));
      const data = JSON.parse(decoded);
      if (!data || data.v !== 1) return null;
      return {
        sender: String(data.sender || 'Qualcuno').slice(0, 32),
        recipient: String(data.recipient || 'Una persona speciale').slice(0, 32),
        message: String(data.message || '').slice(0, 420),
        photo: typeof data.photo === 'string' && data.photo.startsWith('data:image/') ? data.photo : ''
      };
    } catch (error) {
      console.warn('Link dedica non valido:', error);
      return null;
    }
  }

  function renderDedication(data) {
    currentDedication = data;
    $('letterTitle').textContent = data.recipient || 'Una persona speciale';
    $('scratchMessage').textContent = data.message || 'Che il tuo Natale sia pieno di luce, sorrisi e belle sorprese!';
    $('scratchFrom').textContent = 'Con affetto, ' + (data.sender || 'qualcuno che ti vuole bene');
    $('finalTitle').textContent = 'Buon Natale, ' + (data.recipient || 'a te');
    $('finalMessage').textContent = data.message || 'Che la luce di queste feste illumini ogni tuo desiderio.';
    $('finalSignature').textContent = 'Con affetto, ' + (data.sender || 'qualcuno che ti vuole bene');
    if (data.photo) {
      $('scratchPhoto').src = data.photo;
      $('scratchPhoto').classList.remove('hidden');
      $('finalPhoto').src = data.photo;
      $('finalPhotoFrame').classList.remove('hidden');
    } else {
      $('scratchPhoto').removeAttribute('src');
      $('scratchPhoto').classList.add('hidden');
      $('finalPhoto').removeAttribute('src');
      $('finalPhotoFrame').classList.add('hidden');
    }
  }

  const incomingDedication = decodeDedication();
  if (incomingDedication) {
    renderDedication(incomingDedication);
  }

  // --------------------------
  // Open the present: drag the bow or use the accessible button
  // --------------------------
  let dragStartX = null;
  let dragCurrentX = 0;
  const bow = $('bowHandle');

  function openGift() {
    if ($('giftBox').classList.contains('opened')) return;
    startMusic();
    $('giftBox').classList.add('opened');
    $('giftInstruction').textContent = 'La sorpresa si sta aprendo...';
    $('openGift').disabled = true;
    burstAt(window.innerWidth / 2, window.innerHeight * 0.55, 34, ['#ffe3a2', '#f7c76d', '#fff8e9']);
    window.setTimeout(() => {
      showScene('letterScene');
      initScratchCard();
    }, prefersReducedMotion ? 180 : 880);
  }

  $('openGift').addEventListener('click', openGift);
  bow.addEventListener('pointerdown', (event) => {
    dragStartX = event.clientX;
    dragCurrentX = 0;
    bow.setPointerCapture(event.pointerId);
  });
  bow.addEventListener('pointermove', (event) => {
    if (dragStartX === null) return;
    dragCurrentX = event.clientX - dragStartX;
    const bounded = Math.max(-12, Math.min(115, dragCurrentX));
    bow.style.transform = `translateX(${bounded}px) rotate(${bounded * 0.8}deg)`;
    $('giftInstruction').textContent = dragCurrentX > 25 ? 'Ancora un po’...' : 'Trascina il fiocco verso destra';
  });
  function finishBowDrag() {
    if (dragStartX === null) return;
    const shouldOpen = dragCurrentX > 58;
    dragStartX = null;
    bow.style.transform = '';
    if (shouldOpen) openGift();
    else $('giftInstruction').textContent = 'Trascina il fiocco per scartare';
  }
  bow.addEventListener('pointerup', finishBowDrag);
  bow.addEventListener('pointercancel', finishBowDrag);
  bow.addEventListener('lostpointercapture', finishBowDrag);

  // --------------------------
  // Scratch-card interaction
  // --------------------------
  function paintScratchSurface() {
    const canvas = $('scratchCanvas');
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    scratchContext = canvas.getContext('2d', { willReadFrequently: true });
    scratchContext.setTransform(dpr, 0, 0, dpr, 0, 0);
    const gradient = scratchContext.createLinearGradient(0, 0, rect.width, rect.height);
    gradient.addColorStop(0, '#d4c7b1');
    gradient.addColorStop(.42, '#f4eee3');
    gradient.addColorStop(1, '#b8aa96');
    scratchContext.fillStyle = gradient;
    scratchContext.fillRect(0, 0, rect.width, rect.height);
    scratchContext.strokeStyle = 'rgba(255,255,255,.34)';
    scratchContext.lineWidth = 1;
    for (let y = 8; y < rect.height; y += 14) {
      scratchContext.beginPath();
      scratchContext.moveTo(0, y);
      scratchContext.lineTo(rect.width, y + 3);
      scratchContext.stroke();
    }
    scratchContext.fillStyle = 'rgba(91,75,60,.75)';
    scratchContext.textAlign = 'center';
    scratchContext.textBaseline = 'middle';
    scratchContext.font = '800 12px DM Sans, sans-serif';
    scratchContext.fillText('GRATTA QUI', rect.width / 2, rect.height / 2 - 7);
    scratchContext.font = '24px Georgia, serif';
    scratchContext.fillText('✧', rect.width / 2, rect.height / 2 + 23);
    scratchContext.globalCompositeOperation = 'destination-out';
  }

  function initScratchCard() {
    scratchDone = false;
    scratchMoves = 0;
    $('scratchWrap').classList.remove('scratched');
    $('skipScratch').classList.remove('hidden');
    $('toFinal').classList.add('hidden');
    $('scratchProgress').textContent = 'La sorpresa è ancora nascosta...';
    paintScratchSurface();
  }

  function scratchPosition(event) {
    const rect = $('scratchCanvas').getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function scratchAt(event) {
    if (!scratchContext || scratchDone) return;
    const pos = scratchPosition(event);
    scratchContext.lineWidth = 36;
    scratchContext.lineCap = 'round';
    scratchContext.lineJoin = 'round';
    scratchContext.strokeStyle = 'rgba(0,0,0,1)';
    if (scratchAt.last) {
      scratchContext.beginPath();
      scratchContext.moveTo(scratchAt.last.x, scratchAt.last.y);
      scratchContext.lineTo(pos.x, pos.y);
      scratchContext.stroke();
    } else {
      scratchContext.beginPath();
      scratchContext.arc(pos.x, pos.y, 18, 0, Math.PI * 2);
      scratchContext.fill();
    }
    scratchAt.last = pos;
    scratchMoves += 1;
    if (scratchMoves % 5 === 0) checkScratchProgress();
  }
  scratchAt.last = null;

  function checkScratchProgress() {
    if (scratchDone || !$('scratchCanvas').width) return;
    const canvas = $('scratchCanvas');
    const data = scratchContext.getImageData(0, 0, canvas.width, canvas.height).data;
    const stepX = Math.max(8, Math.floor(canvas.width / 55));
    const stepY = Math.max(8, Math.floor(canvas.height / 18));
    let samples = 0;
    let cleared = 0;
    for (let y = 0; y < canvas.height; y += stepY) {
      for (let x = 0; x < canvas.width; x += stepX) {
        const alpha = data[(y * canvas.width + x) * 4 + 3];
        samples += 1;
        if (alpha < 110) cleared += 1;
      }
    }
    const percent = samples ? Math.round((cleared / samples) * 100) : 0;
    $('scratchProgress').textContent = percent > 20 ? 'Ci sei quasi... continua a grattare!' : 'La sorpresa è ancora nascosta...';
    if (percent >= 37) revealScratch();
  }

  function revealScratch() {
    if (scratchDone) return;
    scratchDone = true;
    $('scratchWrap').classList.add('scratched');
    $('skipScratch').classList.add('hidden');
    $('toFinal').classList.remove('hidden');
    $('scratchProgress').textContent = '✨ Hai scoperto il tuo augurio!';
    burstAt(window.innerWidth / 2, window.innerHeight * .42, 24, ['#f2cd84', '#fff1c9', '#df8c67']);
  }

  const scratchCanvas = $('scratchCanvas');
  scratchCanvas.addEventListener('pointerdown', (event) => {
    if (scratchDone) return;
    scratchDrawing = true;
    scratchAt.last = null;
    scratchCanvas.setPointerCapture(event.pointerId);
    scratchAt(event);
  });
  scratchCanvas.addEventListener('pointermove', (event) => {
    if (scratchDrawing) scratchAt(event);
  });
  function stopScratch() {
    scratchDrawing = false;
    scratchAt.last = null;
    if (!scratchDone) checkScratchProgress();
  }
  scratchCanvas.addEventListener('pointerup', stopScratch);
  scratchCanvas.addEventListener('pointercancel', stopScratch);
  $('skipScratch').addEventListener('click', revealScratch);
  $('toFinal').addEventListener('click', () => {
    showScene('finalScene');
    burstAt(window.innerWidth * .25, window.innerHeight * .28, 42);
    burstAt(window.innerWidth * .75, window.innerHeight * .22, 42);
  });
  window.addEventListener('resize', () => {
    if ($('letterScene').classList.contains('is-active') && !scratchDone) paintScratchSurface();
  });

  // --------------------------
  // Photo compression and dedication composer
  // --------------------------
  const photoInput = $('dedicationPhoto');
  photoInput.addEventListener('change', () => {
    const file = photoInput.files && photoInput.files[0];
    if (!file) {
      photoDataUrl = '';
      $('photoLabel').textContent = 'Scegli una foto dal dispositivo';
      $('uploadPreview').classList.add('hidden');
      return;
    }
    if (!file.type.startsWith('image/')) {
      photoInput.value = '';
      showToast('Scegli un file immagine valido.');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      photoInput.value = '';
      showToast('La foto originale deve essere inferiore a 12 MB.');
      return;
    }
    photoDataUrl = '';
    $('photoLabel').textContent = file.name;
    $('uploadPreview').src = URL.createObjectURL(file);
    $('uploadPreview').classList.remove('hidden');
  });

  async function compressPhoto(file) {
    if (!('createImageBitmap' in window)) throw new Error('Il browser non supporta la compressione delle immagini.');
    const bitmap = await createImageBitmap(file);
    const maxBytes = 23500;
    const sizes = [520, 460, 400, 340, 300, 260, 230, 200];
    const qualities = [.72, .62, .53, .44, .36];
    let bestBlob = null;
    for (const maxSide of sizes) {
      const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, width, height);
      context.drawImage(bitmap, 0, 0, width, height);
      for (const quality of qualities) {
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
        if (blob && blob.size > 0) {
          bestBlob = blob;
          if (blob.size <= maxBytes) {
            bitmap.close();
            return await blobToDataUrl(blob);
          }
        }
      }
    }
    bitmap.close();
    if (!bestBlob || bestBlob.size > 42000) {
      throw new Error('Questa foto non si comprime abbastanza. Prova con un’immagine più piccola o crea il link senza foto.');
    }
    return await blobToDataUrl(bestBlob);
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Non riesco a leggere la foto selezionata.'));
      reader.readAsDataURL(blob);
    });
  }

  function openComposer() {
    $('composerModal').classList.remove('hidden');
    $('shareResult').classList.add('hidden');
    $('dedicationForm').classList.remove('hidden');
    $('senderName').value = currentDedication.sender || 'Luca';
    $('recipientName').value = '';
    $('dedicationMessage').value = 'Ti auguro un Natale pieno di luce, sorrisi e momenti speciali. Che il nuovo anno ti porti tutto ciò che desideri!';
    $('dedicationForm').querySelector('#recipientName').focus({ preventScroll: true });
  }

  function closeComposer() {
    $('composerModal').classList.add('hidden');
  }

  $('makeTop').addEventListener('click', openComposer);
  $('createAnother').addEventListener('click', openComposer);
  $('closeComposer').addEventListener('click', closeComposer);
  $('composerModal').addEventListener('pointerdown', (event) => {
    if (event.target === $('composerModal')) closeComposer();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !$('composerModal').classList.contains('hidden')) closeComposer();
  });
  $('editDedication').addEventListener('click', () => {
    $('shareResult').classList.add('hidden');
    $('dedicationForm').classList.remove('hidden');
  });

  $('dedicationForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const sender = $('senderName').value.trim();
    const recipient = $('recipientName').value.trim();
    const message = $('dedicationMessage').value.trim();
    if (!sender || !recipient || !message) {
      showToast('Completa il mittente, il destinatario e il messaggio.');
      return;
    }
    const submitButton = $('generateLink');
    submitButton.disabled = true;
    submitButton.textContent = photoInput.files && photoInput.files[0] ? 'Preparo e comprimo la foto…' : 'Creo il tuo link…';
    try {
      let photo = '';
      const file = photoInput.files && photoInput.files[0];
      if (file) {
        photo = await compressPhoto(file);
      }
      const payload = { sender, recipient, message, photo };
      const encoded = encodeDedication(payload);
      const url = window.location.href.split('#')[0] + '#' + encoded;
      currentDedication = payload;
      photoDataUrl = photo;
      $('generatedUrl').value = url;
      $('linkNote').textContent = photo
        ? 'Foto compressa e incorporata. Il link è più lungo del normale: condividilo come messaggio completo.'
        : 'Il link contiene la dedica. Nessun dato viene caricato su un database.';
      $('dedicationForm').classList.add('hidden');
      $('shareResult').classList.remove('hidden');
      showToast('La tua dedica è pronta da condividere!');
    } catch (error) {
      showToast(error && error.message ? error.message : 'Non sono riuscito a creare il link.');
    } finally {
      submitButton.disabled = false;
      submitButton.innerHTML = 'Genera il link della dedica <span>✧</span>';
    }
  });

  async function copyGeneratedLink() {
    const value = $('generatedUrl').value;
    try {
      await navigator.clipboard.writeText(value);
      showToast('Link copiato! Ora puoi inviarlo.');
    } catch (error) {
      $('generatedUrl').focus();
      $('generatedUrl').select();
      showToast('Seleziona il link e copialo con Ctrl+C.');
    }
  }
  $('copyLink').addEventListener('click', copyGeneratedLink);

  async function shareUrl(url, title, text) {
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (error) {
        if (error && error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast('Link copiato negli appunti!');
    } catch (error) {
      showToast('Usa il pulsante Copia per condividere il link.');
    }
  }

  $('nativeShare').addEventListener('click', () => {
    shareUrl($('generatedUrl').value, 'Una dedica di Natale', 'Ti hanno preparato una sorpresa di Natale!');
  });

  function currentShareUrl() {
    if (window.location.hash.startsWith('#d=')) return window.location.href;
    return window.location.href.split('#')[0] + '#' + encodeDedication(currentDedication);
  }
  $('shareCurrent').addEventListener('click', () => {
    shareUrl(currentShareUrl(), 'Buon Natale!', 'Apri questa piccola sorpresa di Natale.');
  });

  // --------------------------
  // Snow, stars, fireworks and wishes
  // --------------------------
  function resizeFx() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    fxCanvas.width = Math.round(window.innerWidth * dpr);
    fxCanvas.height = Math.round(window.innerHeight * dpr);
    fxCanvas.style.width = window.innerWidth + 'px';
    fxCanvas.style.height = window.innerHeight + 'px';
    fx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = prefersReducedMotion ? 45 : Math.min(165, Math.max(70, Math.round(window.innerWidth / 7)));
    snow.length = 0;
    for (let i = 0; i < count; i += 1) {
      snow.push({ x: Math.random() * window.innerWidth, y: Math.random() * window.innerHeight, r: .7 + Math.random() * 2.2, speed: .35 + Math.random() * 1.1, drift: Math.random() * 1.3, phase: Math.random() * 7 });
    }
    stars.length = 0;
    for (let i = 0; i < 75; i += 1) stars.push({ x: Math.random() * window.innerWidth, y: Math.random() * window.innerHeight * .75, r: .4 + Math.random() * 1.1, phase: Math.random() * 8 });
    if ($('letterScene').classList.contains('is-active') && !scratchDone) paintScratchSurface();
  }

  function launchFirework(x, y, count = 72, palette = ['#ffda88', '#fff1ce', '#ee8790', '#8dd8d0', '#95baff']) {
    const colour = palette[Math.floor(Math.random() * palette.length)];
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.1 + Math.random() * 4.1;
      fireworks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, decay: .008 + Math.random() * .012, size: 1 + Math.random() * 2, color: Math.random() > .25 ? colour : palette[Math.floor(Math.random() * palette.length)] });
    }
  }

  function burstAt(x, y, count = 60, palette) {
    launchFirework(x, y, count, palette);
  }

  function animateFx(time) {
    const width = window.innerWidth;
    const height = window.innerHeight;
    fx.clearRect(0, 0, width, height);
    const t = time * .001;
    for (const star of stars) {
      const alpha = .2 + (Math.sin(t * 1.7 + star.phase) + 1) * .28;
      fx.globalAlpha = alpha;
      fx.fillStyle = '#fff6db';
      fx.beginPath();
      fx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      fx.fill();
    }
    if (snowEnabled) {
      fx.fillStyle = '#fff';
      for (const flake of snow) {
        if (!prefersReducedMotion) {
          flake.y += flake.speed;
          flake.x += Math.sin(t + flake.phase) * .35 + flake.drift * .12;
        }
        if (flake.y > height + 5) { flake.y = -7; flake.x = Math.random() * width; }
        if (flake.x > width + 5) flake.x = -5;
        if (flake.x < -5) flake.x = width + 5;
        fx.globalAlpha = .35 + flake.r * .15;
        fx.beginPath();
        fx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
        fx.fill();
      }
    }
    for (let i = fireworks.length - 1; i >= 0; i -= 1) {
      const p = fireworks[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += .035;
      p.vx *= .992;
      p.life -= p.decay;
      if (p.life <= 0) { fireworks.splice(i, 1); continue; }
      fx.globalAlpha = Math.max(0, p.life);
      fx.fillStyle = p.color;
      fx.beginPath();
      fx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      fx.fill();
    }
    fx.globalAlpha = 1;
    requestAnimationFrame(animateFx);
  }

  resizeFx();
  window.addEventListener('resize', resizeFx);
  requestAnimationFrame(animateFx);

  $('fireworksButton').addEventListener('click', () => {
    launchFirework(window.innerWidth * (.25 + Math.random() * .5), window.innerHeight * (.2 + Math.random() * .28));
    launchFirework(window.innerWidth * (.25 + Math.random() * .5), window.innerHeight * (.18 + Math.random() * .3), 52);
  });
  $('wishButton').addEventListener('click', () => {
    const wish = window.prompt('Esprimi un desiderio. Non serve scriverlo a nessuno: è solo tuo.');
    if (wish === null) return;
    launchFirework(window.innerWidth * .5, window.innerHeight * .28, 95, ['#ffe49c', '#fff8e8', '#f2c56e']);
    showWishToast(wish.trim() ? 'Il tuo desiderio è affidato a una stella ✨' : 'Una stella brillerà per il tuo desiderio ✨');
  });
  $('snowButton').addEventListener('click', () => {
    snowEnabled = !snowEnabled;
    $('snowStatus').textContent = snowEnabled ? 'Lascia cadere i fiocchi' : 'Neve in pausa';
    $('snowButton').classList.toggle('is-off', !snowEnabled);
  });
  $('finalScene').addEventListener('click', (event) => {
    const interactive = event.target.closest('button, a, input, textarea');
    if (interactive) return;
    launchFirework(event.clientX, event.clientY, 48);
  });

  // Replay from the beginning with the same dedication.
  $('restartButton').addEventListener('click', () => {
    $('giftBox').classList.remove('opened');
    $('openGift').disabled = false;
    $('giftInstruction').textContent = 'Trascina il fiocco per scartare';
    $('giftLid').style.transform = '';
    $('bowHandle').style.transform = '';
    showScene('introScene');
  });
  $('brandHome').addEventListener('click', (event) => {
    event.preventDefault();
    $('restartButton').click();
  });

  // Initial presentation: the scene starts immediately; the recipient can open the gift.
  if (!incomingDedication && window.location.hash) {
    showToast('Questo link di dedica non è valido o è incompleto.');
  }
})();
