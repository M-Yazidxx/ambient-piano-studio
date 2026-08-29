import React, { useState, useEffect, useRef } from 'react';
import Soundfont from 'soundfont-player';

// Ambient Piano Voicings (Deep Bass + Middle Triad)
const PIANO_VOICINGS = {
  // C
  'C': ['C2', 'C3', 'G3', 'C4', 'E4'],
  'CM': ['C2', 'C3', 'G3', 'C4', 'Eb4'],
  'C#': ['C#2', 'C#3', 'G#3', 'C#4', 'F4'],
  'C#M': ['C#2', 'C#3', 'G#3', 'C#4', 'E4'],
  'DB': ['Db2', 'Db3', 'Ab3', 'Db4', 'F4'],
  'DBM': ['Db2', 'Db3', 'Ab3', 'Db4', 'E4'],

  // D
  'D': ['D2', 'D3', 'A3', 'D4', 'F#4'],
  'DM': ['D2', 'D3', 'A3', 'D4', 'F4'],
  'D#': ['D#2', 'D#3', 'A#3', 'D#4', 'G4'],
  'D#M': ['D#2', 'D#3', 'A#3', 'D#4', 'F#4'],
  'EB': ['Eb2', 'Eb3', 'Bb3', 'Eb4', 'G4'],
  'EBM': ['Eb2', 'Eb3', 'Bb3', 'Eb4', 'Gb4'],

  // E
  'E': ['E2', 'E3', 'B3', 'E4', 'G#4'],
  'EM': ['E2', 'E3', 'B3', 'E4', 'G4'],

  // F
  'F': ['F2', 'F3', 'C4', 'F4', 'A4'],
  'FM': ['F2', 'F3', 'C4', 'F4', 'Ab4'],
  'F#': ['F#2', 'F#3', 'C#4', 'F#4', 'A#4'],
  'F#M': ['F#2', 'F#3', 'C#4', 'F#4', 'A4'],
  'GB': ['Gb2', 'Gb3', 'Db4', 'Gb4', 'Bb4'],
  'GBM': ['Gb2', 'Gb3', 'Db4', 'Gb4', 'A4'],

  // G
  'G': ['G2', 'G3', 'D4', 'G4', 'B4'],
  'GM': ['G2', 'G3', 'D4', 'G4', 'Bb4'],
  'G#': ['G#2', 'G#3', 'D#4', 'G#4', 'C5'],
  'G#M': ['G#2', 'G#3', 'D#4', 'G#4', 'B4'],
  'AB': ['Ab2', 'Ab3', 'Eb4', 'Ab4', 'C5'],
  'ABM': ['Ab2', 'Ab3', 'Eb4', 'Ab4', 'B4'],

  // A
  'A': ['A2', 'A3', 'E4', 'A4', 'C#5'],
  'AM': ['A2', 'A3', 'E4', 'A4', 'C5'],
  'A#': ['A#2', 'A#3', 'F4', 'A#4', 'D5'],
  'A#M': ['A#2', 'A#3', 'F4', 'A#4', 'C#5'],
  'BB': ['Bb2', 'Bb3', 'F4', 'Bb4', 'D5'],
  'BBM': ['Bb2', 'Bb3', 'F4', 'Bb4', 'Db5'],

  // B
  'B': ['B2', 'B3', 'F#4', 'B4', 'D#5'],
  'BM': ['B2', 'B3', 'F#4', 'B4', 'D5']
};

