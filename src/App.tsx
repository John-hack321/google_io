import React, { useState, useEffect, useRef, useMemo, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { 
  OrbitControls,
  Stars,
  Sparkles,
  Grid
} from '@react-three/drei';
import { EffectComposer, Bloom, Noise, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'motion/react';
import { Cpu, Database, Zap, Activity } from 'lucide-react';

// --- 3D Scene Components ---

function ServerRack({ position, rotation }: { position: [number, number, number], rotation: [number, number, number] }) {
  const rackRef = useRef<THREE.Group>(null!);
  
  return (
    <group position={position} rotation={rotation} ref={rackRef}>
      {/* The main server body */}
      <mesh>
        <boxGeometry args={[1.5, 4.5, 1.2]} />
        <meshStandardMaterial color="#050505" metalness={1} roughness={0.05} />
      </mesh>
      
      {/* Pulsing server lights */}
      {Array.from({ length: 15 }).map((_, i) => (
        <mesh key={i} position={[0.76, i * 0.25 - 1.75, 0.5]}>
          <boxGeometry args={[0.02, 0.05, 0.1]} />
          <ServerLight i={i} />
        </mesh>
      ))}
    </group>
  );
}

function ServerLight({ i }: { i: number }) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null!);
  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (matRef.current) {
      // Random flickering effect
      const blink = Math.sin(t * (2 + i % 5)) > 0 ? 1 : 0.1;
      matRef.current.emissiveIntensity = blink * 8;
    }
  });

  return (
    <meshStandardMaterial 
      ref={matRef}
      color={i % 4 === 0 ? "#00ff66" : "#00f0ff"} 
      emissive={i % 4 === 0 ? "#00ff66" : "#00f0ff"} 
      emissiveIntensity={4} 
    />
  );
}

function MovingCables() {
  const curve = useMemo(() => new THREE.CubicBezierCurve3(
    new THREE.Vector3(-10, 5, -8),
    new THREE.Vector3(-5, 8, -2),
    new THREE.Vector3(5, -2, -5),
    new THREE.Vector3(10, 5, -10)
  ), []);
  
  return (
    <mesh>
      <tubeGeometry args={[curve, 64, 0.03, 8, false]} />
      <meshStandardMaterial color="#00ffff" emissive="#00ffff" emissiveIntensity={3} transparent opacity={0.3} />
    </mesh>
  );
}

// --- Main Application ---

