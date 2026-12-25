import { useEffect } from 'react';
import { Clapperboard, MonitorUp, ShieldCheck, X } from 'lucide-react';
import { PixelMark, Wordmark } from './Logo';

interface OnboardingProps {
  onDone: () => void;
}

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Browse quietly',
    copy: 'Tabs, instant search, history, bookmarks and a Privacy Shield that blocks ads and trackers.',
  },
  {
    icon: Clapperboard,
    title: 'Go live from Studio',
    copy: 'A stream timer, goal bar, now playing card and alerts — all in one panel, ready for OBS.',
  },
  {
    icon: MonitorUp,
    title: 'Capture a clean Stage',
    copy: 'Pop the active page into a frameless, OBS-friendly window. F11 goes full screen.',
  },
];

export function Onboarding({ onDone }: OnboardingProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onDone();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onDone]);

  return (
    <div className="modal-layer onboarding-layer">
      <section
        className="onboarding-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Welcome to Pixel"
      >
        <button
          type="button"
          className="onboarding-close"
          onClick={onDone}
          aria-label="Skip welcome"
        >
          <X size={17} />
        </button>

        <div className="onboarding-brand">
          <PixelMark size={46} />
          <Wordmark className="onboarding-wordmark" />
          <span className="edition-pill">creator edition</span>
        </div>

        <p className="eyebrow">WELCOME TO PIXEL</p>
        <h2>
          A browser that feels like
          <br />
          part of your stream.
        </h2>
        <p className="onboarding-sub">
          Everything you need to browse, plan and go live — free, local-first and built for
          creators.
        </p>

        <div className="onboarding-features">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div key={feature.title} className="onboarding-feature">
                <span className="onboarding-feature-icon">
                  <Icon size={20} />
                </span>
                <strong>{feature.title}</strong>
                <p>{feature.copy}</p>
              </div>
            );
          })}
        </div>

        <div className="onboarding-foot">
          <span>No Pixel account. No telemetry. No paid tiers.</span>
          <button type="button" className="button primary onboarding-button" onClick={onDone}>
            Start browsing
          </button>
        </div>
      </section>
    </div>
  );
}
