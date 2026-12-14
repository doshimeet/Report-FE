// Whether a widget's text fits its card (owner request 2026-12-13): text that runs past the content
// box would scroll on the canvas and be cut off in the PDF and the files, so typing stops at the
// edge and a widget that overflows after a resize says so.

/** The widget's content box (the scroll region in WidgetShell), or null outside a widget. */
export function widgetContentBox(from: Element): HTMLElement | null {
  return from.closest<HTMLElement>("[data-widget-content]");
}

/** One pixel of slack for rounding. */
export function overflows(box: HTMLElement | null): boolean {
  return box !== null && box.scrollHeight > box.clientHeight + 1;
}
