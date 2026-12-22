// The name of an AI model as a reader knows it (owner request 2026-12-22). Pure TypeScript (R-28).

/**
 * "us.anthropic.claude-sonnet-4-5-20250929-v1:0" is "Claude 4.5", and "claude-3-7-sonnet-20250219" is
 * "Claude 3.7". Any other model keeps its own name, without the path before it.
 */
export function shortModelName(id: string): string {
  const claude = /claude(.*)$/i.exec(id);
  if (!claude) return id.split("/").pop() || id;
  // A version is one or two digits. The date of a release has eight, and "-v1:0" is the edition of the host.
  const version = /(?:^|[-_ ])(\d{1,2})(?:[-._](\d{1,2}))?(?![\d])/.exec(claude[1].replace(/[-_]v\d+(?::\d+)?$/i, ""));
  if (!version) return "Claude";
  return `Claude ${version[1]}${version[2] ? `.${version[2]}` : ""}`;
}
