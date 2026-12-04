(() => {
  'use strict';
  const game = new window.PoolGame();
  const canvas = document.getElementById('pool-canvas');
  const speechCanvas = document.getElementById('speech-canvas');
  const speechCtx = speechCanvas.getContext('2d');
  const bedLayer = document.getElementById('beds');
  const playerPanel = document.getElementById('players');
  const start = document.getElementById('start');
  const music = document.getElementById('background-music');
  const musicStatus = document.getElementById('music-status');
  const breakfast = document.getElementById('dining-room');
  const diningRoom = window.PoolDiningRoom;
  const status = document.getElementById('status');
  const logos = new Map();
  let bedButtons = [];
  let cards = [];
  let layout = null;
  let world = null;

  music.volume = .35;

  function createUI() {
    layout = game.beds;
    bedLayer.replaceChildren();
    bedButtons = game.beds.map((bed) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'bed';
      button.style.setProperty('--angle', `${bed.angle}rad`);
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
    });
    if (world) {
      world.updateBedButtons(bedButtons);
      world.projectDiningRoom(breakfast);
    }
  }

  function createLogo(brand) {
    const image = logos.get(brand.logo).cloneNode();
    image.alt = `${brand.name} logo`;
    image.style.backgroundColor = brand.logoBackground;
    return image;
  }

  function drawSpeechBalloon() {
    const width = 490;
    const height = 106;
    const staff = world.project(game.staff.x, game.staff.y, 14);
    const x = Math.max(10, Math.min(speechCanvas.width - width - 10, staff.x - width / 2));
    const y = Math.max(10, staff.y - height - 20);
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
    const tailX = Math.max(x + 30, Math.min(x + width - 30, staff.x));
    speechCtx.beginPath();
    speechCtx.moveTo(tailX - 14, y + height - 2);
    speechCtx.lineTo(staff.x, staff.y - 5);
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
    const point = world.project(game.denial.x, game.denial.y, 5);
    speechCtx.save();
    speechCtx.translate(point.x, point.y);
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
    world.update(now / 1000);
    speechCtx.clearRect(0, 0, speechCanvas.width, speechCanvas.height);
    if (game.denial) drawProhibition();
    if (game.phase === 'finished' && game.staff) drawSpeechBalloon();
    requestAnimationFrame(frame);
  }

  document.addEventListener('visibilitychange', () => { lastTime = null; });
  start.disabled = true;
  breakfast.style.left = `${diningRoom.x / 12}%`;
  breakfast.style.top = `${diningRoom.y / 7.8}%`;
  breakfast.style.width = `${diningRoom.width / 12}%`;
  breakfast.style.height = `${diningRoom.height / 7.8}%`;

  if (!speechCtx) {
    status.textContent = 'This browser does not support Canvas. Open the game in a modern browser.';
    return;
  }
  if (!window.THREE || !window.PoolWorld3D) {
    status.textContent = 'The 3D engine could not be loaded. Check your internet connection and reload the page.';
    return;
  }

  Promise.all(game.players.map(({ brand }) => new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => { logos.set(brand.logo, image); resolve(); };
    image.onerror = () => reject(new Error(`Could not load the ${brand.name} logo (${brand.logo}).`));
    image.src = brand.logo;
  }))).then(() => {
    world = new window.PoolWorld3D(canvas, game, logos);
    syncUI();
    requestAnimationFrame(frame);
  }).catch((error) => {
    console.error(error);
    status.textContent = `${error.message || 'The 3D scene could not be created.'} Reload the page to try again.`;
    start.disabled = true;
    breakfast.disabled = true;
  });
})();
