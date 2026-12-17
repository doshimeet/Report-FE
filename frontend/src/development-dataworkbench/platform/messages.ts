// Message catalogue (R-23): every UI string comes from here.
// The i18n library is an open question (RULES.md), so this is a plain typed object for now.

import type { FontFamily, TextAlign, TextColor } from "@/development-dataworkbench/domain/rich-text";
import type { SectionId } from "@/development-dataworkbench/domain/widget-sections";
import type { LayoutMode } from "@/development-dataworkbench/domain/layout";
import type { PageLayoutId } from "@/development-dataworkbench/domain/page-layout";
import type { PageTemplateId } from "@/development-dataworkbench/domain/page-template";
import type { WidgetKind, WidgetSize } from "@/development-dataworkbench/domain/widget";
import { LIVE } from "@/development-dataworkbench/live/mode";
import type { ErrorKind } from "@/development-dataworkbench/services";
import { SAMPLES_ALLOWED } from "@/development-dataworkbench/services/config";

// The landing page draws a made-up report to show what the product does. In demo mode it is called
// sample data, like every other figure in the app. In live mode the app shows no sample data, so the
// landing page calls it what it is there: an illustration, not figures from the data source.
const ILLUSTRATION = SAMPLES_ALLOWED ? "Sample data" : "Illustration";

/** What the sample text of a made report says about its request. */
export interface ReportTextContext {
  request: string;
  type: string;
  economies: string;
  period: string;
  indicators: string;
  audience: string;
  sources: string;
}

