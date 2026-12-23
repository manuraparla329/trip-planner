import { useState } from 'react';
import { Compass } from 'lucide-react';

interface DestinationImageProps {
  src: string;
  alt: string;
  title: string;
  className?: string;
}

export function DestinationImage({ src, alt, title, className = '' }: DestinationImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-200 via-slate-100 to-blue-50 text-slate-600 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Compass className="h-8 w-8 text-blue-700/70 mb-2" strokeWidth={1.5} />
        <span className="font-display text-lg font-medium text-slate-700">{title}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
