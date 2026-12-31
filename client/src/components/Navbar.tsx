import { Link, NavLink } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Emblem } from './Emblem';

const link = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 items-center rounded-full px-2 text-[0.9375rem] font-medium transition-colors min-[360px]:px-3 sm:px-4 ${
    isActive ? 'bg-cyan-pale/70 text-cyan-deep' : 'text-soft hover:text-ink'
  }`;

export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-5">
      <nav className="mx-auto flex h-16 max-w-5xl items-center justify-between rounded-full border border-line bg-white/95 pl-2 pr-1.5 shadow-card sm:gap-3 sm:pl-3 sm:pr-2.5">
        <Link to="/" className="flex min-w-11 items-center gap-2.5 rounded-full sm:pr-3" aria-label="Sahajometer, home">
          <Emblem className="w-11 shrink-0 border-0 shadow-none" />
          <span className={`truncate font-serif text-xl font-semibold tracking-tight ${isAuthenticated ? 'max-sm:hidden' : ''}`}>
            Sahajometer
          </span>
        </Link>

        {isAuthenticated ? (
          <div className="flex items-center sm:gap-1">
            <NavLink to="/dashboard" className={link}>
              Events
            </NavLink>
            {user?.role === 'ADMIN' && (
              <>
                <NavLink to="/admin/hosts" className={link}>
                  Hosts
                </NavLink>
                <NavLink to="/admin/logs" className={link}>
                  Activity
                </NavLink>
              </>
            )}
            <button
              type="button"
              onClick={logout}
              className="btn btn-quiet btn-icon !min-h-11 !w-11 sm:ml-1"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut />
            </button>
          </div>
        ) : (
          <NavLink to="/" className={link}>
            Join a hall
          </NavLink>
        )}
      </nav>
    </header>
  );
}
