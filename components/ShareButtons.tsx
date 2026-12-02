import { shareLinks, type ShareNetwork } from "@/lib/share";

// Simple brand glyphs drawn inline, so no icon library or third-party script is loaded.
const ICONS: Record<ShareNetwork, string> = {
  whatsapp:
    "M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.5-.3Z",
  linkedin:
    "M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.75h4v11.5H3V9.75Zm6.5 0h3.8v1.6h.06c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.77 2.65 4.77 6.1v5.85h-4v-5.2c0-1.24-.02-2.83-1.73-2.83-1.73 0-2 1.35-2 2.74v5.29h-4V9.75Z",
  x: "M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.2-8.3L2 3h6.4l4.4 5.8L17.8 3Zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5Z",
};

/** WhatsApp, LinkedIn and X buttons that open each network's own share screen in a new tab. */
export default function ShareButtons({ path, text, className = "", compact = false }: { path: string; text: string; className?: string; compact?: boolean }) {
  return (
    <div className={`share${compact ? " share-compact" : ""} ${className}`.trim()}>
      {!compact && <span className="share-label">Share</span>}
      {shareLinks(path, text).map((l) => (
        <a
          key={l.network}
          className={`share-btn share-${l.network}`}
          href={l.href}
          target="_blank"
          rel="noopener noreferrer nofollow"
          aria-label={`Share on ${l.label}`}
          title={`Share on ${l.label}`}
        >
          <svg viewBox="0 0 24 24" width={compact ? 15 : 18} height={compact ? 15 : 18} aria-hidden="true" focusable="false">
            <path fill="currentColor" d={ICONS[l.network]} />
          </svg>
          {!compact && <span>{l.label}</span>}
        </a>
      ))}
    </div>
  );
}
