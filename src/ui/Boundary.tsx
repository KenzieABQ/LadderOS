import { Component, Suspense, type ReactNode } from 'react';
import { Loader2, TriangleAlert } from 'lucide-react';

interface Props {
  /** What failed, in words the player knows ("Mail", "harborline.bank"). */
  label: string;
  /** Shown while the code for this part is still loading. */
  fallback?: ReactNode;
  children: ReactNode;
  /** 'dark' for app windows, 'light' for web pages. */
  tone?: 'dark' | 'light';
}

interface State {
  error: Error | null;
}

/** Keeps a crash in one window or page from taking down the rest of Windoes 12, and shows a spinner while its code loads. */
export class Boundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error(`[${this.props.label}]`, error);
  }

  render() {
    const light = this.props.tone === 'light';
    if (this.state.error) {
      return (
        <div className={`flex h-full flex-col items-center justify-center gap-3 p-6 text-center ${light ? 'bg-white text-black' : 'text-fg'}`}>
          <TriangleAlert size={30} className="text-[#ef4f5f]" />
          <div className="text-[15px] font-semibold">{this.props.label} stopped working</div>
          <div className={`max-w-[360px] text-[13px] ${light ? 'text-black/60' : 'text-muted'}`}>
            Your game is safe: progress is saved separately. Try again, or close this window and open it once more.
          </div>
          <button className="rounded-md bg-accent px-4 py-1.5 text-[13px] font-semibold text-accentfg" onClick={() => this.setState({ error: null })}>
            Try again
          </button>
        </div>
      );
    }
    return <Suspense fallback={this.props.fallback ?? <Spinner light={light} />}>{this.props.children}</Suspense>;
  }
}

export function Spinner({ light }: { light?: boolean }) {
  return (
    <div className={`flex h-full items-center justify-center ${light ? 'bg-white text-black/40' : 'text-muted'}`}>
      <Loader2 size={22} className="animate-spin" />
    </div>
  );
}
