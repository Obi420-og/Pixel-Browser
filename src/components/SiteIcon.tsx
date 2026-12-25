import { useEffect, useState } from 'react';
import { Globe } from 'lucide-react';
import { PixelMark } from './Logo';

interface SiteIconProps {
  favicon?: string;
  size?: number;
  newTab?: boolean;
  error?: boolean;
}

export function SiteIcon({ favicon, size = 16, newTab = false, error = false }: SiteIconProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [favicon]);

  if (newTab) return <PixelMark size={size} />;
  if (error) return <Globe size={size} style={{ opacity: 0.65 }} />;
  if (favicon && !failed) {
    return (
      <img
        className="site-icon"
        src={favicon}
        width={size}
        height={size}
        alt=""
        draggable={false}
        onError={() => setFailed(true)}
      />
    );
  }
  return <Globe size={size} style={{ opacity: 0.65 }} />;
}
