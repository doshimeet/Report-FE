import { useEffect, useRef, useState } from "react";

import type { CanvasBox, DocumentLayout } from "@/atlas/services/report-document";
import type { ApiReport, ApiWidget } from "@/atlas/services/types";
import { StaticChartsContext } from "@/components/ui/charts/static-charts";

import { canvasItems, type CanvasItem } from "./canvas-geometry";
import { appearanceStyle, usesSeparateText } from "./layout";
import { WidgetContent } from "./WidgetContent";
import styles from "./document-pages.module.css";
import studio from "./studio.module.css";

function pageElements(layout: DocumentLayout) {
  const pages = new Map<string, { frame: CanvasItem; content: CanvasItem[] }>();
  for (const item of canvasItems(layout)) {
    if (item.type === "page") pages.set(item.id, { frame: item, content: [] });
    if (item.type === "widget" || item.type === "section") pages.get(item.page.id)?.content.push(item);
  }
  return [...pages.values()];
}

function positioned(box: CanvasBox, page: CanvasBox) {
  return { left: box.x - page.x, top: box.y - page.y, width: box.width, height: box.height };
}

export function DocumentPages({ layout, widgets, claims, initialPage, inEditor = false }: {
  layout: DocumentLayout; widgets: Map<string, ApiWidget>; claims: ApiReport["claims"]; initialPage?: string; inEditor?: boolean;
}) {
  const reader = useRef<HTMLElement>(null);
  const stack = useRef<HTMLDivElement>(null);
  const start = useRef<HTMLElement>(null);
  const shownPage = useRef<string>(undefined);
  const [width, setWidth] = useState(0);
  const pages = pageElements(layout);

  useEffect(() => {
    const area = stack.current;
    if (!area) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(area);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const panel = reader.current;
    const firstPage = start.current;
    if (!inEditor || !width || !panel || !firstPage || shownPage.current === initialPage) return;
    shownPage.current = initialPage;
    const distance = firstPage.getBoundingClientRect().top - panel.getBoundingClientRect().top;
    panel.scrollTop += distance - 16;
  }, [inEditor, initialPage, width]);

  return <section ref={reader} className={styles.documentPages} data-in-editor={inEditor || undefined}
    aria-label={`${layout.title}, document pages`} tabIndex={inEditor ? 0 : undefined}>
    <div ref={stack} className={styles.pageStack}>
      <StaticChartsContext.Provider value={true}>
        {pages.map(({ frame, content }, index) => {
          const { width: pageWidth, height } = frame.box;
          const scale = width > 0 ? Math.min(1, width / pageWidth) : 1;
          return <article key={frame.id} ref={initialPage === frame.id ? start : undefined}
            aria-label={`Page ${index + 1}: ${frame.title}`} className={styles.page}
            style={{ width: pageWidth, height, zoom: scale }}>
            {content.map(({ id, type, box, appearance }) => {
              const style = {
                ...positioned(box, frame.box), ...appearanceStyle(appearance),
              };
              if (type === "section") return appearance?.fill || style.border && style.border !== "none" ?
                <div key={id} className={styles.section} style={style} aria-hidden /> : null;
              const widget = widgets.get(id);
              if (!widget?.content || widget.state === "hidden" || widget.state === "failed" || widget.state === "generating") return null;
              const title = !usesSeparateText(widget) && appearance?.show_title === true;
              return <div key={id} className={styles.widget} style={style}>
                <div className={`${studio.openWidgetBody} ${styles.widgetBody}`} style={{ padding: appearance?.padding ?? undefined }}>
                  {title && <h3>{widget.title}</h3>}
                  <WidgetContent widget={widget} claims={claims} surface="document" />
                </div>
              </div>;
            })}
          </article>;
        })}
      </StaticChartsContext.Provider>
    </div>
  </section>;
}
