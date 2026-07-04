// Game States
const STATE_MENU = 'MENU';
const STATE_PLAYING = 'PLAYING';
const STATE_GAMEOVER = 'GAMEOVER';

// Audio System (Web Audio API Synthesizer)
class SoundSystem {
    constructor() {
        this.ctx = null;
        this.muted = false;
    }

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    playJump() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.type = 'triangle';
        // Classic retro pitch bend up
        osc.frequency.setValueAtTime(200, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(550, this.ctx.currentTime + 0.12);

        gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.001, this.ctx.currentTime + 0.12);

        osc.start();
        osc.stop(this.ctx.currentTime + 0.12);
    }

    playScore() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        
        // Dynamic synth chime (two quick notes)
        const playNote = (freq, time, duration) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, time);

            gain.gain.setValueAtTime(0.0, time);
            gain.gain.linearRampToValueAtTime(0.08, time + 0.02);
            gain.gain.linearRampToValueAtTime(0.001, time + duration);

            osc.start(time);
            osc.stop(time + duration);
        };

        playNote(523.25, now, 0.08); // C5
        playNote(659.25, now + 0.07, 0.14); // E5
    }

    playCrash() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;

        // Low frequency drop + white-ish noise filter sweep
        const osc = this.ctx.createOscillator();
        const noiseFilter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.linearRampToValueAtTime(30, now + 0.45);

        noiseFilter.type = 'lowpass';
        noiseFilter.frequency.setValueAtTime(300, now);
        noiseFilter.frequency.linearRampToValueAtTime(40, now + 0.45);

        gain.gain.setValueAtTime(0.25, now);
        gain.gain.linearRampToValueAtTime(0.001, now + 0.45);

        osc.connect(noiseFilter);
        noiseFilter.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.45);
    }

    playClick() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, this.ctx.currentTime);
        
        gain.gain.setValueAtTime(0.04, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.001, this.ctx.currentTime + 0.04);

        osc.start();
        osc.stop(this.ctx.currentTime + 0.04);
    }
}

// Particle Class
class Particle {
    constructor(x, y, vx, vy, size, color, life, type = 'spark') {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.size = size;
        this.color = color;
        this.maxLife = life;
        this.life = life; // starts at max, counts down
        this.type = type; // 'spark' or 'trail'
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life--;

        if (this.type === 'spark') {
            // Apply slight gravity/friction to spark explosions
            this.vy += 0.05;
            this.vx *= 0.98;
            this.vy *= 0.98;
        } else {
            // Trail particles drift upwards slightly
            this.vy -= 0.01;
            this.vx -= 0.05;
        }
    }

    draw(ctx) {
        const ratio = this.life / this.maxLife;
        ctx.save();
        ctx.globalAlpha = ratio;
        ctx.shadowBlur = this.type === 'spark' ? 12 : 5;
        ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size * ratio, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// Particle System Manager
class ParticleSystem {
    constructor() {
        this.particles = [];
    }

    spawnTrail(x, y, color) {
        const size = Math.random() * 4 + 2;
        const vx = -Math.random() * 1.5 - 1; // drift backwards
        const vy = (Math.random() - 0.5) * 1.2;
        const life = Math.random() * 20 + 15;
        this.particles.push(new Particle(x, y, vx, vy, size, color, life, 'trail'));
    }

    spawnExplosion(x, y, color) {
        const count = 35;
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 5 + 2;
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;
            const size = Math.random() * 5 + 3;
            const life = Math.random() * 30 + 20;
            this.particles.push(new Particle(x, y, vx, vy, size, color, life, 'spark'));
        }
    }

    update() {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            this.particles[i].update();
            if (this.particles[i].life <= 0) {
                this.particles.splice(i, 1);
            }
        }
    }

    draw(ctx) {
        this.particles.forEach(p => p.draw(ctx));
    }

    clear() {
        this.particles = [];
    }
}

// Bird Class
class Bird {
    constructor(canvas, skin) {
        this.canvas = canvas;
        this.x = 80;
        this.y = canvas.height / 2;
        this.width = 34;
        this.height = 24;
        
        // Physics constants
        this.gravity = 0.4;
        this.velocity = 0;
        this.jumpForce = -7.0;
        this.maxFallSpeed = 10;
        this.rotation = 0;

        // Custom cosmetics per skin
        this.skin = skin;
        this.thrusterFire = 0;
    }

