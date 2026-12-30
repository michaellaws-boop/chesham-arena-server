import { v4 as uuidv4 } from 'uuid';

const TICK_RATE = 20;
const TICK_INTERVAL = 1000 / TICK_RATE;
const MAX_PLAYERS = 10;
const ROUNDS_TO_WIN = 3;

const TEAMS = { A: 'teamA', B: 'teamB' };

// Where a player can start a round. Every point was checked against the map's
// colliders: room to stand, open ground around it, and 4 m or more from anywhere
// food or a dog tin can appear. yaw looks down the clearest way out. If the map
// or those pools change, check these again (docs/03_MAP_REFERENCE.md).
const SPAWN_POINTS = [
  { x: -10, z: -48, yaw: 5.11 }, // 0 north end of High St
  { x: -3, z: 24, yaw: 1.96 }, // 1 south end of High St
  { x: 24.5, z: -14, yaw: 0 }, // 2 East St
  { x: -10, z: 10, yaw: 0 }, // 3 market square
  { x: 27, z: 20, yaw: 3.14 }, // 4 East St south
  { x: 22, z: 34, yaw: 1.57 }, // 5 Red Lion St
  { x: -52, z: -60, yaw: 3.93 }, // 6 park, north end of the promenade
  { x: 36, z: -45, yaw: 0.39 }, // 7 far east corner
  { x: -70, z: -30, yaw: 3.53 }, // 8 upper park
  { x: 3, z: -50.5, yaw: 0 }, // 9 war memorial plaza
  { x: -34, z: -70.5, yaw: 3.14 }, // 10 outside the Elgiva
  { x: 14, z: 35.5, yaw: 1.18 }, // 11 outside the Red Lion pub
  { x: -58, z: -17.5, yaw: 4.71 }, // 12 south-east corner of the park
  { x: -66, z: 21, yaw: 0.39 }, // 13 churchyard hill
  { x: -3.5, z: -15.5, yaw: 0 }, // 14 mid High St
  { x: -2, z: -81, yaw: 3.53 }, // 15 Broad St
  { x: -28.5, z: -15.5, yaw: 0.39 }, // 16 dual carriageway
  { x: -62, z: 48, yaw: 3.14 }, // 17 Church St, by the cottages
  { x: -3.5, z: 38, yaw: 1.18 }, // 18 Red Lion St west
  { x: -3.5, z: -27.5, yaw: 3.14 }, // 19 High St, upper
  { x: -6, z: 1.5, yaw: 1.18 }, // 20 market square, by the clock tower
  { x: 25.5, z: 1, yaw: 3.14 }, // 21 East St middle
  { x: 14, z: 34.5, yaw: 1.57 }, // 22 Red Lion St east
  { x: 6, z: -66.5, yaw: 3.14 }, // 23 beside the war memorial
  { x: -50.5, z: -45, yaw: 3.53 }, // 24 park, east side
  { x: -48.5, z: 16, yaw: 4.71 }, // 25 Church St, top
  { x: -6.5, z: 51.5, yaw: 5.89 }, // 26 south of Red Lion St
  { x: -25, z: 76.5, yaw: 3.53 }, // 27 far south road
  { x: -30, z: -63.5, yaw: 3.14 }, // 28 Chartridge Lane
  { x: -28.5, z: 9.5, yaw: 3.14 }, // 29 dual carriageway, middle
  { x: 31.5, z: -44, yaw: 0 }, // 30 north-east corner
  { x: -28, z: -46, yaw: 0 }, // 31 dual carriageway, north
  { x: -80, z: -5, yaw: 0.39 }, // 32 churchyard, west
  { x: 24, z: 54, yaw: 3.53 }, // 33 south-east corner
  { x: -28.5, z: 24, yaw: 3.14 }, // 34 dual carriageway, south
  { x: 20, z: -70, yaw: 5.11 }, // 35 north-east, behind Broad St
  { x: 36, z: -72, yaw: 2.36 }, // 36 far north-east
];
const SPAWN_MIN_DISTANCE = 45;
const SPAWN_MAX_DISTANCE = 110; // further apart is just a long walk
// Pairs of points at least SPAWN_MIN_DISTANCE apart that can still see each other
const SPAWN_SIGHTLINES = new Set((
  '0-3 0-11 0-20 0-22 0-26 1-9 1-13 1-15 1-17 1-19 1-23 1-25 2-5 2-33 ' +
  '2-35 2-36 3-9 3-15 3-23 3-27 4-30 4-35 5-17 5-25 5-30 5-34 5-36 6-13 ' +
  '6-16 6-23 6-27 6-29 6-32 6-34 6-35 6-36 8-10 8-13 8-18 8-20 8-28 8-29 ' +
  '9-18 9-20 9-26 9-27 10-12 10-16 10-27 10-29 10-32 10-34 10-35 11-14 11-17 11-19 ' +
  '11-25 12-18 12-20 12-28 13-27 14-15 14-22 14-23 14-27 15-18 15-19 15-20 16-27 16-28 ' +
  '16-32 17-18 17-22 17-26 17-27 17-33 18-23 18-25 19-22 19-27 20-23 20-27 21-30 21-33 ' +
  '21-35 21-36 22-25 23-24 23-26 23-27 24-27 24-29 24-32 24-35 27-28 27-29 27-31 27-32 ' +
  '27-34 28-29 28-34 28-35 28-36 29-31 30-33 31-34'
).split(' '));

