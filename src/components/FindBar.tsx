import { useEffect, useRef } from 'react';
import { ChevronDown, ChevronUp, Search, X } from 'lucide-react';

interface FindBarProps {
  query: string;
  result: { activeMatchOrdinal: number; matches: number } | null;
  focusRequest: number;
  onChange: (query: string) => void;
  onNext: () => void;
  onPrev: () => void;
  onClose: () => void;
}

export function FindBar({ query, result, focusRequest, onChange, onNext, onPrev, onClose }: FindBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [focusRequest]);

  const hasQuery = query.trim().length > 0;
  const hasMatches = Boolean(result && result.matches > 0);
  const counter = !hasQuery
    ? ''
    : result
      ? result.matches > 0
        ? `${result.activeMatchOrdinal} of ${result.matches}`
        : 'No matches'
      : '…';

  return (
    <div className="find-bar" role="search" aria-label="Find in page">
      <Search size={15} className="find-icon" />
      <input
        ref={inputRef}
        className="find-input"
        value={query}
        placeholder="Find in page"
        aria-label="Find in page"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            if (event.shiftKey) onPrev();
            else onNext();
          } else if (event.key === 'Escape') {
            event.preventDefault();
            onClose();
          }
        }}
      />
      <span className={`find-count ${hasQuery && result?.matches === 0 ? 'is-empty' : ''}`}>{counter}</span>
      <div className="find-actions">
        <button
          type="button"
          className="find-button"
          onClick={onPrev}
          disabled={!hasQuery || !hasMatches}
          aria-label="Previous match"
          title="Previous match (Shift+Enter)"
        >
          <ChevronUp size={16} />
        </button>
        <button
          type="button"
          className="find-button"
          onClick={onNext}
          disabled={!hasQuery || !hasMatches}
          aria-label="Next match"
          title="Next match (Enter)"
        >
          <ChevronDown size={16} />
        </button>
        <button
          type="button"
          className="find-button"
          onClick={onClose}
          aria-label="Close find bar"
          title="Close (Esc)"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