    updateSkin(skin) {
        this.skin = skin;
    }

    jump() {
        this.velocity = this.jumpForce;
        this.thrusterFire = 15; // length of frame activation
    }

    update() {
        this.velocity += this.gravity;
        if (this.velocity > this.maxFallSpeed) {
            this.velocity = this.maxFallSpeed;
        }
        this.y += this.velocity;

        // Calculate rotation based on vertical velocity
        // -20 deg rising to 70 deg falling
        const targetRot = Math.max(-0.4, Math.min(1.2, this.velocity * 0.12));
        this.rotation += (targetRot - this.rotation) * 0.2;

        if (this.thrusterFire > 0) {
            this.thrusterFire--;
        }
    }

    draw(ctx, particleSystem) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);

        // Core colors from selected skin
        const skinColors = {
            'neon-cyan': { primary: '#00f0ff', secondary: '#0055ff', glow: 'rgba(0, 240, 255, 0.8)' },
            'neon-magenta': { primary: '#ff007f', secondary: '#b000ff', glow: 'rgba(255, 0, 127, 0.8)' },
            'neon-gold': { primary: '#ffbd00', secondary: '#ff6200', glow: 'rgba(255, 189, 0, 0.8)' },
            'neon-emerald': { primary: '#00ff66', secondary: '#00aa55', glow: 'rgba(0, 255, 102, 0.8)' }
        };

        const theme = skinColors[this.skin] || skinColors['neon-cyan'];

        // Spawn engine trail particles
        if (Math.random() < 0.6) {
            const spawnX = this.x - Math.cos(this.rotation) * 15;
            const spawnY = this.y - Math.sin(this.rotation) * 5;
            particleSystem.spawnTrail(spawnX, spawnY, theme.primary);
        }

        // Draw thruster plume if firing
        if (this.thrusterFire > 0) {
            ctx.shadowBlur = 15;
            ctx.shadowColor = theme.secondary;
            ctx.fillStyle = theme.secondary;
            ctx.beginPath();
            ctx.moveTo(-16, -2);
            ctx.lineTo(-28 - Math.random() * 8, 0);
            ctx.lineTo(-16, 2);
            ctx.closePath();
            ctx.fill();
        }

        // Setup neon glow
        ctx.shadowBlur = 10;
        ctx.shadowColor = theme.glow;
        ctx.strokeStyle = theme.primary;
        ctx.lineWidth = 2.5;

        // Draw stylized Cyber-ship / Delta-wing bird body
        ctx.fillStyle = 'rgba(10, 11, 28, 0.85)';
        
        ctx.beginPath();
        // Nose cone
        ctx.moveTo(17, 0);
        // Top wing tips
        ctx.lineTo(-8, -10);
        // Inner tail
        ctx.lineTo(-14, -4);
        ctx.lineTo(-14, 4);
        // Bottom wing tips
        ctx.lineTo(-8, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Neon Cockpit Glow / Core
        ctx.fillStyle = theme.primary;
        ctx.beginPath();
        ctx.moveTo(8, -2);
        ctx.lineTo(13, 0);
        ctx.lineTo(8, 2);
        ctx.lineTo(2, 0);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
    }

    getBounds() {
        return {
            x: this.x - 14,
            y: this.y - 10,
            width: 28,
            height: 20
        };
    }
}

// Pipe Class
class Pipe {
    constructor(canvas, xOffset) {
        this.canvas = canvas;
        this.x = xOffset;
        this.width = 65;
        this.gap = 135;
        
        // Define random top/bottom boundaries
        const minHeight = 60;
        const maxHeight = canvas.height - this.gap - 100;
        this.topHeight = Math.floor(Math.random() * (maxHeight - minHeight)) + minHeight;
        this.bottomHeight = canvas.height - this.gap - this.topHeight;
        
        this.passed = false;
    }

    update(speed) {
        this.x -= speed;
    }

    draw(ctx) {
        // Draw top pipe
        this.drawNeonPillar(ctx, this.x, 0, this.width, this.topHeight, true);

        // Draw bottom pipe
        const bottomY = this.canvas.height - this.bottomHeight;
        this.drawNeonPillar(ctx, this.x, bottomY, this.width, this.bottomHeight, false);
    }

