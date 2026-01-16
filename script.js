// ===========================================
// Space Shield - Mobile Shooting Game
// ===========================================

// ゲーム設定
const CONFIG = {
    PLAYER_WIDTH: 40,
    PLAYER_HEIGHT: 30,
    PLAYER_SPEED: 5,
    BULLET_WIDTH: 4,
    BULLET_HEIGHT: 12,
    BULLET_SPEED: 7,
    ENEMY_WIDTH: 30,
    ENEMY_HEIGHT: 24,
    ENEMY_ROWS: 4,
    ENEMY_COLS: 7,
    ENEMY_SPEED_BASE: 1,
    ENEMY_BULLET_SPEED: 4,
    ENEMY_SHOOT_CHANCE: 0.002,
    INITIAL_LIVES: 3,
    STAR_COUNT: 50
};

// ゲーム状態
const game = {
    canvas: null,
    ctx: null,
    width: 0,
    height: 0,
    player: null,
    bullets: [],
    enemies: [],
    enemyBullets: [],
    stars: [],
    score: 0,
    highScore: 0,
    lives: CONFIG.INITIAL_LIVES,
    wave: 1,
    gameState: 'start', // 'start', 'playing', 'gameover', 'paused', 'wave'
    inputs: {
        left: false,
        right: false,
        shoot: false
    },
    shootCooldown: 0,
    enemyDirection: 1,
    enemyMoveCounter: 0,
    enemyMoveInterval: 60,
    invulnerable: false,
    invulnerableTime: 0
};

// WebAudio設定
let audioContext = null;
let isMuted = false;
let isAudioInitialized = false;

// ===========================================
// 初期化
// ===========================================

window.addEventListener('load', () => {
    initGame();
    loadHighScore();
    setupEventListeners();
});

function initGame() {
    game.canvas = document.getElementById('game-canvas');
    game.ctx = game.canvas.getContext('2d');

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    createStars();
    createPlayer();
    updateUI();
}

function resizeCanvas() {
    const container = document.getElementById('game-screen');
    game.width = container.clientWidth;
    game.height = container.clientHeight;
    game.canvas.width = game.width;
    game.canvas.height = game.height;
}

function createPlayer() {
    game.player = {
        x: game.width / 2 - CONFIG.PLAYER_WIDTH / 2,
        y: game.height - CONFIG.PLAYER_HEIGHT - 60,
        width: CONFIG.PLAYER_WIDTH,
        height: CONFIG.PLAYER_HEIGHT
    };
}

function createStars() {
    game.stars = [];
    for (let i = 0; i < CONFIG.STAR_COUNT; i++) {
        game.stars.push({
            x: Math.random() * game.width,
            y: Math.random() * game.height,
            size: Math.random() * 2 + 0.5,
            speed: Math.random() * 0.5 + 0.2
        });
    }
}

function createEnemies() {
    game.enemies = [];
    const startX = (game.width - (CONFIG.ENEMY_COLS * (CONFIG.ENEMY_WIDTH + 10))) / 2;
    const startY = 60;

    for (let row = 0; row < CONFIG.ENEMY_ROWS; row++) {
        for (let col = 0; col < CONFIG.ENEMY_COLS; col++) {
            game.enemies.push({
                x: startX + col * (CONFIG.ENEMY_WIDTH + 10),
                y: startY + row * (CONFIG.ENEMY_HEIGHT + 10),
                width: CONFIG.ENEMY_WIDTH,
                height: CONFIG.ENEMY_HEIGHT,
                type: row // 見た目のバリエーション用
            });
        }
    }
}

// ===========================================
// ゲームループ
// ===========================================

function gameLoop() {
    update();
    render();
    requestAnimationFrame(gameLoop);
}

function update() {
    if (game.gameState !== 'playing') return;

    updatePlayer();
    updateBullets();
    updateEnemies();
    updateEnemyBullets();
    updateStars();
    checkCollisions();

    if (game.shootCooldown > 0) game.shootCooldown--;
    if (game.invulnerable && game.invulnerableTime > 0) {
        game.invulnerableTime--;
        if (game.invulnerableTime <= 0) game.invulnerable = false;
    }

    // 敵全滅チェック
    if (game.enemies.length === 0) {
        nextWave();
    }
}

