type SocialIconProps = {
  className?: string;
};

export function FacebookIcon({ className }: SocialIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M13.64 21v-8.18h2.76l.41-3.2h-3.17V7.58c0-.93.26-1.56 1.59-1.56h1.7V3.16c-.3-.04-1.3-.16-2.46-.16-2.44 0-4.1 1.49-4.1 4.22V9.62H7.6v3.2h2.77V21h3.27Z" />
    </svg>
  );
}

export function InstagramIcon({ className }: SocialIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <rect x="3.25" y="3.25" width="17.5" height="17.5" rx="5" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="4.1" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="17.55" cy="6.55" r="1.15" fill="currentColor" />
    </svg>
  );
}

export function TikTokIcon({ className }: SocialIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M15.16 3c.37 2.16 1.78 3.51 3.9 3.68v3.13a8.3 8.3 0 0 1-3.87-1.04v5.73a5.72 5.72 0 1 1-5.72-5.72c.3 0 .6.03.88.08v3.16a2.67 2.67 0 1 0 1.83 2.53V3h2.98Z" />
    </svg>
  );
}

export function YouTubeIcon({ className }: SocialIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M21.1 7.2a2.75 2.75 0 0 0-1.94-1.94C17.45 4.8 12 4.8 12 4.8s-5.45 0-7.16.46A2.75 2.75 0 0 0 2.9 7.2 28.7 28.7 0 0 0 2.45 12c0 1.62.15 3.23.45 4.8a2.75 2.75 0 0 0 1.94 1.94c1.7.46 7.16.46 7.16.46s5.45 0 7.16-.46a2.75 2.75 0 0 0 1.94-1.94c.3-1.57.45-3.18.45-4.8s-.15-3.23-.45-4.8ZM10.1 15.1V8.9l5.35 3.1-5.35 3.1Z" />
    </svg>
  );
}