    drawNeonPillar(ctx, x, y, w, h, isTop) {
        ctx.save();
        
        // Outer glow
        ctx.shadowBlur = 10;
        ctx.shadowColor = 'rgba(176, 38, 255, 0.4)'; // Cyber purple neon outline
        
        // Draw pillar core (translucent cyberpunk gradient)
        const coreGrad = ctx.createLinearGradient(x, y, x + w, y);
        coreGrad.addColorStop(0, 'rgba(21, 15, 45, 0.9)');
        coreGrad.addColorStop(0.5, 'rgba(40, 24, 75, 0.9)');
        coreGrad.addColorStop(1, 'rgba(21, 15, 45, 0.9)');
        
        ctx.fillStyle = coreGrad;
        ctx.fillRect(x, y, w, h);

        // Neon outline
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#b026ff'; // neon purple
        ctx.strokeRect(x, y, w, h);

        // Draw glowing neon border strips inside
        ctx.shadowBlur = 8;
        ctx.shadowColor = 'rgba(0, 240, 255, 0.6)';
        ctx.strokeStyle = '#00f0ff'; // glowing cyan interior line
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 8, y);
        ctx.lineTo(x + 8, y + h);
        ctx.moveTo(x + w - 8, y);
        ctx.lineTo(x + w - 8, y + h);
        ctx.stroke();

        // Draw glowing cap box at opening mouth of pipe
        const capHeight = 24;
        const capXOffset = 3;
        const capY = isTop ? (y + h - capHeight) : y;
        
        // Cap background
        const capGrad = ctx.createLinearGradient(x - capXOffset, capY, x + w + capXOffset, capY);
        capGrad.addColorStop(0, '#100a26');
        capGrad.addColorStop(0.5, '#2e1850');
        capGrad.addColorStop(1, '#100a26');
        
        ctx.fillStyle = capGrad;
        ctx.shadowBlur = 12;
        ctx.shadowColor = 'rgba(176, 38, 255, 0.5)';
        ctx.fillRect(x - capXOffset, capY, w + (capXOffset * 2), capHeight);
        
        // Cap stroke
        ctx.strokeStyle = '#b026ff';
        ctx.lineWidth = 2;
        ctx.strokeRect(x - capXOffset, capY, w + (capXOffset * 2), capHeight);

        // Horizontal accent line inside cap
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - capXOffset + 4, capY + capHeight / 2);
        ctx.lineTo(x + w + capXOffset - 4, capY + capHeight / 2);
        ctx.stroke();

        ctx.restore();
    }

    collidesWith(birdBounds) {
        // Simple AABB Box collision
        // Top pipe collision
        if (birdBounds.x < this.x + this.width &&
            birdBounds.x + birdBounds.width > this.x &&
            birdBounds.y < this.topHeight) {
            return true;
        }

        // Bottom pipe collision
        const bottomY = this.canvas.height - this.bottomHeight;
        if (birdBounds.x < this.x + this.width &&
            birdBounds.x + birdBounds.width > this.x &&
            birdBounds.y + birdBounds.height > bottomY) {
            return true;
        }

        return false;
    }
}

// Parallax Cityscape Background Layer
class Cityscape {
    constructor(canvas, speedMultiplier, color, outlineColor) {
        this.canvas = canvas;
        this.speedMultiplier = speedMultiplier;
        this.color = color;
        this.outlineColor = outlineColor;
        this.buildings = [];
        this.xOffset = 0;
        
        this.generateBuildings();
    }

    generateBuildings() {
        let currentX = 0;
        const minW = 25;
        const maxW = 55;
        const minH = 80;
        const maxH = 220;
        
        // Generate enough buildings to wrap around twice canvas width
        while (currentX < this.canvas.width * 3) {
            const w = Math.floor(Math.random() * (maxW - minW)) + minW;
            const h = Math.floor(Math.random() * (maxH - minH)) + minH;
            
            // Neon antennae type
            const antennae = Math.random() < 0.4;
            
            this.buildings.push({ x: currentX, width: w, height: h, antennae });
            currentX += w - 2; // slight overlap
        }
    }

