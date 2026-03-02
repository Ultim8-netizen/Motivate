/**
 * abyssprotocol — motivate
 * Main application logic
 * 
 * Architecture:
 * - Audio Worker: handles all audio async (prevents blocking)
 * - Debounced interactions: prevents event spam
 * - Optimized canvas: efficient star/ripple rendering
 * - Clean message system: non-blocking text display
 */

// ================================================================
// DOM ELEMENTS
// ================================================================
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const toggleBtn = document.getElementById('toggle');
const messageEl = document.getElementById('message');

// ================================================================
// STATE
// ================================================================
let isNightMode = true;
let ripples = [];
let stars = [];
let frame = 0;
let messageBlocked = false;
let audioWorker = null;
let audioReady = false;
let lastInteractionTime = 0;

const NIGHT_DUR = 6000;
const DAY_DUR = 5000;
const INTERACTION_THROTTLE = 60; // ms between interactions

// ================================================================
// COLORS
// ================================================================
const dayShapeColors = ['#FF6B6B','#4ECDC4','#45B7D1','#96CEB4','#FFEAA7','#DDA0DD'];

const NIGHT_TEXT = {
    color: '#FFFFFF',
    shadow: '0 0 12px rgba(200,190,255,0.9), 0 0 32px rgba(160,140,255,0.55), 0 0 72px rgba(100,80,220,0.25)'
};

const dayTextPalette = [
    {
        color: '#FFFFFF',
        shadow: '0 0 8px rgba(80,60,255,1), 0 0 22px rgba(60,40,200,0.8), 0 0 52px rgba(40,20,180,0.45)'
    },
    {
        color: '#FFF0F0',
        shadow: '0 0 8px rgba(220,20,60,1), 0 0 22px rgba(180,0,40,0.8), 0 0 52px rgba(140,0,20,0.45)'
    },
    {
        color: '#F8F0FF',
        shadow: '0 0 8px rgba(160,0,230,1), 0 0 22px rgba(120,0,200,0.8), 0 0 52px rgba(80,0,160,0.45)'
    },
    {
        color: '#F0FFF4',
        shadow: '0 0 8px rgba(0,160,80,1), 0 0 22px rgba(0,130,60,0.8), 0 0 52px rgba(0,100,40,0.45)'
    },
    {
        color: '#FFF8F0',
        shadow: '0 0 8px rgba(230,90,0,1), 0 0 22px rgba(190,60,0,0.8), 0 0 52px rgba(150,30,0,0.45)'
    },
    {
        color: '#F0F6FF',
        shadow: '0 0 8px rgba(0,80,210,1), 0 0 22px rgba(0,60,180,0.8), 0 0 52px rgba(0,40,150,0.45)'
    },
];

const dayColorQueue = [];