/**
 * A random spawn index, far from and out of sight of the points in `enemies`,
 * and never one in `avoid` (this player's last start, places already taken).
 */
function pickSpawn(enemies, avoid = []) {
  const all = SPAWN_POINTS.map((_, i) => i).filter((i) => !avoid.includes(i));
  const distance = (a, b) => Math.hypot(SPAWN_POINTS[a].x - SPAWN_POINTS[b].x, SPAWN_POINTS[a].z - SPAWN_POINTS[b].z);
  const fair = all.filter((i) => enemies.every((e) => {
    const d = distance(i, e);
    return d >= SPAWN_MIN_DISTANCE && d <= SPAWN_MAX_DISTANCE &&
      !SPAWN_SIGHTLINES.has(i < e ? `${i}-${e}` : `${e}-${i}`);
  }));
  if (fair.length) return fair[Math.floor(Math.random() * fair.length)];
  // Only with several enemies about: as far as possible from the nearest one
  const nearest = (i) => Math.min(...enemies.map((e) => distance(i, e)));
  return all.reduce((best, i) => (nearest(i) > nearest(best) ? i : best));
}

function placeAt(player, spawn) {
  const { x, z, yaw } = SPAWN_POINTS[spawn];
  player.spawn = spawn;
  player.position = { x, y: PLAYER_EYE_HEIGHT, z };
  player.rotation = { x: 0, y: yaw };
}

const WEAPONS = {
  AR: { name: 'Assault Rifle', slot: 0, damage: 22, range: 80 },
  PISTOL: { name: 'Pistol', slot: 1, damage: 35, range: 50 },
  KNIFE: { name: 'Knife', slot: 2, damage: 110, range: 2.5 },
  GRENADE: { name: 'Frag Grenade', slot: 3, damage: 100, range: 15 },
  SNIPER: { name: 'Sniper Rifle', slot: 4, damage: 50, range: 150 },
  LASER: { name: 'Laser Rifle', slot: 5, damage: 40, range: 120 },
  KATANA: { name: 'Katana', slot: 2, damage: 140, range: 3.2 },
  SHOTGUN: { name: 'Pump Shotgun', slot: 0, damage: 18, range: 30, pellets: 10 },
  RPG: { name: 'Rocket Launcher', slot: 0, damage: 150, range: 9 },
  UZI: { name: 'Uzi', slot: 1, damage: 13, range: 35 },
  WHIP: { name: 'Whip', slot: 2, damage: 30, range: 18, pullStop: 2.5 },
  SMOKE: { name: 'Smoke Grenade', slot: 3, damage: 0, range: 6, cooldownMs: 15000, durationMs: 12000 },
  MINE: { name: 'Landmine', slot: 3, damage: 150, range: 7, triggerRadius: 2.5, armMs: 1500, maxPlaced: 2 },
  // Only for a player the dog has given one to (player.hasFlame)
  FLAME: { name: 'Flamethrower', slot: 0, damage: 12, range: 9 },
};
// Index order must match WEAPONS_LIST in the client's shared/constants.js
const WEAPON_KEYS = ['AR', 'PISTOL', 'KNIFE', 'GRENADE', 'SNIPER', 'LASER', 'KATANA', 'SHOTGUN', 'RPG', 'UZI', 'WHIP', 'SMOKE', 'MINE', 'FLAME'];
const NO_FALLOFF = new Set(['SNIPER', 'LASER', 'WHIP', 'FLAME']);
const HEADSHOT_WEAPONS = new Set(['AR', 'PISTOL', 'SNIPER', 'UZI']);
const PLAYER_EYE_HEIGHT = 1.7;
/** How a player should be drawn by the others, or null if the client sent nothing usable. */
const readPose = (p) => (p && typeof p === 'object' ? {
  character: Number.isInteger(p.character) && p.character >= 0 && p.character < 32 ? p.character : 0,
  weapon: WEAPON_KEYS[p.weapon] ? p.weapon : 0,
  aiming: p.aiming === true,
  eye: Number.isFinite(p.eye) ? Math.min(2, Math.max(0.5, p.eye)) : PLAYER_EYE_HEIGHT,
  grounded: p.grounded !== false,
} : null);
const finite3 = (v) => v && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);

function calculateDamage(baseDamage, distance, maxRange, noFalloff = false) {
  if (noFalloff) return baseDamage; // sniper/laser — no falloff
  return baseDamage * Math.max(0, 1 - distance / maxRange);
}

// ── Food heals — the Chesham joke (keep in sync with shared/constants.js) ──
const FOOD = {
  BAD_CHANCE: 0.2,
  POISON_DPS: 4,
  POISON_TICKS: 20,     // 1/s → 80 total damage
  RESPAWN_MS: 45000,
  MAX_EAT_DISTANCE: 6,  // server sanity check on the walk-over claim
  ITEM_COUNT: 7,        // drives the slot0..slotN id namespace — client mirrors it
};
const FOOD_TYPES = {
  periperi: { killfeedName: 'Peri Peri Chicken', heal: 100 },
  kebab:    { killfeedName: 'Burger Inn',        heal: 100 },
  tandoori: { killfeedName: 'Chesham Tandoori',  heal: 120 },
};
// Candidate spawn points — shop AND location random, re-rolled per respawn.
// Keep in sync with shared/constants.js FOOD_SPAWN_POOL.
const FOOD_SPAWN_POOL = [
  { x: -10,  z: 14 },  // market square, by the clock tower
  { x: 3,    z: -55 }, // war memorial plaza
  { x: -34,  z: -75 }, // outside the Elgiva
  { x: 11,   z: 38.5 },  // outside the Red Lion pub
  { x: -58,  z: -22 }, // SE corner of the park
  { x: -69,  z: 18 },  // churchyard hill east slope (x≤-70 is inside the church GLB collider — unreachable)
  { x: 24.5, z: -18 }, // mid East Street
  { x: -3.5, z: -20 }, // mid High Street
  { x: -3.5, z: -85 }, // Broad Street
  { x: -28.5, z: -20 }, // dual carriageway
  { x: -62,  z: 43.5 },  // Church Street, by the cottages
  { x: -5,   z: 34 },  // Red Lion Street west
];
const FOOD_TYPE_IDS = Object.keys(FOOD_TYPES);
const randomFoodType = () => FOOD_TYPE_IDS[Math.floor(Math.random() * FOOD_TYPE_IDS.length)];