export default function App() {
  const [sections, setSections] = useState({
    1: 'C Am F G',
    2: 'C G Am F',
    3: 'Dm G C',
    4: 'Am F C G'
  });

  const [activeSlot, setActiveSlot] = useState(1);
  const [queuedSlot, setQueuedSlot] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [sequence, setSequence] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  const [isPulsing, setIsPulsing] = useState(false);
  const [transpose, setTranspose] = useState(0);

  // FX & Ambient Engine States
  const [pedalSustain, setPedalSustain] = useState(6.0); // Sustain length (seconds)
  const [rollSpeed, setRollSpeed] = useState(35); // Milliseconds between keys
  const [padVolume, setPadVolume] = useState(0.15); // Atmosphere pad mix
  const [autoPlay, setAutoPlay] = useState(false);
  const [bpm, setBpm] = useState(65);
  const [masterVolume, setMasterVolume] = useState(1.0);

  // Validation States
  const [validationError, setValidationError] = useState('');
  const [invalidSlots, setInvalidSlots] = useState([]);

  // Recorder States
  const [isRecording, setIsRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState(null);

  const audioCtxRef = useRef(null);
  const pianoPlayerRef = useRef(null);
  const gainNodeRef = useRef(null);
  
  // Drone Synth Nodes
  const padOsc1Ref = useRef(null);
  const padOsc2Ref = useRef(null);
  const padGainRef = useRef(null);

  const streamDestRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const sequenceRef = useRef(sequence);
  const queuedSlotRef = useRef(queuedSlot);
  const sectionsRef = useRef(sections);
  const transposeRef = useRef(transpose);

  useEffect(() => { sequenceRef.current = sequence; }, [sequence]);
  useEffect(() => { queuedSlotRef.current = queuedSlot; }, [queuedSlot]);
  useEffect(() => { sectionsRef.current = sections; }, [sections]);
  useEffect(() => { transposeRef.current = transpose; }, [transpose]);

  useEffect(() => {
    const currentText = sections[activeSlot] || '';
    const parsed = currentText.trim().split(/\s+/).filter(Boolean);
    setSequence(parsed);
    setCurrentIndex(0);
  }, [activeSlot, sections]);

  useEffect(() => {
    if (gainNodeRef.current) gainNodeRef.current.gain.value = masterVolume * 2.0;
  }, [masterVolume]);

  const validateChords = () => {
    let errors = [];
    let badSlots = [];

    [1, 2, 3, 4].forEach((slot) => {
      const text = sections[slot] || '';
      const chords = text.trim().split(/\s+/).filter(Boolean);

      chords.forEach((chord) => {
        const key = chord.toUpperCase().trim();
        if (!PIANO_VOICINGS[key]) {
          errors.push(`Section ${slot}: Unknown chord "${chord}"`);
          if (!badSlots.includes(slot)) badSlots.push(slot);
        }
      });
    });

    if (errors.length > 0) {
      setValidationError(errors.join(' | '));
      setInvalidSlots(badSlots);
      return false;
    }

    setValidationError('');
    setInvalidSlots([]);
    return true;
  };

  const initAudioEngine = async () => {
    if (!audioCtxRef.current) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;

      const masterGain = ctx.createGain();
      masterGain.gain.value = masterVolume * 2.0;
      gainNodeRef.current = masterGain;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -10;
      compressor.knee.value = 24;
      compressor.ratio.value = 8;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.3;

      const padGain = ctx.createGain();
      padGain.gain.value = 0;
      padGainRef.current = padGain;

      const padFilter = ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.value = 600;

      padGain.connect(padFilter);
      padFilter.connect(masterGain);

      const dest = ctx.createMediaStreamDestination();
      streamDestRef.current = dest;

      masterGain.connect(compressor);
      compressor.connect(ctx.destination);
      compressor.connect(dest);

      // Load Acoustic Grand Piano Soundfont
      Soundfont.instrument(ctx, 'acoustic_grand_piano', { destination: masterGain })
        .then((piano) => {
          pianoPlayerRef.current = piano;
        })
        .catch(() => {
          console.warn("Using built-in synth fallback engine.");
        });
    }

    if (audioCtxRef.current.state === 'suspended') {
      await audioCtxRef.current.resume();
    }
  };

  const transposeNote = (noteStr, semitones) => {
    if (!semitones) return noteStr;
    const noteMap = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const match = noteStr.match(/^([A-G]#?)(\d)$/);
    if (!match) return noteStr;
    
    let [, name, octaveStr] = match;
    let octave = parseInt(octaveStr);
    let index = noteMap.indexOf(name);
    if (index === -1) return noteStr;

    let newIndex = index + semitones;
    while (newIndex < 0) {
      newIndex += 12;
      octave -= 1;
    }
    while (newIndex >= 12) {
      newIndex -= 12;
      octave += 1;
    }
    return `${noteMap[newIndex]}${octave}`;
  };

  const updateAtmosphereDrone = (chordName) => {
    if (!audioCtxRef.current || !padGainRef.current) return;
    const ctx = audioCtxRef.current;
    const now = ctx.currentTime;

    const rawChord = chordName.toUpperCase().trim();
    let stringNotes = PIANO_VOICINGS[rawChord] || ['C2', 'G2', 'C3', 'E3'];
    
    const rootNote = transposeNote(stringNotes[0], transposeRef.current);
    const fifthNote = transposeNote(stringNotes[1], transposeRef.current);

    const freq1 = NoteToFreq(rootNote);
    const freq2 = NoteToFreq(fifthNote);

    if (!padOsc1Ref.current) {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      
      osc1.type = 'sine';
      osc2.type = 'triangle';

      osc1.frequency.setValueAtTime(freq1, now);
      osc2.frequency.setValueAtTime(freq2, now);

      osc1.connect(padGainRef.current);
      osc2.connect(padGainRef.current);

      osc1.start();
      osc2.start();

      padOsc1Ref.current = osc1;
      padOsc2Ref.current = osc2;
    } else {
      padOsc1Ref.current.frequency.exponentialRampToValueAtTime(freq1, now + 1.5);
      padOsc2Ref.current.frequency.exponentialRampToValueAtTime(freq2, now + 1.5);
    }

    padGainRef.current.gain.cancelScheduledValues(now);
    padGainRef.current.gain.linearRampToValueAtTime(padVolume * 0.25, now + 1.0);
  };

  const NoteToFreq = (note) => {
    const notes = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
    const oct = parseInt(note.slice(-1));
    const key = notes.indexOf(note.slice(0, -1));
    return 440 * Math.pow(2, (key + (oct - 4) * 12 - 9) / 12);
  };

  const triggerVisualPulse = () => {
    setIsPulsing(true);
    setTimeout(() => setIsPulsing(false), 200);
  };

  const playFallbackSynthNote = (freq, startTime, duration) => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const noteGain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    noteGain.gain.setValueAtTime(0.001, startTime);
    noteGain.gain.exponentialRampToValueAtTime(0.8, startTime + 0.03);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(noteGain);
    noteGain.connect(gainNodeRef.current || ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.1);
  };

  const triggerPianoChord = async (index, seq = sequenceRef.current) => {
    if (!seq.length) return;
    await initAudioEngine();

    triggerVisualPulse();

    const rawChord = seq[index].toUpperCase().trim();
    let keys = PIANO_VOICINGS[rawChord] || ['C2', 'C3', 'G3', 'C4', 'E4'];

    const ctx = audioCtxRef.current;
    const now = ctx.currentTime;
    const staggerSec = rollSpeed / 1000;

    keys.forEach((noteStr, keyIdx) => {
      const transposed = transposeNote(noteStr, transposeRef.current);
      const noteDelay = now + (keyIdx * staggerSec);
      
      // Deep bass notes sustain slightly longer than high keys
      const bassMultiplier = keyIdx === 0 ? 1.3 : 1.0;
      const noteDuration = pedalSustain * bassMultiplier;

      const gain = keyIdx === 0 ? 1.2 : 0.95; // Accent deep bass key

      if (pianoPlayerRef.current) {
        pianoPlayerRef.current.play(transposed, noteDelay, {
          duration: noteDuration,
          gain: gain
        });
      } else {
        playFallbackSynthNote(NoteToFreq(transposed), noteDelay, noteDuration);
      }
    });

    updateAtmosphereDrone(rawChord);
  };

  useEffect(() => {
    let timer = null;

    if (isPlaying && autoPlay && sequence.length > 0) {
      const intervalMs = (60 / bpm) * 1000 * 2;

      timer = setInterval(() => {
        if (queuedSlotRef.current !== null) {
          const newSlot = queuedSlotRef.current;
          const newText = sectionsRef.current[newSlot] || '';
          const newSeq = newText.trim().split(/\s+/).filter(Boolean);

          if (newSeq.length) {
            setActiveSlot(newSlot);
            setSequence(newSeq);
            setCurrentIndex(0);
            setQueuedSlot(null);
            triggerPianoChord(0, newSeq);
            return;
          }
        }

        const currentSeq = sequenceRef.current;
        if (currentSeq.length) {
          setCurrentIndex((prevIdx) => {
            const nextIdx = (prevIdx + 1) % currentSeq.length;
            triggerPianoChord(nextIdx, currentSeq);
            return nextIdx;
          });
        }
      }, intervalMs);
    }

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isPlaying, autoPlay, bpm, sequence, pedalSustain, rollSpeed]);

  const toggleRecording = () => {
    if (!isRecording) {
      if (!streamDestRef.current) return;
      
      const recorder = new MediaRecorder(streamDestRef.current.stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setRecordedUrl(url);
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
    } else {
      if (mediaRecorderRef.current) {
        mediaRecorderRef.current.stop();
      }
      setIsRecording(false);
    }
  };

  const handleStart = async () => {
    if (!validateChords()) return;
    if (!sequence.length) return;

    await initAudioEngine();
    setIsPlaying(true);
    
    setTimeout(() => {
      triggerPianoChord(0);
    }, 150);
  };

  const handleStop = () => {
    setIsPlaying(false);
    setAutoPlay(false);
    setQueuedSlot(null);
    if (padGainRef.current && audioCtxRef.current) {
      padGainRef.current.gain.linearRampToValueAtTime(0, audioCtxRef.current.currentTime + 0.5);
    }
    if (isRecording) toggleRecording();
  };

  const handleNext = () => {
    if (!sequence.length) return;
    const nextIdx = (currentIndex + 1) % sequence.length;
    setCurrentIndex(nextIdx);
    triggerPianoChord(nextIdx);
  };

  const handlePrev = () => {
    if (!sequence.length) return;
    const prevIdx = (currentIndex - 1 + sequence.length) % sequence.length;
    setCurrentIndex(prevIdx);
    triggerPianoChord(prevIdx);
  };

  const switchSection = (slotNumber) => {
    if (autoPlay) {
      if (slotNumber !== activeSlot) {
        setQueuedSlot(slotNumber);
      }
    } else {
      setActiveSlot(slotNumber);
      const newText = sections[slotNumber] || '';
      const parsed = newText.trim().split(/\s+/).filter(Boolean);
      if (parsed.length) {
        setSequence(parsed);
        setCurrentIndex(0);
        if (isPlaying) triggerPianoChord(0, parsed);
      }
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!isPlaying) return;

      if (!autoPlay) {
        if (e.key === 'ArrowRight') handleNext();
        if (e.key === 'ArrowLeft') handlePrev();
      }

      if (['1', '2', '3', '4'].includes(e.key)) {
        switchSection(parseInt(e.key));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPlaying, currentIndex, sequence, pedalSustain, rollSpeed, activeSlot, sections, autoPlay]);

  return (
    <div style={styles.container}>
      <style>{`
        .layout-grid {
          display: flex;
          flex-direction: column;
          gap: 16px;
          width: 100%;
        }
        @media (min-width: 820px) {
          .layout-grid {
            display: grid;
            grid-template-columns: 1.1fr 0.9fr;
            gap: 24px;
            align-items: start;
          }
          .studio-card {
            max-width: 880px !important;
            padding: 32px !important;
          }
        }
        @keyframes pulseGlow {
          0% { box-shadow: 0 0 0 0 rgba(147, 197, 253, 0.6); transform: scale(1); }
          50% { box-shadow: 0 0 25px 8px rgba(147, 197, 253, 0.4); transform: scale(1.02); }
          100% { box-shadow: 0 0 0 0 rgba(147, 197, 253, 0); transform: scale(1); }
        }
        .pulse-active {
          animation: pulseGlow 0.22s ease-out;
          border-color: #93c5fd !important;
        }
      `}</style>

      <div style={styles.card} className="studio-card">
        <h1 style={styles.title}>Ambient Piano Cover Studio</h1>
        <p style={styles.subtitle}>Cinematic Acoustic Workstation</p>

        {!isPlaying ? (
          <div style={styles.setupScreen}>
            <span style={styles.sectionTitle}>Set Up Song Sections (Chords):</span>

            {[1, 2, 3, 4].map((slot) => {
              const isInvalid = invalidSlots.includes(slot);
              return (
                <div key={slot} style={styles.presetInputRow}>
                  <label style={styles.slotLabel}>Key [{slot}]:</label>
                  <input
                    type="text"
                    style={{
                      ...styles.input,
                      ...(isInvalid ? styles.inputError : {})
                    }}
                    value={sections[slot]}
                    onChange={(e) => {
                      setSections({ ...sections, [slot]: e.target.value });
                      if (validationError) {
                        setValidationError('');
                        setInvalidSlots([]);
                      }
                    }}
                    placeholder={`Section ${slot} chords (e.g. C Am F G)`}
                  />
                </div>
              );
            })}

            {validationError && (
              <div style={styles.errorBox}>
                ⚠️ <strong>Invalid Chord Input:</strong> {validationError}
              </div>
            )}

            <button
              style={{
                ...styles.btn,
                ...styles.startBtn
              }}
              onClick={handleStart}
            >
              ▶ Start Performance Mode
            </button>
          </div>
        ) : (
          <div className="layout-grid">
            <div style={styles.columnGroup}>
              <div style={styles.sectionSwitchGrid}>
                {[1, 2, 3, 4].map((slot) => {
                  const isActive = activeSlot === slot;
                  const isQueued = queuedSlot === slot;
                  return (
                    <button
                      key={slot}
                      onClick={() => switchSection(slot)}
                      style={{
                        ...styles.slotBtn,
                        ...(isActive ? styles.slotBtnActive : {}),
                        ...(isQueued ? styles.slotBtnQueued : {})
                      }}
                    >
                      {isQueued ? `Sec [${slot}] ⏳` : `Sec [${slot}]`}
                    </button>
                  );
                })}
              </div>

              <div
                style={styles.displayCard}
                className={isPulsing ? 'pulse-active' : ''}
              >
                <div style={styles.displayHeaderRow}>
                  <span style={styles.displayLabel}>
                    Section {activeSlot} Chord {queuedSlot ? `(Next: Sec ${queuedSlot})` : ''}
                  </span>
                  <div
                    style={{
                      ...styles.pulseDot,
                      backgroundColor: isPulsing ? '#93c5fd' : '#334155',
                      boxShadow: isPulsing ? '0 0 10px #93c5fd' : 'none'
                    }}
                  />
                </div>

                <div style={styles.noteText}>{sequence[currentIndex] || '--'}</div>
                <span style={styles.indexBadge}>
                  Step {currentIndex + 1} of {sequence.length}
                </span>
              </div>

              <div style={styles.capoBar}>
                <span style={styles.capoLabel}>TRANSPOSE / KEY SHIFT:</span>
                <div style={styles.stepperGroup}>
                  <button
                    style={styles.stepMiniBtn}
                    onClick={() => setTranspose(Math.max(transpose - 1, -6))}
                  >
                    -
                  </button>
                  <span style={styles.capoVal}>
                    {transpose === 0 ? 'Original' : transpose > 0 ? `+${transpose}` : transpose}
                  </span>
                  <button
                    style={styles.stepMiniBtn}
                    onClick={() => setTranspose(Math.min(transpose + 1, 6))}
                  >
                    +
                  </button>
                </div>
              </div>

              <div style={styles.controlsGrid}>
                <button style={styles.stepBtn} onClick={handlePrev} disabled={autoPlay}>
                  ◀ Prev Chord
                </button>
                <button
                  style={{ ...styles.stepBtn, ...styles.nextBtn }}
                  onClick={handleNext}
                  disabled={autoPlay}
                >
                  Next Chord ▶
                </button>
              </div>
            </div>

            <div style={styles.columnGroup}>
              <div style={styles.recordBar}>
                <button
                  onClick={() => {
                    setAutoPlay(!autoPlay);
                    setQueuedSlot(null);
                  }}
                  style={{
                    ...styles.autoBtn,
                    ...(autoPlay ? styles.autoBtnActive : {})
                  }}
                >
                  {autoPlay ? '⏸ Pause Auto' : '▶ Enable Auto'}
                </button>

                <button
                  onClick={toggleRecording}
                  style={{
                    ...styles.recBtn,
                    ...(isRecording ? styles.recBtnActive : {})
                  }}
                >
                  {isRecording ? '🔴 Stop Rec' : '🎙️ Record Audio'}
                </button>
              </div>

              <div style={styles.fxPanel}>
                
                <div style={styles.sliderBox}>
                  <div style={styles.sliderHeader}>
                    <span>Sustain Pedal Decay</span>
                    <span style={styles.sliderVal}>{pedalSustain.toFixed(1)}s</span>
                  </div>
                  <input
                    type="range"
                    min="2.0"
                    max="10.0"
                    step="0.5"
                    value={pedalSustain}
                    onChange={(e) => setPedalSustain(parseFloat(e.target.value))}
                    style={styles.range}
                  />
                </div>

                <div style={styles.sliderBox}>
                  <div style={styles.sliderHeader}>
                    <span>Wrist Roll Stagger</span>
                    <span style={styles.sliderVal}>{rollSpeed} ms</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="80"
                    step="5"
                    value={rollSpeed}
                    onChange={(e) => setRollSpeed(parseInt(e.target.value))}
                    style={styles.range}
                  />
                </div>

                <div style={styles.sliderBox}>
                  <div style={styles.sliderHeader}>
                    <span>Atmosphere Pad Mix</span>
                    <span style={styles.sliderVal}>{Math.round(padVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="0.5"
                    step="0.05"
                    value={padVolume}
                    onChange={(e) => setPadVolume(parseFloat(e.target.value))}
                    style={styles.range}
                  />
                </div>

                {autoPlay && (
                  <div style={styles.sliderBox}>
                    <div style={styles.sliderHeader}>
                      <span>Auto-Pacing Tempo</span>
                      <span style={styles.sliderVal}>{bpm} BPM</span>
                    </div>
                    <input
                      type="range"
                      min="40"
                      max="120"
                      value={bpm}
                      onChange={(e) => setBpm(parseInt(e.target.value))}
                      style={styles.range}
                    />
                  </div>
                )}

                <div style={styles.sliderBox}>
                  <div style={styles.sliderHeader}>
                    <span>Master Volume</span>
                    <span style={styles.sliderVal}>{Math.round(masterVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="3.0"
                    step="0.1"
                    value={masterVolume}
                    onChange={(e) => setMasterVolume(parseFloat(e.target.value))}
                    style={styles.range}
                  />
                </div>
              </div>

              {recordedUrl && (
                <div style={styles.downloadBox}>
                  <span>Recording Ready:</span>
                  <a href={recordedUrl} download="ambient-piano-cover.webm" style={styles.downloadLink}>
                    ⬇️ Download Audio File
                  </a>
                </div>
              )}

              <button style={{ ...styles.btn, ...styles.stopBtn }} onClick={handleStop}>
                ■ Stop & Exit
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    backgroundColor: '#090b10',
    color: '#e2e8f0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    boxSizing: 'border-box'
  },
  card: {
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: '20px',
    padding: '24px',
    width: '100%',
    maxWidth: '440px',
    boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
    boxSizing: 'border-box',
    transition: 'max-width 0.3s ease'
  },
  title: {
    margin: 0,
    fontSize: '22px',
    textAlign: 'center',
    background: 'linear-gradient(135deg, #a5f3fc 0%, #93c5fd 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent'
  },
  subtitle: { textAlign: 'center', fontSize: '12px', color: '#64748b', marginBottom: '18px' },
  setupScreen: { display: 'flex', flexDirection: 'column', gap: '12px' },
  sectionTitle: { fontSize: '12px', fontWeight: '600', color: '#94a3b8', marginBottom: '2px' },
  presetInputRow: { display: 'flex', alignItems: 'center', gap: '8px' },
  slotLabel: { fontSize: '11px', fontWeight: 'bold', color: '#93c5fd', minWidth: '50px' },
  input: {
    flex: 1,
    backgroundColor: '#0b0f19',
    color: '#e0e6ed',
    border: '1px solid #1e293b',
    borderRadius: '8px',
    padding: '10px',
    fontSize: '14px',
    fontFamily: 'monospace',
    outline: 'none',
    transition: 'border-color 0.2s ease'
  },
  inputError: {
    borderColor: '#ef4444',
    backgroundColor: 'rgba(239, 68, 68, 0.05)'
  },
  errorBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    border: '1px solid rgba(239, 68, 68, 0.3)',
    color: '#ef4444',
    padding: '10px 12px',
    borderRadius: '8px',
    fontSize: '12px',
    lineHeight: '1.4'
  },
  columnGroup: { display: 'flex', flexDirection: 'column', gap: '12px' },
  sectionSwitchGrid: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' },
  slotBtn: {
    padding: '10px 2px',
    backgroundColor: '#0b0f19',
    color: '#64748b',
    border: '1px solid #1e293b',
    borderRadius: '8px',
    fontSize: '11px',
    fontWeight: 'bold',
    cursor: 'pointer'
  },
  slotBtnActive: {
    backgroundColor: '#93c5fd',
    color: '#030712',
    borderColor: '#93c5fd'
  },
  slotBtnQueued: {
    borderColor: '#f59e0b',
    color: '#f59e0b',
    backgroundColor: 'rgba(245, 158, 11, 0.1)'
  },
  capoBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#0b0f19',
    padding: '10px 12px',
    borderRadius: '12px',
    border: '1px solid #1e293b'
  },
  capoLabel: { fontSize: '10px', fontWeight: 'bold', color: '#64748b' },
  stepperGroup: { display: 'flex', alignItems: 'center', gap: '8px' },
  stepMiniBtn: {
    width: '28px',
    height: '28px',
    backgroundColor: '#1e293b',
    color: '#93c5fd',
    border: 'none',
    borderRadius: '6px',
    fontWeight: 'bold',
    fontSize: '14px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  capoVal: { fontSize: '12px', fontWeight: 'bold', color: '#93c5fd', minWidth: '42px', textAlign: 'center', fontFamily: 'monospace' },
  recordBar: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' },
  autoBtn: {
    padding: '10px',
    backgroundColor: '#1e293b',
    color: '#e0e6ed',
    border: '1px solid #334155',
    borderRadius: '8px',
    fontSize: '12px',
    fontWeight: 'bold',
    cursor: 'pointer'
  },
  autoBtnActive: { backgroundColor: '#10b981', color: '#ffffff', borderColor: '#10b981' },
  recBtn: {
    padding: '10px',
    backgroundColor: '#1e293b',
    color: '#e0e6ed',
    border: '1px solid #334155',
    borderRadius: '8px',
    fontSize: '12px',
    fontWeight: 'bold',
    cursor: 'pointer'
  },
  recBtnActive: { backgroundColor: '#ef4444', color: '#ffffff', borderColor: '#ef4444' },
  btn: {
    padding: '12px',
    fontSize: '14px',
    fontWeight: 'bold',
    borderRadius: '12px',
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px'
  },
  startBtn: { background: 'linear-gradient(135deg, #a5f3fc 0%, #93c5fd 100%)', color: '#030712', marginTop: '6px' },
  stopBtn: { backgroundColor: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.2)' },
  displayCard: {
    backgroundColor: '#0b0f19',
    padding: '16px',
    borderRadius: '16px',
    textAlign: 'center',
    border: '1px solid #1e293b',
    transition: 'all 0.15s ease'
  },
  displayHeaderRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  displayLabel: { fontSize: '10px', color: '#64748b', textTransform: 'uppercase', letterSpacing: '1px' },
  pulseDot: { width: '8px', height: '8px', borderRadius: '50%', transition: 'all 0.15s ease' },
  noteText: { fontSize: '48px', fontWeight: 'bold', color: '#93c5fd', margin: '4px 0', fontFamily: 'monospace' },
  indexBadge: { fontSize: '10px', color: '#94a3b8', backgroundColor: '#1e293b', padding: '3px 8px', borderRadius: '12px' },
  fxPanel: {
    backgroundColor: '#0b0f19',
    padding: '12px',
    borderRadius: '12px',
    border: '1px solid #1e293b',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px'
  },
  sliderBox: { display: 'flex', flexDirection: 'column', gap: '3px' },
  sliderHeader: { display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontWeight: '600', color: '#94a3b8' },
  sliderVal: { color: '#93c5fd', fontFamily: 'monospace' },
  range: { width: '100%', accentColor: '#93c5fd', cursor: 'pointer' },
  downloadBox: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    border: '1px solid rgba(16, 185, 129, 0.3)',
    borderRadius: '10px',
    padding: '10px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '11px',
    color: '#10b981'
  },
  downloadLink: { color: '#93c5fd', fontWeight: 'bold', textDecoration: 'none' },
  controlsGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' },
  stepBtn: {
    padding: '12px',
    backgroundColor: '#1e293b',
    color: '#e0e6ed',
    border: 'none',
    borderRadius: '12px',
    fontSize: '14px',
    fontWeight: 'bold',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px'
  },
  nextBtn: { backgroundColor: '#1e3a8a', border: '1px solid #93c5fd' }
};