// ================================================================
// COLOR SYSTEM
// ================================================================
function shuffleArr(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function refillDayColors() {
    dayColorQueue.push(...shuffleArr(dayTextPalette));
}
refillDayColors();

function getNextColor() {
    if (isNightMode) return NIGHT_TEXT;
    if (dayColorQueue.length === 0) refillDayColors();
    return dayColorQueue.shift();
}

// ================================================================
// MESSAGE SYSTEM
// ================================================================
const nightMessages = [
    "you're safe", "rest now", "let go", "breathe slow", "you're home",
    "sleep comes", "be still", "you're held", "it's okay", "soften now",
    "drift away", "close your eyes", "you're enough", "gentle now", "be calm",
    "you're warm", "sink deep", "float free", "hush now", "all is well",
    "be soft", "you're loved", "nothing to do", "just breathe", "settle down",
    "you're good", "lay down", "be easy", "melt away", "no rush",
    "you belong", "slow down", "rest easy", "let it be", "fall soft",
    "breathe deep", "you're okay", "be light", "drift now", "stay here",
    "feel safe", "just rest", "ease down", "you're fine", "sleep well",
    "gentle breath", "be quiet", "fold in", "breathe out", "surrender",
    "feel peace", "be whole", "sink in", "you're here", "all done",
    "just be", "fade soft", "still now", "you're good", "release"
];

const dayMessages = [
    "what are you waiting for?", "the day's already burning", "you're made for this",
    "go make something happen", "no more thinking, just move", "your energy is currency, spend it",
    "the world's wide open right now", "what would the brave version do?", "you've got fire in you, use it",
    "today doesn't wait for ready", "turn that nervous energy into power", "you know what needs doing",
    "stop warming up, just start", "your ideas want out", "momentum starts with one move",
    "you're more capable than careful", "the best stuff happens outside plans", "channel that restlessness",
    "you didn't wake up to stay small", "what if you just tried?", "your comfort zone is boring you",
    "do the thing that scares you a little", "you've got more in the tank", "create something today",
    "action beats perfection every time", "what would future you want you to do?", "the hard part is just starting",
    "you're built for challenge", "go be undeniable", "make noise, take space",
    "the world needs what you've got", "stop rehearsing, just perform", "your instincts are sharper than you think",
    "give yourself something to be proud of", "courage is a muscle, flex it", "you're capable of surprising yourself",
    "the magic happens in the doing", "go make someone's day impossible to ignore", "your potential is kinetic, not theoretical",
    "be the reason something changes today", "what's one bold move you could make?", "the universe rewards the audacious",
    "turn intention into evidence", "you're sharper when you're challenged", "build something worth talking about",
    "your energy is contagious, spread it", "take up space unapologetically", "you're here to make waves",
    "show up like you mean it", "the day's yours if you claim it", "leap before you're ready",
    "be relentlessly forward", "you've got range, show it", "make today count out loud",
    "your move, right now", "go earn your own respect", "the work is the reward",
    "be impossible to ignore", "start messy, refine later", "you're built for more than this"
];

const messageQueues = { night: [], day: [] };

function refillMessages(pool) {
    messageQueues[pool] = shuffleArr(pool === 'night' ? nightMessages : dayMessages);
}
refillMessages('night');
refillMessages('day');

function getNextMessage() {
    const pool = isNightMode ? 'night' : 'day';
    if (messageQueues[pool].length === 0) refillMessages(pool);
    return messageQueues[pool].shift();
}

function showMessage(text) {
    const isNight = isNightMode;
    const dur = isNight ? NIGHT_DUR : DAY_DUR;
    const cssClass = isNight ? 'showing-night' : 'showing-day';
    const palette = getNextColor();

    messageEl.classList.remove('showing-night', 'showing-day');
    messageEl.style.setProperty('--msg-dur', dur + 'ms');
    messageEl.style.color = palette.color;
    messageEl.style.textShadow = palette.shadow;
    messageEl.textContent = text;

    void messageEl.offsetWidth; // force reflow

    messageEl.classList.add(cssClass);
    messageBlocked = true;

    messageEl.addEventListener('animationend', () => {
        messageBlocked = false;
        messageEl.classList.remove('showing-night', 'showing-day');
    }, { once: true });
}

// ================================================================
// RIPPLE CLASS
// ================================================================
class Ripple {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.radius = 0;
        this.speed = 2;
        this.opacity = 1;
        this.maxRadius = Math.max(canvas.width, canvas.height);
        this.bouncing = false;
        this.color = isNightMode ? '#ffffff' : dayShapeColors[Math.floor(Math.random() * dayShapeColors.length)];
        this.sides = Math.random() < 0.3 ? 0 : Math.floor(Math.random() * 8) + 3;
        this.rotation = Math.random() * Math.PI * 2;
        this.rotationSpeed = (Math.random() - 0.5) * 0.02;
    }

    update() {
        if (!this.bouncing) {
            this.radius += this.speed;
            if (this.radius >= this.maxRadius * 0.8) {
                this.bouncing = true;
                this.speed = -this.speed * 0.5;
            }
        } else {
            this.radius += this.speed;
            this.opacity -= 0.02;
        }
        this.rotation += this.rotationSpeed;
        if (this.opacity < 0) this.opacity = 0;
    }

    draw() {
        if (this.opacity <= 0) return;
        ctx.save();
        ctx.globalAlpha = this.opacity;
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 3;
        this.drawShape(this.x, this.y, Math.abs(this.radius));

        // Sparkle burst when ripple passes over a star
        ctx.globalAlpha = this.opacity * 0.6;
        for (const s of stars) {
            const dist = Math.hypot(s.x - this.x, s.y - this.y);
            if (Math.abs(dist - Math.abs(this.radius)) < 30) {
                ctx.fillStyle = isNightMode ? '#ffffff' : this.color;
                const sr = s.size * 3.2;
                ctx.beginPath();
                ctx.arc(s.x, s.y, sr, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = isNightMode ? 'rgba(255,255,255,0.85)' : this.color;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(s.x - sr * 2, s.y);
                ctx.lineTo(s.x + sr * 2, s.y);
                ctx.moveTo(s.x, s.y - sr * 2);
                ctx.lineTo(s.x, s.y + sr * 2);
                ctx.stroke();
            }
        }
        ctx.restore();
    }

    drawShape(cx, cy, r) {
        ctx.beginPath();
        if (this.sides === 0) {
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
        } else {
            const step = (Math.PI * 2) / this.sides;
            ctx.moveTo(cx + r * Math.cos(this.rotation), cy + r * Math.sin(this.rotation));
            for (let i = 1; i <= this.sides; i++) {
                const a = this.rotation + step * i;
                ctx.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
            }
            ctx.closePath();
        }
        ctx.stroke();
    }

    isDead() {
        return this.opacity <= 0;
    }
}

// ================================================================
// AUDIO WORKER
// ================================================================
function initAudioWorker() {
    audioWorker = new Worker('js/audio-worker.js');
    
    audioWorker.onmessage = (e) => {
        const { type } = e.data;
        if (type === 'audio-ready') {
            audioReady = true;
        }
    };
}

function playSound() {
    if (!audioWorker || !audioReady) return;
    const pool = isNightMode ? 'night' : 'day';
    audioWorker.postMessage({ type: 'play', payload: { pool } });
}

function initAudio() {
    if (!audioWorker) return;
    audioWorker.postMessage({ type: 'init' });
}

// ================================================================
// CANVAS SETUP
// ================================================================
function setup() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    ctx.imageSmoothingEnabled = false;

    stars = [];
    for (let i = 0; i < 200; i++) {
        stars.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            size: Math.random() * 2.2 + 0.8,
            opacity: Math.random() * 0.55 + 0.45,
            phase: Math.random() * Math.PI * 2,
            bright: Math.random() < 0.18
        });
    }
}

