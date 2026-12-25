import { Download, LoaderCircle, RefreshCw, TriangleAlert, X } from 'lucide-react';
import type { UpdateState } from '../types';

interface UpdateBannerProps {
  update: UpdateState;
  onDownload: () => void;
  onInstall: () => void;
  onOpenRelease: () => void;
  onDismiss: () => void;
}

export function UpdateBanner({
  update,
  onDownload,
  onInstall,
  onOpenRelease,
  onDismiss,
}: UpdateBannerProps) {
  const version = update.version || '';

  if (update.status === 'error') {
    return (
      <div className="update-banner is-error" role="status">
        <span className="update-banner-icon">
          <TriangleAlert size={17} />
        </span>
        <div className="update-banner-copy">
          <strong>Update download failed</strong>
          <span>{update.error || `Could not download Pixel ${version}.`}</span>
        </div>
        {version && update.canAutoInstall && (
          <button type="button" className="button primary small" onClick={onDownload}>
            <RefreshCw size={13} />
            Retry
          </button>
        )}
        <button
          type="button"
          className="icon-button small update-banner-dismiss"
          onClick={onDismiss}
          aria-label="Dismiss update"
          title="Dismiss"
        >
          <X size={15} />
        </button>
      </div>
    );
  }

  if (update.status === 'downloaded') {
    return (
      <div className="update-banner is-ready" role="status">
        <span className="update-banner-icon">
          <RefreshCw size={17} />
        </span>
        <div className="update-banner-copy">
          <strong>Pixel {version} is ready</strong>
          <span>Restart Pixel to finish installing the update.</span>
        </div>
        <button type="button" className="button primary small" onClick={onInstall}>
          <RefreshCw size={13} />
          Restart now
        </button>
        <button
          type="button"
          className="icon-button small update-banner-dismiss"
          onClick={onDismiss}
          aria-label="Dismiss update"
          title="Dismiss"
        >
          <X size={15} />
        </button>
      </div>
    );
  }

  if (update.status === 'downloading') {
    const percent = Math.max(0, Math.min(100, Number(update.percent) || 0));
    return (
      <div className="update-banner is-downloading" role="status">
        <span className="update-banner-icon">
          <LoaderCircle size={17} className="spin" />
        </span>
        <div className="update-banner-copy">
          <strong>Downloading Pixel {version}</strong>
          <span>{Math.round(percent)}% of the update is on its way.</span>
          <div className="update-banner-progress" aria-hidden="true">
            <i style={{ width: `${percent}%` }} />
          </div>
        </div>
        <button
          type="button"
          className="icon-button small update-banner-dismiss"
          onClick={onDismiss}
          aria-label="Dismiss update"
          title="Dismiss"
        >
          <X size={15} />
        </button>
      </div>
    );
  }

  return (
    <div className="update-banner is-available" role="status">
      <span className="update-banner-icon">
        <Download size={17} />
      </span>
      <div className="update-banner-copy">
        <strong>Pixel {version} is available</strong>
        <span>
          {update.canAutoInstall
            ? 'Download it now; Pixel will restart when you are ready.'
            : 'Download the latest build and install it over this one.'}
        </span>
      </div>
      <button
        type="button"
        className="button primary small"
        onClick={update.canAutoInstall ? onDownload : onOpenRelease}
      >
        <Download size={13} />
        {update.canAutoInstall ? 'Download update' : 'Download'}
      </button>
      <button
        type="button"
        className="icon-button small update-banner-dismiss"
        onClick={onDismiss}
        aria-label="Dismiss update"
        title="Dismiss"
      >
        <X size={15} />
      </button>
    </div>
  );
}
