import { Component, type ReactNode } from "react";

interface State {
  error: Error | null;
}

// Catches render-time crashes so a bug shows a friendly screen (and reaches
// Sentry, if its loader script is on the page) instead of a white page.
export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    window.Sentry?.captureException?.(error);
    console.error("Uncaught error:", error);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="h-screen grid place-items-center bg-bg p-6">
          <div className="max-w-sm text-center">
            <div className="font-cinzel text-maroon text-xl mb-2">Something went wrong</div>
            <p className="text-inksoft text-sm mb-4">
              The table hit an unexpected error. Reloading usually fixes it.
            </p>
            <button
              onClick={() => location.reload()}
              className="px-4 py-2 rounded-lg bg-maroon text-[#f7e9d5] font-cinzel text-sm hover:bg-maroondk"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