// ================================================================
// INTERACTION HANDLER (DEBOUNCED)
// ================================================================
function handleInteraction(x, y) {
    const now = performance.now();
    
    // Throttle interactions to prevent spam
    if (now - lastInteractionTime < INTERACTION_THROTTLE) {
        return;
    }
    lastInteractionTime = now;

    // Don't add ripple if message is showing
    if (messageBlocked) return;

    // Initialize audio on first interaction (non-blocking)
    if (!audioReady) {
        initAudio();
    }

    // Queue sound play (happens in worker, doesn't block main thread)
    playSound();

    // Show message
    showMessage(getNextMessage());

    // Add ripple
    ripples.push(new Ripple(x, y));
    if (ripples.length > 6) ripples.shift();
}

// ================================================================
// EVENT LISTENERS
// ================================================================
function attachEventListeners() {
    // Toggle button
    toggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        isNightMode = !isNightMode;
        toggleBtn.textContent = isNightMode ? '🌙 \u00A0NIGHT' : '☀️ \u00A0DAY';
        document.body.classList.toggle('day-mode', !isNightMode);
    });

    // Touch events
    canvas.addEventListener('touchstart', (e) => {
        e.preventDefault();
        const r = canvas.getBoundingClientRect();
        const t = e.touches[0];
        handleInteraction(
            (t.clientX - r.left) * (canvas.width / r.width),
            (t.clientY - r.top) * (canvas.height / r.height)
        );
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
        e.preventDefault();
        const r = canvas.getBoundingClientRect();
        const t = e.touches[0];
        handleInteraction(
            (t.clientX - r.left) * (canvas.width / r.width),
            (t.clientY - r.top) * (canvas.height / r.height)
        );
    }, { passive: false });

    // Click event (single handler, not click + mousedown + mousemove)
    canvas.addEventListener('click', (e) => {
        const r = canvas.getBoundingClientRect();
        handleInteraction(
            (e.clientX - r.left) * (canvas.width / r.width),
            (e.clientY - r.top) * (canvas.height / r.height)
        );
    });

    // Window resize
    window.addEventListener('resize', setup);
}

