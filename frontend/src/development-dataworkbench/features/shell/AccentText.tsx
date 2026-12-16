/** A headline with its key words in blue. The words are part of the text, so it reads as one. */
export function AccentText({ text, accent, className = "text-primary" }: { text: string; accent: string; className?: string }) {
  const at = text.indexOf(accent);
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <span className={className}>{accent}</span>
      {text.slice(at + accent.length)}
    </>
  );
}
