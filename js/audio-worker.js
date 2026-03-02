/**
 * Audio Worker — handles all audio decoding, caching, and playback
 * Runs on a separate thread to prevent main-thread blocking
 */

const SOUND_MANIFEST = [
    { file: 'sounds/whale-call-1.mp3', pool: 'night' },
    { file: 'sounds/whale-call-2.mp3', pool: 'night' },
    { file: 'sounds/whale-call-3.mp3', pool: 'night' },
    { file: 'sounds/wolf-howl-1.wav',  pool: 'night' },
    { file: 'sounds/wolf-howl-2.wav',  pool: 'night' },
    { file: 'sounds/laugh-1.wav',       pool: 'day'   },
    { file: 'sounds/laugh-2.wav',       pool: 'day'   },
    { file: 'sounds/laugh-3.wav',       pool: 'day'   },
];

let audioContext = null;
let audioReady = false;
let loadedBuffers = {}; // file → AudioBuffer

// Pre-fetch all audio files immediately
const rawBuffers = {};
SOUND_MANIFEST.forEach(({ file }) => {
    fetch(file)
        .then(res => {
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return res.arrayBuffer();
        })
        .then(buf => {
            rawBuffers[file] = buf;
            postMessage({ type: 'prefetch-progress', file, loaded: true });
        })
        .catch(err => {
            console.warn(`Audio prefetch failed: ${file}`, err.message);
            postMessage({ type: 'prefetch-progress', file, loaded: false });
        });
});

// Initialize AudioContext and decode all buffers
async function initAudio() {
    if (audioContext) return audioReady;
    if (!audioContext) {
        audioContext = new (self.AudioContext || self.webkitAudioContext)();
    }

    const decodePromises = SOUND_MANIFEST.map(async ({ file }) => {
        const raw = rawBuffers[file];
        if (!raw) return null;
        try {
            const decoded = await audioContext.decodeAudioData(raw.slice(0));
            loadedBuffers[file] = decoded;
            return { file, success: true };
        } catch (e) {
            console.warn(`Audio decode failed: ${file}`, e.message);
            return { file, success: false };
        }
    });

    await Promise.all(decodePromises);
    audioReady = true;
    return true;
}

// Play a sound from the specified pool
function playSound(pool) {
    if (!audioReady) return;
    if (audioContext.state === 'suspended') {
        audioContext.resume();
    }

    const available = SOUND_MANIFEST.filter(
        e => e.pool === pool && loadedBuffers[e.file]
    );
    
    if (!available.length) return;
    
    const pick = available[Math.floor(Math.random() * available.length)];
    const src = audioContext.createBufferSource();
    src.buffer = loadedBuffers[pick.file];
    
    const gain = audioContext.createGain();
    gain.gain.setValueAtTime(0.75, audioContext.currentTime);
    
    src.connect(gain);
    gain.connect(audioContext.destination);
    src.start(0);
}

// Message handler
self.addEventListener('message', async (e) => {
    const { type, payload } = e.data;

    if (type === 'init') {
        // Initialize audio on first interaction
        const ready = await initAudio();
        self.postMessage({ type: 'audio-ready', ready });
    } else if (type === 'play') {
        // Play sound from pool
        const { pool } = payload;
        if (audioReady) {
            playSound(pool);
        }
    }
});

// Signal worker is ready
self.postMessage({ type: 'worker-ready' });