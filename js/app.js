(() => {
  'use strict';
  const game = new window.PoolGame();
  const canvas = document.getElementById('pool-canvas');
  const ctx = canvas.getContext('2d');
  const speechCanvas = document.getElementById('speech-canvas');
  const speechCtx = speechCanvas.getContext('2d');
  const bedLayer = document.getElementById('beds');
  const playerPanel = document.getElementById('players');
  const start = document.getElementById('start');
  const music = document.getElementById('background-music');
  const musicStatus = document.getElementById('music-status');
  music.volume = .35;
  const breakfast = document.getElementById('dining-room');
  const diningRoom = window.PoolDiningRoom;
  breakfast.style.left = `${diningRoom.x / 12}%`;
  breakfast.style.top = `${diningRoom.y / 7.8}%`;
  breakfast.style.width = `${diningRoom.width / 12}%`;
  breakfast.style.height = `${diningRoom.height / 7.8}%`;
  const status = document.getElementById('status');
  let bedButtons = [];
  let cards = [];
  let layout = null;
  const logos = new Map();

  if (!ctx || !speechCtx) {
    status.textContent = 'This browser does not support Canvas. Open the game in a modern browser.';
    start.disabled = true;
    return;
  }

  function createUI() {
    layout = game.beds;
    bedLayer.replaceChildren();
    bedButtons = game.beds.map((bed) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'bed';
      button.style.left = `${bed.x / 12}%`;
      button.style.top = `${bed.y / 7.8}%`;
      button.style.setProperty('--angle', `${bed.angle}rad`);
      button.innerHTML = `<span class="bed-number">${String(bed.id + 1).padStart(2, '0')}</span>`;
      button.addEventListener('click', () => { game.select(bed.id); syncUI(); });
      bedLayer.append(button);
      return button;
    });
    playerPanel.replaceChildren();
    cards = game.players.map((player) => {
      const card = document.createElement('div');
      card.className = 'player-card';
      card.style.setProperty('--color', player.brand.color);
      const heading = document.createElement('strong');
      const swatch = document.createElement('span');
      swatch.className = 'swatch';
      heading.append(swatch, `${player.brand.name}${player.id === 0 ? ' (you)' : ''}`);
      const logo = createLogo(player.brand);
      logo.className = 'player-logo';
      const count = document.createElement('span');
      card.append(logo, heading, count);
      playerPanel.append(card);
      return count;
    });
  }

  function syncUI() {
    if (layout !== game.beds) createUI();
    document.getElementById('round').textContent = game.round;
    document.getElementById('available').textContent = `${game.available.length} / ${game.beds.length}`;
    document.getElementById('towels').textContent = `${game.players[0].placed} / 6`;
    const elapsedSeconds = Math.floor(game.elapsedTime);
    document.getElementById('elapsed-time').textContent =
      `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${String(elapsedSeconds % 60).padStart(2, '0')}`;
    if (status.textContent !== game.message) status.textContent = game.message;
    start.disabled = !['ready', 'lost'].includes(game.phase);
    start.textContent = game.phase === 'lost' ? 'Try again' : 'Start';
    breakfast.disabled = game.phase !== 'playing' || game.players[0].placed !== 6;
    const diningLabel = game.breakfast ? 'You are at breakfast'
      : game.players[0].placed === 6 ? 'Click the dining room to go to breakfast'
        : 'Place all six towels before going to breakfast';
    breakfast.title = diningLabel;
    breakfast.setAttribute('aria-label', diningLabel);
    game.players.forEach((player, id) => {
      cards[id].textContent = `${player.placed} / 6 placed${player.dining ? player.path.length ? ' · To breakfast' : ' · Dining' : ''}`;
    });
    game.beds.forEach((bed, id) => {
      const button = bedButtons[id];
      button.disabled = game.phase !== 'playing' || game.players[0].placed === 6;
      button.title = 'Click to walk to this lounger. Placement is checked on arrival.';
      button.classList.toggle('target', game.players[0].target === id);
      const owner = bed.owner === null ? null : game.players[bed.owner].brand;
      button.setAttribute('aria-label', `Lounger ${id + 1}, ${bed.side} side: ${owner ? `claimed by ${owner.name}` : 'available'}${game.players[0].target === id ? ', you are walking here' : ''}`);
      if (button.dataset.owner !== String(bed.owner)) {
        button.dataset.owner = String(bed.owner);
        button.querySelector('.towel')?.remove();
        if (owner) {
          const towel = document.createElement('span');
          towel.className = 'towel';
          towel.style.setProperty('--towel', owner.towel);
          towel.style.setProperty('--ink', owner.ink);
          const logo = createLogo(owner);
          logo.className = 'towel-logo';
          if (bed.owner === 0) {
            logo.classList.add('towel-logo-bear');
            logo.style.backgroundColor = owner.towel;
          }
          towel.append(logo);
          button.append(towel);
        }
      }
    });
  }

  function createLogo(brand) {
    const image = logos.get(brand.logo).cloneNode();
    image.alt = `${brand.name} logo`;
    image.style.backgroundColor = brand.logoBackground;
    return image;
  }

  function drawLogo(brand, x, y, width, height) {
    const image = logos.get(brand.logo);
    const scale = Math.min((width - 4) / image.naturalWidth, (height - 4) / image.naturalHeight);
    rounded(x, y, width, height, 2, brand.logoBackground);
    const imageWidth = image.naturalWidth * scale;
    const imageHeight = image.naturalHeight * scale;
    ctx.drawImage(image, x + (width - imageWidth) / 2, y + (height - imageHeight) / 2, imageWidth, imageHeight);
  }

  function rounded(x, y, width, height, radius, fill, stroke) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
  }

  function palm(x, y, scale, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(angle);
    ctx.fillStyle = '#243b3720';
    ctx.beginPath();
    ctx.ellipse(15, 18, 52, 30, .4, 0, Math.PI * 2);
    ctx.fill();
    for (let leaf = 0; leaf < 7; leaf++) {
      ctx.rotate(Math.PI * 2 / 7);
      ctx.fillStyle = leaf % 2 ? '#487e54' : '#619460';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(18, -25, 60, -8);
      ctx.quadraticCurveTo(28, 7, 0, 0);
      ctx.fill();
      ctx.strokeStyle = '#315a3b';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(50, -8);
      ctx.stroke();
    }
    ctx.fillStyle = '#a98951';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function umbrella(x, y, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#243b371b';
    ctx.beginPath();
    ctx.arc(7, 9, 36, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 32, i * Math.PI / 4, (i + 1) * Math.PI / 4);
      ctx.closePath();
      ctx.fillStyle = i % 2 ? '#fff7e3' : color;
      ctx.fill();
    }
    ctx.fillStyle = '#a78353';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSharkFin(time) {
    const orbit = time * .38;
    const radiusX = 190;
    const radiusY = 112;
    const x = 600 + Math.cos(orbit) * radiusX;
    const y = 385 + Math.sin(orbit) * radiusY;
    const angle = Math.atan2(Math.cos(orbit) * radiusY, -Math.sin(orbit) * radiusX);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha = .78;
    ctx.fillStyle = '#397781';
    ctx.strokeStyle = '#285a63';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-24, -2);
    ctx.lineTo(-37, -11);
    ctx.lineTo(-34, 0);
    ctx.lineTo(-37, 11);
    ctx.lineTo(-24, 3);
    ctx.quadraticCurveTo(-7, 13, 14, 7);
    ctx.lineTo(28, 0);
    ctx.lineTo(14, -7);
    ctx.quadraticCurveTo(-7, -13, -24, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-10, -8);
    ctx.lineTo(-3, -25);
    ctx.quadraticCurveTo(1, -28, 4, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-5, 9);
    ctx.lineTo(2, 22);
    ctx.lineTo(9, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(17, -2, 1.5, 0, Math.PI * 2);
    ctx.fillStyle = '#172f35';
    ctx.fill();
    ctx.strokeStyle = '#d1f0e9';
    ctx.lineWidth = 1;
    for (let gill = 0; gill < 3; gill++) {
      ctx.beginPath();
      ctx.moveTo(6 + gill * 3, -5);
      ctx.lineTo(5 + gill * 3, -1);
      ctx.stroke();
    }
    ctx.strokeStyle = '#c3e4de';
    ctx.beginPath();
    ctx.moveTo(26, 2);
    ctx.quadraticCurveTo(19, 6, 11, 5);
    ctx.stroke();
    ctx.restore();
  }

  function drawScene(animationTime) {
    ctx.clearRect(0, 0, 1200, 780);
    ctx.fillStyle = '#789b68';
    ctx.fillRect(0, 0, 1200, 780);
    rounded(45, 55, 1110, 690, 50, '#d8c5a1');
    rounded(63, 73, 1074, 654, 38, '#eee2c9');
    ctx.strokeStyle = '#d9ccb4';
    ctx.lineWidth = 1;
    for (let x = 80; x < 1130; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 78); ctx.lineTo(x, 723); ctx.stroke();
    }
    for (let y = 100; y < 725; y += 40) {
      ctx.beginPath(); ctx.moveTo(68, y); ctx.lineTo(1132, y); ctx.stroke();
    }
    rounded(328, 223, 554, 334, 75, '#6b80682b');
    rounded(325, 220, 550, 330, 72, '#fff8e6', '#c8b899');
    const water = ctx.createLinearGradient(340, 235, 850, 535);
    water.addColorStop(0, '#61c9ce');
    water.addColorStop(1, '#249fae');
    rounded(340, 235, 520, 300, 60, water, '#26929f');
    ctx.save();
    ctx.beginPath(); ctx.roundRect(340, 235, 520, 300, 60); ctx.clip();
    ctx.strokeStyle = '#ffffff30';
    for (let y = 247; y < 540; y += 22) {
      ctx.beginPath();
      for (let x = 330; x <= 875; x += 8) {
        const waveY = y + Math.sin(x / 30 + game.time * .9 + y) * 4;
        if (x === 330) ctx.moveTo(x, waveY); else ctx.lineTo(x, waveY);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff14';
    for (let x = 350; x < 860; x += 25) {
      ctx.beginPath(); ctx.moveTo(x, 235); ctx.lineTo(x, 535); ctx.stroke();
    }
    drawSharkFin(animationTime);
    rounded(360, 337, 35, 95, 10, '#bce5d485');
    rounded(360, 348, 24, 73, 8, '#d6eee485');
    ctx.fillStyle = '#ffffffbd';
    ctx.textAlign = 'center';
    ctx.font = 'italic 36px Georgia';
    ctx.fillText('Club Tropicana', 600, 385);
    ctx.font = '10px Arial';
    ctx.fillText('NO TOWEL RESERVATIONS', 600, 410);
    // An inflatable ring and its shadow.
    ctx.lineWidth = 13;
    ctx.strokeStyle = '#126e8330';
    ctx.beginPath(); ctx.arc(747, 305, 24, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#f3ac8b';
    ctx.beginPath(); ctx.arc(743, 300, 24, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fff8e1';
    ctx.beginPath(); ctx.arc(743, 300, 24, .2, 1.2); ctx.stroke();
    ctx.restore();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#9daca5';
    for (const x of [557, 580]) {
      ctx.beginPath(); ctx.moveTo(x, 531); ctx.lineTo(x, 553); ctx.stroke();
    }
    for (const y of [535, 544, 553]) {
      ctx.beginPath(); ctx.moveTo(557, y); ctx.lineTo(580, y); ctx.stroke();
    }
    ctx.lineWidth = 1;
    umbrella(270, 345, '#d68a6a');
    umbrella(933, 432, '#89a675');
    umbrella(600, 78, '#d8b56e');
    umbrella(720, 708, '#d68a6a');
    palm(48, 55, 1.3, .3);
    palm(1152, 54, 1.2, 2);
    palm(46, 729, 1.1, 4);
    palm(1150, 730, 1.3, 1);
    ctx.fillStyle = '#766c52';
    ctx.font = 'bold 11px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('SUNNY SIDE', 330, 84);
    ctx.fillText('GARDEN SIDE', 890, 711);
    drawDiningRoom();
  }

  function drawDiningRoom() {
    const room = window.PoolDiningRoom;
    rounded(room.x + 4, room.y + 4, room.width, room.height, 8, '#243b3730');
    rounded(room.x, room.y, room.width, room.height, 8, '#c69466', '#a77a51');
    rounded(room.x + 5, room.y + 5, room.width - 10, room.height - 10, 4, '#fbefd9');
    ctx.strokeStyle = '#e4d4b8';
    ctx.lineWidth = 1;
    for (let x = room.x + 12; x < room.x + room.width - 5; x += 16) {
      ctx.beginPath(); ctx.moveTo(x, room.y + 5); ctx.lineTo(x, room.y + room.height - 5); ctx.stroke();
    }
    rounded(56, 714, 28, 52, 3, '#9c7251');
    rounded(59, 717, 22, 46, 2, '#e9d2ad');
    for (const y of [726, 739, 752]) {
      rounded(61, y - 4, 10, 8, 2, '#fffaf0');
      rounded(63, y - 2, 6, 4, 2, y === 726 ? '#e8a949' : '#b9814c');
      rounded(74, y - 3, 4, 6, 1, y === 739 ? '#6f4634' : '#edb853');
    }
    for (const x of [120, 193, 266]) {
      rounded(x - 9, 725, 18, 14, 3, '#81a288');
      rounded(x - 9, 754, 18, 14, 3, '#81a288');
      rounded(x - 22, 739, 44, 15, 4, '#c6a178');
      rounded(x - 20, 740, 40, 12, 3, '#fffaf0');
      for (const plateX of [x - 10, x + 10]) {
        ctx.fillStyle = '#e9e4d8';
        ctx.beginPath(); ctx.arc(plateX, 746, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#dba453';
        ctx.beginPath(); ctx.arc(plateX, 746, 2, 0, Math.PI * 2); ctx.fill();
      }
      rounded(x - 2, 742, 4, 6, 1, '#719575');
    }
    // A striped canopy, windows and an open entrance distinguish the restaurant from the deck.
    for (let x = 55; x < 305; x += 10) rounded(x, 705, 10, 9, 1, x % 20 === 15 ? '#d8896c' : '#fff4dc');
    rounded(147, 703, 100, 13, 3, '#315b49');
    ctx.fillStyle = '#fff8e6';
    ctx.font = 'bold 8px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('BREAKFAST BISTRO', 197, 712);
    rounded(303, 728, 8, 27, 0, '#fbefd9');
    for (const y of [722, 755]) rounded(49, y, 5, 12, 1, '#8ac2c4');
    ctx.fillStyle = '#487e54';
    for (const x of [93, 296]) {
      ctx.beginPath(); ctx.arc(x, 722, 5, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawActor(actor, staff = false) {
    ctx.save();
    ctx.translate(actor.x, actor.y);
    const seated = !staff && actor.dining && actor.path.length === 0;
    if (seated) ctx.scale(.65, .65);
    const bounce = actor.walking ? Math.sin(game.time * 15 + (actor.id || 0)) * 2 : 0;
    ctx.fillStyle = '#263e3730';
    ctx.beginPath(); ctx.ellipse(3, 10, 12, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(0, bounce);
    ctx.fillStyle = '#3a4f50';
    ctx.fillRect(-8, 8, 5, 7);
    ctx.fillRect(3, 8, 5, 7);
    rounded(-11, -4, 22, 20, 8, staff ? '#255765' : actor.brand.color);
    ctx.fillStyle = '#edbd8e';
    ctx.beginPath(); ctx.arc(0, -7, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = staff ? '#fff5dc' : '#705139';
    ctx.beginPath(); ctx.arc(0, -10, 8, Math.PI, Math.PI * 2); ctx.fill();
    if (!staff && actor.placed < 6) {
      rounded(7, 0, 10, 13, 2, actor.brand.towel, '#ad9273');
      drawLogo(actor.brand, 7, actor.id === 0 ? 1 : 3, 10, actor.id === 0 ? 11 : 7);
    }
    ctx.fillStyle = '#233d37';
    ctx.textAlign = 'center';
    ctx.font = 'bold 10px Arial';
    if (!seated) ctx.fillText(staff ? 'POOLMASTER' : actor.id === 0 ? 'YOU' : actor.brand.name, 0, -24);
    if (!staff && actor.id === 0) {
      ctx.strokeStyle = actor.brand.color;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 9, 18, 9, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  function drawThrows() {
    for (const towel of game.throws) {
      const progress = Math.min(1, towel.age);
      const x = towel.x + (towel.endX - towel.x) * progress;
      const y = towel.y + (towel.endY - towel.y) * progress - Math.sin(progress * Math.PI) * 95;
      const brand = game.players[towel.owner].brand;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(progress < 1 ? progress * 5 : towel.owner * .7);
      ctx.globalAlpha = progress === 1 ? .8 : 1;
      rounded(-11, -17, 22, 34, 3, brand.towel, '#ffffff80');
      drawLogo(brand, -10, towel.owner === 0 ? -13 : -6, 20, towel.owner === 0 ? 26 : 12);
      ctx.restore();
      if (towel.age >= 1 && towel.age < 1.7) {
        ctx.strokeStyle = `rgba(255,255,255,${1 - (towel.age - 1) / .7})`;
        ctx.beginPath(); ctx.ellipse(x, y, 12 + (towel.age - 1) * 40, 6 + (towel.age - 1) * 20, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
  }

  function drawSpeechBalloon() {
    const width = 490;
    const height = 106;
    const x = Math.max(10, Math.min(canvas.width - width - 10, game.staff.x - width / 2));
    const y = Math.max(10, game.staff.y - 148);
    speechCtx.save();
    speechCtx.lineWidth = 4;
    speechCtx.beginPath();
    speechCtx.roundRect(x + 6, y + 8, width, height, 24);
    speechCtx.fillStyle = '#233d3726';
    speechCtx.fill();
    speechCtx.beginPath();
    speechCtx.roundRect(x, y, width, height, 24);
    speechCtx.fillStyle = '#fffdf7';
    speechCtx.fill();
    speechCtx.strokeStyle = '#315b49';
    speechCtx.stroke();
    const tailX = Math.max(x + 30, Math.min(x + width - 30, game.staff.x));
    speechCtx.beginPath();
    speechCtx.moveTo(tailX - 14, y + height - 2);
    speechCtx.lineTo(game.staff.x, game.staff.y - 22);
    speechCtx.lineTo(tailX + 14, y + height - 2);
    speechCtx.fill();
    speechCtx.stroke();
    speechCtx.fillStyle = '#233d37';
    speechCtx.font = 'bold 28px Arial';
    speechCtx.textAlign = 'center';
    speechCtx.textBaseline = 'middle';
    game.message.split('\n').forEach((line, i, { length }) => {
      speechCtx.fillText(line, x + width / 2, y + (i + 1) * height / (length + 1));
    });
    speechCtx.restore();
  }

  function drawProhibition() {
    const { x, y } = game.denial;
    speechCtx.save();
    speechCtx.translate(x, Math.max(30, y - 50));
    speechCtx.beginPath();
    speechCtx.arc(0, 0, 25, 0, Math.PI * 2);
    speechCtx.fillStyle = '#fffdf7';
    speechCtx.fill();
    speechCtx.lineWidth = 6;
    speechCtx.strokeStyle = '#d93636';
    speechCtx.stroke();
    speechCtx.beginPath();
    speechCtx.moveTo(-17, 17);
    speechCtx.lineTo(17, -17);
    speechCtx.stroke();
    speechCtx.restore();
  }

  function reportMusicError(message, error) {
    console.error(message, error);
    musicStatus.textContent = message;
    musicStatus.hidden = false;
  }
  music.addEventListener('error', () => {
    reportMusicError('Background music could not be loaded. Check that the MP3 file is available.', music.error);
  }, true);
  music.addEventListener('playing', () => {
    musicStatus.hidden = true;
    musicStatus.textContent = '';
  });
  start.addEventListener('click', () => {
    if (game.start()) {
      music.play().catch((error) => {
        reportMusicError('Background music could not start. Use the audio controls to try again.', error);
      });
    }
    syncUI();
  });
  breakfast.addEventListener('click', () => { game.goBreakfast(); syncUI(); });
  let lastTime = null;
  let uiTimer = 0;
  function frame(now) {
    const dt = lastTime === null ? 0 : Math.min((now - lastTime) / 1000, .05);
    lastTime = now;
    game.update(dt);
    uiTimer += dt;
    if (uiTimer >= .08 || layout !== game.beds) { syncUI(); uiTimer = 0; }
    drawScene(now / 1000);
    const target = game.players[0].target;
    if (target !== null) {
      ctx.strokeStyle = game.players[0].brand.color;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 7]);
      ctx.beginPath();
      ctx.moveTo(game.players[0].x, game.players[0].y);
      game.players[0].path.forEach((point) => ctx.lineTo(point.x, point.y));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    game.players.forEach((player) => drawActor(player));
    if (game.staff) drawActor(game.staff, true);
    drawThrows();
    speechCtx.clearRect(0, 0, speechCanvas.width, speechCanvas.height);
    if (game.denial) drawProhibition();
    if (game.phase === 'finished' && game.staff) drawSpeechBalloon();
    requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => { lastTime = null; });
  start.disabled = true;
  Promise.all(game.players.map(({ brand }) => new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => { logos.set(brand.logo, image); resolve(); };
    image.onerror = () => reject(new Error(`Could not load the ${brand.name} logo (${brand.logo}).`));
    image.src = brand.logo;
  }))).then(() => {
    syncUI();
    requestAnimationFrame(frame);
  }).catch((error) => {
    console.error(error);
    status.textContent = `${error.message} Reload the page to try again.`;
    start.disabled = true;
    breakfast.disabled = true;
  });
})();