    update(gameSpeed) {
        this.xOffset -= gameSpeed * this.speedMultiplier;
        
        // Loop back first building when offscreen to the left
        const totalW = this.buildings.reduce((sum, b) => sum + b.width - 2, 0);
        if (-this.xOffset > totalW / 2) {
            this.xOffset += totalW / 2;
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.xOffset, 0);
        
        // Setup styling
        ctx.fillStyle = this.color;
        ctx.strokeStyle = this.outlineColor;
        ctx.lineWidth = 1;

        const groundY = this.canvas.height - 40;

        this.buildings.forEach(b => {
            const buildingY = groundY - b.height;
            
            // Draw filled building
            ctx.fillRect(b.x, buildingY, b.width, b.height);
            
            // Draw outline on top and side edges
            ctx.beginPath();
            ctx.moveTo(b.x, groundY);
            ctx.lineTo(b.x, buildingY);
            ctx.lineTo(b.x + b.width, buildingY);
            ctx.lineTo(b.x + b.width, groundY);
            ctx.stroke();

            // Draw antennas on top
            if (b.antennae) {
                ctx.beginPath();
                ctx.moveTo(b.x + b.width / 2, buildingY);
                ctx.lineTo(b.x + b.width / 2, buildingY - 12);
                ctx.stroke();
                
                // Red glowing beacon dot
                ctx.fillStyle = '#ff0055';
                ctx.beginPath();
                ctx.arc(b.x + b.width / 2, buildingY - 12, 1.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = this.color; // reset
            }
        });
        
        ctx.restore();
    }
}

// Main Game Controller
class GameController {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        
        // DOM overlays
        this.menuOverlay = document.getElementById('menu-overlay');
        this.hudOverlay = document.getElementById('hud-overlay');
        this.gameoverOverlay = document.getElementById('gameover-overlay');
        this.currentScoreEl = document.getElementById('current-score');
        this.finalScoreEl = document.getElementById('final-score');
        this.bestScoreEl = document.getElementById('best-score');
        this.menuHighScoreEl = document.getElementById('menu-high-score');
        this.crashStatsEl = document.getElementById('crash-stats');
        
        // Interactive DOM triggers
        this.startBtn = document.getElementById('start-btn');
        this.restartBtn = document.getElementById('restart-btn');
        this.skinButtons = document.querySelectorAll('.skin-btn');

        // Sounds and particles systems
        this.sounds = new SoundSystem();
        this.particles = new ParticleSystem();

        // Game Configuration & State
        this.state = STATE_MENU;
        this.selectedSkin = 'neon-cyan';
        this.score = 0;
        this.highScore = 0;
        this.baseSpeed = 2.4;
        this.speed = 0;
        
        // Game objects
        this.bird = null;
        this.pipes = [];
        
        // Background parallax systems
        this.farCity = new Cityscape(this.canvas, 0.08, 'rgba(12, 10, 32, 0.95)', 'rgba(50, 40, 100, 0.4)');
        this.nearCity = new Cityscape(this.canvas, 0.18, 'rgba(7, 5, 20, 0.98)', 'rgba(0, 240, 255, 0.15)');
        
        // Timer trackers
        this.lastTime = 0;
        this.pipeSpawnTimer = 0;
        this.gameDuration = 0; // seconds active

        this.loadHighScore();
        this.setupEventHandlers();
        
        // Start animation frame
        requestAnimationFrame((t) => this.loop(t));
    }

    loadHighScore() {
        const saved = localStorage.getItem('cyberflappy_highscore');
        if (saved) {
            this.highScore = parseInt(saved, 10);
        }
        this.menuHighScoreEl.textContent = this.formatHighScore(this.highScore);
    }

