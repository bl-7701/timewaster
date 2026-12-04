(() => {
  'use strict';

  const MAP_WIDTH = 1200;
  const MAP_HEIGHT = 780;
  const SCALE = 10;

  function roundedShape(width, height, radius) {
    const halfWidth = width / 2;
    const halfHeight = height / 2;
    const shape = new THREE.Shape();
    shape.moveTo(-halfWidth + radius, -halfHeight);
    shape.lineTo(halfWidth - radius, -halfHeight);
    shape.quadraticCurveTo(halfWidth, -halfHeight, halfWidth, -halfHeight + radius);
    shape.lineTo(halfWidth, halfHeight - radius);
    shape.quadraticCurveTo(halfWidth, halfHeight, halfWidth - radius, halfHeight);
    shape.lineTo(-halfWidth + radius, halfHeight);
    shape.quadraticCurveTo(-halfWidth, halfHeight, -halfWidth, halfHeight - radius);
    shape.lineTo(-halfWidth, -halfHeight + radius);
    shape.quadraticCurveTo(-halfWidth, -halfHeight, -halfWidth + radius, -halfHeight);
    return shape;
  }

  function box(width, height, depth, material, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  function canvasTexture(canvas) {
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  class PoolWorld3D {
    constructor(canvas, game, logos) {
      this.canvas = canvas;
      this.game = game;
      this.logos = logos;
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color('#a9d2d2');
      this.camera = new THREE.OrthographicCamera(-60, 60, 39, -39, .1, 300);
      this.camera.position.set(0, 100, 140);
      this.camera.lookAt(0, 0, 0);
      this.camera.updateProjectionMatrix();
      this.resize();

      this.scene.add(new THREE.HemisphereLight('#fff8e6', '#55705c', 1.4));
      const sun = new THREE.DirectionalLight('#fff1cf', 2.2);
      sun.position.set(-35, 75, 35);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.left = -70;
      sun.shadow.camera.right = 70;
      sun.shadow.camera.top = 70;
      sun.shadow.camera.bottom = -70;
      sun.shadow.normalBias = .04;
      this.scene.add(sun);

      this.towelMaterials = this.makeTowelMaterials();
      this.actorMaterials = game.players.map((player) => new THREE.MeshStandardMaterial({
        color: player.brand.color, roughness: .8
      }));
      this.actorMaterials.push(new THREE.MeshStandardMaterial({ color: '#255765', roughness: .75 }));
      this.actorLabels = game.players.map((player) => this.makeLabel(player.id === 0 ? 'YOU' : player.brand.name));
      this.actorLabels.push(this.makeLabel('POOLMASTER'));
      this.buildDeck();
      this.buildPool();
      this.buildGarden();
      this.buildDiningRoom();
      this.buildActors();
      this.buildShark();
      this.pathLine = new THREE.Line(
        new THREE.BufferGeometry(),
        new THREE.LineDashedMaterial({ color: '#e4b52d', dashSize: .7, gapSize: .55 })
      );
      this.pathLine.visible = false;
      this.scene.add(this.pathLine);
      this.bedLayout = null;
      this.syncLayout();
    }

    mapPoint(x, y, height = 0) {
      return new THREE.Vector3((x - MAP_WIDTH / 2) / SCALE, height, (y - MAP_HEIGHT / 2) / SCALE);
    }

    project(x, y, height = 0) {
      const point = this.mapPoint(x, y, height).project(this.camera);
      return {
        x: (point.x + 1) * MAP_WIDTH / 2,
        y: (1 - point.y) * MAP_HEIGHT / 2
      };
    }

    resize() {
      const width = this.canvas.clientWidth || MAP_WIDTH;
      const height = this.canvas.clientHeight || MAP_HEIGHT;
      if (width === this.previousSize?.width && height === this.previousSize?.height) return;
      this.previousSize = { width, height };
      const viewHeight = 80;
      const viewWidth = viewHeight * width / height;
      this.camera.left = -viewWidth / 2;
      this.camera.right = viewWidth / 2;
      this.camera.top = viewHeight / 2;
      this.camera.bottom = -viewHeight / 2;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(width, height, false);
    }

    makeTowelMaterials() {
      return this.game.players.map((player) => {
        const image = this.logos.get(player.brand.logo);
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 512;
        const context = canvas.getContext('2d');
        context.fillStyle = player.brand.towel;
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = player.brand.ink;
        context.fillRect(0, 8, canvas.width, 7);
        context.fillRect(0, canvas.height - 15, canvas.width, 7);
        const scale = Math.min(196 / image.naturalWidth, (player.id === 0 ? 365 : 180) / image.naturalHeight);
        const width = image.naturalWidth * scale;
        const height = image.naturalHeight * scale;
        context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
        const material = new THREE.MeshStandardMaterial({
          map: canvasTexture(canvas), roughness: .9, side: THREE.DoubleSide
        });
        return material;
      });
    }

    makeLabel(text) {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 96;
      const context = canvas.getContext('2d');
      context.fillStyle = '#fffdf0e8';
      context.beginPath();
      context.roundRect(6, 8, 500, 80, 24);
      context.fill();
      context.fillStyle = '#233d37';
      context.font = 'bold 42px Arial';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(text.toUpperCase(), 256, 49);
      const material = new THREE.SpriteMaterial({ map: canvasTexture(canvas), transparent: true, depthTest: false });
      const sprite = new THREE.Sprite(material);
      sprite.scale.set(6, 1.12, 1);
      return sprite;
    }

    flatShape(shape, material, height) {
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape, 8), material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = height;
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      this.scene.add(mesh);
      return mesh;
    }

    buildDeck() {
      const grass = new THREE.MeshStandardMaterial({ color: '#789b68', roughness: 1 });
      const deck = new THREE.MeshStandardMaterial({ color: '#eee2c9', roughness: .94 });
      const border = new THREE.MeshStandardMaterial({ color: '#d8c5a1', roughness: 1 });
      this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(125, 88), grass));
      const ground = this.scene.children[this.scene.children.length - 1];
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -.24;
      ground.receiveShadow = true;
      this.scene.add(box(111, .55, 69, border, 0, .04, 0));
      const top = new THREE.Mesh(new THREE.PlaneGeometry(107.4, 65.4), deck);
      top.rotation.x = -Math.PI / 2;
      top.position.y = .33;
      top.receiveShadow = true;
      this.scene.add(top);
      const grout = new THREE.MeshStandardMaterial({ color: '#d9ccb4', roughness: 1 });
      for (let x = -51; x <= 51; x += 4) {
        this.scene.add(box(.035, .018, 64.8, grout, x, .345, 0));
      }
      for (let z = -31; z <= 31; z += 4) {
        this.scene.add(box(107, .018, .035, grout, 0, .345, z));
      }
    }

    buildPool() {
      const rim = new THREE.MeshStandardMaterial({ color: '#fff8e6', roughness: .45 });
      const poolBase = new THREE.MeshStandardMaterial({ color: '#c8b899', roughness: .65 });
      const water = new THREE.MeshPhongMaterial({
        color: '#45b9c3', specular: '#d9ffff', shininess: 85,
        transparent: true, opacity: .88, depthWrite: false, side: THREE.DoubleSide
      });
      this.flatShape(roundedShape(55, 33, 7.2), poolBase, .36);
      const poolWall = new THREE.Mesh(
        new THREE.ExtrudeGeometry(roundedShape(54, 32, 7), { depth: .95, bevelEnabled: false, curveSegments: 8 }),
        [rim, poolBase]
      );
      poolWall.rotation.x = -Math.PI / 2;
      poolWall.position.y = .36;
      poolWall.castShadow = true;
      poolWall.receiveShadow = true;
      this.scene.add(poolWall);
      this.flatShape(roundedShape(52, 30, 6.5), water, 1.35).renderOrder = 2;
      const waves = new THREE.Group();
      const waveMaterial = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .22 });
      for (let row = -13; row <= 13; row += 2.5) {
        const points = [];
        for (let x = -24; x <= 24; x += 1) {
          points.push(new THREE.Vector3(x, 1.37 + Math.sin(x * .5 + row) * .025, row));
        }
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), waveMaterial);
        waves.add(line);
      }
      this.scene.add(waves);
      this.waves = waves;

      const titleCanvas = document.createElement('canvas');
      titleCanvas.width = 1024;
      titleCanvas.height = 128;
      const titleContext = titleCanvas.getContext('2d');
      titleContext.fillStyle = '#ffffffc8';
      titleContext.font = 'italic 72px Georgia';
      titleContext.textAlign = 'center';
      titleContext.textBaseline = 'middle';
      titleContext.fillText('Club Tropicana', 512, 64);
      const title = new THREE.Mesh(
        new THREE.PlaneGeometry(20, 2.5),
        new THREE.MeshBasicMaterial({ map: canvasTexture(titleCanvas), transparent: true, depthWrite: false })
      );
      title.rotation.x = -Math.PI / 2;
      title.position.set(0, 1.39, 0);
      title.renderOrder = 3;
      this.scene.add(title);

      const ring = new THREE.Group();
      const ringShadow = new THREE.Mesh(
        new THREE.TorusGeometry(2.4, .55, 8, 28),
        new THREE.MeshBasicMaterial({ color: '#126e83', transparent: true, opacity: .25 })
      );
      ringShadow.rotation.x = -Math.PI / 2;
      ringShadow.position.y = 1.39;
      ring.add(ringShadow);
      const ringMesh = new THREE.Mesh(
        new THREE.TorusGeometry(2.4, .42, 10, 28),
        new THREE.MeshStandardMaterial({ color: '#f3ac8b', roughness: .42 })
      );
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 1.48;
      ring.add(ringMesh);
      const stripe = new THREE.Mesh(
        new THREE.TorusGeometry(2.4, .12, 6, 28, .9),
        new THREE.MeshStandardMaterial({ color: '#fff8e1', roughness: .45 })
      );
      stripe.rotation.set(-Math.PI / 2, 0, .3);
      stripe.position.y = 1.5;
      ring.add(stripe);
      ring.position.set(14.3, 0, -8.5);
      this.scene.add(ring);

      const ladderMetal = new THREE.MeshStandardMaterial({ color: '#aebfba', metalness: .6, roughness: .3 });
      for (const x of [-2.2, 0, 2.2]) {
        this.scene.add(box(.16, 2.2, .16, ladderMetal, x, 1.55, 16.4));
      }
      for (const y of [1.05, 1.55, 2.05]) {
        this.scene.add(box(2.4, .13, .15, ladderMetal, -1.1, y, 16.4));
      }
    }

    buildUmbrella(x, y, color) {
      const point = this.mapPoint(x, y);
      const pole = new THREE.MeshStandardMaterial({ color: '#a78353', roughness: .8 });
      const group = new THREE.Group();
      group.position.set(point.x, .38, point.z);
      const poleMesh = new THREE.Mesh(new THREE.CylinderGeometry(.07, .11, 3.7, 8), pole);
      poleMesh.position.y = 1.85;
      group.add(poleMesh);
      const colors = [color, '#fff7e3', color, '#fff7e3', color, '#fff7e3', color, '#fff7e3'];
      for (let i = 0; i < 8; i++) {
        const segment = new THREE.Mesh(
          new THREE.CylinderGeometry(0, 3.1, 1.15, 2, 1, false, i * Math.PI / 4, Math.PI / 4),
          new THREE.MeshStandardMaterial({ color: colors[i], roughness: .8, side: THREE.DoubleSide })
        );
        segment.position.y = 3.25;
        group.add(segment);
      }
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(.22, 8, 6),
        new THREE.MeshStandardMaterial({ color: '#f6e8c8' })
      );
      cap.position.y = 3.9;
      group.add(cap);
      this.scene.add(group);
    }

    buildPalm(x, y, scale = 1) {
      const point = this.mapPoint(x, y);
      const palm = new THREE.Group();
      palm.position.set(point.x, .36, point.z);
      palm.scale.setScalar(scale);
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(.2, .36, 5.5, 7),
        new THREE.MeshStandardMaterial({ color: '#a98951', roughness: 1 })
      );
      trunk.position.y = 2.7;
      trunk.rotation.z = -.1;
      trunk.castShadow = true;
      palm.add(trunk);
      for (let leaf = 0; leaf < 8; leaf++) {
        const angle = leaf * Math.PI / 4;
        const direction = new THREE.Vector3(Math.cos(angle), .34, Math.sin(angle));
        const frond = new THREE.Mesh(
          new THREE.ConeGeometry(.48, 4.5, 5),
          new THREE.MeshStandardMaterial({ color: leaf % 2 ? '#487e54' : '#619460', roughness: .9 })
        );
        frond.position.set(Math.cos(angle) * 1.5, 5.4, Math.sin(angle) * 1.5);
        frond.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
        frond.castShadow = true;
        palm.add(frond);
      }
      this.scene.add(palm);
    }

    buildGarden() {
      this.buildUmbrella(270, 345, '#d68a6a');
      this.buildUmbrella(933, 432, '#89a675');
      this.buildUmbrella(600, 78, '#d8b56e');
      this.buildUmbrella(720, 708, '#d68a6a');
      this.buildPalm(48, 55, 1.15);
      this.buildPalm(1152, 54, 1.1);
      this.buildPalm(46, 729, .9);
      this.buildPalm(1150, 730, 1.1);
    }

    buildDiningRoom() {
      const room = window.PoolDiningRoom;
      const point = this.mapPoint(room.x + room.width / 2, room.y - 4);
      const wood = new THREE.MeshStandardMaterial({ color: '#c69466', roughness: .92 });
      const cream = new THREE.MeshStandardMaterial({ color: '#fbefd9', roughness: .92 });
      const green = new THREE.MeshStandardMaterial({ color: '#315b49', roughness: .85 });
      this.scene.add(box(25, .25, 6.2, wood, point.x, .5, point.z));
      this.scene.add(box(25, .12, 5.7, cream, point.x, .68, point.z));
      this.scene.add(box(25, .24, .45, green, point.x, 3.5, point.z - 2.8));
      for (let i = 0; i < 25; i++) {
        this.scene.add(box(.9, 1.2, .16, i % 2 ? cream : new THREE.MeshStandardMaterial({ color: '#d8896c' }),
          point.x - 12 + i, 2.65, point.z - 3.1));
      }
      this.scene.add(box(1.2, 2.5, .2, wood, point.x + 11.6, 1.8, point.z - 2.7));

      const tableMaterial = new THREE.MeshStandardMaterial({ color: '#c6a178', roughness: .9 });
      const chairMaterial = new THREE.MeshStandardMaterial({ color: '#81a288', roughness: .85 });
      const plateMaterial = new THREE.MeshStandardMaterial({ color: '#eee7d7', roughness: .45 });
      for (const tableX of [-48, -41, -34]) {
        this.scene.add(box(4.4, .25, 1.5, tableMaterial, tableX, 1.2, 34.2));
        for (const z of [32.8, 35.6]) {
          this.scene.add(box(1.8, .25, .9, chairMaterial, tableX, .68, z));
        }
        for (const xOffset of [-1, 1]) {
          const plate = new THREE.Mesh(new THREE.CylinderGeometry(.28, .28, .06, 16), plateMaterial);
          plate.position.set(tableX + xOffset, 1.36, 34.2);
          this.scene.add(plate);
        }
      }

      const buffet = box(2.8, 2.2, 5.2, wood, -51.5, 1.6, 31.7);
      this.scene.add(buffet);
      const food = new THREE.MeshStandardMaterial({ color: '#e8a949', roughness: .6 });
      for (const z of [30.5, 31.7, 32.9]) {
        this.scene.add(box(1.3, .18, .8, food, -51.5, 2.82, z));
      }
      const sign = this.makeLabel('Breakfast Bistro');
      sign.scale.set(12, 1.2, 1);
      sign.position.set(point.x, 4.2, point.z - 2.8);
      this.scene.add(sign);
    }

    createActor(id, staff = false) {
      const group = new THREE.Group();
      const shirt = this.actorMaterials[id];
      const skin = new THREE.MeshStandardMaterial({ color: '#edbd8e', roughness: .9 });
      const hair = new THREE.MeshStandardMaterial({ color: staff ? '#fff5dc' : '#705139', roughness: .9 });
      const pants = new THREE.MeshStandardMaterial({ color: '#3a4f50', roughness: .9 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(.55, .72, 1.35, 8), shirt);
      body.position.y = 1.1;
      body.castShadow = true;
      group.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(.51, 12, 9), skin);
      head.position.y = 2.05;
      head.castShadow = true;
      group.add(head);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(.54, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), hair);
      cap.position.y = 2.14;
      group.add(cap);
      for (const side of [-1, 1]) {
        const leg = box(.34, .82, .42, pants, side * .34, .43, 0);
        group.add(leg);
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.16, .6, 3, 6), skin);
        arm.position.set(side * .68, 1.23, .04);
        arm.rotation.z = side * -.2;
        group.add(arm);
        const eye = new THREE.Mesh(
          new THREE.SphereGeometry(.065, 6, 5),
          new THREE.MeshBasicMaterial({ color: '#233d37' })
        );
        eye.position.set(side * .19, 2.1, .47);
        group.add(eye);
      }
      const towel = new THREE.Mesh(
        new THREE.BoxGeometry(.78, .09, 1.15),
        this.towelMaterials[staff ? 0 : id]
      );
      towel.position.set(.66, 1.05, .22);
      group.add(towel);
      const label = this.actorLabels[id];
      label.position.y = 3.15;
      group.add(label);
      if (!staff && id === 0) {
        const marker = new THREE.Mesh(
          new THREE.TorusGeometry(1.25, .07, 6, 28),
          new THREE.MeshStandardMaterial({ color: '#e4b52d', roughness: .55 })
        );
        marker.rotation.x = -Math.PI / 2;
        marker.position.y = .08;
        group.add(marker);
      }
      group.userData = { body, towel, label, staff };
      return group;
    }

    buildActors() {
      this.actors = this.game.players.map((player) => {
        const actor = this.createActor(player.id);
        this.scene.add(actor);
        return actor;
      });
      this.staffActor = this.createActor(this.game.players.length, true);
      this.scene.add(this.staffActor);
      this.staffActor.visible = false;
    }

    buildShark() {
      const shark = new THREE.Group();
      const skin = new THREE.MeshStandardMaterial({
        color: '#397781', roughness: .48, metalness: .05, transparent: true, opacity: .9, side: THREE.DoubleSide
      });
      const body = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), skin);
      body.scale.set(3.35, .43, .9);
      body.position.y = 1.2;
      shark.add(body);
      const makeFin = (points, x, y, z, scale = 1) => {
        const shape = new THREE.Shape();
        shape.moveTo(points[0][0], points[0][1]);
        for (const [px, py] of points.slice(1)) shape.lineTo(px, py);
        shape.closePath();
        const fin = new THREE.Mesh(new THREE.ShapeGeometry(shape), skin);
        fin.position.set(x, y, z);
        fin.scale.setScalar(scale);
        shark.add(fin);
      };
      makeFin([[-.9, 0], [1, 0], [.35, 1.8], [.1, 1.95]], -.2, 1.37, 0);
      makeFin([[-1, 0], [1, 0], [.2, 1.25], [-.1, 1.4]], -3.1, 1.15, 0);
      makeFin([[-.8, 0], [.8, 0], [.2, .9]], -.4, .95, .15, .78);
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(
          new THREE.SphereGeometry(.12, 8, 6),
          new THREE.MeshBasicMaterial({ color: '#172f35' })
        );
        eye.position.set(2.65, 1.3, side * .64);
        shark.add(eye);
        for (let gill = 0; gill < 3; gill++) {
          const line = new THREE.Mesh(
            new THREE.BoxGeometry(.045, .28, .035),
            new THREE.MeshBasicMaterial({ color: '#d1f0e9' })
          );
          line.position.set(1.45 + gill * .24, 1.38, side * .84);
          shark.add(line);
        }
      }
      this.scene.add(shark);
      this.shark = shark;
    }

    createBed(bed) {
      const group = new THREE.Group();
      const frame = new THREE.MeshStandardMaterial({ color: '#b29570', roughness: .88 });
      const cushion = new THREE.MeshStandardMaterial({ color: '#fff9e9', roughness: .95 });
      group.position.copy(this.mapPoint(bed.x, bed.y, 0));
      group.position.y = .36;
      group.rotation.y = -bed.angle;
      group.add(box(3.9, .3, 6.1, frame, 0, .43, 0));
      group.add(box(3.5, .22, 5.65, cushion, 0, .69, 0));
      group.add(box(3.5, .18, 1.25, cushion, 0, .89, -2.05));
      for (const x of [-1.55, 1.55]) {
        for (const z of [-2.35, 2.35]) {
          group.add(new THREE.Mesh(
            new THREE.CylinderGeometry(.12, .15, .72, 6),
            frame
          ));
          group.children[group.children.length - 1].position.set(x, .12, z);
        }
      }
      const towel = new THREE.Mesh(
        new THREE.PlaneGeometry(2.75, 3.75),
        this.towelMaterials[0]
      );
      towel.rotation.x = -Math.PI / 2;
      towel.position.set(0, .83, .25);
      towel.visible = false;
      group.add(towel);
      group.userData.towel = towel;
      this.scene.add(group);
      return group;
    }

    syncLayout() {
      if (this.bedLayout === this.game.beds) return;
      if (this.bedGroups) this.bedGroups.forEach((group) => {
        this.scene.remove(group);
        group.traverse((object) => {
          if (!object.isMesh) return;
          object.geometry.dispose();
          if (!this.towelMaterials.includes(object.material)) object.material.dispose();
        });
      });
      this.bedLayout = this.game.beds;
      this.bedGroups = this.game.beds.map((bed) => this.createBed(bed));
    }

    syncBeds() {
      this.game.beds.forEach((bed, index) => {
        const towel = this.bedGroups[index].userData.towel;
        towel.visible = bed.owner !== null;
        if (bed.owner !== null) towel.material = this.towelMaterials[bed.owner];
      });
    }

    updateActor(mesh, actor, time, staff = false) {
      const point = this.mapPoint(actor.x, actor.y);
      mesh.position.x = point.x;
      mesh.position.z = point.z;
      mesh.visible = true;
      const seated = !staff && actor.dining && actor.path.length === 0;
      mesh.scale.setScalar(seated ? .72 : 1);
      mesh.userData.towel.visible = !staff && actor.placed < 6;
      mesh.userData.label.visible = !seated;
      mesh.position.y = .33 + (actor.walking ? Math.abs(Math.sin(time * 9 + (actor.id || 0))) * .09 : 0);
      const target = actor.path[0];
      if (target) {
        const next = this.mapPoint(target.x, target.y);
        mesh.rotation.y = Math.atan2(next.x - point.x, next.z - point.z);
      }
    }

    update(time) {
      this.resize();
      this.syncLayout();
      this.syncBeds();
      this.game.players.forEach((player, index) => this.updateActor(this.actors[index], player, time));
      if (this.game.staff) {
        this.staffActor.visible = true;
        this.updateActor(this.staffActor, this.game.staff, time, true);
      } else {
        this.staffActor.visible = false;
      }
      const orbit = time * .38;
      const x = 19 * Math.cos(orbit);
      const z = 11.2 * Math.sin(orbit);
      this.shark.position.set(x, Math.sin(time * 2.8) * .04, z);
      this.shark.rotation.y = -Math.atan2(11.2 * Math.cos(orbit), -19 * Math.sin(orbit));
      this.waves.children.forEach((line, index) => {
        line.position.x = Math.sin(time * .65 + index) * .25;
      });
      this.updateThrows();
      this.updatePath();
      this.renderer.render(this.scene, this.camera);
    }

    updatePath() {
      const player = this.game.players[0];
      if (player.target === null || !player.path.length) {
        this.pathLine.visible = false;
        return;
      }
      const points = [this.mapPoint(player.x, player.y, .64), ...player.path.map((point) => this.mapPoint(point.x, point.y, .64))];
      this.pathLine.geometry.dispose();
      this.pathLine.geometry = new THREE.BufferGeometry().setFromPoints(points);
      this.pathLine.computeLineDistances();
      this.pathLine.visible = true;
    }

    updateThrows() {
      if (this.throwSource !== this.game.throws) {
        this.throwMeshes?.forEach((mesh) => {
          this.scene.remove(mesh);
          mesh.geometry.dispose();
          mesh.material.dispose();
        });
        this.throwMeshes = [];
        this.throwSource = this.game.throws;
      }
      this.game.throws.forEach((towel, index) => {
        let mesh = this.throwMeshes[index];
        if (!mesh) {
          mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(2.2, 3.2),
            this.towelMaterials[towel.owner].clone()
          );
          this.scene.add(mesh);
          this.throwMeshes.push(mesh);
        }
        const progress = Math.min(1, towel.age);
        const x = towel.x + (towel.endX - towel.x) * progress;
        const y = towel.y + (towel.endY - towel.y) * progress;
        const point = this.mapPoint(x, y, 1.45 + Math.sin(progress * Math.PI) * 7);
        mesh.rotation.set(-Math.PI / 2, 0, progress < 1 ? progress * 5 : towel.owner * .7);
        mesh.position.copy(point);
        mesh.material.transparent = progress === 1;
        mesh.material.opacity = progress === 1 ? .8 : 1;
      });
    }

    updateBedButtons(buttons) {
      this.game.beds.forEach((bed, index) => {
        const button = buttons[index];
        const point = this.project(bed.x, bed.y, .9);
        button.style.left = `${point.x / MAP_WIDTH * 100}%`;
        button.style.top = `${point.y / MAP_HEIGHT * 100}%`;
      });
    }

    projectDiningRoom(button) {
      const room = window.PoolDiningRoom;
      const points = [
        this.project(room.x, room.y, .8),
        this.project(room.x + room.width, room.y, .8),
        this.project(room.x, room.y + room.height, .8),
        this.project(room.x + room.width, room.y + room.height, .8)
      ];
      const left = Math.min(...points.map((point) => point.x));
      const right = Math.max(...points.map((point) => point.x));
      const top = Math.min(...points.map((point) => point.y));
      const bottom = Math.max(...points.map((point) => point.y));
      button.style.left = `${left / MAP_WIDTH * 100}%`;
      button.style.top = `${top / MAP_HEIGHT * 100}%`;
      button.style.width = `${(right - left) / MAP_WIDTH * 100}%`;
      button.style.height = `${(bottom - top) / MAP_HEIGHT * 100}%`;
    }

    dispose() {
      this.renderer.dispose();
    }
  }

  window.PoolWorld3D = PoolWorld3D;
})();
