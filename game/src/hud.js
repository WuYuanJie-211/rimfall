// The interface: four-slot belt, shard ring, crosshair mining arc, tuffdust timer and the one
// hand-drawn tool. Everything is DOM + Canvas2D, no external fonts or images.
(function () {
  const RF = (window.RF = window.RF || {});

  const ITEMS = [
    { kind: 'block', id: 1, key: '1', label: 'Greystone' },
    { kind: 'block', id: 2, key: '2', label: 'Frostcrust' },
    { kind: 'block', id: 3, key: '3', label: 'Rustsoil' },
    { kind: 'dust', key: '4', label: 'Tuffdust' },
  ];

  RF.HUD = class HUD {
    constructor(game) {
      this.game = game;
      this.el = {
        hud: document.getElementById('hud'),
        ring: document.getElementById('shardRing'),
        pips: Array.from(document.querySelectorAll('#shardRing .pip')),
        count: document.getElementById('shardCount'),
        zone: document.getElementById('zone'),
        hint: document.getElementById('hint'),
        arc: document.getElementById('mineArc'),
        prompt: document.getElementById('prompt'),
        frost: document.getElementById('frostTag'),
        bar: document.getElementById('bar'),
        tool: document.getElementById('tool'),
        hurt: document.getElementById('hurt'),
        win: document.getElementById('win'),
        winStats: document.getElementById('winStats'),
        title: document.getElementById('title'),
      };
      this.g = this.el.tool.getContext('2d');
      this.builtShards = -1;
      this.builtZone = '';
      this.lastFrost = '';
      this.hurt = 0;
      this.t = 0;
      this.buildBelt();
    }

    buildBelt() {
      this.el.bar.innerHTML = '';
      this.slots = ITEMS.map((item, i) => {
        const slot = document.createElement('div');
        slot.className = 'slot';
        const sw = document.createElement('div');
        sw.className = 'sw';
        if (item.kind === 'block') {
          const def = RF.blockDef(item.id);
          sw.style.background = def.swatch;
          sw.title = def.name;
        } else {
          sw.className += ' dust';
        }
        const ky = document.createElement('span');
        ky.className = 'ky';
        ky.textContent = item.key;
        const ct = document.createElement('span');
        ct.className = 'ct';
        slot.appendChild(sw);
        slot.appendChild(ky);
        slot.appendChild(ct);
        this.el.bar.appendChild(slot);
        return { item, el: slot, ct };
      });
      this.select(0);
    }

    select(index) {
      if (!this.slots.length) return;
      const i = ((index % this.slots.length) + this.slots.length) % this.slots.length;
      this.game.inventory.selected = i;
      this.slots.forEach((s, k) => s.el.classList.toggle('sel', k === i));
      const item = this.slots[i].item;
      this.game.showPrompt(item.kind === 'dust'
        ? 'Tuffdust — aim at a cracking rim block and right-click to hold it for 20s.'
        : 'Building with ' + RF.blockName(item.id) + '. Right-click a face to place.', 2.6);
    }

    flashHurt() {
      this.hurt = 1;
    }

    showVoid() {
      const v = document.getElementById('voidScreen');
      v.classList.remove('hidden');
      // restart the CSS animation even on a repeat fall
      void v.offsetWidth;
      clearTimeout(this.voidTimer);
      this.voidTimer = setTimeout(() => v.classList.add('hidden'), 2250);
    }

    showWin(stats) {
      this.el.winStats.innerHTML = stats
        .map(([k, v]) => `<span>${k}<b>${v}</b></span>`)
        .join('');
      this.el.win.classList.remove('hidden');
    }

    update(dt, elapsed) {
      this.t += dt;
      const g = this.game;

      if (this.builtShards !== g.shards) {
        this.builtShards = g.shards;
        this.el.pips.forEach((p, i) => p.classList.toggle('lit', i < g.shards));
        this.el.ring.classList.toggle('full', g.shards >= 4);
        this.el.count.textContent = g.shards + ' / 4 SHARDS';
      }

      if (this.builtZone !== g.currentZone) {
        this.builtZone = g.currentZone;
        this.el.zone.textContent = g.currentZone;
      }

      if (g.started && elapsed - g.startedAt > 9) this.el.hint.classList.add('fade');

      // prompt
      if (g.promptTimer > 0) {
        if (this.el.prompt.textContent !== g.promptText) this.el.prompt.textContent = g.promptText;
        this.el.prompt.classList.add('on');
      } else {
        this.el.prompt.classList.remove('on');
      }

      // mining arc
      const mining = g.player.mineProgress > 0;
      this.el.arc.classList.toggle('on', mining);
      if (mining) {
        const deg = Math.min(360, g.player.mineProgress * 360);
        this.el.arc.style.background = `conic-gradient(var(--amber) ${deg}deg, transparent ${deg}deg)`;
      }

      // tuffdust hold timer on whatever is under the crosshair
      let frostText = '';
      if (g.crumble.frozen.size) {
        const target = g.player.raycast(6.2);
        if (target) {
          const left = g.crumble.frozenRemaining(target.x, target.y, target.z, elapsed);
          if (left > 0) frostText = 'FROZEN ' + left.toFixed(1) + 's';
        }
        if (!frostText) {
          const near = g.crumble.nearestFrozen(elapsed);
          if (near) frostText = 'TUFFDUST HOLD ' + near.left.toFixed(1) + 's';
        }
      }
      if (frostText !== this.lastFrost) {
        this.lastFrost = frostText;
        this.el.frost.textContent = frostText;
        this.el.frost.classList.toggle('on', !!frostText);
      }

      // belt counters
      const sel = this.game.inventory.selected;
      this.slots.forEach((s, i) => {
        s.el.classList.toggle('sel', i === sel);
        if (s.item.kind === 'dust') s.ct.textContent = String(g.inventory.dust);
        else s.ct.textContent = '∞';
      });

      // hurt vignette fades back out
      if (this.hurt > 0) {
        this.hurt = Math.max(0, this.hurt - dt * 1.1);
        this.el.hurt.style.opacity = String(this.hurt * .9);
      }

      this.drawTool(g.player);
    }

    drawTool(player) {
      const g = this.g;
      const W = 220, H = 220;
      g.clearRect(0, 0, W, H);
      const mining = player.mineTarget && player.mineProgress > 0;
      const swing = mining ? Math.sin(Math.min(1, player.mineProgress) * Math.PI) * -.55 : 0;
      const bob = Math.sin(player.walkPhase * 2) * .035 + Math.sin(this.t * 1.3) * .012;

      g.save();
      g.translate(138, 196 + bob * 40);
      g.rotate(-.34 + swing);
      g.translate(-138, -196);

      g.lineCap = 'round';

      // shaft, a forged dark bar with amber inlay
      const shaft = g.createLinearGradient(120, 210, 70, 40);
      shaft.addColorStop(0, '#151c28');
      shaft.addColorStop(.55, '#3a4a60');
      shaft.addColorStop(1, '#202a3a');
      g.strokeStyle = shaft;
      g.lineWidth = 17;
      g.beginPath();
      g.moveTo(152, 208);
      g.lineTo(96, 96);
      g.stroke();

      g.strokeStyle = 'rgba(255,193,97,.55)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(140, 186);
      g.lineTo(104, 116);
      g.stroke();

      // grip bands
      g.strokeStyle = 'rgba(10,15,24,.75)';
      g.lineWidth = 6;
      for (let i = 0; i < 3; i++) {
        const t = i / 3;
        const x = 152 + (96 - 152) * (.18 + t * .34);
        const y = 208 + (96 - 208) * (.18 + t * .34);
        g.beginPath();
        g.moveTo(x - 7, y + 4);
        g.lineTo(x + 7, y - 4);
        g.stroke();
      }

      // head: a dark steel pry with two amber crystal tines — Rimfall's own tool
      g.save();
      g.translate(86, 84);
      g.rotate(-.42);
      g.shadowColor = 'rgba(255,190,90,.85)';
      g.shadowBlur = mining ? 24 : 10;
      const steel = g.createLinearGradient(-58, -28, 58, 22);
      steel.addColorStop(0, '#54657f');
      steel.addColorStop(.45, '#232d3f');
      steel.addColorStop(1, '#5b6c86');
      g.fillStyle = steel;
      g.beginPath();
      g.moveTo(-66, -6);
      g.quadraticCurveTo(-26, -30, 0, -24);
      g.quadraticCurveTo(30, -28, 66, -2);
      g.lineTo(58, 10);
      g.quadraticCurveTo(28, -6, 0, -4);
      g.quadraticCurveTo(-28, -8, -58, 10);
      g.closePath();
      g.fill();
      g.shadowBlur = 0;
      g.strokeStyle = 'rgba(9,14,22,.9)';
      g.lineWidth = 3;
      g.stroke();

      // amber tines at both ends of the pry
      for (const sign of [-1, 1]) {
        g.save();
        g.translate(sign * 56, -1);
        g.scale(sign, 1);
        g.shadowColor = 'rgba(255,190,90,.9)';
        g.shadowBlur = mining ? 18 : 8;
        const tip = g.createLinearGradient(0, -4, 20, 2);
        tip.addColorStop(0, '#ffd98c');
        tip.addColorStop(.6, '#ffb44f');
        tip.addColorStop(1, '#8f4e0c');
        g.fillStyle = tip;
        g.beginPath();
        g.moveTo(0, -12);
        g.lineTo(22, 1);
        g.lineTo(3, 9);
        g.closePath();
        g.fill();
        g.shadowBlur = 0;
        g.strokeStyle = 'rgba(42,24,6,.9)';
        g.lineWidth = 2;
        g.stroke();
        g.restore();
      }

      // teal core set into the steel
      g.fillStyle = '#26344a';
      g.beginPath();
      g.arc(0, -17, 9, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#6ff0d8';
      g.beginPath();
      g.arc(-1, -19, 3.6, 0, Math.PI * 2);
      g.fill();
      g.restore();

      // off hand: knuckles at the grip
      g.fillStyle = '#c98f6a';
      g.beginPath();
      g.ellipse(150, 204, 21, 17, -.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(80,44,28,.35)';
      g.beginPath();
      g.ellipse(156, 211, 12, 9, -.5, 0, Math.PI * 2);
      g.fill();

      g.restore();
    }
  };
})();
