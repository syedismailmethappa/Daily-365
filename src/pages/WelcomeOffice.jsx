import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, DoorOpen } from 'lucide-react';
import BrandLogo from '../components/common/BrandLogo';
import OfficeDoorScene3D from '../components/welcome/OfficeDoorScene3D';
import { useAuth } from '../context/AuthContext';
import { playDoorAndWalkSound } from '../utils/officeAudio';

export default function WelcomeOffice() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [isOpening, setIsOpening] = useState(false);
  const [doorHovered, setDoorHovered] = useState(false);
  const openingRef = useRef(false);

  const destination = user ? '/dashboard' : '/login';

  const handleOpenDoor = useCallback(() => {
    if (openingRef.current) return;
    openingRef.current = true;
    const reducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    playDoorAndWalkSound({ reducedMotion });
    setIsOpening(true);
  }, []);

  const handleTransitionComplete = useCallback(() => {
    navigate(destination, { replace: false });
  }, [navigate, destination]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (isOpening) return;
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      if (event.key === 'Enter' || event.key === ' ') {
        const tag = event.target instanceof HTMLElement ? event.target.tagName : '';
        if (tag === 'BUTTON' || tag === 'A') return;
        event.preventDefault();
        handleOpenDoor();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpening, handleOpenDoor]);

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#060608] text-zinc-100 [color-scheme:dark]">
      {/* Full-viewport 3D Office Entrance Door */}
      <div className="fixed inset-0 z-0">
        <OfficeDoorScene3D
          isOpening={isOpening}
          onHoverChange={setDoorHovered}
          onDoorClick={handleOpenDoor}
          onTransitionComplete={handleTransitionComplete}
        />

        {/* Subtle perimeter vignette — no backdrop-filter over WebGL */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#060608]/85 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#060608]/95 via-[#060608]/55 to-transparent"
        />

        {/* Warm doorway fade veil during entry glide into Sign In */}
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed inset-0 bg-[#060606] transition-opacity duration-500 ease-out ${
            isOpening ? 'opacity-100 delay-[1200ms]' : 'opacity-0'
          }`}
        />
      </div>

      {/* Minimal Foreground UI — center viewport completely clear for the 3D door */}
      <div className="relative z-10 flex min-h-screen w-full flex-col justify-between px-5 py-6 sm:px-8 lg:px-14 pointer-events-none">
        {/* Top bar: Brand + single direct text link */}
        <header
          className={`flex items-center justify-between gap-6 transition-opacity duration-300 ${
            isOpening ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div className="pointer-events-auto">
            <BrandLogo light name="Employee Portal" />
          </div>
          <button
            type="button"
            onClick={handleOpenDoor}
            disabled={isOpening}
            className="pointer-events-auto inline-flex items-center gap-1.5 text-sm font-medium text-zinc-300 transition-colors hover:text-orange-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 rounded-md px-2 py-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {user ? 'Go to dashboard' : 'Sign in'}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </header>

        {/* Bottom centered title & primary Open Door trigger */}
        <main
          className={`mx-auto flex w-full max-w-xl flex-col items-center pb-3 text-center transition-all duration-300 sm:pb-5 ${
            isOpening ? 'translate-y-2 opacity-0' : 'translate-y-0 opacity-100'
          }`}
        >
          <p className="text-xs font-semibold tracking-wide text-orange-400">
            Employee Portal
          </p>
          <h1
            className="mt-2 font-[var(--font-display)] text-[clamp(2rem,4vw,3.15rem)] leading-[1.08] font-bold tracking-tight text-white"
            style={{ textWrap: 'balance' }}
          >
            Welcome to Office
          </h1>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-zinc-300">
            {doorHovered
              ? 'Click the door to step inside.'
              : user
                ? 'Click the door or press Open Door to enter your workspace.'
                : 'Click the door or press Open Door to continue to sign in.'}
          </p>

          <button
            type="button"
            onClick={handleOpenDoor}
            disabled={isOpening}
            className="pointer-events-auto mt-5 inline-flex h-12 min-w-[190px] items-center justify-center gap-2.5 rounded-xl bg-orange-500 px-7 text-sm font-semibold text-zinc-950 shadow-xl shadow-orange-500/25 transition-all hover:bg-orange-400 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#060608] disabled:opacity-70 whitespace-nowrap cursor-pointer"
          >
            <DoorOpen className="h-4.5 w-4.5" aria-hidden="true" />
            <span>{isOpening ? 'Opening door...' : 'Open Door'}</span>
          </button>
        </main>
      </div>
    </div>
  );
}
