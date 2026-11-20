// Message catalogue (R-23): every UI string comes from here.
// The i18n library is an open question (RULES.md), so this is a plain typed object for now.

import type { LayoutMode } from "@/atlas/domain/layout";
import type { PageLayoutId } from "@/atlas/domain/page-layout";
import type { PageTemplateId } from "@/atlas/domain/page-template";
import type { WidgetKind, WidgetSize } from "@/atlas/domain/widget";

export const messages = {
  app: {
    name: "Atlas Studio",
  },
  // Shell strings (owner review: the disclaimer is design.md section 8 with the product name
  // substituted).
  shell: {
    logoAlt: "World Bank Group logo",
    skipToMain: "Skip to main content",
    menu: "Menu",
    closeMenu: "Close the menu",
    mainNavLabel: "Main",
    expandSidebar: "Expand the sidebar",
    collapseSidebar: "Collapse the sidebar",
    navHome: "Home",
    navEditor: "Report editor",
    disclaimer:
      "Atlas Studio is an independent demo built on World Bank open data. It is not a World Bank product, and the World Bank has not reviewed or endorsed it.",
  },
  landing: {
    pageTitle: "Atlas Studio: reports that explain the world",
    skipToMain: "Skip to main content",
    navLabel: "Primary",
    navCanvas: "Canvas",
    heroEyebrow: "Atlas Studio",
    heroTitle: "Reports that explain the world",
    heroBody:
      "Build evidence-backed reports on an infinite canvas. Every number shows whether it has been checked against its source.",
    ctaNew: "New report",
    ctaExplore: "Explore the widgets",
    hero: {
      // Decorative window chrome (aria-hidden), except the sample-data label (R-37).
      chromeUrl: "atlas.studio / workspace",
      sampleData: "Sample data",
      modeFreeform: "Freeform Canvas",
      modeSingle: "Single-Page Report",
      modeMulti: "Multi-Page Report",
      // Shorter dock labels for the phone stage (decorative, aria-hidden).
      modeFreeformShort: "Freeform",
      modeSingleShort: "Single page",
      modeMultiShort: "Multi-page",
      modeAnnouncement: (mode: string) => `${mode} layout`,
      // "Knowledge Engine" is a demo control in the hero (owner decision, 2026-11-18). The specs
      // do not define it, and it has no behaviour beyond cycling the layout mode (R-39).
      knowledgeEngine: "Knowledge Engine",
      replay: "Replay",
      replayLabel: "Replay the storyboard from scene 1",
      // Storyboard controller (the only place with visible scene names; the stage is textless).
      controllerLabel: "Storyboard controls",
      previousScene: "Previous scene",
      nextScene: "Next scene",
      play: "Play the storyboard",
      pause: "Pause the storyboard",
      scenesLabel: "Scenes",
      sceneNames: [
        "Sources",
        "Knowledge Engine",
        "Widgets",
        "Pages",
        "Download",
        "Result",
      ],
      sceneButtonLabel: (name: string, number: number, total: number) =>
        `${name}, scene ${number} of ${total}`,
      sceneAnnouncement: (name: string, number: number, total: number) =>
        `Scene ${number} of ${total}: ${name}`,
      // Alt text of the third-party logo shown in scene 1.
      logoAlt: "World Bank Group",
      sheetSingleTitle: "Poverty & Prosperity Brief",
      sheetSinglePage: "Page 1 of 1",
      sheetOneTitle: "Page 1 · Overview",
      sheetTwoTitle: "Page 2 · Trends & Evidence",
      sheetOneNumber: "1 / 2",
      sheetTwoNumber: "2 / 2",
      widgetKenya: "Headcount ratio, Kenya",
      widgetUganda: "Headcount ratio, Uganda",
      widgetSummary: "Executive summary",
      widgetChart: "Headcount ratio over time",
      widgetTable: "Observations",
      widgetSource: "Source provenance",
      kenya: "Kenya",
      uganda: "Uganda",
      colEconomy: "Economy",
      colYear: "Year",
      colValue: "Value",
      verifiedCountOf: "of",
      verifiedCountSuffix: "verified",
      summaryA: "Kenya’s headcount ratio was",
      summaryB: "in",
      summaryC: ", while Uganda’s was",
      summaryD: ". Another source puts the figure near",
      summaryE: "in",
      summaryF: ".",
      chartDescription:
        "Bars compare the poverty headcount ratio for Kenya and Uganda in three survey years. Both fall over time, and Uganda stays higher.",
      sourceMeta: "World Bank PIP · 2021 PPP · Verified policy v1.2",
      retrievedOn: (date: string) => `Retrieved ${date}`,
      openEvidence: (value: string) => `Open evidence for ${value}, verified`,
      evidenceTitle: "Evidence",
      evidenceClose: "Close evidence",
      verified: "Verified",
      fieldValue: "Value",
      fieldIndicator: "Indicator",
      fieldEconomy: "Economy",
      fieldPeriod: "Period",
      fieldSource: "Source",
      fieldRetrieved: "Retrieved",
      evidenceMeaning:
        "A badge means the displayed number matches the value of its claim under the stated policy. It does not mean the indicator is the right one, or that the sentence interprets the number correctly.",
      inspectWorkspace: "Inspect full workspace",
    },
    valuesLabel: "What Atlas Studio offers",
    values: [
      {
        title: "Every number shows its status",
        body: "Numbers that match their claim carry a badge. Numbers that do not are still shown, with no badge and no warning mark.",
      },
      {
        title: "Evidence is one click away",
        body: "Open a badge to see the indicator, economy, period, source and retrieval time behind the number.",
      },
      {
        title: "Edit on an infinite canvas",
        body: "Arrange pages and widgets side by side. An outline gives the same structure as a list, with keyboard reordering.",
      },
    ],
    closingNote:
      "Atlas Studio is in development. Any figure shown in the app is sample data, not production data, and verdicts are fixtures, not verifier output.",
  },
  flow: {
    generate: "Generate report",
    generateAgain: "Generate again",
    generateBusy: "Generation is running. It can start again when it ends.",
  },
  summary: {
    label: "Request summary",
    request: "Request",
    show: "Show details",
    hide: "Hide details",
    edit: "Edit the request",
    notSet: "Not set",
  },
  panes: {
    leftCollapse: "Collapse widgets and outline",
    leftExpand: "Expand widgets and outline",
    leftRail: "Widgets and outline",
    rightCollapse: "Collapse properties",
    rightExpand: "Expand properties",
    rightRail: "Properties",
    layoutCollapse: "Collapse layout controls",
    layoutExpand: "Expand layout controls",
    layoutRail: "Layout",
    focusCanvas: "Focus canvas",
    focusCanvasLabel: "Focus canvas: collapse all panels",
    showPanels: "Show panels",
    showPanelsLabel: "Show panels: expand all panels",
  },
  clearCanvas: {
    label: "Clear canvas",
    emptyReason: "Nothing to clear: the canvas is empty.",
    cleared: (widgets: string) => `Cleared ${widgets} from the canvas.`,
    undo: "Undo",
    undoLabel: "Undo: bring back the cleared widgets",
    dismiss: "Dismiss",
  },
  newReport: {
    open: "New report",
    emptyTitle: "No report yet",
    emptyBody: "Press the plus button to describe the report you want.",
    canvasEmpty: "The canvas is empty. Add widgets from the left pane.",
  },
  request: {
    heading: "New report",
    sampleHint: "Prefilled with a sample request so the flow can be tried.",
    requestLabel: "Request",
    requestHint: "Say what the report should explain.",
    requestError: "Enter a request to continue.",
    reportType: "Report type",
    persona: "Persona preset",
    audience: "Audience",
    toneLength: "Tone and length",
    economies: "Economies",
    period: "Period",
    nothingFetched: "Nothing is fetched yet",
    continue: "Continue",
  },
  // The chat shell stays (owner decision) but clarification is not available yet: no questions, no
  // badge, no auto-open, and the input is disabled because there is nothing to send to.
  chat: {
    open: "Open the chat",
    title: "Chat",
    close: "Close the chat",
    notAvailable: "Clarification is not available yet. Nothing is asked or sent from here.",
    inputLabel: "Your message",
    inputPlaceholder: "Not available yet",
    send: "Send message",
  },
  generation: {
    statusLabel: "Generation progress",
    progress: (done: number, total: number) => `Generating: ${done} of ${total} widgets done`,
    finished: (done: number, total: number) => `Finished: ${done} of ${total} widgets done`,
    failedNote: (count: number) =>
      count === 1
        ? "One widget failed. The others are not affected."
        : `${count} widgets failed. The others are not affected.`,
    stage: {
      queued: "Waiting",
      loading: "Loading",
      writing: "Writing",
      done: "Done",
      failed: "Failed",
    },
    writingFrom: (claims: number) => (claims === 1 ? "Writing from 1 claim" : `Writing from ${claims} claims`),
    loadingBody: "Loading data from the source",
    failedBody: "The source did not answer in time.",
    retry: "Retry",
    retryLabel: (title: string) => `Retry: ${title}`,
    announceStart: (total: number) => `Generating ${total} widgets`,
    sampleNote: "Simulated run: the timings and the failure are a demonstration.",
  },
  canvasPage: {
    pageTitle: "Report canvas: Atlas Studio",
  },
  canvas: {
    label: "Report canvas",
    // Drag-to-resize is a pointer shortcut (aria-hidden); the Size control stays the keyboard path.
    // One polite announcement per committed change (R-19).
    announceResized: (title: string, size: string) => `Resized ${title} to ${size}`,
  },
  layout: {
    toolbarLabel: "Report layout",
    groupLabel: "Layout mode",
    modes: {
      freeform: "Freeform Canvas",
      single: "Single-Page Report",
      multi: "Multi-Page Report",
    } satisfies Record<LayoutMode, string>,
    // English plurals by hand until the i18n library is chosen (open question in RULES.md).
    pages: (count: number) => (count === 1 ? "1 page" : `${count} pages`),
    widgets: (count: number) => (count === 1 ? "1 widget" : `${count} widgets`),
    status: (pages: string, widgets: string) => `${pages}, ${widgets}`,
    // Announced once, politely, when the mode changes (R-19).
    announceFreeform: (mode: string) => `Layout: ${mode}`,
    announceReport: (mode: string, pages: string) => `Layout: ${mode}, ${pages}`,
    pageTitle: (page: number) => `Page ${page}`,
    pageOf: (page: number, total: number) => `${page} of ${total}`,
    deletePage: (page: number, widgets: string) => `Delete page ${page} and its ${widgets}`,
    emptyPage: "No widgets yet. Add one from the palette to start the report.",
    // The count of hidden widgets is added only when there is one (R-11).
    widgetsWithHidden: (widgets: string, hidden: number) => `${widgets} (${hidden} hidden)`,
  },
  pageLayout: {
    title: "Page layouts",
    description: "Arranges your widgets into this grid. You can still resize any widget.",
    groupLabel: "Page layout",
    none: "No layout",
    // The preset names are PROPOSED (R-35).
    presets: {
      full: "Full page",
      two: "Two across",
      three: "Three across",
      "hero-two": "Hero and two",
      "hero-three": "Hero and three",
      "grid-2x2": "Grid 2 by 2",
      "grid-3x2": "Grid 3 by 2",
      "two-three": "Two and three",
    } satisfies Record<PageLayoutId, string>,
    // English plurals by hand until the i18n library is chosen (open question in RULES.md).
    slots: (count: number) => (count === 1 ? "1 slot" : `${count} slots`),
    // One polite announcement per choice (R-19).
    announce: (name: string, slots: string) => `Layout: ${name}, ${slots} per page`,
    announceNone: "Layout: none. Widgets keep their current sizes.",
    announceSwitched: (mode: string) => `Switched to ${mode}.`,
    // Decorative label inside an empty-slot frame on the canvas (aria-hidden).
    emptySlot: "Empty slot",
  },
  pageTemplate: {
    title: "Page templates",
    hint: "Adds a ready-made page at the end. Switches off the page layout.",
    // The template names are PROPOSED (R-35).
    names: {
      text: "Text page",
      chart: "Chart page",
      "text-chart": "Text and chart",
      "text-diagram": "Text and diagram",
    } satisfies Record<PageTemplateId, string>,
    // One polite announcement per action (R-19). The widget count comes from `layout.widgets`.
    announce: (name: string, widgets: string) => `Added page template: ${name}, ${widgets}`,
    announceLayoutOff: "Page layout switched off.",
    // Titles and obvious placeholder copy, one entry per widget in reading order. No figures (R-37).
    content: {
      text: [
        { title: "Introduction", body: "Placeholder text. Replace it with an introduction to this report." },
        { title: "Key findings", body: "Placeholder text. Replace it with a key finding." },
        { title: "Notes", body: "Placeholder text. Replace it with notes or context." },
      ],
      chart: [
        { title: "Chart" },
        { title: "Key findings", body: "Placeholder text. Replace it with a key finding." },
        { title: "Notes", body: "Placeholder text. Replace it with notes or context." },
      ],
      "text-chart": [
        { title: "Overview", body: "Placeholder text. Replace it with a short overview of the chart." },
        { title: "Chart" },
        { title: "Scatter chart" },
        { title: "Notes", body: "Placeholder text. Replace it with notes or context." },
      ],
      "text-diagram": [
        { title: "Overview", body: "Placeholder text. Replace it with a short overview of the diagram." },
        { title: "Diagram" },
        { title: "Notes", body: "Placeholder text. Replace it with notes or context." },
      ],
    } satisfies Record<PageTemplateId, readonly { title: string; body?: string }[]>,
  },
  print: {
    download: "Download PDF",
    hint: "Opens your browser's print dialog. Choose Save as PDF.",
    // Hidden widgets are excluded from the PDF (R-11).
    allHidden:
      "Every widget is hidden, so there is nothing to print. Show a widget in the outline to include it.",
    noWidgets: "No widgets yet. Add one from the palette to start the report.",
  },
  outline: {
    paneLabel: "Widgets and outline",
    title: "Outline",
    instructions:
      "Select a widget to bring it into view. With a widget focused, press Alt plus Arrow Up or Alt plus Arrow Down to move it. The buttons also move it, hide or show it, and delete it (Undo brings the last one back). Hidden widgets are left out of the PDF.",
    empty: "No widgets yet. Add one from the palette.",
    flatLabel: "Widgets in report order",
    pageHeading: (page: number) => `Page ${page}`,
    pageEmpty: "No widgets on this page.",
    hiddenChip: "Hidden",
    // Read after the title, for screen readers only.
    position: (position: number, total: number) => `${position} of ${total}`,
    moveUp: (title: string) => `Move up: ${title}`,
    moveDown: (title: string) => `Move down: ${title}`,
    hide: (title: string) => `Hide: ${title}`,
    show: (title: string) => `Show: ${title}`,
    atStart: "Already first",
    atEnd: "Already last",
    announceMoved: (title: string, position: number, total: number) =>
      `Moved ${title} to position ${position} of ${total}`,
    announceAtStart: (title: string) => `${title} is already first`,
    announceAtEnd: (title: string) => `${title} is already last`,
    announceHidden: (title: string) => `${title} is now hidden`,
    announceShown: (title: string) => `${title} is now shown`,
    remove: (title: string) => `Delete: ${title}`,
    announceRemoved: (title: string) => `Deleted ${title}. Undo is available in the outline.`,
    removedNotice: (title: string) => `Deleted: ${title}`,
    removedMany: (widgets: string) => `Deleted: ${widgets}`,
    removePage: (page: number, widgets: string) => `Delete page ${page} and its ${widgets}`,
    announceRemovedPage: (page: number, widgets: string) =>
      `Deleted page ${page} and its ${widgets}. Undo is available in the outline.`,
    announceRestoredMany: (widgets: string) => `Restored ${widgets}`,
    undo: "Undo",
    announceRestored: (title: string) => `Restored ${title}`,
  },
  palette: {
    backHome: "Back to home",
    title: "Widgets",
    hint: "Drag a widget onto the canvas, or choose Add to place it.",
    add: "Add",
    addLabel: (name: string) => `Add ${name}`,
  },
  kinds: {
    text: { label: "Text", defaultTitle: "Text block" },
    bar: { label: "Bar chart", defaultTitle: "Bar chart" },
    scatter: { label: "Scatter plot", defaultTitle: "Scatter plot" },
    pie: { label: "Pie chart", defaultTitle: "Pie chart" },
  } satisfies Record<WidgetKind, { label: string; defaultTitle: string }>,
  properties: {
    title: "Properties",
    emptyTitle: "No widget selected",
    emptyBody: "Select a widget on the canvas to edit it.",
    typeLabel: (kind: string) => `Widget type: ${kind}`,
    fieldTitle: "Title",
    fieldDescription: "Description",
    fieldCitation: "Citation",
    fieldCitationHint: "Shown under the widget as given.",
    fieldSize: "Size",
    fieldSizeHint: "Width as a share of a page.",
    data: {
      title: "Data",
      label: "Label",
      value: "Value",
      x: "X",
      y: "Y",
      addRow: "Add row",
      removeRow: (n: number) => `Remove row ${n}`,
      rowGroup: (n: number) => `Row ${n}`,
    },
    fieldBody: "Text",
    sizes: {
      third: "Third",
      half: "Half",
      full: "Full",
    } satisfies Record<WidgetSize, string>,
  },
  widget: {
    untitled: "Untitled widget",
    sampleData: "Sample data",
    contentLabel: "Widget content",
    hidden: "Hidden",
    edit: (title: string) => `Edit: ${title}`,
    editing: "Editing",
    editBusy: "Another widget is being edited. Save or cancel it first.",
    save: "Save",
    cancel: "Cancel",
    saveChanges: (title: string) => `Save changes: ${title}`,
    announceSaved: (title: string) => `Saved changes to ${title}`,
    announceCancelled: (title: string) => `Cancelled editing ${title}`,
    announceEditing: (title: string) => `Editing ${title}. Save or cancel when done.`,
    remove: (title: string) => `Delete: ${title}`,
  },
  charts: {
    valueLabel: "Value",
    xLabel: "X",
    yLabel: "Y",
    categoryHeader: "Category",
    valueHeader: "Value",
    pointHeader: "Point",
    xHeader: "X",
    yHeader: "Y",
    tableCaption: (title: string) => `Data table for ${title}`,
  },
};