function updatePlayer() {
    if (game.inputs.left && game.player.x > 0) {
        game.player.x -= CONFIG.PLAYER_SPEED;
    }
    if (game.inputs.right && game.player.x < game.width - game.player.width) {
        game.player.x += CONFIG.PLAYER_SPEED;
    }

    // 連射
    if (game.inputs.shoot && game.shootCooldown === 0) {
        shoot();
        game.shootCooldown = 15;
    }
}

function updateBullets() {
    game.bullets = game.bullets.filter(bullet => {
        bullet.y -= CONFIG.BULLET_SPEED;
        return bullet.y > -bullet.height;
    });
}

function updateEnemies() {
    if (game.enemies.length === 0) return;

    game.enemyMoveCounter++;
    const speedMultiplier = 1 + (game.wave - 1) * 0.15;
    const interval = Math.max(20, game.enemyMoveInterval - (game.wave - 1) * 5);

    if (game.enemyMoveCounter >= interval) {
        game.enemyMoveCounter = 0;

        // 横移動
        let hitEdge = false;
        game.enemies.forEach(enemy => {
            enemy.x += game.enemyDirection * CONFIG.ENEMY_SPEED_BASE * speedMultiplier;
            if (enemy.x <= 0 || enemy.x >= game.width - enemy.width) {
                hitEdge = true;
            }
        });

        // 端に到達したら折り返して下に移動
        if (hitEdge) {
            game.enemyDirection *= -1;
            game.enemies.forEach(enemy => {
                enemy.y += CONFIG.ENEMY_HEIGHT / 2;
            });
        }
    }

    // 敵の射撃
    const shootChance = CONFIG.ENEMY_SHOOT_CHANCE * (1 + game.wave * 0.1);
    game.enemies.forEach(enemy => {
        if (Math.random() < shootChance) {
            enemyShoot(enemy);
        }
    });
}

function updateEnemyBullets() {
    game.enemyBullets = game.enemyBullets.filter(bullet => {
        bullet.y += CONFIG.ENEMY_BULLET_SPEED;
        return bullet.y < game.height + bullet.height;
    });
}

function updateStars() {
    game.stars.forEach(star => {
        star.y += star.speed;
        if (star.y > game.height) {
            star.y = 0;
            star.x = Math.random() * game.width;
        }
    });
}

// ===========================================
// 描画
// ===========================================

function render() {
    // 背景
    game.ctx.fillStyle = '#000';
    game.ctx.fillRect(0, 0, game.width, game.height);

    // 星
    game.ctx.fillStyle = '#fff';
    game.stars.forEach(star => {
        game.ctx.globalAlpha = Math.random() * 0.5 + 0.5;
        game.ctx.fillRect(star.x, star.y, star.size, star.size);
    });
    game.ctx.globalAlpha = 1;

    if (game.gameState === 'playing' || game.gameState === 'paused') {
        drawPlayer();
        drawBullets();
        drawEnemies();
        drawEnemyBullets();
    }
}

function drawPlayer() {
    // 無敵時間中は点滅
    if (game.invulnerable && Math.floor(game.invulnerableTime / 5) % 2 === 0) return;

    const p = game.player;
    game.ctx.fillStyle = '#00ff88';

    // シンプルな三角形の宇宙船
    game.ctx.beginPath();
    game.ctx.moveTo(p.x + p.width / 2, p.y);
    game.ctx.lineTo(p.x, p.y + p.height);
    game.ctx.lineTo(p.x + p.width, p.y + p.height);
    game.ctx.closePath();
    game.ctx.fill();

    // コックピット
    game.ctx.fillStyle = '#0088ff';
    game.ctx.fillRect(p.x + p.width / 2 - 5, p.y + 8, 10, 8);
}

function drawBullets() {
    game.ctx.fillStyle = '#ffff00';
    game.bullets.forEach(bullet => {
        game.ctx.fillRect(bullet.x, bullet.y, bullet.width, bullet.height);
    });
}

function drawEnemies() {
    game.enemies.forEach(enemy => {
        // タイプごとに色を変える
        const colors = ['#ff4444', '#ff8844', '#ffaa44', '#ffdd44'];
        game.ctx.fillStyle = colors[enemy.type % colors.length];

        // シンプルな敵の形（四角ベース）
        game.ctx.fillRect(enemy.x, enemy.y, enemy.width, enemy.height);

        // 目（白い点）
        game.ctx.fillStyle = '#fff';
        game.ctx.fillRect(enemy.x + 8, enemy.y + 8, 4, 4);
        game.ctx.fillRect(enemy.x + 18, enemy.y + 8, 4, 4);
    });
}

