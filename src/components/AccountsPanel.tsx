import {
  ExternalLink,
  LoaderCircle,
  LogIn,
  LogOut,
  ShieldCheck,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { STREAM_ACCOUNTS } from '../lib/accounts';

interface AccountsPanelProps {
  onOpenUrl: (url: string) => void;
  onClearSiteData: () => Promise<void>;
}

function AccountIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="account-icon" aria-hidden="true">
      <Icon size={19} />
    </span>
  );
}

export function AccountsPanel({ onOpenUrl, onClearSiteData }: AccountsPanelProps) {
  const [clearing, setClearing] = useState(false);

  const clearSites = async () => {
    if (clearing) return;
    setClearing(true);
    try {
      await onClearSiteData();
    } finally {
      setClearing(false);
    }
  };

  return (
    <>
      <section className="accounts-intro">
        <span className="accounts-intro-icon">
          <UserRound size={21} />
        </span>
        <div>
          <h3>Sign in once, stay signed in</h3>
          <p>
            Pixel opens each service&apos;s own sign-in page. You stay signed in the next time you
            open Pixel until you sign out or clear site data. Your passwords go to the service,
            not to Pixel.
          </p>
        </div>
      </section>

      <section className="settings-group">
        <div className="settings-group-head">
          <h3>Streaming and creator accounts</h3>
          <p>Choose a service, sign in on its page, then use its dashboard or chat from Pixel.</p>
        </div>
        <div className="accounts-grid">
          {STREAM_ACCOUNTS.map((account) => (
            <article
              key={account.id}
              className="account-card"
              style={{ '--account-color': account.color } as CSSProperties}
            >
              <div className="account-card-head">
                <AccountIcon icon={account.icon} />
                <div>
                  <h4>{account.name}</h4>
                  <p>{account.blurb}</p>
                </div>
              </div>
              <div className="account-actions">
                <button
                  type="button"
                  className="button account-signin"
                  onClick={() => onOpenUrl(account.loginUrl)}
                >
                  <LogIn size={13} />
                  Sign in
                </button>
                {account.dashboardUrl && (
                  <button
                    type="button"
                    className="text-button account-open"
                    onClick={() => onOpenUrl(account.dashboardUrl!)}
                  >
                    {account.dashboardLabel || 'Open'}
                    <ExternalLink size={12} />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="settings-group settings-toggle-row">
        <div>
          <h3>Sign out of all sites</h3>
          <p>
            Clears cookies, site storage and cache for every website. History, bookmarks, settings
            and Studio stay untouched. Open tabs remain open; reload them to finish signing out.
          </p>
        </div>
        <button
          type="button"
          className="button danger-ghost"
          onClick={() => void clearSites()}
          disabled={clearing}
        >
          {clearing ? <LoaderCircle size={15} className="spin" /> : <LogOut size={15} />}
          Sign out
        </button>
      </section>

      <div className="settings-note">
        <ShieldCheck size={15} />
        <p>
          Sign-in sessions are stored locally in this Pixel profile. They are not synced to a
          Pixel account and never leave this computer except to the services you sign in to.
        </p>
      </div>
    </>
  );
}
