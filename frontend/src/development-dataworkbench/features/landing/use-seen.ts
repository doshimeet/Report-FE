import { useEffect, useState, type RefObject } from "react";

/** Whether at least half of the element is in view, so that a picture plays only while it is seen. */
export function useSeen(ref: RefObject<Element | null>, enabled: boolean) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!enabled || !node) return;
    const observer = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { threshold: 0.5 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, enabled]);
  return seen;
}
