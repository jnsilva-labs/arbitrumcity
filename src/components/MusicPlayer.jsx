import { useState, useRef, useEffect, useCallback } from 'react';

const TRACKS = [
  '/music/arbcitylofi1.mp3',
  '/music/arbcitylofi2.mp3',
  '/music/arbcitylofi3.mp3',
  '/music/arbcitylofi4.mp3',
];

const DEFAULT_VOLUME = 0.12;

export default function MusicPlayer() {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [started, setStarted] = useState(false);
  const trackIndexRef = useRef(Math.floor(Math.random() * TRACKS.length));

  // Create audio element once
  useEffect(() => {
    const audio = new Audio();
    audio.volume = DEFAULT_VOLUME;
    audio.preload = 'auto';
    audioRef.current = audio;

    // Auto-advance to next track when current one ends
    audio.addEventListener('ended', () => {
      trackIndexRef.current = (trackIndexRef.current + 1) % TRACKS.length;
      audio.src = TRACKS[trackIndexRef.current];
      audio.play().catch(() => {});
    });

    return () => {
      audio.pause();
      audio.src = '';
    };
  }, []);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!started) {
      // First click — start playback
      audio.src = TRACKS[trackIndexRef.current];
      audio.play().then(() => {
        setPlaying(true);
        setStarted(true);
      }).catch(() => {});
      return;
    }

    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      audio.play().then(() => setPlaying(true)).catch(() => {});
    }
  }, [playing, started]);

  const toggleMute = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = !audio.muted;
    setMuted(!muted);
  }, [muted]);

  return (
    <div className="fixed z-50 flex items-center gap-1" style={{ top: 'calc(clamp(60px, 8vw, 80px) + 210px)', right: 'clamp(12px, 1.2vw, 16px)' }}>
      {/* Play/Pause button */}
      <button
        onClick={togglePlay}
        className="w-8 h-8 flex items-center justify-center rounded-full transition-all hover:scale-110"
        style={{
          background: 'rgba(8, 11, 20, 0.85)',
          border: '1px solid rgba(201, 168, 76, 0.3)',
          color: playing ? '#C9A84C' : 'rgba(255,255,255,0.5)',
          backdropFilter: 'blur(4px)',
        }}
        title={playing ? 'Pause music' : 'Play music'}
      >
        {playing ? (
          // Music note (playing)
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6zM10 19a2 2 0 1 1 0-4 2 2 0 0 1 0 4z"/>
          </svg>
        ) : (
          // Music note with line through (paused)
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" opacity="0.6">
            <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6zM10 19a2 2 0 1 1 0-4 2 2 0 0 1 0 4z"/>
          </svg>
        )}
      </button>

      {/* Mute button — only show when playing */}
      {started && (
        <button
          onClick={toggleMute}
          className="w-8 h-8 flex items-center justify-center rounded-full transition-all hover:scale-110"
          style={{
            background: 'rgba(8, 11, 20, 0.85)',
            border: '1px solid rgba(201, 168, 76, 0.3)',
            color: muted ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.6)',
            backdropFilter: 'blur(4px)',
          }}
          title={muted ? 'Unmute' : 'Mute'}
        >
          {muted ? (
            // Speaker muted
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M11 5L6 9H2v6h4l5 4V5z"/>
              <line x1="23" y1="9" x2="17" y2="15"/>
              <line x1="17" y1="9" x2="23" y2="15"/>
            </svg>
          ) : (
            // Speaker on
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M11 5L6 9H2v6h4l5 4V5z"/>
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/>
            </svg>
          )}
        </button>
      )}
    </div>
  );
}
