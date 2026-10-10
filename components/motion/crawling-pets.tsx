'use client';

import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';

interface PetState {
  x: number;
  vx: number;
  facingRight: boolean;
  state: 'walking' | 'sitting' | 'jumping';
  walkTimer: number;
  pauseTimer: number;
  jumpY: number;
  jumpVy: number;
  width: number;
  height: number;
}

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

function subscribe(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

const place = (dom: HTMLElement, pet: PetState) => {
  dom.style.transform = `translate3d(${pet.x}px, ${pet.jumpY}px, 0) scaleX(${pet.facingRight ? 1 : -1})`;
};

export function CrawlingPets() {
  // An animated GIF ignores prefers-reduced-motion, so under it the pets are
  // not rendered at all, rather than left walking in place at the left edge.
  // Off on the server, so nothing renders before the preference is known.
  const enabled = useSyncExternalStore(
    subscribe,
    () => !window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const particlesRef = useRef<HTMLDivElement>(null);
  const pet0Ref = useRef<HTMLDivElement>(null);
  const pet1Ref = useRef<HTMLDivElement>(null);
  const pet2Ref = useRef<HTMLDivElement>(null);

  // A layout effect, so each pet is placed before the first paint instead of
  // showing for a frame at the left edge.
  useLayoutEffect(() => {
    if (!enabled) return;

    const screenWidth = window.innerWidth;

    const pets: PetState[] = [
      // Pet 0: Mochi (Chocolate-chip Corgi)
      {
        x: Math.max(20, screenWidth * 0.15),
        vx: 1.15,
        facingRight: true,
        state: 'walking',
        walkTimer: 220,
        pauseTimer: 0,
        jumpY: 0,
        jumpVy: 0,
        width: 46,
        height: 34,
      },
      // Pet 1: Boba (Oreo Corgi)
      {
        x: Math.max(60, screenWidth * 0.48),
        vx: -1.05,
        facingRight: false,
        state: 'walking',
        walkTimer: 180,
        pauseTimer: 0,
        jumpY: 0,
        jumpVy: 0,
        width: 46,
        height: 34,
      },
      // Pet 2: Luna (Midnight Cat)
      {
        x: Math.max(100, screenWidth * 0.72),
        vx: 0.85,
        facingRight: true,
        state: 'walking',
        walkTimer: 150,
        pauseTimer: 0,
        jumpY: 0,
        jumpVy: 0,
        width: 42,
        height: 34,
      },
    ];

    const petDoms = [pet0Ref.current, pet1Ref.current, pet2Ref.current];
    pets.forEach((pet, idx) => {
      const dom = petDoms[idx];
      if (dom) place(dom, pet);
    });

    let animationFrameId: number;
    let lastTime = performance.now();

    const mouse = { x: -9999, y: -9999, active: false };

    const handleMouseMove = (e: MouseEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      const container = containerRef.current;
      if (container) {
        const rect = container.getBoundingClientRect();
        // Active when cursor is near the bottom bar / chat icon area
        mouse.active = e.clientY >= rect.top - 80 && e.clientY <= rect.bottom + 40;
      }
    };

    const handleMouseLeave = () => {
      mouse.active = false;
      mouse.x = -9999;
      mouse.y = -9999;
    };

    const spawnHeartParticle = (x: number, y: number) => {
      const parent = particlesRef.current;
      if (!parent) return;

      const icons = ['❤️', '✨', '🐾', '💖'];
      for (let i = 0; i < 3; i++) {
        const span = document.createElement('span');
        span.textContent = icons[Math.floor(Math.random() * icons.length)]!;
        span.className =
          'absolute text-sm pointer-events-none transition-all duration-700 ease-out select-none';
        const startX = x + (Math.random() - 0.5) * 24;
        const startY = y + (Math.random() - 0.5) * 10;
        const deltaX = (Math.random() - 0.5) * 40;
        const deltaY = -32 - Math.random() * 32;

        span.style.transform = `translate3d(${startX}px, ${startY}px, 0) scale(0.6)`;
        span.style.opacity = '1';
        parent.appendChild(span);

        requestAnimationFrame(() => {
          span.style.transform = `translate3d(${startX + deltaX}px, ${startY + deltaY}px, 0) scale(1.1)`;
          span.style.opacity = '0';
        });

        setTimeout(() => {
          if (span.parentNode === parent) {
            parent.removeChild(span);
          }
        }, 750);
      }
    };

    const handleClick = (e: MouseEvent) => {
      const clickX = e.clientX;
      const clickY = e.clientY;

      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();

      pets.forEach((pet) => {
        const petScreenY = rect.bottom - pet.height / 2 + pet.jumpY;
        const petCenterX = pet.x + pet.width / 2;
        const dist = Math.hypot(clickX - petCenterX, clickY - petScreenY);

        if (
          dist < 100 ||
          (Math.abs(clickX - petCenterX) < 60 && Math.abs(clickY - petScreenY) < 60)
        ) {
          pet.jumpVy = -7.5;
          pet.state = 'jumping';
          pet.pauseTimer = 0;

          // Relative Y inside the container (container height ~56px, pet bottom is 0)
          const petInternalY = 22 + pet.jumpY;
          spawnHeartParticle(petCenterX, petInternalY - 14);
        }
      });
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mousedown', handleClick);
    document.addEventListener('mouseleave', handleMouseLeave);

    const update = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      const currentWidth = window.innerWidth;
      const minX = 6;
      const maxX = currentWidth - 52;

      pets.forEach((pet, idx) => {
        const dom = petDoms[idx];
        if (!dom) return;

        // Jump physics
        if (pet.jumpY < 0 || pet.jumpVy !== 0) {
          pet.jumpY += pet.jumpVy;
          pet.jumpVy += 0.42;
          if (pet.jumpY >= 0) {
            pet.jumpY = 0;
            pet.jumpVy = 0;
            pet.state = 'walking';
          }
        }

        // Mouse curiosity near the bottom
        if (mouse.active) {
          const petCenterX = pet.x + pet.width / 2;
          const distToMouse = Math.abs(mouse.x - petCenterX);

          if (distToMouse < 220 && distToMouse > 35) {
            const dir = mouse.x > petCenterX ? 1 : -1;
            pet.vx = dir * (idx === 2 ? 1.3 : 1.6);
            pet.facingRight = dir > 0;
            pet.state = 'walking';
            pet.pauseTimer = 0;
          } else if (distToMouse <= 35) {
            pet.state = 'sitting';
            pet.facingRight = mouse.x >= petCenterX;
          }
        } else {
          // Autonomous stroll level with chat icon
          if (pet.state === 'walking') {
            pet.walkTimer -= dt * 60;
            if (pet.walkTimer <= 0) {
              pet.state = 'sitting';
              pet.pauseTimer = 30 + Math.random() * 90;
            }
          } else if (pet.state === 'sitting' && pet.jumpY === 0) {
            pet.pauseTimer -= dt * 60;
            if (pet.pauseTimer <= 0) {
              pet.state = 'walking';
              pet.walkTimer = 120 + Math.random() * 200;
              if (Math.random() < 0.4) {
                pet.vx = -pet.vx;
                pet.facingRight = pet.vx > 0;
              }
            }
          }
        }

        // Move horizontally
        if (pet.state !== 'sitting' || pet.jumpY !== 0) {
          pet.x += pet.vx * (60 * dt);
          if (Math.abs(pet.vx) > 0.1) {
            pet.facingRight = pet.vx > 0;
          }
        }

        // Screen boundary rebound
        if (pet.x < minX) {
          pet.x = minX;
          pet.vx = Math.abs(pet.vx);
          pet.facingRight = true;
        } else if (pet.x > maxX) {
          pet.x = maxX;
          pet.vx = -Math.abs(pet.vx);
          pet.facingRight = false;
        }

        // Direct DOM update with GPU acceleration
        place(dom, pet);
      });

      animationFrameId = requestAnimationFrame(update);
    };

    animationFrameId = requestAnimationFrame(update);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleClick);
      document.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="crawling-pets pointer-events-none fixed inset-x-0 z-45 overflow-visible transition-opacity duration-300 select-none"
      style={{
        bottom: 'max(var(--fab-gap, 1.5rem), calc(env(safe-area-inset-bottom) + 1.25rem))',
        height: 'var(--fab-size, 3.5rem)',
      }}
    >
      {/* Particle anchor */}
      <div ref={particlesRef} className="pointer-events-none absolute inset-0 overflow-visible" />

      {/* Pet 0: Mochi (Chocolate-chip Corgi) */}
      <div
        ref={pet0Ref}
        className="pointer-events-none absolute bottom-0 flex flex-col items-center will-change-transform"
        style={{ width: '46px', height: '34px' }}
      >
        <div className="absolute bottom-0 h-1 w-8 rounded-full bg-black/15 dark:bg-black/40" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/pets/corgi-chocolatechip.gif"
          alt="Mochi"
          width={46}
          height={34}
          className="pointer-events-none block h-full w-full object-contain"
        />
      </div>

      {/* Pet 1: Boba (Oreo Corgi) */}
      <div
        ref={pet1Ref}
        className="pointer-events-none absolute bottom-0 flex flex-col items-center will-change-transform"
        style={{ width: '46px', height: '34px' }}
      >
        <div className="absolute bottom-0 h-1 w-8 rounded-full bg-black/15 dark:bg-black/40" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/pets/corgi-oreo.gif"
          alt="Boba"
          width={46}
          height={34}
          className="pointer-events-none block h-full w-full object-contain"
        />
      </div>

      {/* Pet 2: Luna (Midnight Cat) */}
      <div
        ref={pet2Ref}
        className="pointer-events-none absolute bottom-0 flex flex-col items-center will-change-transform"
        style={{ width: '42px', height: '34px' }}
      >
        <div className="absolute bottom-0 h-1 w-7 rounded-full bg-black/15 dark:bg-black/40" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/pets/cat-midnight.gif"
          alt="Luna"
          width={42}
          height={34}
          className="pointer-events-none block h-full w-full object-contain"
        />
      </div>
    </div>
  );
}