// ================================================================
// RENDERING
// ================================================================
function drawBackground() {
    if (isNightMode) {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const g = ctx.createRadialGradient(
            canvas.width * 0.5, canvas.height * 0.5, 0,
            canvas.width * 0.5, canvas.height * 0.5, Math.max(canvas.width, canvas.height) * 0.55
        );
        g.addColorStop(0, 'rgba(8, 10, 30, 0.7)');
        g.addColorStop(0.6, 'rgba(3,  4, 14, 0.3)');
        g.addColorStop(1, 'rgba(0,  0,  0, 0.0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else {
        const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
        g.addColorStop(0, '#C8E8FF');
        g.addColorStop(0.45, '#E0F2FF');
        g.addColorStop(1, '#F5FAFF');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const sg = ctx.createRadialGradient(
            canvas.width * 0.82, canvas.height * 0.12, 0,
            canvas.width * 0.82, canvas.height * 0.12, canvas.width * 0.35
        );
        sg.addColorStop(0, 'rgba(255, 230, 140, 0.28)');
        sg.addColorStop(0.5, 'rgba(255, 200,  80, 0.10)');
        sg.addColorStop(1, 'rgba(255, 180,  40, 0.00)');
        ctx.fillStyle = sg;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
}

function drawStars() {
    const t = frame * 0.018;

    for (const s of stars) {
        const twinkle = s.bright
            ? 0.75 + 0.25 * Math.sin(t + s.phase)
            : s.opacity + 0.08 * Math.sin(t * 0.7 + s.phase);

        const alpha = Math.max(0.1, Math.min(1.0, twinkle));

        if (isNightMode) {
            ctx.globalAlpha = alpha;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
            ctx.fill();

            if (s.bright) {
                ctx.globalAlpha = alpha * 0.55;
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 0.8;
                const sp = s.size * 3.5;
                ctx.beginPath();
                ctx.moveTo(s.x - sp, s.y);
                ctx.lineTo(s.x + sp, s.y);
                ctx.moveTo(s.x, s.y - sp);
                ctx.lineTo(s.x, s.y + sp);
                ctx.stroke();
            }
        } else {
            ctx.globalAlpha = alpha * 0.55;
            ctx.fillStyle = '#6BB8E0';
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.size * 0.65, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.globalAlpha = 1;
}

function animate() {
    frame++;
    drawBackground();
    drawStars();

    for (let i = ripples.length - 1; i >= 0; i--) {
        ripples[i].update();
        ripples[i].draw();
        if (ripples[i].isDead()) ripples.splice(i, 1);
    }

    requestAnimationFrame(animate);
}

// ================================================================
// INITIALIZATION
// ================================================================
function init() {
    initAudioWorker();
    setup();
    attachEventListeners();
    animate();

    // Trigger initial ripple after a short delay
    setTimeout(() => {
        handleInteraction(canvas.width / 2, canvas.height / 2);
    }, 900);
}

// Start when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}