function pickFreeSpawn(food, exclude = null) {
  const free = FOOD_SPAWN_POOL.filter(
    (p) => !food.some((f) => f !== exclude && f.x === p.x && f.z === p.z),
  );
  const pool = free.length ? free : FOOD_SPAWN_POOL;
  return pool[Math.floor(Math.random() * pool.length)];
}

function initFood(lobby) {
  lobby.food = [];
  for (let i = 0; i < FOOD.ITEM_COUNT; i++) {
    const spot = pickFreeSpawn(lobby.food);
    lobby.food.push({
      id: `slot${i}`,
      x: spot.x,
      z: spot.z,
      type: randomFoodType(),
      active: true,
      respawnAt: 0,
    });
  }
  // The chicken a shot red kite drops: off the map until kite_down places it, and it never respawns by itself
  lobby.food.push({ id: 'kite', x: 0, z: 0, type: 'periperi', active: false, respawnAt: Infinity });
}

function foodStatePayload(lobby) {
  return { items: lobby.food.map((f) => ({ id: f.id, active: f.active, type: f.type, x: f.x, z: f.z })) };
}

// ── The dog on Fullers Hill (keep in sync with shared/constants.js) ──
// Tins of dog food lie about the map. Carry one to Jessie, she eats, and a
// pet from whoever fed her earns a Flamethrower for the rest of the match.
const DOG = {
  X: -61.51, Z: 104.75,
  MAX_DISTANCE: 6,       // sanity check on "I am next to the dog / the tin"
  TIN_COUNT: 5,
  TIN_RESPAWN_MS: 30000,
  EAT_MS: 2500,
  FULL_MS: 120000,
};
const DOG_FOOD_POOL = [
  { x: -3.5, z: -32 }, { x: -6, z: 6 }, { x: 27, z: 5 }, { x: 14, z: 30 }, { x: 6, z: -62 },
  { x: -12, z: -88 }, { x: -55, z: -45 }, { x: -50, z: 20 }, { x: -9, z: 57 }, { x: -21, z: 72.5 },
  { x: -34, z: 84.5 }, { x: -76, z: 85.5 }, { x: -30, z: -68 }, { x: -28.5, z: 5 }, { x: 30, z: -40 },
];

function pickTinSpot(tins, exclude = null) {
  const free = DOG_FOOD_POOL.filter((p) => !tins.some((t) => t !== exclude && t.x === p.x && t.z === p.z));
  const pool = free.length ? free : DOG_FOOD_POOL;
  return pool[Math.floor(Math.random() * pool.length)];
}

function initDog(lobby) {
  const tins = [];
  for (let i = 0; i < DOG.TIN_COUNT; i++) {
    const spot = pickTinSpot(tins);
    tins.push({ id: `tin${i}`, x: spot.x, z: spot.z, active: true, respawnAt: 0 });
  }
  // state: 'hungry' → 'fed' (by fedBy, at fedAt) → 'full' (until hungryAt) → 'hungry'
  lobby.dog = { tins, state: 'hungry', fedBy: null, fedAt: 0, hungryAt: 0 };
}

function dogStatePayload(lobby) {
  const d = lobby.dog;
  return {
    tins: d.tins.map((t) => ({ id: t.id, x: t.x, z: t.z, active: t.active })),
    state: d.state,
    fedBy: d.fedBy,
    carriers: [...lobby.players.values()].filter((p) => p.hasDogFood).map((p) => p.id),
    armed: [...lobby.players.values()].filter((p) => p.hasFlame).map((p) => p.id),
  };
}

export class GameServer {
  constructor(io) {
    this.io = io;
    this.lobbies = new Map();
    this.playerLobbyMap = new Map();

    this.io.on('connection', (socket) => this.onConnection(socket));
    setInterval(() => this.tick(), TICK_INTERVAL);
    console.log('[GameServer] Initialized');
  }

