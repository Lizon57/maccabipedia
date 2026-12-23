/** A line-art cup, decorative: the words next to it say what it means. Takes its colour from the
 * text (`currentColor`) and its size from `className`. Shared by the title shelf and the title
 * badge of a game. */
export function TrophyIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8 4h8v6a4 4 0 0 1-8 0z" />
      <path d="M8 6H4v1a4 4 0 0 0 4 4" />
      <path d="M16 6h4v1a4 4 0 0 1-4 4" />
      <path d="M12 14v4" />
      <path d="M8 20h8" />
    </svg>
  );
}
