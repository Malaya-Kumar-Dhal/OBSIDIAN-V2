import { useState } from 'react';
import { Shield } from 'lucide-react';

interface SafeImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SafeImage({ src, alt, className = '', fallbackLabel }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#161822] via-[#12131c] to-[#0b0c12] text-slate-500 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Shield className="w-7 h-7 opacity-40 mb-2" />
        {fallbackLabel && <span className="text-xs text-slate-400 px-3 text-center">{fallbackLabel}</span>}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
