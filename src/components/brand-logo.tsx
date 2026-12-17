import { cn } from "@/lib/utils";

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
}

export function BrandLogo({ compact = false, className }: BrandLogoProps) {
  return (
    <div className={cn("flex items-center gap-2.5 min-w-0", className)}>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm ring-1 ring-slate-900/10 dark:bg-blue-600 dark:ring-blue-400/25">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M4.5 16.5A8.5 8.5 0 1 1 19.5 16.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeOpacity="0.45"
          />
          <path
            d="M5.5 13.2H9L10.9 8.4L13.4 15.6L15.1 11.8H18.5"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="truncate text-[14px] font-semibold tracking-tight text-slate-900 dark:text-white">
            AutoPulse
          </div>
          <div className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Reputation Engine
          </div>
        </div>
      )}
    </div>
  );
}
