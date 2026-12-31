import { useState } from 'react';

interface TnhLogoProps {
  showWordmark?: boolean;
  className?: string;
  size?: number;
}

export function TnhLogo({
  showWordmark = false,
  className = '',
  size = 38,
}: TnhLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <div
        style={{ width: size, height: size }}
        className="shrink-0 overflow-hidden rounded-sm flex items-center justify-center bg-white"
      >
        {!imgFailed ? (
          <img
            src="/assets/aistudio/tnh_logo_7e3abcdf.png"
            alt="Tirur Nursing Home Logo"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain scale-[1.12] origin-center"
          />
        ) : (
          <svg
            width={size}
            height={size}
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-label="Tirur Nursing Home Logo"
          >
            <path
              d="M27 14H41V27H54V38H41C33.268 38 27 31.732 27 24V14Z"
              fill="#0F6B74"
            />
            <path
              d="M10 26H23C30.732 26 37 32.268 37 40V50H23V37H10V26Z"
              fill="#0F6B74"
            />
          </svg>
        )}
      </div>

      {showWordmark && (
        <div className="leading-none">
          <div className="font-display text-2xl font-bold tracking-tight text-slate-800">
            TNH
          </div>
          <div className="mt-0.5 text-[9px] font-semibold tracking-wider text-slate-600">
            TIRUR NURSING HOME
          </div>
        </div>
      )}
    </div>
  );
}
