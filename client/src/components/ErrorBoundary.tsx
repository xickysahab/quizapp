import { Component } from 'react';
import type { ReactNode } from 'react';
import { Emblem } from './Emblem';

/** A crash shows a way back, never a blank screen in front of the hall. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error('The screen crashed:', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="grid min-h-screen place-content-center justify-items-center gap-6 p-6 text-center">
        <Emblem className="w-28" />
        <h1 className="text-3xl">This screen needs a fresh start</h1>
        <p className="text-soft">Your answers are safe. Reload to carry on from where you were.</p>
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
          Reload
        </button>
      </div>
    );
  }
}
