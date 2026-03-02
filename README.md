# abyssprotocol — motivate

A beautiful, responsive interactive experience with optimized performance for smooth animations and instant audio playback.

## What Changed (Performance Fixes)

### Issues Resolved
✅ **Audio lag eliminated** — Web Worker handles all decoding off-main-thread  
✅ **Instant sound playback** — Pre-fetches audio files on page load  
✅ **No interaction delays** — Debounced events prevent spam and blocking  
✅ **Smooth animations** — Main thread never blocked by audio operations  
✅ **Mobile responsive** — Optimized touch handling with proper throttling  

### Architecture Improvements
- **Web Worker (audio-worker.js)** — All audio operations run on separate thread
  - Fetches all audio files immediately (no gesture required)
  - Decodes on first interaction (still off-main-thread)
  - Plays sounds without blocking rendering

- **Debounced Interactions** — Prevents event spam
  - Single interaction handler (`handleInteraction`)
  - 60ms throttle between interactions
  - Only one click listener (not click + mousedown + mousemove)

- **Optimized Message System** — Non-blocking display
  - Messages don't prevent ripples or sounds
  - Rate limiting via animation timing, not blocking flag

- **Clean Code Structure**
  - `index.html` — Markup only, no inline scripts
  - `js/app.js` — Main application logic
  - `js/audio-worker.js` — Audio handling (separate thread)

## File Structure

```
project/
├── index.html              # Main HTML file
├── js/
│   ├── app.js             # Application logic
│   └── audio-worker.js    # Audio processing (Web Worker)
├── sounds/                # Your audio files
│   ├── whale-call-1.mp3
│   ├── whale-call-2.mp3
│   ├── whale-call-3.mp3
│   ├── wolf-howl-1.wav
│   ├── wolf-howl-2.wav
│   ├── laugh-1.wav
│   ├── laugh-2.wav
│   └── laugh-3.wav
└── README.md             # This file
```

## Setup Instructions

### For Local Development
1. Clone the repository
2. Ensure your `sounds/` directory contains all 8 audio files
3. Run a local server (required for Web Worker):
   ```bash
   # Python 3
   python -m http.server 8000
   
   # Or Node.js with http-server
   npx http-server
   ```
4. Visit `http://localhost:8000`

### For GitHub Pages
1. Push all files to your GitHub repository
2. Go to **Settings → Pages**
3. Set **Source** to "Deploy from a branch"
4. Set **Branch** to `main` (or your default branch)
5. Visit `https://yourusername.github.io/repo-name`

**Important:** GitHub Pages requires a custom domain or the `/repo-name` path in your code if using a project repository.

## Browser Support
- Chrome/Edge: ✅ Full support
- Firefox: ✅ Full support
- Safari: ✅ Full support (iOS 14.5+)
- Mobile browsers: ✅ Full support

## Performance Notes

**Why it's fast now:**
- Audio decoding happens in a separate thread (Web Worker)
- Main thread only handles rendering and interaction
- Audio is pre-fetched on page load (network in background)
- Events are throttled to 60ms minimum between interactions
- No blocking operations in the animation loop

**Audio file handling:**
- Files are fetched immediately on page load
- Decoding happens on first user interaction (happens in worker)
- Subsequent plays are instant (already decoded)
- Worker reuses decoded buffers, zero re-decoding overhead

## Customization

### Change Audio Files
Edit the `SOUND_MANIFEST` in `js/audio-worker.js`:
```javascript
const SOUND_MANIFEST = [
    { file: 'sounds/your-file.mp3', pool: 'night' },
    // ... more files
];
```

### Change Messages
Edit the arrays in `js/app.js`:
```javascript
const nightMessages = ["your", "messages", "here"];
const dayMessages = ["day", "messages", "here"];
```

### Adjust Throttle Time
In `js/app.js`, change `INTERACTION_THROTTLE`:
```javascript
const INTERACTION_THROTTLE = 60; // milliseconds (lower = more responsive)
```

### Adjust Message Duration
In `js/app.js`:
```javascript
const NIGHT_DUR = 6000; // milliseconds
const DAY_DUR = 5000;   // milliseconds
```

## Troubleshooting

**Q: Audio doesn't play**
- Check browser console for errors
- Ensure audio files exist in `sounds/` directory
- Try a different browser
- Some browsers require user interaction before audio plays

**Q: Web Worker not loading**
- Ensure `js/audio-worker.js` exists in correct path
- Check browser console for 404 errors
- Verify file permissions

**Q: Animations are still stuttering**
- Close other browser tabs/apps
- Check DevTools Performance tab
- Verify GPU acceleration is enabled in browser

**Q: Interactions feel sluggish**
- Lower `INTERACTION_THROTTLE` value (min: 20ms)
- Check if browser is under heavy load
- Try different browser

## License
Created with care for you. Use freely.

## Support
If you find issues, check:
1. Browser console for error messages
2. Network tab for failed audio file requests
3. That file paths match your directory structure
4. That you're running on a local server (Web Workers require it)