export const messages = {
  app: {
    name: "Development Data Workbench",
  },
  // Shell strings (owner review: the disclaimer is design.md section 8 with the product name
  // substituted).
  shell: {
    logoAlt: "World Bank logo",
    skipToMain: "Skip to main content",
    mainNavLabel: "Main",
    navEditor: "Workspace",
    navReportGenerator: "Workspace",
    navReports: "Reports",
    navGuided: "Guided report",
    navChat: "Chat",
    disclaimer:
      "Development Data Workbench is an independent demo built on World Bank open data. It is not a World Bank product, and the World Bank has not reviewed or endorsed it.",
  },
  landing: {
    pageTitle: "Development Data Workbench: the platform behind every development product",
    skipToMain: "Skip to main content",
    navLabel: "Primary",
    heroEyebrow: "Development Data Workbench",
    heroTitle: "The platform behind every development product",
    heroTitleAccent: "development product",
    heroOpen: "Open workspace",
    // The hero's picture, top to bottom (owner's choice 2026-12-15: the glass tower).
    flow: {
      description:
        "The Development Data Workbench gathers data, checks it and creates a product: a report, a slide deck, a dashboard, a chart, a template or a structure.",
      jobs: ["Gathers", "Checks", "Creates"] as const,
      products: { report: "Report", slides: "Slide deck", dashboard: "Dashboard", widget: "Chart", template: "Template", structure: "Structure" },
      sampleTitle: ["Access to", "electricity"] as const,
      sampleClaim: "of people worldwide have electricity",
      templateSlots: ["Title", "Chart", "Figure", "Text"] as const,
      structure: ["Access to electricity", "Summary", "Progress since 1998", "Access by year", "Sources"] as const,
    },
    heroLabel: "Evidence-backed reports",
    // The hero's right side (design refresh 2026-12-11): two sample widgets on decorative shapes.
    // Invented values, labelled as sample data (R-37); no verdict, so no badge (R-02).
    preview: {
      label: SAMPLES_ALLOWED ? "Sample report preview" : "Report preview, an illustration",
      chartTitle: "Indicator one, 2015 to 2023",
      chartAlt: "Line chart of invented values for indicator one: it rises from 2015 to 2023, with a dip in 2020.",
      figuresTitle: "Key figures",
      chip: "Every number shows whether it was checked",
      count: "3 sources · 9 widgets",
      // The hero's 3D scene (owner request 2026-12-11: one 3D that shows the whole product).
      sceneLabel: "How Development Data Workbench works",
      sceneDescription:
        "An illustration in three layers. At the bottom, data sources. In the middle, a canvas of widgets built from them: a chart, key figures, a table and a map. On top, the finished report. Data flows upward from the sources to the report.",
      layers: { sources: "Sources", canvas: "Canvas", report: "Report" },
    },
    // The side panel of the hero: invented figures that show what a report summary looks like.
    glance: {
      label: SAMPLES_ALLOWED ? "Sample report summary" : "Report summary, an illustration",
      heading: "A report, at a glance",
      sample: ILLUSTRATION,
      rows: [
        { label: "Indicator one", period: "2023", value: 5.6, format: "percent" },
        { label: "Indicator two", period: "2023", value: 44, format: "number" },
        { label: "Indicator three", period: "2022", value: 27.3, format: "percent" },
      ] as const,
      note: "Invented values. In a real report each number links to its source.",
    },
    heroBody:
      "It gathers the data, verifies every figure against its source, and produces the required output: reports, slide decks, dashboards or a single chart.",
    ctaNew: "New report",
    ctaStart: "Get started",
    ctaExplore: "Explore the widgets",
    search: {
      label: "Search",
      placeholder: "Search for an economy, indicator or topic",
      submit: "Search",
      hint: "A search starts a new report with the request completed.",
    },
    hero: {
      // Decorative window chrome (aria-hidden), except the sample-data label (R-37).
      chromeUrl: "dataworkbench / workspace",
      sampleData: ILLUSTRATION,
      modeFreeform: "Freeform Canvas",
      modeSingle: "Single-Page Report",
      modeMulti: "Multi-Page Report",
      // Shorter dock labels for the phone stage (decorative, aria-hidden).
      modeFreeformShort: "Freeform",
      modeSingleShort: "Single page",
      modeMultiShort: "Multi-page",
      modeAnnouncement: (mode: string) => `${mode} layout`,
      // This hero control was called "Knowledge Engine" (owner decision, 2026-11-18) and is now
      // labelled "Development Data Workbench" (owner request). The specs do not define it, and it has no
      // behaviour beyond cycling the layout mode (R-39).
      knowledgeEngine: "Development Data Workbench",
      // The scene names, announced to screen readers (the stage is textless).
      sceneNames: [
        "Sources",
        "Development Data Workbench",
        "Widgets",
        "Pages",
        "Download",
        "Result",
      ],
      sceneAnnouncement: (name: string, number: number, total: number) =>
        `Scene ${number} of ${total}: ${name}`,
      // Alt text of the third-party logo shown in scene 1.
      logoAlt: "World Bank",
      sheetSingleTitle: "Poverty & Prosperity Brief",
      sheetSinglePage: "Page 1 of 1",
      sheetOneTitle: "Page 1 · Overview",
      sheetTwoTitle: "Page 2 · Trends & Evidence",
      sheetOneNumber: "1 / 2",
      sheetTwoNumber: "2 / 2",
      widgetSummary: "Executive summary",
      widgetChart: "Headcount ratio over time",
      widgetTable: "Observations",
      widgetSource: "Source provenance",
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
      sourceMeta: "World Bank Poverty and Inequality Platform · 2021 PPP · Verified policy v1.2",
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
    // The stats band (design refresh 2026-12-11). Invented figures for the sample report (R-37).
    stats: {
      heading: "Inside the sample report",
      sample: "Sample report, for illustration",
      items: [
        { value: 27, suffix: "", label: "numbers checked against source" },
        { value: 9, suffix: "", label: "products across two pages" },
        { value: 3, suffix: "", label: "sources cited" },
        { value: 100, suffix: "%", label: "of figures link to a series" },
      ],
    },
    // The navy footer (design refresh 2026-12-11).
    footer: {
      tagline: "Evidence-backed reports, with every number tied to its source.",
      productLabel: "Product",
      linksLabel: "Footer",
    },
    // The screens under the hero (owner request 2026-12-15): one point each, with the key words in blue.
    // The homepage says "product" where the app says "widget" (owner request 2026-12-15, for now).
    widgets: {
      title: "A product for every way to show data",
      accent: "product",
      body: "Charts, key figures, tables, text, maps and images. A chart can be changed from bars to a line without altering its data.",
      kinds: { line: "Line chart", stat: "Key figure", pie: "Pie chart", bar: "Bar chart", datatable: "Table", scatter: "Scatter plot", text: "Text" },
    },
    proof: {
      title: "Trace every figure to its source",
      accent: "every figure",
      body: LIVE
        ? "The data are drawn from Data360. Select a figure to view its indicator, economy, period and source. A figure that does not match its source carries a warning mark."
        : "The data are drawn from Data360. Select a figure to view its indicator, economy, period and source.",
      example: "Example: the evidence behind one figure in a product",
      claim: ["In 2024,", "of the world’s population had access to electricity."] as const,
      fields: [
        ["Value", "91.9%"],
        ["Indicator", "Access to electricity (% of population)"],
        ["Economy", "World"],
        ["Period", "2024"],
        ["Source", "World Bank, EG.ELC.ACCS.ZS"],
        ["Retrieved", "December 16, 2026"],
      ] as const,
    },
    ask: {
      title: "Submit a question, receive a product",
      accent: "receive a product",
      body: "Enter a question in plain language. Relevant products from the response can be added to your report.",
      example: "Example: a question and its response",
      question: "How has access to electricity changed worldwide?",
      answer: "Access increased from 73.2% of the world’s population in 1998 to 91.9% in 2024.",
    },
    pages: {
      title: "Products are arranged into pages",
      accent: "pages",
      body: "Each product occupies a third, half or the full width of a page. When one is resized, the others in its row adjust to fit.",
    },
    files: {
      title: "Export the finished report",
      accent: "finished report",
      formats: { pdf: "PDF", word: "Word", slides: "PowerPoint", web: "Web page" },
    },
    // With the API, the editor's figures and verdicts are real ones (see development-dataworkbench/live).
    closingNote: LIVE
      ? "Development Data Workbench is in development. The figures on this page are from World Bank open data, read on December 16, 2026. In the app, figures come from the data source and verdicts are verifier output."
      : "Development Data Workbench is in development. Any figure shown in the app is sample data, not production data, and verdicts are fixtures, not verifier output.",
  },
  flow: {
    generate: "Generate report",
    generateAgain: "Generate again",
    generateBusy: "Generation is running. It can start again when it ends.",
    cardTitle: "Generate",
    reportTitle: "Report",
    reportButton: "Report",
    generating: "Generating",
    minimize: "Minimize the generate panel",
    expand: "Expand the generate panel",
    // J1 step 4: the outline is reviewed, with what it will cost, before a run starts.
    review: {
      title: "Review the outline",
      intro:
        "These are the pages and widgets that will be generated. Reorder, hide or remove them here, or close this to change the canvas first.",
      summary: (widgets: number, pages: number) =>
        `${widgets === 1 ? "1 widget" : `${widgets} widgets`} on ${pages === 1 ? "1 page" : `${pages} pages`}`,
      cost: (amount: string) => `Estimated cost: ${amount}`,
      costNote: "Sample rates, not metered spend. Hidden widgets are not generated.",
      againNote: "Widgets that already have data keep it. Only widgets without data are filled.",
      cancel: "Back to the canvas",
      confirm: (widgets: number, amount: string) =>
        `Generate ${widgets === 1 ? "1 widget" : `${widgets} widgets`} · ${amount}`,
      empty: "Nothing to generate: every widget is hidden.",
    },
  },
  finalise: {
    action: "Finalise report",
    shortAction: "Finalise",
    versionPill: (version: number) => `v${version}`,
    needsRun: "Generate the report first. Finalising needs a finished run.",
    heading: (version: number) => `Version ${version} finalised`,
    count: (verified: number, total: number) => `${verified} of ${total} values verified`,
    checksLabel: "Checks in this version",
    passed: "Verified",
    notPassed: "Not verified",
    stale: (version: number) =>
      `The report changed after version ${version}. Finalise again to export it.`,
    sampleNote: "Simulated: the checks are a demonstration, not verifier output.",
    download: "Download",
    downloadLabel: (version: number) => `Download version ${version} as PDF, Word, PowerPoint or a web page`,
    cost: (amount: string) => `Cost of this report: ${amount}`,
    costNote: "Sample rates, not metered spend.",
    // J1 step 7: ask for a review of the finalised version. SIMULATED: nobody is notified.
    review: {
      heading: "Review",
      intro: "Ask a reviewer to approve this version before you share it.",
      reviewer: "Reviewer",
      choose: "Choose a reviewer",
      note: "Note to the reviewer (optional)",
      send: "Request review",
      error: "Choose a reviewer.",
      requested: (name: string, when: string) => `Review requested from ${name} on ${when}. Waiting for their decision.`,
      staleNote: "Finalise again before asking for a review: the report changed after this version.",
      simulated: "Simulated: the request is kept in this browser and nobody is notified.",
    },
    killOn: "Stop all generation",
    killOff: "Switch generation back on",
    killedNote: "Generation is switched off. Nothing new can start until it is switched back on.",
    killedAnnounce: "Generation switched off",
  },
  reports: {
    pageTitle: "Reports: Development Data Workbench",
    heading: "Reports",
    intro: "Your reports in this session: those in progress and every finalised version.",
    draftHeading: "Current draft",
    draftBadge: "Not finalised",
    draftState: (widgets: string, done: number, generated: boolean, running: boolean) =>
      running
        ? `${widgets}, generating`
        : generated
          ? `${widgets}, ${done} generated`
          : `${widgets}, not generated yet`,
    noDraft: "No draft is in progress.",
    finalHeading: "Finalised reports",
    none: "No finalised reports are available. Generate and finalise the draft to add one.",
    version: (n: number) => `Version ${n}`,
    current: "Current",
    count: (verified: number, total: number) => `${verified} of ${total} verified`,
    open: "Open",
    openLabel: (name: string) => `Open ${name} in the editor`,
    openDraft: "Continue editing",
    othersHeading: "Other reports in progress",
    delete: "Delete",
    deleteLabel: (name: string) => `Delete ${name}`,
    deleteConfirm: (name: string) => `Delete “${name}”? This cannot be undone.`,
    replaceNote: "Opening a version puts it on the canvas as a draft and keeps your other reports. Finalise it again to export it.",
    sample: "Held in this browser tab only. The server will keep reports later.",
    // The list from the API (GET /reports), in live mode.
    live: {
      intro: "Every report saved to your account, the most recently changed first.",
      heading: "Your reports",
      loading: "Loading your reports",
      none: "No reports are available. Create a report from the workspace or the chat.",
      loadFailed: "Your reports could not be loaded.",
      retry: "Try again",
      more: "Show more",
      actionFailed: "The action could not be completed. Please try again.",
      updated: (when: string) => `Changed ${when}`,
      verified: (n: number, m: number) => (m === 0 ? "No figures available" : `${n} of ${m} figures verified`),
      // The stages of a report (GET /reports status).
      status: {
        intake: "Request in progress",
        planning: "Planning",
        outline: "Outline ready",
        generating: "Generating",
        draft: "Draft",
        finalised: "Finalised",
      } as Record<string, string>,
    },
  },
  editorShell: {
    backToReports: "Back to reports",
    homeLabel: "Development Data Workbench home",
    untitled: "Describe your report",
    paramsTitle: "Report parameters",
    activeRequest: "Active request",
    editParams: "Edit the request",
    // With the API, editing goes back through the guided steps with the request filled in.
    editInSteps: "Edit the request",
    // With the API, the form makes a new report: the request of a stored one does not change.
    newFromRequest: "New report from this request",
    userMenu: "Account menu",
    myReports: "My reports",
    active: "Active",
    tabsLabel: "Report panel sections",
    tabOutline: "Outline",
    tabAdd: "+ Add",
    tabProperties: "Properties",
    closePanel: "Close the panel and clear the selection",
    orientationLabel: "Page orientation",
    orientations: { landscape: "Horizontal", portrait: "Vertical" } as const,
    announceOrientation: (name: string) => `Pages are now ${name.toLowerCase()}`,
    sidebar: "Chat",
    sidebarLabel: "Show or hide the chat",
    panel: "Outline",
    panelLabel: "Show or hide the outline, add and properties panel",
    modeSelect: "Layout mode",
    layersTitle: "Document outline",
    layersHelp: "More about the outline",
    addPage: "Add New Page",
    addPageLabel: "Add a new blank page",
    sectionWidgets: "Data widgets",
    dockLabel: "Canvas actions",
    addWidget: "Add widget",
    addWidgetMenu: "Choose a widget to add",
    // Add widget waits while a report is being made (owner request 2026-12-14).
    addWidgetLocked: "Widgets can be added once the report has finished generating.",
    focus: "Focus",
    // Freeform on or off (owner request 2026-12-11). Off: the widgets flow onto report pages, which
    // adjust on their own. The button says its state with aria-pressed, not colour alone (R-20).
    freeform: "Freeform",
    freeformLabel: "Freeform canvas: place widgets anywhere. Off: widgets flow onto report pages",
    clear: "Clear",
    zoomOut: "Zoom out",
    zoomIn: "Zoom in",
    zoomFit: "Fit",
    zoomFitLabel: "Fit the report to the screen",
    zoomLevel: (percent: number) => `Zoom ${percent} percent`,
    attribution: "Data attribution",
    attributionOpen: "Data attribution and disclaimer",
    describeReport: "Describe your report",
    pageCount: (count: number) => (count === 1 ? "1 widget" : `${count} widgets`),
  },
  summary: {
    label: "Request summary",
    request: "Request",
    show: "Show details",
    hide: "Hide details",
    edit: "Edit the request",
    clear: "Clear the request",
    cleared: "The request is back to its defaults.",
    undoClear: "Undo: bring back the request",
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
    focusCanvasLabel: "Focus canvas: minimise the sidebar",
    showPanels: "Show panels",
    showPanelsLabel: "Show panels: expand the sidebar",
  },
  clearCanvas: {
    label: "Clear canvas",
    emptyReason: "Nothing to clear: the canvas is empty.",
    cleared: (widgets: string) => `Cleared ${widgets} from the canvas.`,
    undo: "Undo",
    undoLabel: "Undo: bring back the deleted widgets",
    dismiss: "Dismiss",
  },
  newReport: {
    open: "New report",
    emptyTitle: "No report available",
    emptyBody: "Describe the required report, and the canvas will propose its pages.",
    canvasEmpty: "The canvas is empty. Add widgets from the Add tab in the right-hand panel.",
  },
  request: {
    heading: "New report",
    sampleHint: "Prefilled with a sample request so the flow can be tried.",
    requestLabel: "Request",
    // Before a build from the guided flow or the chat, when the canvas already holds a report.
    requestHint: "Describe what the report should explain.",
    requestError: "No description provided. Please describe your report.",
    reportType: "Report type",
    persona: "Persona preset",
    audience: "Audience",
    toneLength: "Tone and length",
    economies: "Economies",
    indicators: "Indicators",
    period: "Period",
    tone: "Tone",
    length: "Length",
    choose: "Choose",
    periodFrom: "From",
    periodTo: "To",
    periodFromLabel: "Period: from year",
    periodToLabel: "Period: to year",
    periodAny: "Any years",
    periodClear: "Clear",
    economiesChoose: "Choose economies",
    economiesCount: (n: number) => (n === 1 ? "1 economy" : `${n} economies`),
    economiesSearch: "Search economies",
    economiesNone: "No economy matches",
    economiesClear: "Clear all",
    economyRemove: (name: string) => `Remove ${name}`,
    nothingFetched: "Nothing is fetched yet",
    continue: "Continue",
    create: "Create the report",
    update: "Update the request",
    // J1 step 2: the data context. FIXTURE source names until /config lists them (R-26).
    sources: "Sources",
    sourcesHint: "The report's data comes from Data360, the World Bank's data platform.",
    sourceAccess: { public: "Public", internal: "Internal" },
    sourcesNone: "No sources",
    sourcesError: "Select at least one source.",
    external: "Intended for external publishing",
    externalHint: "Marks the report for publishing outside the organisation. The route is checked from its sources.",
    externalYes: "Yes, for external publishing",
    externalNo: "Internal use",
    externalBlocked: (names: string, count: number) =>
      count === 1
        ? `Internal source on: ${names}. The report cannot be published externally until it is turned off.`
        : `Internal sources on: ${names}. The report cannot be published externally until they are turned off.`,
    // The guided report flow's questions (features/guided), one label per field.
    guided: {
      questions: {
        request: "What topics should the report address?",
        requestPlaceholder: "For example: How has inflation changed in South Asia since 2015, and what factors contributed to the change?",
        requestHint: "Specify the topics, the economies and the years. Economies named here are selected automatically in step 3.",
        examplesLabel: "Or start from an example",
        examples: [
          "How has inflation changed in South Asia since 2015, and what factors contributed to the change?",
          "Access to electricity in Sub-Saharan Africa from 2015 to 2023",
          "GDP growth and unemployment in Latin America and the Caribbean over the last ten years",
        ],
        economiesFound: (names: string) => `Found in your request: ${names}.`,
        reportType: "Which type of report is required?",
        persona: "In which role are you writing?",
        audience: "Who is the intended audience?",
        toneLength: "Which tone and length are appropriate?",
        economies: "Which economies should the report cover?",
        period: "Which period should the report cover?",
        indicators: "Which indicators should the report present? (optional)",
        // With the API on, a report needs at least one: the API plans its widgets from them.
        indicatorsLive: "Which indicators should the report present?",
        indicatorsError: "Choose at least one indicator. The report's widgets are planned from them.",
        indicatorsMore: "Or search all indicators",
        indicatorPicker: {
          choose: "Choose indicators",
          count: (n: number) => (n === 1 ? "1 indicator" : `${n} indicators`),
          search: "Search indicators",
          none: "No indicator matches",
        },
        indicatorsFound: (names: string) => `Found in your request: ${names}.`,
        sources: "Which sources may be used, and is the report intended for external publication?",
      },
    },
  },
  // Clarify step of the new-report modal (demo step 3). FIXTURE questions, no backend.
  clarify: {
    heading: "Check the details",
    intro: "A few quick questions so the report uses the right data. Names are matched to source codes as you answer.",
    resolvedHeading: "Matched to source codes",
    unresolved: "No match found",
    answerLabel: (prompt: string) => `Answer: ${prompt}`,
    inputLabel: "Your message",
    inputPlaceholder: "Enter a question or additional detail",
    send: "Send message",
    reply: "Noted. This will be added to the report brief.",
    allDone: "All required details have been provided. The canvas can now be built.",
    back: "Back",
    skip: "Skip questions",
    confirm: "Show canvas",
    economy: "Economy",
    indicator: "Indicator",
    you: "You",
    assistant: "Assistant",
  },
  // The chat shell stays (owner decision) but clarification is not available yet: no questions, no
  // badge, no auto-open, and the input is disabled because there is nothing to send to.
  chat: {
    open: "Open the chat",
    fullScreen: "Full screen",
    fullView: "Full view",
    exitFullView: "Back to canvas",
    minimize: "Minimize the chat",
    newChat: "New chat",
    title: "Chat",
    close: "Close the chat",
    notAvailable: "Clarification is not available yet. Nothing is asked or sent from here.",
    inputLabel: "Your message",
    inputPlaceholder: "Not available yet",
    send: "Send message",
    // The workspace's left sidebar (owner request 2026-12-10: chat, then the report tools).
    sidebarLabel: "Workspace sidebar",
    sidebarTitle: "Development Data Workbench",
    searchChats: "Search chats",
    searchPlaceholder: "Search chats",
    widgets: "Widgets",
    templates: "Templates",
    layouts: "Layouts",
    chatPage: "Chat page",
    recents: "Recents",
    back: "Back",
    backLabel: "Back to the sidebar menu",
    closeProperties: "Close the properties and clear the selection",
    menuTab: "Chats",
    guidedTab: "Guided",
    railLabel: "Sidebar tabs",
    noMatch: "No chat matches",
    threads: "Chats",
    threadsLabel: "Chat threads",
    expand: "Expand",
    expandLabel: "Open the chat page",
    collapse: "Collapse the chat",
    open2: "Open the chat",
    noThreads: "No chats are available.",
    resizeSidebar: "Resize the sidebar",
    resizeSidebarHint: "Drag to resize. Double-click to restore the default width.",
    messageCount: (n: number) => (n === 1 ? "1 message" : `${n} messages`),
  },
  // The "Get started" journey (owner request 2026-12-10): four steps from the landing page to a report.
  // The guided report as a flow of its own (owner request 2026-12-10): the Get started journey's
  // flow (tracker, one card per step, Back and Continue) with the request's questions in four steps.
  // At /guided and embedded on the home page.
  // The way into the workspace: Guided or Freeform (owner request 2026-12-11).
  startChoice: {
    pageTitle: "Start a report · Development Data Workbench",
    eyebrow: "Workspace",
    title: "Select a method for preparing your report",
    intro: "Select a starting point. The canvas remains available at any time.",
    guided: {
      title: "Guided",
      body: "Complete a short questionnaire, and Development Data Workbench proposes the report.",
      points: ["What the report explains and who reads it", "Scope, period and sources", "A proposed structure to review"],
      action: "Start guided",
    },
    freeform: {
      title: "Freeform",
      body: "Describe the requirements in a chat and develop the report as required.",
      points: ["Submit questions and explore the data", "Add widgets progressively", "Open the canvas when ready"],
      action: "Open the chat",
    },
    skip: "Proceed directly to the canvas",
  },
  guidedFlow: {
    pageTitle: "Guided report · Development Data Workbench",
    eyebrow: "Guided report",
    trackerLabel: "Guided report progress",
    stepTitle: (n: number, name: string) => `Step ${n}: ${name}`,
    stepCount: (n: number, total: number) => `${n} of ${total}`,
    // The panel beside the questions (owner's reference, 2026-12-15).
    summaryLabel: "Your report so far",
    summaryTitle: "Building your report",
    summaryDone: (done: number, total: number) => `${done} of ${total} steps complete`,
    stillNeeded: "Still needed",
    needed: {
      request: "A description of the report",
      indicators: "At least one indicator",
      sources: "A data source",
      template: "A page template, or Freeform",
    },
    summaryGroups: [
      { title: "Request", steps: ["report", "reader", "scope", "sources"] },
      { title: "Design", steps: ["template", "layout"] },
    ] as readonly { title: string; steps: readonly string[] }[],
    stepNames: ["Report", "Audience", "Scope", "Sources", "Template", "Layout"] as const,
    steps: {
      report: {
        title: "Describe the report",
        intro: "Describe the topics the report should cover and select the type of report required.",
      },
      reader: {
        title: "Define the audience",
        intro: "Specify the author's role, the intended readers, and the appropriate tone and length.",
      },
      scope: {
        title: "Set the scope",
        intro: "Select the economies, the period and the indicators to be covered. If no economy is selected, the report covers all economies.",
      },
      sources: {
        title: "Confirm the data source",
        intro: "The report draws its data from Data360. Indicate whether the report is intended for external publication.",
      },
      template: {
        title: "Select the page templates",
        intro: "Three templates are recommended on the basis of your answers and are already selected. Pages follow the order of selection.",
      },
      layout: {
        title: "Select the page layout",
        intro: "Choose the size of the widgets, then how many fit on a page. Each page is filled before the next one starts.",
      },
    },
    freeformTitle: "Freeform",
    freeformMeta: "No page templates. The widgets are placed freely on the canvas.",
    freeformGroup: "Or start without templates",
    freeformChosen: "Freeform is chosen, so the report has no page templates and opens on a freeform canvas.",
    templatesSuggested: "Recommended for your report",
    templatesOther: "Other templates",
    templatesMore: (n: number) => `Show ${n} more templates`,
    templatesFewer: "Show fewer templates",
    templatesError: "Select at least one page template.",
    templatesChosen: (n: number) => (n === 1 ? "1 template selected" : `${n} templates selected`),
    templateOrder: (n: number) => `No. ${n}`,
    widgetSize: "Size of the widgets",
    widgetSizes: {
      third: { title: "Small", meta: "A third of the page width" },
      half: { title: "Medium", meta: "Half of the page width" },
      full: { title: "Large", meta: "The full page width" },
    } satisfies Record<WidgetSize, { title: string; meta: string }>,
    perPage: "Widgets on each page",
    perPageTitle: (n: number) => `${n} per page`,
    arrangement: (rows: number, across: number) => (across === 1 ? `${rows} rows, one in each` : `${rows} rows of ${across}`),
    summary: (pages: string, widgets: string, cost: string) =>
      `Your report will contain ${pages} and ${widgets}. Estimated cost: ${cost} (sample rates).`,
    // With the API on, the API picks each page's widgets, so only the pages are known here.
    summaryLive: (pages: string) => `The report will contain ${pages}, one for each selected template.`,
    // SAMPLE text of a report made from a full request (R-37): it restates the request, no figures.
    text: {
      introduction: (c: ReportTextContext, first: boolean) => ({
        title: first && c.request ? c.request : "Overview",
        body: `This ${c.type || "report"} covers ${c.economies || "all economies"}${c.period ? ` for the period ${c.period}` : ""}${c.indicators ? `. It presents the following indicators: ${c.indicators}` : ""}${c.audience ? `. It has been prepared for the following audience: ${c.audience}` : ""}.`,
      }),
      findings: (c: ReportTextContext) => ({
        title: "Key findings",
        body: `This section will summarise the principal changes observed in ${c.economies || "the selected economies"}${c.period ? ` over the period ${c.period}` : ""}. Sample text, pending verified data.`,
      }),
      notes: (c: ReportTextContext) => ({
        title: "Notes and sources",
        body: `Sources selected for this report: ${c.sources}. The figures shown are sample data and should not be cited.`,
      }),
    },
    finish: "Build the report",
    building: "Building the report…",
    // The footer's link to the guided flow.
    homeTitle: "Build a report step by step",
    // In the New report form: the way to the flow.
    openFlow: "Answer step by step",
  },
  journey: {
    pageTitle: "Get started: Development Data Workbench",
    eyebrow: "Get started",
    trackerLabel: "Progress",
    stepOf: (step: number, total: number) => `Step ${step} of ${total}`,
    stepNumber: (step: number) => `Step ${step}`,
    stepDone: (step: number) => `Step ${step}, done`,
    stepReturn: (step: number) => `Step ${step}, done, go back to it`,
    stepCurrent: (step: number) => `Step ${step}, current`,
    /** The tracker's step names, shown in capitals under each step (owner request 2026-12-10). */
    stepNames: ["Who", "Where", "Lens", "View"] as const,
    changeLens: "Change my lens",
    keepLens: "Keep my current lens",
    back: "Back",
    continue: "Continue",
    // Step 1
    nameLabel: "What should we call you?",
    namePlaceholder: "Your name",
    nameError: "Enter a name to continue.",
    roleLegend: "Which best describes you?",
    roleError: "Choose the role that fits you best.",
    // Step 2
    countryLabel: "Which country do you represent?",
    countryHint: "Start typing and pick from the suggestions.",
    countryPlaceholder: "Search countries",
    countryError: "Choose a country from the list.",
    noMatch: "No country matches",
    suggestions: "Suggestions",
    // Step 3
    lensTitle: "Set your lens",
    lensIntro: (name: string) =>
      name
        ? `${name}, choose what the story should cover. Every filter is optional.`
        : "Choose what the story should cover. Every filter is optional.",
    regions: "Regions",
    groups: "Country groups",
    economies: "Countries and economies",
    economiesHint: "Optional. One or several.",
    economiesAdd: "Add a country or economy",
    economiesClear: "Clear",
    remove: (name: string) => `Remove ${name}`,
    outcomes: "Outcome areas",
    outcomesHint: "Remove any you don't need.",
    outcomesAddMore: "Add more",
    outcomeAdd: (name: string) => `Add ${name}`,
    institution: "WBG institution",
    describeLabel: "Or describe what you are looking for",
    describePlaceholder:
      "For example: women's access to digital services in East Africa since 2019",
    suggest: "Suggest filters",
    suggestNone:
      "No filters matched those words. Try naming a region, a country or a topic.",
    suggestDone: (count: number) =>
      `Added ${count} suggested ${count === 1 ? "filter" : "filters"} from your words. Review them above.`,
    suggestNote:
      "Simulated: matched on keywords until the AI service is connected.",
    suggestApply: (count: number) =>
      `Add ${count === 1 ? "this" : `these ${count}`}`,
    suggestDismiss: "Dismiss",
    build: (count: number) =>
      count === 0
        ? "Build my story"
        : `Build my story for ${count} ${count === 1 ? "economy" : "economies"}`,
    // Step 4
    viewTitle: "How much time do you have?",
    viewIntro:
      "Same lens and numbers, two ways to explore them. You can switch at any time from the top bar.",
    viewLegend: "Choose a view",
    views: {
      glance: {
        label: "At a glance",
        description:
          "The bottom line, five things to know and one story. Headlines only, no charts to decode.",
      },
      depth: {
        label: "In depth",
        description:
          "Every section in full, with the charts, tables and sources behind each number.",
      },
    },
    viewError: "Choose a view to continue.",
    finish: "Show my story",
    finishing: "Opening your story…",
  },
  // The workspace bar's lens, builder and theme controls (owner request 2026-12-10).
  workspaceBar: {
    editLens: "Edit my lens",
    lensGroup: "Lens",
    lenses: { mine: "My lens", jobs: "Jobs lens", full: "Full lens" },
    lensHints: {
      mine: "What you chose in Get started",
      jobs: "Your lens, told as the jobs story: jobs are the North Star",
      full: "Every client economy and outcome area, World Bank Group",
    },
    theme: "Colour theme",
    themes: { ocean: "Ocean (World Bank blue)", forest: "Forest", plum: "Plum" },
    mode: "Light or dark",
    modes: { light: "Light mode", dark: "Dark mode" },
  },
  // The In depth view's left menu and its full-screen sections (owner request 2026-12-10).
  depth: {
    title: "In depth",
    menuLabel: "In depth sections",
    progressLabel: "Progress",
    progress: (percent: number) => `${percent}%`,
    progressValue: (percent: number) => `${percent}% of the way through In depth`,
    collapse: "Collapse the menu",
    expand: "Expand the menu",
    groups: { explore: "Explore", learn: "Learn", create: "Create", exchange: "Exchange" },
    sections: {
      yourLens: {
        label: "Your lens",
        description: "The economies, groups and outcome areas this story covers.",
      },
      ourResults: {
        label: "Our results",
        description: "What the operations in your lens have achieved, indicator by indicator.",
      },
      resultsMap: {
        label: "Results map",
        description: "Where the results are, economy by economy.",
      },
      resultsNarratives: {
        label: "Results narratives",
        description: "The stories behind the numbers, told by the teams that delivered them.",
      },
      developmentContext: {
        label: "The development context",
        description: "The wider picture each result sits in: growth, poverty, jobs and risk.",
      },
      knowledgeStories: {
        label: "Our knowledge and stories",
        description: "Research, evaluations and lessons from across the World Bank Group.",
      },
      dashboard: {
        label: "Create your own dashboard",
        description: "Pick the figures you follow and keep them on one page.",
      },
      lensArt: {
        label: "Your lens as art",
        description: "Turn the numbers of your lens into a picture to share.",
      },
      reportBuilder: {
        label: "Workspace",
        description: "Build a report on the canvas, widget by widget.",
      },
      shareKnowledge: {
        label: "Share your knowledge",
        description: "Send what you have found to colleagues, or publish it.",
      },
    },
    slotNote: "Widgets for this section come next. This space is held for them.",
    toTop: "Jump to the top of In depth",
    toTopShort: "Top",
    addToReport: "Add to report",
    addToReportLabel: (title: string) => `Add ${title} to the report`,
    addedToReport: "Added to report",
    addedToReportLabel: (title: string) => `${title} is in the report`,
    addedStatus: (title: string) => `${title} was added to the end of the report in the Workspace.`,
    sampleNote: "Sample data for the demo: placeholders until the results data is connected.",
    lensHero: (place: string) => `What the World Bank Group delivers in ${place}.`,
    lensSubtext: (institution: string, outcomes: number, from: number, to: number) =>
      `${institution} results across ${outcomes} outcome ${outcomes === 1 ? "area" : "areas"}, FY${from} to FY${to}.`,
    lensPlace: (names: string[], all: number) =>
      names.length === 0
        ? `${all} client economies`
        : names.length <= 3
          ? names.join(", ")
          : `${names.slice(0, 3).join(", ")} and ${names.length - 3} more`,
    lensEmpty: "No filters chosen yet: the story covers every client economy.",
    lensRegions: "Regions",
    lensGroups: "Country groups",
    lensEconomies: "Countries and economies",
    lensOutcomes: "Outcome areas",
    lensInstitution: "Institution",
    changeLens: "Edit the request",
  },
  // The At a glance scorecard (owner request 2026-12-10): what "Show my story" opens in At a glance.
  scorecard: {
    eyebrow: (institution: string, year: number) => `${institution} Scorecard FY${year} · At a glance`,
    title: "Your Scorecard in five minutes.",
    bottomLineLabel: "The bottom line",
    bottomLine:
      "In all client economies, the World Bank Group is building the path to more and better paid jobs, with results achieved by 2,138 operations. But 39% of people in fragile and conflict-affected economies here still live in extreme poverty. The job is not done.",
    lensLabel: "Your lens",
    allEconomies: (count: number) => `${count} economies`,
    cardsLabel: "Five things to know",
    cardNumber: (n: number) => String(n).padStart(2, "0"),
    cards: {
      northStar: {
        title: "The north star",
        body: "Every result points to one goal: more and better paid jobs.",
        widget: "Operations with results",
      },
      whereWeAre: {
        title: "Where we are",
        body: "Results achieved so far, on all three paths to jobs.",
        widget: "Results by path to jobs",
      },
      behindNumbers: {
        title: "Behind the numbers",
        body: "Headlines from the ground.",
        widget: "Headlines",
      },
      whoBenefits: {
        title: "Who benefits, who delivers it",
        body: "55% of the people reached are women and girls; 18% are young people; and 15% are reached through disability-inclusive operations.",
        widget: "People reached",
      },
      progress: {
        title: "Progress, and what is left",
        body: "Life is measurably better. The job is not done.",
        widget: "Extreme poverty in fragile and conflict-affected economies, %",
      },
    },
    sampleNote:
      "Sample data: the figures and headlines are placeholders until the scorecard data is connected.",
    sampleBadge: "Sample data",
  },
  // The jobs lens: Level 1, the jobs story (owner copy 2026-12-10, with the proxy institution name).
  jobsStory: {
    level: "Level 1 · The jobs story",
    eyebrow: (institution: string, year: number) => `${institution} Scorecard FY${year} · Jobs lens`,
    title: "Jobs are the North Star.",
    bottomLineLabel: "Level 1 · The jobs story",
    bottomLine:
      "Jobs are the World Bank Group's North Star. The other twenty-one Scorecard results are the steps toward them: foundations that make people able to work, an enabling environment where firms start and grow, and private capital that turns opportunity into payrolls.",
    cardsLabel: "The jobs story",
    cards: {
      northStar: {
        title: "The North Star",
        body: "A job is the surest way out of poverty, and what gives a day its dignity.",
        widget: "Operations on the path to jobs",
      },
      foundations: {
        title: "Step one: foundations",
        body: "Foundations that make people able to work.",
        widget: "Foundations for work",
      },
      enabling: {
        title: "Step two: an enabling environment",
        body: "An enabling environment where firms start and grow.",
        widget: "Where firms start and grow",
      },
      capital: {
        title: "Step three: private capital",
        body: "Private capital that turns opportunity into payrolls.",
        widget: "Private capital for jobs",
      },
      sectors: {
        title: "Five sectors",
        body: "Agribusiness, manufacturing, health, tourism, and energy with infrastructure have the most potential to create jobs at scale.",
        widget: "Jobs potential by sector, index",
      },
    },
    steps: {
      foundations: "Foundations",
      enabling: "Enabling environment",
      capital: "Private capital",
    },
    sectors: {
      agribusiness: "Agribusiness",
      manufacturing: "Manufacturing",
      health: "Health",
      tourism: "Tourism",
      energy: "Energy and infrastructure",
    },
    // Shorter names for the sectors chart's axis, where the full names would not all fit.
    sectorAxis: {
      agribusiness: "Agribusiness",
      manufacturing: "Manufacturing",
      health: "Health",
      tourism: "Tourism",
      energy: "Energy & infra",
    },
    // In depth, Your lens.
    depthHero: (place: string) => `Jobs are the North Star in ${place}.`,
    depthText: (institution: string, outcomes: number, from: number, to: number) =>
      `A job is the surest way out of poverty. ${institution} results across ${outcomes} outcome ${outcomes === 1 ? "area" : "areas"}, FY${from} to FY${to}, read as steps toward jobs: foundations, an enabling environment and private capital.`,
    stepsRow: "Steps toward jobs",
    sectorsRow: "Sectors with the most jobs potential",
  },
  // The Scorecard's 22 indicators as stat cards, in the Full lens (owner request 2026-12-10).
  indicators: {
    eyebrow: "Full lens · Every indicator",
    title: "All 22 Scorecard indicators.",
    intro: (from: number, to: number) =>
      `Jobs, the North Star, and the twenty-one results that are the steps toward it, for every client economy. Each card shows FY${to} and where it stood in FY${from}.`,
    groupLabel: "Indicator group",
    groups: {
      jobs: "The North Star",
      foundations: "Foundations",
      enabling: "Enabling environment",
      capital: "Private capital",
    },
    count: (n: number) => `${n} ${n === 1 ? "indicator" : "indicators"}`,
    number: (n: number) => String(n).padStart(2, "0"),
    units: {
      millionPeople: "million people",
      thousandFirms: "thousand firms",
      usdBillion: "US$ billion",
      gigawatts: "gigawatts",
      megatonnes: "Mt CO₂e a year",
    },
    year: (year: number) => `FY${year}`,
    change: (baseline: string, from: number) => `Up from ${baseline} in FY${from}`,
    names: {
      jobs: "Jobs supported",
      health: "People receiving quality health, nutrition and population services",
      education: "Students supported with better education",
      socialProtection: "People covered by social protection",
      water: "People with safe water and sanitation",
      foodSecurity: "People with better food and nutrition security",
      farmers: "Farmers reached with agricultural assets and services",
      gender: "Women and girls with more economic opportunity",
      fragility: "People in fragile and conflict-affected economies reached",
      resilience: "People with greater resilience to climate risks",
      electricity: "People with access to electricity",
      renewables: "Renewable energy capacity enabled",
      broadband: "People using broadband internet",
      digitalServices: "People using digital public services",
      transport: "People with better access to sustainable transport",
      urban: "People in more liveable urban areas",
      emissions: "Greenhouse gas emissions reduced",
      capitalMobilised: "Private capital mobilised",
      capitalEnabled: "Private capital enabled",
      financialServices: "People and businesses using financial services",
      smallFirms: "Small and medium firms financed",
      guarantees: "Investment guaranteed against political risk",
    } as Record<string, string>,
    sampleNote: "Sample data: the indicator figures are placeholders until the scorecard data is connected.",
  },
  // The At a glance / In depth switch in the editor's top bar (labels shared with the journey).
  readingView: {
    groupLabel: "Reading view",
    glance: "At a glance",
    depth: "In depth",
  },
  // The icon rail on the left of the editor (owner request 2026-12-09): icon over a short label.
  editorRail: {
    label: "Editor tools",
    chat: "Chat",
    chatOpen: "Show the chat",
    chatClose: "Hide the chat",
  },
  // The full-screen document chat (/chat). Replies are simulated until there is a chat service.
  chatPage: {
    pageTitle: "Development Data Workbench: document chat",
    heading: "Document chat",
    sample: "Simulated replies and sample data. Nothing is sent or saved.",
    untitled: "New chat",
    noDocument: "No document",
    showPanel: "Show panel",
    showChat: "Show chat",
    panelLabel: "Chat tools",
    tabChats: "Chats",
    tabDocuments: "Documents",
    tabSources: "Sources",
    tabAgent: "Agent",
    newChat: "New chat",
    searchChats: "Search chats",
    searchShort: "Search",
    groupLabel: "Group chats",
    byDocument: "By document",
    recent: "Recent",
    archived: "Archived",
    noMatches: "No results match your search.",
    closePanel: (name: string) => `Close ${name}`,
    messageCount: (n: number) => (n === 1 ? "1 message" : `${n} messages`),
    rename: "Rename",
    renameLabel: "Chat title",
    save: "Save",
    cancel: "Cancel",
    archive: "Archive",
    restore: "Restore",
    remove: "Delete",
    actionFor: (action: string, title: string) => `${action}: ${title}`,
    chatActions: (title: string) => `Actions for ${title}`,
    moveLabel: "Document for this chat",
    clear: "Clear messages",
    download: "Download transcript",
    cleared: "Messages cleared.",
    deleted: "Chat deleted.",
    undo: "Undo",
    dismiss: "Dismiss",
    welcome: "Which data would you like to explore?",
    welcomeAccent: "data",
    writing: "Preparing a response…",
    reading: "Reading the file…",
    readingFile: (name: string) => `Reading ${name}…`,
    welcomeBody: "Describe the data required. The assistant confirms the economies, indicators and years, then responds with data and visuals that can be added to your report.",
    prompts: [
      { title: "Prepare a regional profile", text: "Prepare a profile of South Asia from 2019 to 2023, covering GDP growth and inflation." },
      { title: "Explore a topic", text: "Prepare a report on health." },
      { title: "Compare regions", text: "Compare income per person across regions since 2015." },
    ],
    you: "You said",
    inputLabel: "Message",
    inputPlaceholder: "Describe the data you require",
    inputHint: "Press Enter to send and Shift+Enter to add a line.",
    send: "Send",
    stop: "Stop",
    copy: "Copy",
    copied: "Response copied.",
    copyFailed: "The response could not be copied. Please select the text and copy it manually.",
    retry: "Try again",
    sources: "Sources",
    sourceLine: (name: string) => `Source: ${name}. Sample data.`,
    verified: "Verified (sample)",
    // The reply outlines the report it would build (reviewer feedback 2026-12-12). **x** is bold, and
    // a line that starts with a number is a step (features/chat/ReplyText).
    // The questions asked while the request is incomplete (owner request 2026-12-12). **x** is bold, and
    // a line that starts with a number is a step (features/chat/ReplyText).
    plan: {
      yearsAvailable: (years: string) => `Data are available for ${years}.`,
      // While the request is incomplete: what is known, and the next question (owner request 2026-12-12).
      topics: { economies: "Economies", indicators: "Indicators", period: "Period" },
      needed: "Three details must be confirmed before the data can be retrieved:",
      gathered: "Thank you. The request so far is as follows:",
      unclear: (topic: string) => `The ${topic} could not be identified in the reply. The request so far is as follows:`,
      fact: (topic: string, value: string) => `**${topic}:** ${value || "to be confirmed"}`,
      questions: {
        economies: "Which economies should the data cover?",
        indicators: "Which indicators are required?",
        period: "Which years should the data cover?",
      },
      answerHint: "Select a suggestion, or enter a different answer.",
      suggestionsLabel: "Suggested answers",
      submitAnswer: "Continue",
      chooseForMe: "Select on my behalf",
      /** The report's request, from the answers: "GDP growth in Kenya, 2019 to 2023". */
      request: (facts: { economies: string; indicators: string; period: string }) =>
        `${facts.indicators} in ${facts.economies}, ${facts.period}`,
    },
    // The answer, with its data as widgets.
    answer: {
      opening: (facts: { economies: string; indicators: string; period: string }, widgets: string) =>
        `The requested data are presented below: **${facts.indicators}** in **${facts.economies}**, ${facts.period}, shown in ${widgets}.`,
      updated: (facts: { economies: string; indicators: string; period: string }, widgets: string) =>
        `The data have been updated: **${facts.indicators}** in **${facts.economies}**, ${facts.period}, shown in ${widgets}.`,
      limited: (available: string) => `Data are available only for ${available}, so the period was adjusted.`,
      assumed: (topics: string) => `In the absence of a selection, the following are proposed: ${topics}.`,
      fromReport: (topics: string) => `The ${topics} of the report beside this chat were used. Specify others to change them.`,
      sources: (sources: string, document: string | null, passages: number) => {
        const found =
          passages === 0
            ? "no passage relevant to your request was found"
            : `${passages === 1 ? "one relevant passage was" : `${passages} relevant passages were`} found and ${passages === 1 ? "is" : "are"} quoted below`;
        return `Sources: ${sources}. In ${document ?? "the available documents"}, ${found}.`;
      },
      closing: "Add the required widgets to your report, or request additional data.",
      widgetTitle: (indicator: string, visual: string) => `${indicator}: ${visual.toLowerCase()}`,
      listLabel: "Widgets in this response",
      followUps: "Suggested requests",
      prompts: ["Display the data on a map", "Display the data in a table", "Display the trend over time"],
    },
    report: {
      add: "Add to report",
      addLabel: (widget: string) => `Add to report: ${widget}`,
      addAll: "Add all to report",
      choose: "Select a report",
      newReport: "New report",
      added: (report: string) => `Added to “${report}”`,
      addAnother: "Add to another report",
      view: "View report",
      viewOf: (widget: string) => `View report with ${widget}`,
      announceAdded: (widgets: string, report: string) => `${widgets} added to “${report}”.`,
      reply: {
        view: "The report is open beside this chat. Further data can be requested and added to it.",
        edit: "The report can be edited in the workspace. This chat remains open beside it.",
      },
      none: "No report is available. Request data, then add a widget to create one.",
      label: "Report",
      beside: "Request data to add to this report. Its economies and years apply unless others are specified.",
      picker: "Report shown",
      edit: "Edit in the workspace",
      close: "Close the report",
      back: "Back to the chat",
      empty: "This report contains no widgets. Add one from the chat.",
      page: (page: number, total: number) => `Page ${page} of ${total}`,
      open: "Show the report",
    },
    stoppedEmpty: "The response was stopped before any text was produced.",
    // With the chats service live (NEXT_PUBLIC_API_LIVE): replies come from the backend and are saved.
    live: {
      note: "Replies use Data360 data. Chats are saved to your account.",
      verified: "Verified",
      sourceLine: (name: string) => `Source: ${name}.`,
      sourcesNote: "Verdicts come from the verifier.",
      uploaded: (name: string) => `Added ${name}. Its text is being read.`,
      uploadFailed: "The file could not be uploaded. Please try again.",
      loadFailed: "Your chats could not be loaded. Please reload the page.",
      actionFailed: "The change could not be saved. Please try again.",
      // A reply that failed, by the code the backend sends (docs/api/data360-integration.md, section 11).
      failed: {
        data_source_unavailable: "Data360 is currently unavailable. Please try again in a few minutes.",
        rate_limited: "The request limit has been reached. Please wait briefly before trying again.",
        kill_switch: "Responses are currently disabled.",
        other: "The response could not be completed. Please try again.",
      } as Record<string, string>,
    },
    stoppedNote: "Stopped",
    replyReady: "Response ready.",
    upload: "Upload document",
    uploadType: "Use a TXT, MD, CSV, JSON or PDF file.",
    uploadSize: "The file exceeds 2 MB. Please select a smaller file.",
    uploadFailed: "The file could not be read.",
    uploaded: (name: string) => `Added ${name}. It stays in this tab only.`,
    searchDocuments: "Search documents",
    notRead: "Text not read. PDF text will be extracted by the backend.",
    quote: "Quote in message",
    quoted: (name: string, text: string) => `From "${name}": "${text}"\n\nQuestion: `,
    chatAbout: "New chat",
    noSources: "No sources are available. Submit a question to view the passages that support the response.",
    sourcesNote: "Verdicts will come from the backend. These are sample values.",
    agentLabel: "Workflow agent",
    modelLabel: "Backend model",
    agentNote: "Sample options. Changes apply to the next reply.",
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
    pageTitle: "Report canvas: Development Data Workbench",
  },
  canvas: {
    label: "Report canvas",
    // Drag-to-resize is a pointer shortcut (aria-hidden); the Size control stays the keyboard path.
    // One polite announcement per committed change (R-19).
    announceResized: (title: string, size: string) => `Resized ${title} to ${size.toLowerCase()}`,
    announcePushed: (title: string, others: number) =>
      `Resized ${title}. Moved ${others === 1 ? "1 other widget" : `${others} other widgets`} out of its way, so nothing overlaps.`,
    announceReflowed: (title: string, others: number) =>
      `Resized ${title}. ${others === 1 ? "1 widget beside it was" : `${others} widgets beside it were`} resized to fill the row.`,
    announceMoved: (title: string) => `Moved ${title}`,
    selectPage: (page: number) => `Select page ${page}`,
    movePageUp: (page: number) => `Move page ${page} up`,
    movePageDown: (page: number) => `Move page ${page} down`,
    dragPage: (page: number) => `Drag page ${page} to change its position`,
    announcePageMoved: (from: number, to: number) => `Moved page ${from} to position ${to}`,
    selectPageShort: "Select",
    pageSelected: (page: number) => `Page ${page} selected`,
    pageDeselected: "Page selection cleared",
    deletePageButton: "Delete page",
    deleteBlankPage: (page: number) => `Delete blank page ${page}`,
    announceBlankRemoved: (page: number) => `Removed blank page ${page}`,
    announceBlankAdded: (page: number) => `Added blank page ${page}, selected`,
    announceTemplateOnPage: (name: string, page: number) => `Added ${name} to page ${page}`,
    announceLayoutOnPage: (name: string, page: number) => `Applied ${name} to page ${page}`,
    noRoomToResize: (title: string) => `There is no room to resize ${title} here. Move the widget next to it first.`,
    dimensions: (width: number, height: number) => `${width} by ${height}`,
    announceAddedToPage: (kind: string, page: number) => `Added ${kind} to page ${page}`,
    announcePageFull: (kind: string, page: number) =>
      `Page ${page} has no room left, so ${kind} was added at the end of the report`,
  },
  // The context of the page selected as a whole: in the Add tab (where new widgets go) and in the
  // Properties tab (the page's own details and actions).
  pageContext: {
    addingTo: (page: number) => `Adding to page ${page}`,
    addingToEnd: "Adding to the end of the report",
    addingHintNone: "Select a page on the canvas or in the outline to add widgets onto it.",
    addingHintFull: "This page is full, so new widgets go to the end of the report.",
    roomFor: (size: string) => `Room for a ${size.toLowerCase()} widget or smaller`,
    clear: "Clear page selection",
    title: (page: number) => `Page ${page}`,
    ofPages: (page: number, total: number) => `${page} of ${total}`,
    widgetsHeading: "On this page",
    noWidgets: "This page contains no widgets.",
    selectWidget: (title: string) => `Select ${title}`,
    detailsHeading: "Page details",
    widgetCount: "Widgets",
    room: "Free room",
    roomNone: "None",
    layout: "Page layout",
    layoutNone: "None",
    orientation: "Orientation",
    addHere: "Add a widget here",
    deletePage: "Delete this page",
  },
  layout: {
    toolbarLabel: "Report layout",
    groupLabel: "Layout mode",
    modes: {
      freeform: "Freeform Canvas",
      single: "Single-Page Report",
      multi: "Report pages",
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
    emptyPage: "This page contains no widgets. Add one from the palette to begin the report.",
    // The count of hidden widgets is added only when there is one (R-11).
    widgetsWithHidden: (widgets: string, hidden: number) => `${widgets} (${hidden} hidden)`,
  },
  pageLayout: {
    selectPageHint: "Select a page on the canvas to change only its layout. With no page selected, a layout applies to every page.",
    onPageHint: (page: number) => `Applies to page ${page} only.`,
    title: "Page layouts",
    description: "Arranges your widgets into this grid. You can still resize any widget.",
    groupLabel: "Page layout",
    none: "No layout",
    // Named for what the page does, as the templates are (owner request 2026-12-15).
    presets: {
      full: "Full-page feature",
      two: "Paired comparison",
      three: "Three-way comparison",
      "hero-two": "Lead with two details",
      "hero-three": "Lead with three details",
      "grid-2x2": "Four-part overview",
      "grid-3x2": "Six-part overview",
      "two-three": "Pair with three details",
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
  // The words in the small pictures of pages (templates and layouts). The figures are the World Bank's.
  thumbnail: {
    titles: ["Electricity access worldwide", "Access by region", "Half without access"],
    texts: [
      "In 1998, 73.2% of the world’s population had access to electricity. By 2024, the share had risen to 91.9%.",
      "South Asia reached 99.8% in 2024, whereas Sub-Saharan Africa stood at 55.1%.",
      "In low-income countries, 48.8% of the population had access to electricity in 2024; about half did not.",
    ],
    access: "Access to electricity, %",
    world: "World, % with access",
    life: "Life expectancy, years",
    lifeShort: "Life, years",
    accessAxis: "Access, %",
    with: "With access",
    without: "Without",
    have: "have electricity",
    country: "Group, 2024",
  },
  pageTemplate: {
    // The Canva-like galleries (owner request 2026-12-10).
    search: "Search templates",
    searchLabel: "Search the page templates",
    filterLabel: "Filter templates",
    all: "All",
    categories: { text: "Text", charts: "Charts", data: "Data" },
    noMatch: "No template matches.",
    startTitle: "Select a starting point for your report",
    startText: "Begin with a template, or add widgets from the sidebar. Each widget remains a proposal until the report is generated.",
    startTemplates: "Start with a template",
    // The start modal's close button (owner request 2026-12-10). The sidebar keeps both ways in.
    startClose: "Close and go to the blank canvas",
    guided: "Guided report",
    guidedHint: "Complete a short questionnaire",
    blankPage: "Blank page",
    blankPageHint: "Adds one empty page at the end and selects it.",
    onPageHint: "A template goes onto the selected page when that page is empty.",
    title: "Page templates",
    hint: "Adds a ready-made page at the end. Switches off the page layout.",
    // The template names are PROPOSED (R-35).
    names: {
      "header-charts": "Executive overview",
      "key-figures": "Key indicators summary",
      "data-table": "Statistical table",
      text: "Narrative section",
      chart: "Principal chart",
      "text-chart": "Analytical commentary",
      "text-diagram": "Illustrated commentary",
    } satisfies Record<PageTemplateId, string>,
    descriptions: {
      "header-charts": "Introduces the subject, supported by two charts.",
      "key-figures": "Presents the headline indicators at a glance.",
      "data-table": "Sets out the underlying statistics in full.",
      text: "Provides written context and findings.",
      chart: "Gives prominence to one chart.",
      "text-chart": "Pairs a written interpretation with a chart.",
      "text-diagram": "Pairs written commentary with a visual.",
    } satisfies Record<PageTemplateId, string>,
    // One polite announcement per action (R-19). The widget count comes from `layout.widgets`.
    announce: (name: string, widgets: string) => `Added page template: ${name}, ${widgets}`,
    announceLayoutOff: "Page layout switched off.",
    // Titles and obvious placeholder copy, one entry per widget in reading order. No figures (R-37).
    content: {
      "header-charts": [
        { title: "Header", body: "Placeholder text. Replace it with the page title and a one-line summary." },
        { title: "Bar chart" },
        { title: "Line chart" },
        { title: "Notes", body: "Placeholder text. Replace it with what the two charts show." },
      ],
      "key-figures": [
        { title: "Header", body: "Placeholder text. Replace it with the page title and a one-line summary." },
        { title: "Key figure" },
        { title: "Key figure" },
        { title: "Key figure" },
        { title: "Trend" },
      ],
      "data-table": [
        { title: "Header", body: "Placeholder text. Replace it with the page title and a one-line summary." },
        { title: "Data table" },
        { title: "Notes", body: "Placeholder text. Replace it with notes on the table." },
        { title: "Share" },
      ],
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
    // With the API, the PDF is made by its export job and kept in blob storage (see development-dataworkbench/live).
    hint: LIVE
      ? "Downloads the PDF of the finalised version, made by the API."
      : "The PDF option opens the browser’s print dialog; select Save as PDF. Word and PowerPoint files download immediately.",
    needsFinal: "Finalise the report to download it as PDF, Word, PowerPoint or a web page.",
    // Hidden widgets are excluded from the PDF (R-11).
    allHidden:
      "All widgets are hidden, so there is no content to print. Show a widget in the outline to include it.",
    noWidgets: "The report contains no widgets. Add one from the palette to begin.",
  },
  // Download as PDF, Word or PowerPoint (owner request 2026-12-10, overrides R-36 "PDF only").
  // Dev mode (owner request 2026-12-16; the button was called JSON): while it is on, the report shows as
  // nested JSON, route → page → section → widget, and can be edited there. It follows every widget
  // change, and an applied edit changes the widgets and pages.
  uiTree: {
    open: "Dev mode",
    openLabel: "Dev mode: view and edit the report as JSON",
    title: "Dev mode",
    description:
      "The report as JSON. Changes on the canvas show here at once. Edit the JSON and apply it to change the widgets and pages.",
    counts: (pages: number, sections: number, widgets: number) =>
      `${pages} ${pages === 1 ? "page" : "pages"} · ${sections} ${sections === 1 ? "section" : "sections"} · ${widgets} ${widgets === 1 ? "widget" : "widgets"}`,
    apply: "Apply changes",
    discard: "Discard changes",
    applied: "Changes applied to the report.",
    unchanged: "Nothing to change: the JSON matches the report.",
    discarded: "Changes discarded.",
    unsaved: "Not applied yet. Press Apply changes, or Ctrl+Enter (⌘ Return on a Mac).",
    changedMeanwhile: "The report has changed since you started editing. Apply changes only what you edited and keeps the rest.",
    lockedFinal: "The report is finalised, so its JSON can only be read.",
    lockedBusy: "The report is being generated. The JSON can be edited once it is ready.",
    issuesTitle: "Nothing was applied. Correct this first:",
    moreIssues: (n: number) => `And ${n} more.`,
    issues: {
      syntax: (_path: string, line?: string) =>
        line ? `This is not valid JSON. Check line ${line}.` : "This is not valid JSON. Check the commas, quotes and brackets.",
      readOnly: (path: string) => `${path} cannot be changed here.`,
      unknownField: (path: string) => `${path} is not a field of the report.`,
      expected: (path: string, accepted?: string) => `${path} has a value it cannot take. Accepted: ${accepted ?? ""}`,
      number: (path: string) => `${path}: figures come from the data source and cannot be typed.`,
      position: (path: string) => `${path} follows the order of the widgets on the page. Move the widget in the JSON instead.`,
      unknownWidget: (path: string) => `${path} is not in the report. Add a widget from the Widgets menu, then edit it here.`,
      duplicateWidget: (path: string) => `${path} is in the JSON twice.`,
    },
    copy: "Copy",
    copied: "JSON copied to the clipboard.",
    copyFailed: "The JSON could not be copied. Select the text and copy it manually.",
    download: "Download .json",
    downloaded: (name: string) => `Downloaded ${name}.`,
    close: "Turn off Dev mode",
    codeLabel: "Report JSON",
    viewLabel: "JSON view",
    views: { tree: "Tree", edit: "Edit" },
    expandAll: "Expand all",
    collapseAll: "Collapse all",
    treeInvalid: "The JSON is not valid, so the tree cannot be shown. Open Edit to correct it.",
    empty: "The report contains no widgets. The JSON is populated as widgets are added.",
    routeTitle: "Workspace",
    page: (n: number) => `Page ${n}`,
    canvas: "Canvas",
    row: (n: number) => `Section ${n}`,
    untitledReport: "Untitled report",
  },
  export: {
    download: "Download",
    menuLabel: "Download the report as",
    formats: {
      pdf: { label: "PDF", hint: "Print-ready, with cover, contents, header and footer" },
      docx: { label: "Word (.docx)", hint: "Editable document, same cover, contents, header and footer" },
      pptx: { label: "PowerPoint (.pptx)", hint: "Title slide, contents, one slide per widget" },
      html: { label: "HTML (.html)", hint: "One self-contained web page with contents links, for sharing or a website" },
    },
    working: (format: string) => `Preparing the ${format} file…`,
    done: (file: string) => `${file} is downloaded.`,
    failed: (format: string) => `The ${format} file could not be created. Please try again.`,
    // The document itself.
    untitled: "Untitled report",
    brand: "World Bank Group · Development Data Workbench",
    economies: "Economies",
    period: "Period",
    version: "Version",
    versionValue: (n: number) => `Finalised version ${n}`,
    date: "Date",
    untitledWidget: "Untitled widget",
    contents: "Contents",
    page: "Page",
    pageOf: (n: number, total: number) => `Page ${n} of ${total}`,
    sampleNote: "Contains sample data for the demo: placeholders until the results data is connected.",
    sampleFooter: "Sample data",
    source: (citation: string) => `Source: ${citation}`,
    titleSlideNote: "Prepared with Development Data Workbench",
    emptyReport: "This report contains no visible widgets.",
  },
  outline: {
    paneLabel: "Properties",
    title: "Document outline",
    instructions:
      "Select a widget to bring it into view. With a widget focused, press Alt plus Arrow Up or Alt plus Arrow Down to move it. The buttons also move it, hide or show it, and delete it (Undo brings the last one back). Hidden widgets are left out of the PDF.",
    empty: "The report contains no widgets. Add one from the palette.",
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
    removedManyNotice: (count: string) => `Deleted: ${count}`,
    removedMany: (widgets: string) => `Deleted: ${widgets}`,
    removePage: (page: number, widgets: string) => `Delete page ${page} and its ${widgets}`,
    announceRemovedPage: (page: number, widgets: string) =>
      `Deleted page ${page} and its ${widgets}. Undo is available in the outline.`,
    announceRestoredMany: (widgets: string) => `Restored ${widgets}`,
    undo: "Undo",
    announceRestored: (title: string) => `Restored ${title}`,
  },
  // Loading states (owner request 2026-12-11).
  loading: {
    page: "Loading the page…",
    app: "Loading Development Data Workbench…",
  },
  palette: {
    backHome: "Back to home",
    title: "Widgets",
    hint: "Drag a widget onto the canvas, or choose Add to place it.",
    add: "Add",
    addLabel: (name: string) => `Add ${name}`,
  },
  // A text widget's words fit its card (owner request 2026-12-13): no scrolling in the downloads.
  textFit: {
    full: "The widget is full. Shorten the text or enlarge the widget.",
    overflow: "The text exceeds the available space",
    overflowLong: "Part of the text extends beyond the widget and is excluded from downloads. Shorten the text or enlarge the widget.",
  },
  // The image widget (owner request 2026-12-13).
  image: {
    empty: "No image selected",
    choose: "Choose an image",
    replace: "Replace image",
    remove: "Remove image",
    reading: "Preparing the image…",
    formats: "PNG, JPEG, WebP or GIF, up to 10 MB.",
    wrongType: "This file format is not supported. Please select a PNG, JPEG, WebP or GIF file.",
    tooLarge: "The image exceeds 10 MB. Please select a smaller file.",
    unreadable: "The image could not be read. Please select another file.",
    added: (name: string) => `Image ${name} added.`,
    fieldImage: "Image",
    fieldAlt: "Alt text",
    altHint: "Describe the content of the image for people who cannot see it. Leave this empty only for a decorative image.",
    altMissing: "No alternative text has been provided; screen readers will skip this image.",
    fieldFit: "Fit",
    fits: { contain: "Show the whole image", cover: "Fill the widget (may crop)" },
    creditHint: "Enter the credit or source of the image in the widget’s Source section.",
  },
  kinds: {
    text: { label: "Text", defaultTitle: "Text block" },
    image: { label: "Image", defaultTitle: "Image" },
    richtext: { label: "Rich text", defaultTitle: "Rich text" },
    bar: { label: "Bar chart", defaultTitle: "Bar chart" },
    scatter: { label: "Scatter plot", defaultTitle: "Scatter plot" },
    pie: { label: "Pie chart", defaultTitle: "Pie chart" },
    line: { label: "Line chart", defaultTitle: "Line chart" },
    area: { label: "Area chart", defaultTitle: "Area chart" },
    stat: { label: "Key figure", defaultTitle: "Key figure" },
    stats: { label: "Stats card", defaultTitle: "Stats card" },
    datatable: { label: "Table", defaultTitle: "Table" },
    map: { label: "Country map", defaultTitle: "Country map" },
    narrative: { label: "Text", defaultTitle: "Text" },
    kpi: { label: "Key figure", defaultTitle: "Key figure" },
    chart: { label: "Chart", defaultTitle: "Chart" },
    table: { label: "Table", defaultTitle: "Table" },
    "live-map": { label: "Map", defaultTitle: "Map" },
    "live-image": { label: "Picture", defaultTitle: "Picture" },
  } satisfies Record<WidgetKind, { label: string; defaultTitle: string }>,
  // Texts of the connection to the API (see development-dataworkbench/live).
  live: {
    plan: (indicator: string, economies: string, from: number, to: number) =>
      `${indicator}. ${economies}, ${from} to ${to}.`,
    notVerified: "not verified",
    openClaim: (value: string) => `Evidence for ${value}`,
    verifiedCount: (verified: number, total: number) => `${verified} of ${total} numbers verified`,
    chartType: "Chart type",
    chartTypes: { line: "Line", bar: "Bar", area: "Area", pie: "Pie", scatter: "Scatter" },
    building: {
      title: "Generating the data and layout",
      planning: "Planning the pages and widgets…",
      fetching: (done: number, total: number) =>
        total === 0 ? "Fetching the data…" : `Fetching the data: ${done} of ${total} widgets ready`,
      preview: "The pages you chose, as they will be laid out",
      freeform: "A freeform canvas: the widgets are placed as they come",
    },
    figureView: "Key figures shown",
    figureViews: { one: "One", all: "All" },
    mapNote: (unit: string, year: number) => `${unit ? `${unit}, ` : ""}${year}. The latest year with a value for every economy shown.`,
    imageChoose: "Choose a picture",
    imageReplace: "Replace the picture",
    imageUploading: "Uploading…",
    imageNone: "No picture was chosen.",
    imageMissing: "The picture could not be loaded.",
    imageFailed: "The image could not be uploaded. Please try again.",
    imageAlt: "Text alternative",
    imageAltHint: "Describe the picture for people who cannot see it. Leave it empty if it is only decoration.",
    text: "Text",
    insight: "Insight",
    numbersHint:
      "A number keeps its check mark while it is typed the same way. A new number counts as not verified.",
    dismiss: "Dismiss",
    closed: "The report is finalised and can no longer be edited.",
    nothingToBuild: "Every widget is built. A widget that fails shows its own Retry.",
    addAfterGenerate: "A widget can be added after Generate, until the report is finalised.",
    textOnly: "This report names no indicator, so only a text can be added.",
    proposedHint: "No data are available yet; the content and its source appear after generation. The title and size can be changed now.",
    failedFinal: "The source cannot provide data for this widget. A further attempt will not resolve the issue.",
    hideFailed: "A widget that failed to build cannot be hidden. Delete it instead.",
    source: (database: string, source: string, row: string) => `${database}. ${source}, row ${row}`,
    evidenceFailed: "The evidence for this figure could not be loaded. Please try again.",
    // Said politely: a job that waits to start is not an error.
    waiting: "This task is queued and will start once the preceding work is complete.",
    working: "The report is being prepared. This may take up to a minute.",
    oneAtATime: "Another action is in progress. Please try again once it is complete.",
    periodYears: "Specify the period in years, for example 2019 to 2023.",
    noEconomies: "Specify at least one economy.",
    twoEconomies: "A comparative analysis requires two or more economies.",
    noEconomy: (name: string) => `No economy was found for "${name}".`,
    noIndicator: (name: string) => `No indicator was found for "${name}".`,
    // By the last part of a problem type, or by the code of a job error (R-33). The server's own text is
    // never shown.
    problems: {
      "stale-write": "The report was modified in the meantime, so this change was not saved. Please try again.",
      "wrong-state": "This action is not available in the current state of the report, for example during generation or after finalisation.",
      "not-found": "This item is no longer available. Please reload the page.",
      "usage-cap-reached": "The daily allowance for AI processing has been reached.",
      "ai-work-stopped": "AI processing is currently suspended. Viewing, manual editing and export remain available.",
      "source-unavailable": "The data source did not respond. Please try again shortly.",
      "checks-blocking": "A blocking finding of the checks stops the export of this version.",
      "model-unavailable": "The AI model did not respond. Please try again shortly.",
      "model-answer-refused": "The text could not be generated from the data. Please try again.",
      "no-indicator": "The request names no indicator. Add at least one.",
      "indicator-not-found": "The data source has no such indicator.",
      "no-data": "The data source has no values for this request.",
      "too-many-rows": "The request returns too many values. Please select fewer economies or years.",
      "report-type-not-found": "This report type is no longer available. Please select another.",
    },
    // By error kind, for a problem that has no text above.
    errors: {
      validation: "The input was not accepted. Please review it and try again.",
      conflict: "The report was modified in the meantime. Please try again.",
      access: "This was refused for your account. Sign in again, or ask your administrator for access.",
      kill_switch: "Generation is switched off. Nothing new can start until it is switched back on.",
      unavailable: "The service is unavailable. Please check the connection and try again.",
      unexpected: "An unexpected error occurred. Please try again shortly.",
    } satisfies Record<ErrorKind, string>,
  },
  properties: {
    fieldWidth: "Width",
    fieldHeight: "Height",
    fieldDimensionsHint: (min: number, max: number, minH: number, maxH: number) =>
      `Width ${min} to ${max}, height ${minH} to ${maxH}. You can also drag the right edge, the bottom edge or the corner of a widget. Picking a size above resets both.`,
    proposedHint: "No data yet, so the content and citation appear after Generate. You can change the title, description and size now.",
    title: "Properties",
    emptyTitle: "No widget selected",
    emptyBody: "Select a widget on the canvas to edit it.",
    typeLabel: (kind: string) => `Widget type: ${kind}`,
    fieldTitle: "Title",
    fieldDescription: "Description",
    fieldCitation: "Citation",
    fieldCitationHint: "Shown under the widget as given.",
    fieldSize: "Size",
    fieldSizeHint: "Width on the page: small is a third, medium a half, large the full width.",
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
    fieldBodyHint: "The text must fit the widget. Type in the widget to see where it ends.",
    // Owner request 2026-12-11: Small, Medium, Large (a third, a half and the full page width).
    sizes: {
      third: "Small",
      half: "Medium",
      full: "Large",
    } satisfies Record<WidgetSize, string>,
  },
  // Widget sections and the format bar (owner request 2026-12-11, Canva-style editing).
  sections: {
    names: {
      title: "Title",
      description: "Description",
      content: "Content",
      source: "Source",
    } satisfies Record<SectionId, string>,
    heading: "Sections",
    hint: "Select a text section here or on the widget to format it in the top bar. Use the arrows to reorder it.",
    listLabel: (title: string) => `Sections of ${title}`,
    select: (name: string) => `Format ${name}`,
    moveUp: (name: string) => `Move ${name} up`,
    moveDown: (name: string) => `Move ${name} down`,
    remove: (name: string) => `Remove ${name}`,
    restore: (name: string) => `Restore ${name}`,
    removedHeading: "Removed",
    announceMoved: (name: string, position: number, total: number) => `${name} moved to ${position} of ${total}`,
    announceRemoved: (name: string) => `${name} removed`,
    announceRestored: (name: string) => `${name} restored`,
    // The format bar over the canvas.
    barLabel: (title: string) => `Format ${title}`,
    font: "Font",
    size: "Text size",
    smaller: "Smaller text",
    larger: "Larger text",
    bold: "Bold",
    italic: "Italic",
    align: "Alignment",
    color: "Colour",
    addDescription: "Add a description",
    addSource: "Add a source",
    bodyLabel: "Text",
    families: { sans: "Geist", serif: "Serif", mono: "Geist Mono" } satisfies Record<FontFamily, string>,
    aligns: { start: "Align left", center: "Centre", end: "Align right", justify: "Justify" } satisfies Record<TextAlign, string>,
    colors: { ink: "Body text", muted: "Muted", primary: "Blue", navy: "Navy" } satisfies Record<TextColor, string>,
    moveEarlier: (title: string) => `Move ${title} earlier in the report`,
    moveLater: (title: string) => `Move ${title} later in the report`,
  },
  widget: {
    untitled: "Untitled widget",
    sampleData: "Sample data",
    contentLabel: "Widget content",
    hidden: "Hidden",
    proposed: "Proposed",
    proposedTitle: (kind: string) => `Proposed: ${kind}`,
    proposedBody: "No data yet. Select Generate to fill it in. You can still move, resize or delete it.",
    // The one line an empty widget shows (owner request 2026-12-10).
    proposedEmpty: "No data selected",
    // A data widget whose rows are all gone (owner copy 2026-12-12). `kind` is the widget type.
    noData: (query: string, kind: string) =>
      query ? `There is no existing data for “${query}” in the ${kind}.` : `There is no existing data in the ${kind}.`,
    crashed: "This widget could not be displayed. The rest of the report is not affected.",
    crashedRetry: "Retry",
    edit: (title: string) => `Edit: ${title}`,
    editing: "Editing",
    doneEditing: (title: string) => `Done editing: ${title}`,
    announceDone: (title: string) => `Done editing ${title}`,
    editBusy: "Another widget is being edited. Finish it first with its pencil or Escape.",
    save: "Save",
    cancel: "Cancel",
    saveChanges: (title: string) => `Save changes: ${title}`,
    announceSaved: (title: string) => `Saved changes to ${title}`,
    announceCancelled: (title: string) => `Cancelled editing ${title}`,
    announceEditing: (title: string) =>
      `Editing ${title}. Type into the widget; press Escape or the pencil when done.`,
    remove: (title: string) => `Delete: ${title}`,
    // R-04: under the title, from the server's claims summary (a fixture in sample mode).
    verifiedCount: (verified: number, total: number) => `${verified} of ${total} values verified`,
    // The ticks beside the pencil (owner request 2026-12-14), in place of the Verified and Done chips under
    // the card: one tick when the data has arrived, two when every number is also checked. Hover or focus
    // shows the line below the label.
    ticks: {
      generated: "Generated",
      generatedInfo: "The data for this widget has arrived from the source.",
      verified: "Generated and verified",
      verifiedInfo: (total: number | null) =>
        total
          ? `All ${total} numbers match the source. Select to see the evidence.`
          : "Every number matches the source. Select to see the evidence.",
      label: (title: string, verified: boolean) =>
        verified ? `${title}: generated and verified. Open the evidence` : `${title}: generated`,
    },
    // The actions menu on each widget (R-10). PROPOSED copy (owner request 2026-12-09).
    actions: {
      open: (title: string) => `More actions: ${title}`,
      expand: "Expand",
      resize: "Resize",
      changeVisual: "Change visual",
      refine: "Refine with AI",
      reviewProposal: "Review proposed change",
      evidence: "View evidence",
      evidenceNone: "View evidence (no verified values yet)",
      history: "History (arrives with saved versions)",
      hide: "Hide",
      show: "Show",
      remove: "Delete (undoable)",
      expandTitle: (title: string) => `Expanded: ${title}`,
      expandClose: "Close the expanded view",
      expandHint: "A larger view of this widget. Changes are made on the canvas.",
      announceResized: (title: string, size: string) => `${title} is now ${size.toLowerCase()}`,
      announceVisual: (title: string, kind: string) => `${title} is now a ${kind}`,
      announceHidden: (title: string) => `${title} is hidden and left out of the PDF`,
      announceShown: (title: string) => `${title} is shown again`,
    },
    // J1 step 6: Refine makes a proposal for this one widget; nothing changes until it is accepted.
    proposal: {
      requestTitle: (title: string) => `Refine "${title}"`,
      requestLabel: "What should change?",
      requestHint:
        "Only this widget is sent. You will see the change before anything is replaced. Try: \"show it as a line chart\", \"make it shorter\", or title \"Income since 2019\".",
      requestError: "Describe the required change.",
      cancel: "Cancel",
      propose: "Propose a change",
      reviewTitle: (title: string) => `Proposed change to "${title}"`,
      instruction: (text: string) => `You asked: ${text}`,
      current: "Current",
      proposed: "Proposed",
      changes: {
        visual: (kind: string) => `Shown as a ${kind}, with the same data.`,
        title: "New title.",
        shorter: "Shorter text, cut from the existing text.",
        noted:
          "The simulation could not act on this request, so nothing in the widget changes. A real assistant will rewrite the content.",
      },
      simulated: "Simulated proposal: made in the browser from keywords, not by an assistant.",
      accept: "Accept",
      reject: "Reject",
      stale: "The widget changed after this proposal was made, so it was not applied. Reject it and ask again.",
      pendingChip: "Proposal pending",
      pendingLabel: (title: string) => `Review the proposed change to ${title}`,
      announceAccepted: (title: string) => `Accepted the proposed change to ${title}. A new version was made.`,
      announceRejected: (title: string) => `Rejected the proposed change to ${title}. The widget is unchanged.`,
    },
  },
  auth: {
    signIn: "Sign in",
    signOut: "Sign out",
    signedInAs: (name: string) => `Signed in as ${name}`,
    hello: (name: string) => `Hello, ${name}`,
    checking: "Checking your access",
    deniedTitle: "You do not have access to Development Data Workbench",
    deniedBody:
      "Your account is not authorised to use this tool. Please ask your administrator to grant access, then sign in again.",
    errorTitle: "Your access could not be verified",
    errorBody: "An error occurred while verifying your account. Please try again, or sign out and sign in later.",
    unavailableTitle: "Development Data Workbench is currently unavailable",
    unavailableBody: "The service could not be reached. No data has been lost. Please try again in a few minutes.",
    retry: "Try again",
    reference: (id: string) => `Reference: ${id}`,
  },
  evidence: {
    title: "Evidence",
    close: "Close evidence",
    verified: "Verified",
    openBadge: (title: string) => `Open evidence for ${title}, verified`,
    fieldIndicator: "Indicator",
    fieldEconomy: "Economy",
    fieldPeriod: "Period",
    fieldSource: "Source",
    fieldRetrieved: "Retrieved",
    fieldMethodology: "Methodology",
    fieldValue: "Value",
    fieldUnit: "Unit",
    fieldLink: "Link",
    linkLabel: (title: string) => `Open the source page for ${title} (opens in a new tab)`,
    fixtureNote: "Sample evidence. These values are a fixture, not verifier output.",
    // The widget's provenance (design 6.3 anatomy).
    provenanceTitle: "About this widget",
    fieldAuthorship: "Made by",
    fieldCreatedBy: "Created by",
    fieldVerifiedBy: "Verified by",
    fieldRefreshed: "Last refreshed",
    fieldVersion: "Version",
    authorship: {
      generated: "Generated",
      "user-edited": "Generated, then edited",
      "user-authored": "Written by hand",
    },
    createdBy: (name: string, when: string) => (when ? `${name}, ${when}` : name),
    unknownPerson: "Not recorded",
    notReviewed: "Not reviewed yet",
    notRefreshed: "Not refreshed yet",
    noVersion: "Not recorded",
    versionNote: "The version is a sample identifier until the server records widget versions.",
    meaning:
      "A badge means the displayed number matches the value of its claim under the stated policy. It does not mean the indicator is the right one, or that the sentence interprets the number correctly.",
  },
  // The rich text widget and its section editor in the properties panel.
  richText: {
    sectionLabel: (n: number) => `Section ${n}`,
    empty: "No sections yet. Add one in the properties.",
    editorTitle: "Sections",
    editorHint: "Select a section to format it. Formatting applies to the whole section.",
    formatting: (n: number) => `Formatting for section ${n}`,
    section: (n: number, type: string) => `Section ${n}: ${type}`,
    sectionText: (n: number) => `Text of section ${n}`,
    listHint: "One item per line.",
    type: "Type",
    font: "Font",
    size: "Size",
    sizeUp: "Larger text",
    sizeDown: "Smaller text",
    sizeValue: (px: number) => `${px} px`,
    bold: "Bold",
    italic: "Italic",
    underline: "Underline",
    align: "Alignment",
    color: "Colour",
    moveUp: (n: number) => `Move section ${n} up`,
    moveDown: (n: number) => `Move section ${n} down`,
    duplicate: (n: number) => `Duplicate section ${n}`,
    remove: (n: number) => `Delete section ${n}`,
    add: "Add section",
    types: {
      heading1: "Heading",
      heading2: "Subheading",
      paragraph: "Paragraph",
      bullets: "Bulleted list",
      numbered: "Numbered list",
      quote: "Quote",
    },
    families: { sans: "Geist", serif: "Serif", mono: "Geist Mono" },
    aligns: { start: "Align left", center: "Centre", end: "Align right", justify: "Justify" },
    colors: { ink: "Body text", muted: "Muted", primary: "Blue", navy: "Navy" },
    // The sections a new rich text widget starts with.
    starter: [
      { type: "heading1", text: "Key findings" },
      {
        type: "paragraph",
        text: "Write the main point here. Click a section to format it in the top bar; use the pencil to type.",
      },
      { type: "bullets", text: "First point\nSecond point\nThird point" },
    ] as const,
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
    statPeriod: (period: string) => `Period: ${period}`,
    statsMore: (count: number) => `${count} more in the table view`,
    mapLabel: (title: string) => `${title}: world map`,
    mapLoading: "Loading the map…",
    mapFailed: "The map could not be loaded. The values are in the data table.",
    mapViewLabel: "Map view",
    mapViewData: "Data region",
    mapViewWorld: "World",
    mapCountryHeader: "Economy",
    mapNoData: "No data",
    mapLegend: "Legend",
    // Shown under the map: the focused or hovered tile, else a hint.
    mapHint: "Hover over a shaded country, or tab to it, to see its value.",
    mapTile: (name: string, code: string) => `${name} (${code})`,
    mapNotOnGrid: (codes: string) =>
      `Too small to draw or not recognised: ${codes}. They are in the data table.`,
    mapCodeHint: "Use economy codes as labels, for example KEN or BRA.",
    // The description a generated widget gets when it has none (R-37: says the values are sample).
    sampleDescription: (economies: string[], years: number[]) => {
      const who =
        economies.length <= 2
          ? economies.join(" and ")
          : `${economies.slice(0, 2).join(", ")} and ${economies.length - 2} more`;
      const when =
        years.length === 0 ? "" : years.length === 1 ? `, ${years[0]}` : `, ${years[0]} to ${years[years.length - 1]}`;
      return `Sample values for ${who}${when}, generated from the request. Not real data.`;
    },
  },
};
