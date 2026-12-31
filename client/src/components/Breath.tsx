import { useState } from 'react';
import type { ReactNode } from 'react';
import { serverNow } from '../lib/live';

/**
 * Whatever is inside breathes with two rings, four seconds in and four seconds out.
 * The phase comes from the server's clock, so the stage and every phone in the hall
 * breathe together.
 */
export default function Breath({ children, words = false }: { children: ReactNode; words?: boolean }) {
  const [style] = useState(() => ({ animationDelay: `-${serverNow() % 8000}ms` }));

  return (
    <div className="grid justify-items-center gap-6">
      <div className="relative grid place-items-center">
        <span className="breathe absolute inset-[-16%] rounded-full border border-cyan/25" style={style} />
        <span className="breathe absolute inset-[-34%] rounded-full border border-cyan/15" style={style} />
        <div className="breathe relative" style={style}>
          {children}
        </div>
      </div>
      {words && (
        <p className="mt-10 grid place-items-center font-serif text-xl italic text-cyan-deep" aria-hidden="true">
          <span className="breathe-in" style={style}>Breathe in</span>
          <span className="breathe-out" style={style}>Breathe out</span>
        </p>
      )}
    </div>
  );
}
