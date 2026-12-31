import { useEffect } from 'react';
import type { ReactNode } from 'react';
import Backdrop from './Backdrop';
import Footer from './Footer';
import Navbar from './Navbar';

/** The frame around every page except the stage and the live phone. */
export default function Page({ children, className = '' }: { children: ReactNode; className?: string }) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <Backdrop />
      <Navbar />
      <main className={`mx-auto w-full max-w-5xl px-4 pb-20 pt-10 sm:px-6 sm:pt-14 ${className}`}>{children}</main>
      <Footer />
    </div>
  );
}