  /** Start of a round: everyone at a fresh random place with full health. */
  spawnPlayers(lobbyId, lobby) {
    const placed = [];
    // In random order, so nobody always gets the first pick
    const players = [...lobby.players.values()]
      .map((p) => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map(([, p]) => p);
    for (const p of players) {
      const enemies = placed.filter((o) => o.team !== p.team).map((o) => o.spawn);
      placeAt(p, pickSpawn(enemies, [p.spawn, ...placed.map((o) => o.spawn)]));
      placed.push(p);
      p.health = 300;
      p.poison = null; // fresh round: food poisoning does not carry over
      p.alive = true;
      this.io.to(lobbyId).emit('player_respawn', {
        id: p.id,
        position: p.position,
        yaw: p.rotation.y,
      });
    }
  }

  // Handle a kill: update scores, emit events, respawn BOTH players for new round
  handleKill(lobbyId, lobby, shooter, target, weaponLabel) {
    target.health = 0;
    target.alive = false;
    target.deaths++;
    shooter.kills++;
    lobby.scores[shooter.team]++;

    // A round ends with every kill: mines do not carry into the next one
    lobby.mines = [];
    this.io.to(lobbyId).emit('mines_cleared');

    this.io.to(lobbyId).emit('player_killed', {
      killerId: shooter.id,
      killerName: shooter.name,
      victimId: target.id,
      victimName: target.name,
      weapon: weaponLabel,
      scores: lobby.scores,
    });

    // Check for match win
    if (lobby.scores[shooter.team] >= ROUNDS_TO_WIN) {
      lobby.state = 'ended';
      this.io.to(lobbyId).emit('match_over', {
        winnerId: shooter.id,
        winnerName: shooter.name,
        winnerTeam: shooter.team,
        scores: lobby.scores,
      });
      console.log(`[Lobby ${lobbyId}] Match over! ${shooter.name} wins ${lobby.scores[TEAMS.A]}-${lobby.scores[TEAMS.B]}`);
      return;
    }

    // Respawn BOTH players after 2 seconds for next round
    setTimeout(() => {
      // Again here: the survivor could still plant during the two-second wait
      lobby.mines = [];
      this.io.to(lobbyId).emit('mines_cleared');
      this.spawnPlayers(lobbyId, lobby);
      this.io.to(lobbyId).emit('round_start', {
        round: lobby.scores[TEAMS.A] + lobby.scores[TEAMS.B] + 1,
        scores: lobby.scores,
      });
    }, 2000);
  }

  onConnection(socket) {
    console.log(`[Connect] ${socket.id}`);

    socket.on('create_lobby', (data, callback) => {
      const lobbyId = uuidv4().slice(0, 6).toUpperCase();
      this.lobbies.set(lobbyId, {
        id: lobbyId,
        players: new Map(),
        state: 'waiting',
        scores: { [TEAMS.A]: 0, [TEAMS.B]: 0 },
        startTime: null,
      });
      console.log(`[Lobby] Created: ${lobbyId}`);
      callback({ lobbyId });
    });

    socket.on('join_lobby', ({ lobbyId, playerName }, callback) => {
      const lobby = this.lobbies.get(lobbyId);

      if (!lobby) {
        callback({ error: 'Lobby not found' });
        return;
      }
      if (lobby.players.size >= MAX_PLAYERS) {
        callback({ error: 'Lobby is full' });
        return;
      }

      let teamACount = 0;
      let teamBCount = 0;
      for (const p of lobby.players.values()) {
        if (p.team === TEAMS.A) teamACount++;
        else teamBCount++;
      }
      const team = teamACount <= teamBCount ? TEAMS.A : TEAMS.B;
      const player = {
        id: socket.id,
        name: playerName || `Player${lobby.players.size + 1}`,
        team,
        health: 300,
        alive: true,
        weapon: 0,
        kills: 0,
        deaths: 0,
        lastInput: null,
        loadout: null,
        ready: false,
      };

      // A placeholder until the match starts and spawnPlayers() places everyone
      placeAt(player, pickSpawn([...lobby.players.values()].filter((p) => p.team !== team).map((p) => p.spawn)));

      lobby.players.set(socket.id, player);
      this.playerLobbyMap.set(socket.id, lobbyId);
      socket.join(lobbyId);

      socket.to(lobbyId).emit('player_joined', {
        id: player.id,
        name: player.name,
        team: player.team,
        position: player.position,
      });

      // Joining a match already in progress: positions/types live only in
      // food_state now, so the joiner must get a snapshot or their client
      // runs practice-mode food at self-rolled points all match
      if (lobby.state === 'playing' && lobby.food) {
        socket.emit('food_state', foodStatePayload(lobby));
      }
      if (lobby.state === 'playing' && lobby.dog) {
        socket.emit('dog_state', dogStatePayload(lobby));
      }

      const existingPlayers = [];
      for (const [id, p] of lobby.players) {
        if (id !== socket.id) {
          existingPlayers.push({
            id: p.id,
            name: p.name,
            team: p.team,
            position: p.position,
            ready: p.ready,
          });
        }
      }

      callback({
        player: { id: player.id, name: player.name, team: player.team },
        existingPlayers,
        lobbyId,
      });
    });

    socket.on('player_input', (data) => {
      const lobbyId = this.playerLobbyMap.get(socket.id);
      if (!lobbyId) return;
      const lobby = this.lobbies.get(lobbyId);
      if (!lobby) return;
      const player = lobby.players.get(socket.id);
      if (!player) return;

      // Don't accept position updates from dead players — prevents stale
      // coords overwriting spawn position during the respawn delay
      if (!player.alive) return;

      if (data.position) {
        player.position = data.position;
      }
      if (data.rotation) {
        player.rotation = data.rotation;
      }
      if (data.pose) player.pose = readPose(data.pose);
    });

    socket.on('shoot', (data) => {
      const lobbyId = this.playerLobbyMap.get(socket.id);
      if (!lobbyId) return;
      const lobby = this.lobbies.get(lobbyId);
      if (!lobby || lobby.state !== 'playing') return;
      const shooter = lobby.players.get(socket.id);
      if (!shooter || !shooter.alive) return;

      const weaponKey = WEAPON_KEYS[data.weapon] || 'AR';
      const weapon = WEAPONS[weaponKey];
      if (weaponKey === 'FLAME' && !shooter.hasFlame) return;

      // Smoke throw: rate-limited here; the cloud itself comes from smoke_pop
      if (weaponKey === 'SMOKE') {
        const now = Date.now();
        if (now - (shooter.lastSmokeAt || 0) < weapon.cooldownMs - 500) return;
        shooter.lastSmokeAt = now;
        shooter.smokeOut = true;
      }

      // Blast damage (grenade, rocket). The shooter is never a target.
      if (data.grenadeAoE && Array.isArray(data.hitPlayers)) {
        if (weaponKey !== 'GRENADE' && weaponKey !== 'RPG') return;
        for (const hp of data.hitPlayers) {
          const target = lobby.players.get(hp.id);
          if (!target || target.id === shooter.id || !target.alive || target.team === shooter.team) continue;
          if (!Number.isFinite(hp.distance)) continue;
          const damage = calculateDamage(weapon.damage, hp.distance, weapon.range, false);
          if (damage <= 0) continue;

          target.health -= damage;

          if (target.health <= 0) {
            this.handleKill(lobbyId, lobby, shooter, target, weapon.name);
          } else {
            this.io.to(target.id).emit('damage', {
              health: target.health,
              attackerId: shooter.id,
            });
          }
        }
      }

      // Raycast hit
      else if (data.hitPlayerId && Number.isFinite(data.distance) && weapon.damage > 0 && weaponKey !== 'MINE' && weaponKey !== 'RPG') {
        const target = lobby.players.get(data.hitPlayerId);
        // The whip moves the victim, so its reach is checked against the
        // server's own positions (4 m of slack for lag)
        const whipTooFar = weaponKey === 'WHIP' && Math.hypot(
          shooter.position.x - target?.position.x, shooter.position.y - target?.position.y, shooter.position.z - target?.position.z,
        ) > weapon.range + 4;
        if (target && target.alive && target.team !== shooter.team && !whipTooFar && data.distance <= weapon.range) {
          let damage = calculateDamage(weapon.damage, data.distance, weapon.range, NO_FALLOFF.has(weaponKey));
          if (weapon.pellets) {
            damage *= Math.max(1, Math.min(weapon.pellets, Math.floor(data.pelletsHit) || 1));
          }
          let isBackstab = false;
          let isHeadshot = false;
          console.log(`[Hit] ${shooter.name} → ${target.name} with ${weaponKey} at ${data.distance.toFixed(1)}m, base dmg=${damage.toFixed(1)}, target hp=${target.health}`);

          // Backstab (knife & katana — any melee)
          if ((weaponKey === 'KNIFE' || weaponKey === 'KATANA') && data.distance <= weapon.range && data.direction && target.rotation) {
            const atkX = data.direction.x || 0;
            const atkZ = data.direction.z || 0;
            const targetYaw = target.rotation.y || 0;
            // Camera yaw convention: at yaw 0 the player faces -Z, so the
            // victim's forward is (-sin, -cos). Attack direction aligned with
            // the victim's forward = struck from behind.
            const tgtFwdX = -Math.sin(targetYaw);
            const tgtFwdZ = -Math.cos(targetYaw);
            const dot = atkX * tgtFwdX + atkZ * tgtFwdZ;
            if (dot > 0.3) {
              damage = 9999;
              isBackstab = true;
            }
          }

          // Headshot
          if (!isBackstab && data.headshot && HEADSHOT_WEAPONS.has(weaponKey)) {
            if (weaponKey === 'SNIPER') {
              damage = 9999;
            } else {
              damage *= 1.5;
            }
            isHeadshot = true;
          }

          target.health -= damage;
          console.log(`[Damage] ${target.name} took ${damage.toFixed(1)} dmg (${isBackstab ? 'BACKSTAB' : isHeadshot ? 'HEADSHOT' : 'body'}), hp now ${target.health.toFixed(1)}`);

          if (target.health <= 0) {
            const killWeapon = isBackstab ? 'BACKSTAB' : (isHeadshot ? weapon.name + ' HEADSHOT' : weapon.name);
            console.log(`[Kill] ${shooter.name} killed ${target.name} with ${killWeapon}`);
            this.handleKill(lobbyId, lobby, shooter, target, killWeapon);
          } else {
            this.io.to(target.id).emit('damage', {
              health: target.health,
              attackerId: shooter.id,
            });
            // Whip: drag the victim to a point just in front of the attacker
            if (weaponKey === 'WHIP') {
              const dx = shooter.position.x - target.position.x;
              const dz = shooter.position.z - target.position.z;
              const d = Math.hypot(dx, dz);
              if (d > weapon.pullStop) {
                const k = (d - weapon.pullStop) / d;
                this.io.to(target.id).emit('whip_pull', {
                  x: target.position.x + dx * k,
                  z: target.position.z + dz * k,
                });
              }
            }
          }
        }
      }

      // Broadcast shot visual. aoe marks a blast report (origin = where it
      // went off) as opposed to the weapon being fired.
      socket.to(lobbyId).emit('player_shot', {
        id: socket.id,
        weapon: data.weapon,
        origin: data.origin,
        direction: data.direction,
        aoe: !!data.grenadeAoE,
      });
    });

    // The thrower's client simulates the canister and reports where it popped;
    // the server relays that one position so both players get the same cloud
    socket.on('smoke_pop', (data) => {
      const lobbyId = this.playerLobbyMap.get(socket.id);
      if (!lobbyId) return;
      const lobby = this.lobbies.get(lobbyId);
      if (!lobby || lobby.state !== 'playing') return;
      const player = lobby.players.get(socket.id);
      if (!player || !player.smokeOut || !finite3(data?.position)) return;
      player.smokeOut = false;
      this.io.to(lobbyId).emit('smoke_cloud', {
        id: socket.id,
        x: data.position.x,
        y: data.position.y,
        z: data.position.z,
        durationMs: WEAPONS.SMOKE.durationMs,
      });
    });

    // Landmines live on the server. Only the owner is ever told where one is.
    socket.on('plant_mine', (data) => {
      const lobbyId = this.playerLobbyMap.get(socket.id);
      if (!lobbyId) return;
      const lobby = this.lobbies.get(lobbyId);
      if (!lobby || lobby.state !== 'playing') return;
      const player = lobby.players.get(socket.id);
      if (!player || !player.alive || !finite3(data?.position)) return;
      const now = Date.now();
      if (now - (player.lastMineAt || 0) < 800) return;
      // At your feet: the claimed spot has to be near the last known position
      if (Math.hypot(data.position.x - player.position.x, data.position.z - player.position.z) > 6) return;
      player.lastMineAt = now;

      const M = WEAPONS.MINE;
      lobby.mines = lobby.mines || [];
      const mine = {
        id: uuidv4().slice(0, 8),
        ownerId: socket.id,
        team: player.team,
        x: data.position.x,
        y: data.position.y,
        z: data.position.z,
        armedAt: now + M.armMs,
      };
      const own = lobby.mines.filter((m) => m.ownerId === socket.id);
      if (own.length >= M.maxPlaced) {
        const oldest = own[0];
        lobby.mines.splice(lobby.mines.indexOf(oldest), 1);
        socket.emit('mine_removed', { id: oldest.id });
      }
      lobby.mines.push(mine);
      socket.emit('mine_planted', { id: mine.id, x: mine.x, y: mine.y, z: mine.z, armMs: M.armMs });
      console.log(`[Mine ${lobbyId}] ${player.name} planted ${mine.id} (${lobby.mines.filter((m) => m.ownerId === socket.id).length} down)`);
    });

    socket.on('throw_grenade', (data) => {
      const lobbyId = this.playerLobbyMap.get(socket.id);
      if (!lobbyId) return;
      // Anti-spam: client enforces an 8s grenade cooldown — ignore faster throws
      // (7.5s tolerance for clock skew)
      const lobby = this.lobbies.get(lobbyId);
      const player = lobby?.players.get(socket.id);
      if (player) {
        const now = Date.now();
        if (now - (player.lastGrenadeAt || 0) < 7500) return;
        player.lastGrenadeAt = now;
      }
      this.io.to(lobbyId).emit('grenade_thrown', {
        id: socket.id,
        position: data.position,
        velocity: data.velocity,
      });
    });

    // Ready-up: each player locks in a loadout; match starts when both have
    socket.on('select_loadout', (data, callback) => {
      const lobbyId = this.playerLobbyMap.get(socket.id);
      if (!lobbyId) return;
      const lobby = this.lobbies.get(lobbyId);
      if (!lobby || lobby.state !== 'waiting') return;
      const player = lobby.players.get(socket.id);
      if (!player) return;

      player.loadout = Array.isArray(data?.loadout) ? data.loadout.slice(0, 4) : [0, 1, 2, 3];
      player.ready = true;
      socket.to(lobbyId).emit('opponent_ready', { id: socket.id, name: player.name });
      if (callback) callback({ ok: true });
      console.log(`[Lobby ${lobbyId}] ${player.name} locked in [${player.loadout}]`);

      if (lobby.players.size >= 2 && [...lobby.players.values()].every((p) => p.ready)) {
        lobby.state = 'playing';
        lobby.startTime = Date.now();
        initFood(lobby);
        initDog(lobby);
        this.io.to(lobbyId).emit('game_started', { startTime: lobby.startTime });
        this.spawnPlayers(lobbyId, lobby);
        this.io.to(lobbyId).emit('food_state', foodStatePayload(lobby));
        this.io.to(lobbyId).emit('dog_state', dogStatePayload(lobby));
        console.log(`[Lobby ${lobbyId}] All players locked in — game started!`);
      }
    });

    // Food pickup: server owns the state and the 80/20 roll
    socket.on('eat_food', ({ foodId }) => {
      const lobbyId = this.playerLobbyMap.get(socket.id);
      if (!lobbyId) return;
      const lobby = this.lobbies.get(lobbyId);
      if (!lobby || lobby.state !== 'playing' || !lobby.food) return;
      const player = lobby.players.get(socket.id);
      if (!player || !player.alive) return;
      const item = lobby.food.find((f) => f.id === foodId);
      if (!item || !item.active) return;
      const type = FOOD_TYPES[item.type];

      // Sanity check the walk-over claim against the last known position
      const dx = (player.position?.x || 0) - item.x;
      const dz = (player.position?.z || 0) - item.z;
      if (dx * dx + dz * dz > FOOD.MAX_EAT_DISTANCE * FOOD.MAX_EAT_DISTANCE) return;

      item.active = false;
      item.respawnAt = item.id === 'kite' ? Infinity : Date.now() + FOOD.RESPAWN_MS;

      let outcome;
      if (Math.random() < FOOD.BAD_CHANCE) {
        outcome = 'poison';
        player.poison = { ticksLeft: FOOD.POISON_TICKS, nextTickAt: Date.now() + 1000, foodName: type.killfeedName };
        console.log(`[Food ${lobbyId}] ${player.name} ate dodgy ${item.type} @ ${foodId} — poisoned!`);
      } else {
        outcome = 'heal';
        player.health = Math.min(300, player.health + type.heal);
        console.log(`[Food ${lobbyId}] ${player.name} ate ${item.type} @ ${foodId} → hp ${player.health}`);
      }

      this.io.to(lobbyId).emit('food_state', foodStatePayload(lobby));
      this.io.to(lobbyId).emit('food_result', {
        playerId: socket.id,
        foodId,
        outcome,
        health: player.health,
      });
    });

    // A player shot a red kite down (their client flies the birds): its peri
    // peri chicken lands where they say, for anyone to eat
    socket.on('kite_down', ({ x, z } = {}) => {
      const lobbyId = this.playerLobbyMap.get(socket.id);
      if (!lobbyId) return;
      const lobby = this.lobbies.get(lobbyId);
      if (!lobby || lobby.state !== 'playing' || !lobby.food) return;
      const player = lobby.players.get(socket.id);
      if (!player || !player.alive || !Number.isFinite(x) || !Number.isFinite(z)) return;
      if (x < -114 || x > 42 || z < -150 || z > 124) return;
      const now = Date.now();
      if (now - (player.lastKiteAt || 0) < 20000) return;        // the client brings a new kite in after 30 s
      player.lastKiteAt = now;
      const item = lobby.food.find((f) => f.id === 'kite');
      item.x = x;
      item.z = z;
      item.active = true;
      console.log(`[Food ${lobbyId}] ${player.name} shot down a kite: chicken at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      this.io.to(lobbyId).emit('food_state', foodStatePayload(lobby));
    });

    // Dog food: walk over a tin to carry it (one at a time)
    socket.on('dogfood_pickup', ({ tinId } = {}) => {
      const lobbyId = this.playerLobbyMap.get(socket.id);
      if (!lobbyId) return;
      const lobby = this.lobbies.get(lobbyId);
      if (!lobby || lobby.state !== 'playing' || !lobby.dog) return;
      const player = lobby.players.get(socket.id);
      if (!player || !player.alive || player.hasDogFood) return;
      const tin = lobby.dog.tins.find((t) => t.id === tinId);
      if (!tin || !tin.active) return;
      if (Math.hypot((player.position?.x || 0) - tin.x, (player.position?.z || 0) - tin.z) > DOG.MAX_DISTANCE) return;

      tin.active = false;
      tin.respawnAt = Date.now() + DOG.TIN_RESPAWN_MS;
      player.hasDogFood = true;
      console.log(`[Dog ${lobbyId}] ${player.name} picked up ${tinId}`);
      this.io.to(lobbyId).emit('dog_state', dogStatePayload(lobby));
    });

    // Pressing the interact key next to the dog: feed her if carrying a tin,
    // otherwise pet her — and a pet from whoever fed her earns the Flamethrower
    socket.on('dog_interact', () => {
      const lobbyId = this.playerLobbyMap.get(socket.id);
      if (!lobbyId) return;
      const lobby = this.lobbies.get(lobbyId);
      if (!lobby || lobby.state !== 'playing' || !lobby.dog) return;
      const player = lobby.players.get(socket.id);
      if (!player || !player.alive) return;
      if (Math.hypot((player.position?.x || 0) - DOG.X, (player.position?.z || 0) - DOG.Z) > DOG.MAX_DISTANCE) return;

      const dog = lobby.dog, now = Date.now();
      let event = 'pet';
      if (dog.state === 'hungry' && player.hasDogFood) {
        player.hasDogFood = false;
        dog.state = 'fed';
        dog.fedBy = socket.id;
        dog.fedAt = now;
        event = 'fed';
      } else if (dog.state === 'fed' && dog.fedBy === socket.id && now - dog.fedAt >= DOG.EAT_MS) {
        player.hasFlame = true;
        dog.state = 'full';
        dog.fedBy = null;
        dog.hungryAt = now + DOG.FULL_MS;
        event = 'reward';
      }
      console.log(`[Dog ${lobbyId}] ${player.name}: ${event} (dog is ${dog.state})`);
      this.io.to(lobbyId).emit('dog_event', { playerId: socket.id, event });
      if (event !== 'pet') this.io.to(lobbyId).emit('dog_state', dogStatePayload(lobby));
    });

    // Legacy manual start — kept so an old client can still begin a match
    socket.on('start_game', () => {
      const lobbyId = this.playerLobbyMap.get(socket.id);
      if (!lobbyId) return;
      const lobby = this.lobbies.get(lobbyId);
      if (!lobby || lobby.state !== 'waiting') return;

      lobby.state = 'playing';
      lobby.startTime = Date.now();
      initFood(lobby);
      initDog(lobby);
      this.io.to(lobbyId).emit('game_started', { startTime: lobby.startTime });
      this.spawnPlayers(lobbyId, lobby);
      this.io.to(lobbyId).emit('food_state', foodStatePayload(lobby));
      this.io.to(lobbyId).emit('dog_state', dogStatePayload(lobby));
      console.log(`[Lobby ${lobbyId}] Game started!`);
    });

    socket.on('disconnect', () => {
      const lobbyId = this.playerLobbyMap.get(socket.id);
      if (lobbyId) {
        const lobby = this.lobbies.get(lobbyId);
        if (lobby) {
          const player = lobby.players.get(socket.id);
          lobby.players.delete(socket.id);
          if (lobby.mines) lobby.mines = lobby.mines.filter((m) => m.ownerId !== socket.id);
          // She was waiting for a pet from someone who has gone: let anyone feed her again
          if (lobby.dog && lobby.dog.state === 'fed' && lobby.dog.fedBy === socket.id) {
            lobby.dog.state = 'hungry';
            lobby.dog.fedBy = null;
            this.io.to(lobbyId).emit('dog_state', dogStatePayload(lobby));
          }
          this.io.to(lobbyId).emit('player_left', { id: socket.id });
          console.log(`[Lobby ${lobbyId}] ${player?.name || socket.id} left (${lobby.players.size} players)`);

          if (lobby.players.size === 0) {
            this.lobbies.delete(lobbyId);
            console.log(`[Lobby ${lobbyId}] Deleted (empty)`);
          }
        }
        this.playerLobbyMap.delete(socket.id);
      }
      console.log(`[Disconnect] ${socket.id}`);
    });
  }

  tick() {
    const now = Date.now();
    for (const [lobbyId, lobby] of this.lobbies) {
      if (lobby.players.size === 0) continue;

      if (lobby.state === 'playing' && lobby.food) {
        // Food respawns
        let foodChanged = false;
        for (const item of lobby.food) {
          if (!item.active && now >= item.respawnAt) {
            item.active = true;
            const spot = pickFreeSpawn(lobby.food, item);
            item.x = spot.x;
            item.z = spot.z;
            item.type = randomFoodType();
            foodChanged = true;
          }
        }
        if (foodChanged) this.io.to(lobbyId).emit('food_state', foodStatePayload(lobby));

        // Food-poisoning ticks (1/s). Lethal only if the eater was already low —
        // total damage is capped at POISON_TICKS × POISON_DPS.
        for (const p of lobby.players.values()) {
          if (!p.poison || !p.alive) continue;
          if (now < p.poison.nextTickAt) continue;
          p.poison.nextTickAt += 1000;
          p.poison.ticksLeft--;
          p.health -= FOOD.POISON_DPS;

          if (p.health <= 0) {
            const foodName = p.poison.foodName;
            p.poison = null;
            // The shop gets the kill; the opponent gets the round
            const opponentTeam = p.team === TEAMS.A ? TEAMS.B : TEAMS.A;
            const shopShooter = { id: null, name: foodName, team: opponentTeam, kills: 0 };
            console.log(`[Food ${lobbyId}] ${p.name} was killed by ${foodName}`);
            this.handleKill(lobbyId, lobby, shopShooter, p, 'FOOD POISONING');
          } else {
            this.io.to(p.id).emit('damage', { health: p.health, attackerId: null });
            if (p.poison.ticksLeft <= 0) p.poison = null;
          }
        }
      }

      if (lobby.state === 'playing' && lobby.dog) {
        const dog = lobby.dog;
        let dogChanged = false;
        for (const tin of dog.tins) {
          if (!tin.active && now >= tin.respawnAt) {
            const spot = pickTinSpot(dog.tins, tin);
            tin.x = spot.x;
            tin.z = spot.z;
            tin.active = true;
            dogChanged = true;
          }
        }
        if (dog.state === 'full' && now >= dog.hungryAt) {
          dog.state = 'hungry';
          dogChanged = true;
        }
        if (dogChanged) this.io.to(lobbyId).emit('dog_state', dogStatePayload(lobby));
      }

      // Landmines: an armed mine goes off when an enemy walks into its trigger
      // radius. Nothing else touches them, so shots and grenades cannot.
      if (lobby.state === 'playing' && lobby.mines?.length) {
        const M = WEAPONS.MINE;
        for (const mine of [...lobby.mines]) {
          if (lobby.state !== 'playing' || !lobby.mines.includes(mine) || now < mine.armedAt) continue;
          const reach = (p) => Math.hypot(p.position.x - mine.x, p.position.y - PLAYER_EYE_HEIGHT - mine.y, p.position.z - mine.z);
          const enemies = [...lobby.players.values()].filter((p) => p.alive && p.team !== mine.team);
          if (!enemies.some((p) => reach(p) < M.triggerRadius)) continue;

          lobby.mines.splice(lobby.mines.indexOf(mine), 1);
          this.io.to(lobbyId).emit('mine_exploded', { id: mine.id, ownerId: mine.ownerId, x: mine.x, y: mine.y, z: mine.z });
          const owner = lobby.players.get(mine.ownerId);
          for (const p of enemies) {
            const damage = calculateDamage(M.damage, reach(p), M.range);
            if (damage <= 0 || !p.alive) continue;
            p.health -= damage;
            console.log(`[Mine ${lobbyId}] ${mine.id} hit ${p.name} for ${damage.toFixed(1)}, hp now ${p.health.toFixed(1)}`);
            if (p.health <= 0) {
              this.handleKill(lobbyId, lobby, owner, p, M.name);
            } else {
              this.io.to(p.id).emit('damage', { health: p.health, attackerId: mine.ownerId });
            }
          }
        }
      }

      const players = [];
      for (const p of lobby.players.values()) {
        players.push({
          id: p.id,
          position: p.position,
          rotation: p.rotation,
          health: p.health,
          alive: p.alive,
          weapon: p.weapon,
          pose: p.pose,
          team: p.team,
        });
      }

      this.io.to(lobbyId).emit('state', {
        players,
        scores: lobby.scores,
        serverTime: Date.now(),
      });
    }
  }
}