function drawEnemyBullets() {
    game.ctx.fillStyle = '#ff00ff';
    game.enemyBullets.forEach(bullet => {
        game.ctx.fillRect(bullet.x, bullet.y, bullet.width, bullet.height);
    });
}

// ===========================================
// ゲームロジック
// ===========================================

function shoot() {
    game.bullets.push({
        x: game.player.x + game.player.width / 2 - CONFIG.BULLET_WIDTH / 2,
        y: game.player.y,
        width: CONFIG.BULLET_WIDTH,
        height: CONFIG.BULLET_HEIGHT
    });
    playSound('shoot');
}

function enemyShoot(enemy) {
    game.enemyBullets.push({
        x: enemy.x + enemy.width / 2 - CONFIG.BULLET_WIDTH / 2,
        y: enemy.y + enemy.height,
        width: CONFIG.BULLET_WIDTH,
        height: CONFIG.BULLET_HEIGHT
    });
}

function checkCollisions() {
    // 弾と敵の衝突
    game.bullets.forEach((bullet, bIndex) => {
        game.enemies.forEach((enemy, eIndex) => {
            if (isColliding(bullet, enemy)) {
                game.bullets.splice(bIndex, 1);
                game.enemies.splice(eIndex, 1);
                game.score += 100;
                updateUI();
                playSound('explosion');
            }
        });
    });

    // 敵弾とプレイヤーの衝突
    if (!game.invulnerable) {
        game.enemyBullets.forEach((bullet, index) => {
            if (isColliding(bullet, game.player)) {
                game.enemyBullets.splice(index, 1);
                playerHit();
            }
        });
    }
}

