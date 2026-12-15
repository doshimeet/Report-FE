import type { AlignmentGuide } from "@/atlas/domain/layout";

export function AlignmentGuides({ guides }: { guides: AlignmentGuide[] }) {
  return guides.map(({ axis, at, start, end }) => (
    <div key={axis} data-alignment-guide={axis} aria-hidden="true"
      className="pointer-events-none absolute z-50 bg-fuchsia-600"
      style={axis === "x" ? { left: at, top: start, width: 1.5, height: end - start }
        : { left: start, top: at, width: end - start, height: 1.5 }} />
  ));
}