export default function App() {
  const [count, setCount] = useState(10);
  const [isStarted, setIsStarted] = useState(false);
  const [status, setStatus] = useState('OFFLINE');
  const audioContext = useRef<AudioContext | null>(null);
  const alarmBuffer = useRef<AudioBuffer | null>(null);

  // Load custom alarm sound
  useEffect(() => {
    const loadAlarm = async () => {
      try {
        if (!audioContext.current) audioContext.current = new (window.AudioContext || (window as any).webkitAudioContext)();
        const response = await fetch('/intruder.mp3');
        if (!response.ok) throw new Error('Sound file not found');
        const arrayBuffer = await response.arrayBuffer();
        const decodedBuffer = await audioContext.current.decodeAudioData(arrayBuffer);
        alarmBuffer.current = decodedBuffer;
      } catch (err) {
        console.warn('Could not load custom alarm sound, falling back to procedural:', err);
      }
    };
    if (isStarted) {
      loadAlarm();
    }
  }, [isStarted]);

  // Procedural Audio System
  const playTick = () => {
    if (!audioContext.current) return;
    const osc = audioContext.current.createOscillator();
    const gain = audioContext.current.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(count <= 3 ? 880 : 440, audioContext.current.currentTime);
    gain.gain.setValueAtTime(0.1, audioContext.current.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.current.currentTime + 0.1);
    osc.connect(gain);
    gain.connect(audioContext.current.destination);
    osc.start();
    osc.stop(audioContext.current.currentTime + 0.1);
  };

  const playAlarm = () => {
    if (!audioContext.current) return;
    const now = audioContext.current.currentTime;

    // Use custom buffer if loaded
    if (alarmBuffer.current) {
      const source = audioContext.current.createBufferSource();
      const gain = audioContext.current.createGain();
      source.buffer = alarmBuffer.current;
      gain.gain.setValueAtTime(0.5, now);
      source.connect(gain);
      gain.connect(audioContext.current.destination);
      source.start(now);
      return;
    }
    
    // Primary Harsh Siren
    const osc1 = audioContext.current.createOscillator();
    const gain1 = audioContext.current.createGain();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(400, now);
    osc1.frequency.exponentialRampToValueAtTime(800, now + 0.4);
    osc1.frequency.exponentialRampToValueAtTime(400, now + 0.8);
    
    // Dissonant Secondary Tone
    const osc2 = audioContext.current.createOscillator();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(410, now); // Slightly offset for beating/dissonance
    osc2.frequency.exponentialRampToValueAtTime(810, now + 0.4);
    osc2.frequency.exponentialRampToValueAtTime(410, now + 0.8);

    // Deep Impact Thud
    const sub = audioContext.current.createOscillator();
    const subGain = audioContext.current.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(60, now);
    subGain.gain.setValueAtTime(0.3, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

    gain1.gain.setValueAtTime(0, now);
    gain1.gain.linearRampToValueAtTime(0.2, now + 0.05);
    gain1.gain.linearRampToValueAtTime(0, now + 0.8);
    
    const filter = audioContext.current.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2000, now);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain1);
    gain1.connect(audioContext.current.destination);
    
    sub.connect(subGain);
    subGain.connect(audioContext.current.destination);

    osc1.start();
    osc2.start();
    sub.start();
    osc1.stop(now + 0.8);
    osc2.stop(now + 0.8);
    sub.stop(now + 0.8);
  };

  const startServerHum = () => {
    if (!audioContext.current) audioContext.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    
    // Main Hum
    const osc = audioContext.current.createOscillator();
    const gain = audioContext.current.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(50, audioContext.current.currentTime);
    gain.gain.setValueAtTime(0.02, audioContext.current.currentTime);
    
    const filter = audioContext.current.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(200, audioContext.current.currentTime);
    
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioContext.current.destination);
    osc.start();

    // Random Data Beeps
    const playDataBeep = () => {
      if (!audioContext.current || Math.random() > 0.3) return;
      const osc2 = audioContext.current.createOscillator();
      const gain2 = audioContext.current.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(2000 + Math.random() * 3000, audioContext.current.currentTime);
      gain2.gain.setValueAtTime(0.005, audioContext.current.currentTime);
      gain2.gain.exponentialRampToValueAtTime(0.001, audioContext.current.currentTime + 0.05);
      osc2.connect(gain2);
      gain2.connect(audioContext.current.destination);
      osc2.start();
      osc2.stop(audioContext.current.currentTime + 0.05);
    };

    const beepInterval = setInterval(playDataBeep, 200);
    return () => {
      clearInterval(beepInterval);
      osc.stop();
    };
  };

  useEffect(() => {
    if (!isStarted || count <= 0) return;
    const stopHum = startServerHum();
    return () => {
      stopHum();
    };
  }, [isStarted, count <= 0]);

  useEffect(() => {
    if (!isStarted || count <= 0) {
      if (isStarted && count <= 0) setStatus('SYSTEM TERMINATED');
      return;
    }
    
    setStatus('SEQUENCE ACTIVE');
    
    // Play sound immediately on value change
    if (count > 0) {
      if (count <= 3) {
        playAlarm();
      } else {
        playTick();
      }
    }

    const timer = setTimeout(() => {
      setCount((prev) => {
        const next = prev - 1;
        if (next <= 0) {
          return 0;
        }
        return next;
      });
    }, 1500);

    return () => {
      clearTimeout(timer);
    };
  }, [isStarted, count]);

  return (
    <div className="fixed inset-0 bg-black text-white font-sans overflow-hidden select-none">
      {/* 1. ALARM FLASH */}
      <AnimatePresence>
        {isStarted && count <= 3 && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.4, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, repeat: Infinity }}
            className="absolute inset-0 z-[60] bg-red-600/30 pointer-events-none"
          />
        )}
      </AnimatePresence>

      {/* 2. INITIALIZATION OVERLAY */}
      <AnimatePresence>
        {!isStarted && (
          <motion.div 
            key="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[100] flex items-center justify-center bg-black/95 backdrop-blur-3xl px-6"
          >
            <div className="text-center space-y-12 max-w-lg">
              <motion.div
                animate={{ opacity: [0.4, 1, 0.4] }}
                transition={{ duration: 3, repeat: Infinity }}
                className="text-cyan-500 font-mono tracking-[0.4em] text-xs uppercase"
              >
                Protocol: Neural Infrastructure Sync Awaiting Auth
              </motion.div>
              
              <button
                onClick={() => setIsStarted(true)}
                className="group relative px-12 py-6 bg-transparent border border-cyan-500 text-cyan-400 font-mono text-2xl tracking-[0.5em] uppercase hover:bg-cyan-500 hover:text-black transition-all duration-500 cursor-pointer overflow-hidden rounded-sm"
              >
                <div className="absolute inset-0 bg-cyan-500/10 group-hover:bg-cyan-500 opacity-20" />
                <span className="relative z-10">Sync Core</span>
                
                {/* Decorative corners */}
                <div className="absolute top-0 left-0 w-3 h-3 border-t border-l border-cyan-300" />
                <div className="absolute top-0 right-0 w-3 h-3 border-t border-r border-cyan-300" />
                <div className="absolute bottom-0 left-0 w-3 h-3 border-b border-l border-cyan-300" />
                <div className="absolute bottom-0 right-0 w-3 h-3 border-b border-r border-cyan-300" />
              </button>

              <div className="grid grid-cols-3 gap-4 pt-12 opacity-20">
                {[1, 2, 3].map(i => (
                  <div key={i} className="h-1 bg-cyan-500/30 w-full overflow-hidden">
                    <motion.div 
                      animate={{ x: ['-100%', '100%'] }} 
                      transition={{ duration: 2, repeat: Infinity, delay: i * 0.5 }}
                      className="h-full bg-cyan-400 w-1/3 shadow-[0_0_10px_#00ffff]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. CENTRAL COUNTDOWN (HTML Layer) */}
      <AnimatePresence mode="wait">
        {isStarted && (
          <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
            <motion.div
              key={count}
              initial={{ scale: 0.2, opacity: 0, filter: 'blur(15px)' }}
              animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }}
              exit={{ scale: 1.8, opacity: 0, filter: 'blur(30px)' }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className={`text-[clamp(10rem,30vw,35rem)] font-bold leading-none select-none ${
                count <= 3 ? 'text-red-500 drop-shadow-[0_0_80px_rgba(239,68,68,0.7)]' : 'text-cyan-400 drop-shadow-[0_0_80px_rgba(34,211,238,0.7)]'
              }`}
              style={{ fontFamily: '"Space Grotesk", sans-serif' }}
            >
              {count}
            </motion.div>
            
            {/* Holographic Ring effect */}
            <motion.div 
              animate={{ rotate: 360 }}
              transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
              className={`absolute w-[min(80vw,80vh)] h-[min(80vw,80vh)] border-[1px] rounded-full border-dashed opacity-20 ${
                count <= 3 ? 'border-red-500' : 'border-cyan-500'
              }`}
            />
          </div>
        )}
      </AnimatePresence>

      {/* 3. HUD INTERFACE */}
      <div className="absolute inset-0 z-30 p-10 pointer-events-none flex flex-col justify-between">
        <div className="flex justify-between items-start">
          <div className="space-y-4">
            <div className={`flex items-center gap-3 transition-colors duration-500 ${count <= 3 ? 'text-red-500' : 'text-cyan-400'}`}>
              <Cpu className="w-10 h-10" />
              <div className="flex flex-col">
                <span className="text-base font-mono font-bold tracking-[0.4em] uppercase">Core Sync-0x1</span>
                <span className="text-[10px] opacity-50 font-mono">ENCRYPTION: AES-1024-V3</span>
              </div>
            </div>
            <div className="h-[2px] w-72 bg-gradient-to-r from-cyan-500/50 to-transparent" />
            <div className="flex gap-6 font-mono text-[10px] text-cyan-500/50">
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse" />
                <span>LOAD: 94.2%</span>
              </div>
              <span>TEMP: 38°C</span>
              <span>STATE: {status}</span>
            </div>
          </div>

          <div className="text-right space-y-4">
             <div className="flex items-center gap-3 justify-end text-green-400">
                <div className="flex flex-col">
                  <span className="text-base font-mono font-bold tracking-[0.4em] uppercase">Node 077</span>
                  <span className="text-[10px] opacity-50 font-mono">CONNECTION STABLE</span>
                </div>
                <Database className="w-10 h-10" />
             </div>
             <div className="h-[2px] w-72 bg-gradient-to-l from-green-500/50 to-transparent ml-auto" />
             <div className="text-[10px] text-green-500/40 font-mono">
                BITRATE: 40.2 Gbps | LATENCY: 0.1ms
             </div>
          </div>
        </div>

        <div className="flex justify-between items-end">
          <div className="hidden sm:flex gap-6">
            <div className="p-4 border border-cyan-500/20 bg-cyan-950/10 backdrop-blur-md">
              <Activity className="w-8 h-8 text-cyan-400 opacity-60 animate-pulse" />
            </div>
            <div className="p-4 border border-green-500/20 bg-green-950/10 backdrop-blur-md">
              <Zap className="w-8 h-8 text-green-400 opacity-60" />
            </div>
          </div>
          <div className="text-right sm:max-w-md">
            <div className="font-mono text-[10px] text-cyan-500/40 uppercase tracking-[0.2em] leading-relaxed">
              Neural Infrastructure monitor: Deep Level Protocol v4.0.2<br/>
              Warning: Unauthorized system bridge will trigger purge sequence.
            </div>
          </div>
        </div>
      </div>

      {/* 4. 3D BACKGROUND LAYER */}
      <div className="absolute inset-0 z-0">
        <Canvas camera={{ position: [0, 4, 18], fov: 45 }}>
          <color attach="background" args={['#000000']} />
          <ambientLight intensity={0.4} />
          <pointLight position={[10, 10, 10]} color="#00f0ff" intensity={4} />
          <pointLight position={[-15, 5, 5]} color="#00ff66" intensity={2} />
          <spotLight position={[0, 10, 0]} angle={0.5} penumbra={1} intensity={2} color="#00ffff" />
          
          <Suspense fallback={null}>
            <Stars radius={100} depth={50} count={4000} factor={4} saturation={0} fade speed={1} />
            <Sparkles count={150} scale={[20, 12, 20]} size={2} speed={0.4} color="#00ffff" />
            
            <Grid 
              position={[0, -2, 0]} 
              infiniteGrid 
              fadeDistance={60} 
              cellColor="#0044ff" 
              sectionColor="#00ffff" 
              cellSize={1} 
              sectionSize={5} 
            />

            {/* Symmetries servers */}
            <ServerRack position={[-9, 0, -6]} rotation={[0, 0.4, 0]} />
            <ServerRack position={[9, 0, -6]} rotation={[0, -0.4, 0]} />
            <ServerRack position={[-14, 0, 4]} rotation={[0, 0.8, 0]} />
            <ServerRack position={[14, 0, 4]} rotation={[0, -0.8, 0]} />

            <MovingCables />

            <OrbitControls 
              enableZoom={false} 
              enablePan={false} 
              autoRotate={isStarted} 
              autoRotateSpeed={0.4}
              maxPolarAngle={Math.PI / 1.7}
              minPolarAngle={Math.PI / 2.5}
            />
          </Suspense>

          <EffectComposer>
            <Bloom intensity={1.8} luminanceThreshold={0.1} radius={0.5} mipmapBlur />
            <Noise opacity={0.06} />
            <Vignette darkness={1.4} offset={0.2} />
          </EffectComposer>
        </Canvas>
      </div>
    </div>
  );
}