function isColliding(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

function playerHit() {
    game.lives--;
    game.invulnerable = true;
    game.invulnerableTime = 120; // 2秒無敵
    updateUI();
    playSound('hit');

    if (game.lives <= 0) {
        gameOver();
    }
}

function nextWave() {
    game.wave++;
    game.gameState = 'wave';

    // Wave表示
    const waveDisplay = document.getElementById('wave-display');
    const waveText = document.getElementById('wave-text');
    waveText.textContent = `WAVE ${game.wave}`;
    waveDisplay.classList.remove('hidden');

    setTimeout(() => {
        waveDisplay.classList.add('hidden');
        createEnemies();
        game.gameState = 'playing';
    }, 2000);

    playSound('wave');
}

function startGame() {
    game.score = 0;
    game.lives = CONFIG.INITIAL_LIVES;
    game.wave = 1;
    game.bullets = [];
    game.enemyBullets = [];
    game.enemyDirection = 1;
    game.invulnerable = false;

    createPlayer();
    createEnemies();
    updateUI();

    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('game-over-screen').classList.add('hidden');
    document.getElementById('pause-btn').classList.remove('hidden');

    game.gameState = 'playing';
}

function gameOver() {
    game.gameState = 'gameover';

    if (game.score > game.highScore) {
        game.highScore = game.score;
        saveHighScore();
        updateUI();
    }

    document.getElementById('final-score').textContent = game.score;
    document.getElementById('game-over-screen').classList.remove('hidden');
    document.getElementById('pause-btn').classList.add('hidden');

    playSound('gameover');
}

// ===========================================
// UI更新
// ===========================================

function updateUI() {
    document.getElementById('score').textContent = game.score;
    document.getElementById('high-score').textContent = game.highScore;
    document.getElementById('lives').textContent = game.lives;
}

function loadHighScore() {
    const saved = localStorage.getItem('spaceShieldHighScore');
    if (saved) {
        game.highScore = parseInt(saved, 10);
        updateUI();
    }
}

function saveHighScore() {
    localStorage.setItem('spaceShieldHighScore', game.highScore.toString());
}

// ===========================================
// WebAudio サウンド生成
// ===========================================

function initAudio() {
    if (isAudioInitialized) return;

    try {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        isAudioInitialized = true;
        console.log('Audio initialized');
    } catch (e) {
        console.warn('Web Audio API not supported', e);
    }
}

function playSound(type) {
    if (!audioContext || isMuted || !isAudioInitialized) return;

    // AudioContext再開（iOS対応）
    if (audioContext.state === 'suspended') {
        audioContext.resume();
    }

    const now = audioContext.currentTime;
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    switch (type) {
        case 'shoot':
            oscillator.frequency.setValueAtTime(800, now);
            oscillator.frequency.exponentialRampToValueAtTime(400, now + 0.1);
            gainNode.gain.setValueAtTime(0.1, now);
            gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
            oscillator.start(now);
            oscillator.stop(now + 0.1);
            break;

        case 'explosion':
            oscillator.type = 'sawtooth';
            oscillator.frequency.setValueAtTime(200, now);
            oscillator.frequency.exponentialRampToValueAtTime(50, now + 0.2);
            gainNode.gain.setValueAtTime(0.2, now);
            gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
            oscillator.start(now);
            oscillator.stop(now + 0.2);
            break;

        case 'hit':
            oscillator.type = 'triangle';
            oscillator.frequency.setValueAtTime(300, now);
            oscillator.frequency.exponentialRampToValueAtTime(100, now + 0.3);
            gainNode.gain.setValueAtTime(0.15, now);
            gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
            oscillator.start(now);
            oscillator.stop(now + 0.3);
            break;

        case 'gameover':
            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(440, now);
            oscillator.frequency.exponentialRampToValueAtTime(220, now + 0.5);
            gainNode.gain.setValueAtTime(0.2, now);
            gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
            oscillator.start(now);
            oscillator.stop(now + 0.5);
            break;

        case 'wave':
            oscillator.frequency.setValueAtTime(523, now);
            oscillator.frequency.setValueAtTime(659, now + 0.1);
            oscillator.frequency.setValueAtTime(784, now + 0.2);
            gainNode.gain.setValueAtTime(0.1, now);
            gainNode.gain.setValueAtTime(0.1, now + 0.3);
            gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
            oscillator.start(now);
            oscillator.stop(now + 0.4);
            break;
    }
}

// ===========================================
// イベントリスナー
// ===========================================

function setupEventListeners() {
    // スタートボタン
    document.getElementById('start-btn').addEventListener('click', () => {
        initAudio();
        startGame();
    });

    // リトライボタン
    document.getElementById('retry-btn').addEventListener('click', () => {
        startGame();
    });

    // ミュートボタン
    const muteBtn = document.getElementById('mute-btn');
    muteBtn.addEventListener('click', () => {
        initAudio();
        isMuted = !isMuted;
        muteBtn.textContent = isMuted ? '🔇' : '🔊';
    });

    // ポーズボタン
    document.getElementById('pause-btn').addEventListener('click', () => {
        if (game.gameState === 'playing') {
            game.gameState = 'paused';
            // 簡易ポーズ表示
            alert('PAUSED\n\nClick OK to resume');
            game.gameState = 'playing';
        }
    });

    // 操作ボタン - タッチ対応
    setupControlButton('move-left-btn', 'left');
    setupControlButton('move-right-btn', 'right');
    setupControlButton('shot-btn', 'shoot');

    // ゲームループ開始
    gameLoop();
}

function setupControlButton(btnId, inputKey) {
    const btn = document.getElementById(btnId);

    // タッチイベント
    btn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        game.inputs[inputKey] = true;
        if (inputKey === 'shoot') initAudio(); // 初回タップでAudio初期化
    }, { passive: false });

    btn.addEventListener('touchend', (e) => {
        e.preventDefault();
        game.inputs[inputKey] = false;
    }, { passive: false });

    btn.addEventListener('touchcancel', (e) => {
        e.preventDefault();
        game.inputs[inputKey] = false;
    }, { passive: false });

    // ポインターイベント（フォールバック）
    btn.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse') {
            game.inputs[inputKey] = true;
            if (inputKey === 'shoot') initAudio();
        }
    });

    btn.addEventListener('pointerup', (e) => {
        if (e.pointerType === 'mouse') {
            game.inputs[inputKey] = false;
        }
    });

    btn.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'mouse') {
            game.inputs[inputKey] = false;
        }
    });
}

// タッチムーブでスクロール防止
document.addEventListener('touchmove', (e) => {
    if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
        e.preventDefault();
    }
}, { passive: false });