    saveHighScore() {
        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('cyberflappy_highscore', this.highScore);
            this.menuHighScoreEl.textContent = this.formatHighScore(this.highScore);
        }
    }

    formatHighScore(score) {
        return score.toString().padStart(3, '0');
    }

    setupEventHandlers() {
        // Controls: Spacebar
        window.addEventListener('keydown', (e) => {
            if (e.code === 'Space' || e.code === 'ArrowUp' || e.key === 'w') {
                e.preventDefault();
                this.triggerAction();
            }
        });

        // Click / Touch Canvas Action
        this.canvas.addEventListener('mousedown', (e) => {
            if (e.button === 0) { // left click
                this.triggerAction();
            }
        });
        
        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.triggerAction();
        });

        // Start button
        this.startBtn.addEventListener('click', () => {
            this.sounds.playClick();
            this.startGame();
        });

        // Restart button
        this.restartBtn.addEventListener('click', () => {
            this.sounds.playClick();
            this.startGame();
        });

        // Skins selector
        this.skinButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.skinButtons.forEach(b => b.classList.remove('active'));
                const target = e.currentTarget;
                target.classList.add('active');
                this.selectedSkin = target.getAttribute('data-skin');
                
                this.sounds.playClick();
                if (this.bird) {
                    this.bird.updateSkin(this.selectedSkin);
                }
            });
        });
    }

    triggerAction() {
        if (this.state === STATE_PLAYING) {
            this.bird.jump();
            this.sounds.playJump();
        } else if (this.state === STATE_MENU) {
            this.sounds.playClick();
            this.startGame();
        } else if (this.state === STATE_GAMEOVER) {
            // Avoid double restart triggers by only clicking the button
        }
    }

    startGame() {
        this.state = STATE_PLAYING;
        this.score = 0;
        this.gameDuration = 0;
        this.speed = this.baseSpeed;
        this.currentScoreEl.textContent = '0';
        
        this.bird = new Bird(this.canvas, this.selectedSkin);
        this.pipes = [];
        this.particles.clear();
        
        // Initial pipes spawn
        this.spawnPipe(this.canvas.width + 100);
        this.spawnPipe(this.canvas.width + 300);

        // Hide menus, show hud
        this.menuOverlay.classList.remove('active');
        this.menuOverlay.classList.add('hidden');
        this.gameoverOverlay.classList.remove('active');
        this.gameoverOverlay.classList.add('hidden');
        
        this.hudOverlay.classList.remove('hidden');
    }

    spawnPipe(xOffset) {
        this.pipes.push(new Pipe(this.canvas, xOffset));
    }

    handleGameOver() {
        this.state = STATE_GAMEOVER;
        this.sounds.playCrash();
        this.saveHighScore();

        // Spawn explosive crash sparks at bird coordinates
        const skinColors = {
            'neon-cyan': '#00f0ff',
            'neon-magenta': '#ff007f',
            'neon-gold': '#ffbd00',
            'neon-emerald': '#00ff66'
        };
        const explosionColor = skinColors[this.selectedSkin] || '#00f0ff';
        this.particles.spawnExplosion(this.bird.x, this.bird.y, explosionColor);

        // Update score numbers on screen
        this.finalScoreEl.textContent = this.formatHighScore(this.score);
        this.bestScoreEl.textContent = this.formatHighScore(this.highScore);
        
        // Calculate statistics summary
        const secondsText = Math.floor(this.gameDuration).toString();
        this.crashStatsEl.textContent = `Time Active: ${secondsText}s | Pillars Bypass Rate: ${this.score}`;

        // Toggle UI panels
        this.hudOverlay.classList.add('hidden');
        
        setTimeout(() => {
            this.gameoverOverlay.classList.remove('hidden');
            this.gameoverOverlay.classList.add('active');
        }, 500); // 0.5s delayed slide-in for dramatic impact
    }

    update(deltaTime) {
        // Track game timer seconds
        if (this.state === STATE_PLAYING) {
            this.gameDuration += deltaTime;
        }

        // Speed increases slightly over time to scale difficulty
        if (this.state === STATE_PLAYING) {
            this.speed = this.baseSpeed + Math.min(this.score * 0.08, 2.0);
        } else {
            this.speed = 1.0; // Slow ambient scrolling in menu / game over states
        }

        // Update cityscape backgrounds
        this.farCity.update(this.speed);
        this.nearCity.update(this.speed);

        // Update particles
        this.particles.update();

        if (this.state === STATE_PLAYING) {
            // Update bird physics
            this.bird.update();

            // Collision with boundaries (ceiling/floor)
            const groundLimit = this.canvas.height - 40;
            if (this.bird.y + this.bird.height / 2 > groundLimit) {
                this.bird.y = groundLimit - this.bird.height / 2;
                this.handleGameOver();
            }
            if (this.bird.y - this.bird.height / 2 < 0) {
                this.bird.y = this.bird.height / 2;
                this.bird.velocity = 0.5; // push down
            }

            // Update & check pipes
            for (let i = this.pipes.length - 1; i >= 0; i--) {
                const pipe = this.pipes[i];
                pipe.update(this.speed);

                // Collision detection
                if (pipe.collidesWith(this.bird.getBounds())) {
                    this.handleGameOver();
                    break;
                }

                // Score check
                if (!pipe.passed && pipe.x + pipe.width / 2 < this.bird.x) {
                    pipe.passed = true;
                    this.score++;
                    this.currentScoreEl.textContent = this.score.toString();
                    this.sounds.playScore();
                }

                // Remove offscreen pipes
                if (pipe.x + pipe.width < 0) {
                    this.pipes.splice(i, 1);
                }
            }

            // Continuous spawning logic
            if (this.pipes.length > 0) {
                const lastPipe = this.pipes[this.pipes.length - 1];
                if (lastPipe.x < this.canvas.width - 200) {
                    this.spawnPipe(this.canvas.width);
                }
            }
        }
    }

    draw() {
        // Clear canvas
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw parallax cityscape backgrounds
        this.farCity.draw(this.ctx);
        this.nearCity.draw(this.ctx);

        // Draw perspective grid floor line
        this.drawFloorGrid();

        // Draw pipes
        if (this.state === STATE_PLAYING || this.state === STATE_GAMEOVER) {
            this.pipes.forEach(pipe => pipe.draw(this.ctx));
        }

        // Draw engine/explosion particles
        this.particles.draw(this.ctx);

        // Draw the player (Bird)
        if (this.state === STATE_PLAYING || this.state === STATE_GAMEOVER) {
            this.bird.draw(this.ctx, this.particles);
        }
    }

    drawFloorGrid() {
        const h = this.canvas.height;
        const w = this.canvas.width;
        const groundY = h - 40;

        this.ctx.save();
        
        // Fill lower ground block
        const floorGrad = this.ctx.createLinearGradient(0, groundY, 0, h);
        floorGrad.addColorStop(0, '#0a0518');
        floorGrad.addColorStop(1, '#030107');
        this.ctx.fillStyle = floorGrad;
        this.ctx.fillRect(0, groundY, w, 40);

        // Main horizon neon cyan grid boundary line
        this.ctx.strokeStyle = '#00f0ff';
        this.ctx.shadowBlur = 10;
        this.ctx.shadowColor = 'rgba(0, 240, 255, 0.6)';
        this.ctx.lineWidth = 3;
        this.ctx.beginPath();
        this.ctx.moveTo(0, groundY);
        this.ctx.lineTo(w, groundY);
        this.ctx.stroke();

        // Simple scrolling horizontal lines inside the floor for movement illusion
        this.ctx.strokeStyle = 'rgba(0, 240, 255, 0.25)';
        this.ctx.shadowBlur = 0;
        this.ctx.lineWidth = 1;
        
        // Scroll horizontal grid lines using Cityscape speed offsets
        const scrollFactor = Math.floor(this.nearCity.xOffset) % 15;
        for (let gridY = groundY + scrollFactor; gridY < h; gridY += 15) {
            if (gridY >= groundY) {
                this.ctx.beginPath();
                this.ctx.moveTo(0, gridY);
                this.ctx.lineTo(w, gridY);
                this.ctx.stroke();
            }
        }

        // Perspective vertical lines stretching from horizon
        for (let gridX = -100; gridX <= w + 100; gridX += 45) {
            // Projecting lines from center horizon vanishing point
            const centerX = w / 2;
            const startX = centerX + (gridX - centerX) * 0.4;
            const endX = centerX + (gridX - centerX) * 1.5;
            
            this.ctx.beginPath();
            this.ctx.moveTo(startX, groundY);
            this.ctx.lineTo(endX, h);
            this.ctx.stroke();
        }

        this.ctx.restore();
    }

    loop(time) {
        if (!this.lastTime) this.lastTime = time;
        const elapsed = (time - this.lastTime) / 1000;
        
        // Cap max delta to prevent clip jumps on lag spikes
        const deltaTime = Math.min(elapsed, 0.1); 
        this.lastTime = time;

        this.update(deltaTime);
        this.draw();

        requestAnimationFrame((t) => this.loop(t));
    }
}

// Initialise game on document load
window.addEventListener('DOMContentLoaded', () => {
    new GameController();
});
