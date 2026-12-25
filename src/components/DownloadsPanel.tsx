import {
  CircleCheck,
  CircleX,
  ExternalLink,
  FileDown,
  FolderOpen,
  LoaderCircle,
  Trash2,
  X,
} from 'lucide-react';
import type { DownloadRecord } from '../types';
import { formatBytes } from '../lib/format';

interface DownloadsPanelProps {
  downloads: DownloadRecord[];
  onOpen: (id: string) => void;
  onShow: (id: string) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onClose: () => void;
}

function stateLabel(download: DownloadRecord): string {
  if (download.state === 'completed') return `Completed · ${formatBytes(download.totalBytes)}`;
  if (download.state === 'cancelled') return 'Cancelled';
  if (download.state === 'interrupted') return 'Interrupted';
  if (download.totalBytes > 0) {
    return `Downloading · ${formatBytes(download.receivedBytes)} of ${formatBytes(download.totalBytes)}`;
  }
  return 'Downloading…';
}

export function DownloadsPanel({
  downloads,
  onOpen,
  onShow,
  onRemove,
  onClear,
  onClose,
}: DownloadsPanelProps) {
  const hasDownloads = downloads.length > 0;

  return (
    <div className="downloads-panel" role="dialog" aria-label="Downloads">
      <div className="downloads-head">
        <div>
          <p className="eyebrow">DOWNLOADS</p>
          <h3>Files</h3>
        </div>
        <div className="downloads-head-actions">
          {hasDownloads && (
            <button type="button" className="text-button" onClick={onClear}>
              Clear list
            </button>
          )}
          <button type="button" className="icon-button small" onClick={onClose} aria-label="Close downloads" title="Close">
            <X size={15} />
          </button>
        </div>
      </div>

      {!hasDownloads ? (
        <div className="downloads-empty">
          <span>
            <FileDown size={22} />
          </span>
          <strong>No downloads yet</strong>
          <p>Files you download from the web will land here.</p>
        </div>
      ) : (
        <div className="downloads-list">
          {downloads.map((download) => {
            const percent =
              download.totalBytes > 0
                ? Math.min(100, Math.round((download.receivedBytes / download.totalBytes) * 100))
                : 0;
            const isDone = download.state === 'completed' || download.state === 'interrupted';
            return (
              <div key={download.id} className="download-row">
                <span className={`download-icon is-${download.state}`}>
                  {download.state === 'progressing' ? (
                    <LoaderCircle size={17} className="spin" />
                  ) : download.state === 'completed' ? (
                    <CircleCheck size={17} />
                  ) : (
                    <CircleX size={17} />
                  )}
                </span>
                <div className="download-copy">
                  <strong title={download.filename}>{download.filename}</strong>
                  <span>{stateLabel(download)}</span>
                  {download.state === 'progressing' && (
                    <span className={`download-progress ${download.totalBytes > 0 ? '' : 'is-indeterminate'}`}>
                      <i style={{ width: download.totalBytes > 0 ? `${percent}%` : '38%' }} />
                    </span>
                  )}
                </div>
                <div className="download-actions">
                  {isDone && download.path && (
                    <button
                      type="button"
                      className="row-action"
                      onClick={() => onOpen(download.id)}
                      title="Open file"
                      aria-label={`Open ${download.filename}`}
                    >
                      <ExternalLink size={14} />
                    </button>
                  )}
                  {download.path && (
                    <button
                      type="button"
                      className="row-action"
                      onClick={() => onShow(download.id)}
                      title="Show in folder"
                      aria-label={`Show ${download.filename} in folder`}
                    >
                      <FolderOpen size={15} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="row-action"
                    onClick={() => onRemove(download.id)}
                    title="Remove from list"
                    aria-label={`Remove ${download.filename} from list`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
