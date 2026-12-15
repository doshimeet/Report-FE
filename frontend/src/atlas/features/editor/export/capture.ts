// Pictures of the widgets for the Word and PowerPoint files, taken from the off-screen print copy
// (PrintReport marks each widget with `data-print-widget`), so they show exactly what the PDF shows.
// Also the theme's colours, read from the page, so the files follow the chosen colour theme.

export interface WidgetImage {
  dataUrl: string;
  /** The widget's size on the page, in CSS pixels. */
  width: number;
  height: number;
}

/** Captures widgets at twice their size. A required chart must render. Other widgets can fall back to text. */
export async function captureWidgets(ids: string[], requiredCharts: ReadonlySet<string>): Promise<Map<string, WidgetImage>> {
  const { toPng } = await import("html-to-image");
  const images = new Map<string, WidgetImage>();
  // The page's fonts, read once and reused for every widget (reading them per widget is slow).
  const fontEmbedCSS = await webFontCSS();
  for (const id of ids) {
    const node = document.querySelector<HTMLElement>(`[data-print-widget="${CSS.escape(id)}"]`);
    if (!node) {
      if (requiredCharts.has(id)) throw new Error("The chart is missing from the export layout.");
      continue;
    }
    try {
      if (requiredCharts.has(id)) await waitForChart(node);
      const width = node.offsetWidth;
      const height = node.offsetHeight;
      const dataUrl = await toPng(node, {
        pixelRatio: 2,
        fontEmbedCSS,
        backgroundColor: "#ffffff",
        width,
        height,
        filter: (element) => !(element instanceof Element && element.hasAttribute("data-print-hide")),
        // The copy is placed absolutely on its page; the picture starts at its own corner.
        style: { position: "static", inset: "auto", left: "0", top: "0", margin: "0" },
      });
      images.set(id, { dataUrl, width, height });
    } catch (error) {
      if (requiredCharts.has(id)) throw error;
      // Left out: see above.
    }
  }
  return images;
}

function waitForChart(node: HTMLElement) {
  return new Promise<void>((resolve, reject) => {
    function complete(error?: Error) {
      observer.disconnect();
      clearTimeout(timeout);
      if (error) reject(error);
      else resolve();
    }
    function check() {
      if (node.querySelector("[data-export-failed]")) {
        complete(new Error("The map could not be drawn for export."));
      } else if (!node.querySelector("[data-export-pending]") &&
          [...node.querySelectorAll("[data-chart]")].every((chart) => chart.querySelector("svg.recharts-surface"))) {
        complete();
      }
    }
    const observer = new MutationObserver(check);
    const timeout = setTimeout(() => complete(new Error("The chart did not finish drawing for export.")), 8000);
    observer.observe(node, { childList: true, subtree: true, attributes: true });
    check();
  });
}

// The web fonts as CSS with the font files inlined, so the pictures use the app's fonts. The fonts
// come from a Google Fonts stylesheet, which the page may use but not read, so it is fetched again
// (Google Fonts allows that) with only its Latin faces, which are the ones the report uses. Done
// once per page load. On any failure the pictures use the browser's fallback font.
let fontCSS: Promise<string | undefined> | null = null;

function webFontCSS(): Promise<string | undefined> {
  fontCSS ??= (async () => {
    try {
      const links = [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href*="fonts.googleapis.com"]')];
      const sheets = await Promise.all(links.map((link) => fetch(link.href).then((r) => r.text())));
      const faces = sheets.flatMap((css) =>
        [...css.matchAll(/\/\*\s*latin\s*\*\/\s*(@font-face\s*\{[^}]*\})/g)].map((match) => match[1] ?? "")
      );
      const inlined = await Promise.all(
        faces.map(async (face) => {
          const url = face.match(/url\(([^)]+)\)/)?.[1];
          if (!url) return face;
          const blob = await fetch(url).then((r) => r.blob());
          const data = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(blob);
          });
          return face.replace(url, data);
        })
      );
      return inlined.join("\n") || undefined;
    } catch {
      return undefined;
    }
  })();
  return fontCSS;
}

/** An image file drawn onto a canvas as PNG (the logo is SVG, which Word and PowerPoint read
 *  unevenly). */
export async function rasterize(src: string, size: number): Promise<string | null> {
  try {
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    canvas.getContext("2d")?.drawImage(image, 0, 0, size, size);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

export interface BrandColors {
  /** Six hex digits without "#", as Word and PowerPoint take them. */
  navy: string;
  splash: string;
  heading: string;
  muted: string;
  line: string;
}

const FALLBACK: BrandColors = {
  navy: "002244",
  splash: "03D7F2",
  heading: "002244",
  muted: "4B5E71",
  line: "D0D9E2",
};

// A token's value resolved by the browser (it may be a var() chain or a colour function), as hex.
function tokenHex(token: string, fallback: string): string {
  const probe = document.createElement("span");
  probe.style.color = `var(${token})`;
  probe.style.display = "none";
  document.body.append(probe);
  const rgb = getComputedStyle(probe).color;
  probe.remove();
  const match = rgb.match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/);
  if (!match) return fallback;
  return match
    .slice(1, 4)
    .map((part) => Number(part).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

export function readBrandColors(): BrandColors {
  return {
    navy: tokenHex("--navy", FALLBACK.navy),
    splash: tokenHex("--splash", FALLBACK.splash),
    heading: tokenHex("--brand-ink", FALLBACK.heading),
    muted: tokenHex("--ink-muted", FALLBACK.muted),
    line: tokenHex("--border", FALLBACK.line),
  };
}

export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // Give the browser time to start the download before the address is released.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
