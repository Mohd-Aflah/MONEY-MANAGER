import { Component, type ReactNode } from "react";

/** Keeps a crash on one page from blanking the whole app. Data is safe: it is only written on save. */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    console.error(e);
  }
  componentDidUpdate(prev: { resetKey?: string }) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="flex flex-col items-center justify-center gap-3 py-24 px-6 text-center">
        <p className="text-lg font-semibold text-[var(--c-text)]">Something went wrong on this page</p>
        <p className="text-sm text-[var(--c-muted)] max-w-sm">Your data is still saved on this device. Reload to try again.</p>
        <button onClick={() => window.location.reload()} className="h-11 px-5 rounded-xl bg-[var(--c-accent)] text-white text-sm font-semibold">Reload</button>
      </div>
    );
  }
}
