# Development Data Workbench editor design direction

Put the report page at the center of the editor. Give authors a clear view of their content, where a new insight will go, and how the result will look. Use the same editor for report pages, web sections, and slides.

## Editor layout

| Area | Proposed design |
| --- | --- |
| Header | Use a compact white bar with the product name, document title, and **Preview**. In Preview, show the export or publish action for the current format. |
| Left panel | Use **Outline** and **Insert** in one panel. Show pages, named sections, and widgets in Outline. Show saved insights, section layouts, and basic elements in Insert. A click in the outline selects the same item on the canvas. |
| Canvas | Use a pale blue-gray work area, a faint grid outside the page, and a white page with a small shadow. Use **Page** for detailed work and **Overview** to check the sequence. |
| Right panel | Keep the panel width stable when the selection changes. Show the selected item's type and the name of its parent. Give a section layout controls. Give an insight controls for its placement and source. Let authors collapse the panel for more space. |
| Preview | Remove editing marks and show the result at its intended size. Show page breaks for print, screen sizes for HTML, and the slide frame for presentations. |

Use the project's World Bank direction. Keep the product mark navy, actions and selections deep blue, and tool surfaces white or pale blue-gray. Use one sans-serif type family. Start with a 32 px page title, 16 px section headings, and 13 px editor labels. Keep toolbars flat. Use one thin blue outline for the current selection and a lighter dashed outline for a section that can accept a drop.

## Atomic elements and reusable insights

Apply Elementor's distinction between **elements**, **containers**, and **shared styles**. Keep these concepts visible through Insert, Outline, and Properties. [Elementor Atomic Editor walkthrough](https://elementor.com/help/get-started-with-the-elementor-editor-v4/) · [Structure tree](https://elementor.com/help/navigator/) · [Default styles](https://elementor.com/help/how-to-define-default-styles-for-atomic-elements-in-elementor/)

| Level | What authors do | What the editor shows |
| --- | --- | --- |
| **Element** | Insert a heading, text, a divider, or an image. | The element type and its local appearance controls. |
| **Insight** | Insert a saved chart, table, map, or number with its finding, context, and source. | One named object in the outline. Show the finding and data on the page. Show source details in the inspector. |
| **Section** | Arrange related insights and elements together. | A name and a layout such as **Stacked**, **Two columns**, or **Free placement**. Show the target and the new position before the drop. |
| **Page or slide** | Place sections in reading or presentation order. | A frame with a title in Outline and a thumbnail in Overview. |
| **Output** | Preview the report, HTML, or slides. | The same content in a layout that fits the format. |

Give placements style presets from the document theme. Let authors adjust a placement or apply a local style. In Properties, label shared and local styles with text so authors can see the scope of a change. Keep a separate action for updating the insight itself. [Elementor shared and local classes](https://elementor.com/help/classes-in-elementor-2/) · [Foleon chart reuse](https://www.foleon.com/knowledge/data-viz) · [Flourish source and slide changes](https://helpcenter.flourish.studio/hc/en-us/articles/8761559998351-Creating-a-story)

## What to take from each reference

| Reference | Apply this pattern |
| --- | --- |
| **Elementor** | Name and nest elements in the outline. Expose shared presets and local styles in the inspector. [Structure tree](https://elementor.com/help/navigator/) · [Shared styles](https://elementor.com/help/classes-in-elementor-2/) |
| **Foleon** | Make the selection level clear. A click on a section selects the whole section. A click on a widget shows its own outline and properties. [Selection examples](https://www.foleon.com/knowledge/pages-blocks-columns-and-elements) |
| **Infogram** | Put frequent actions near the selected widget. Keep the rest in Properties. Use direct controls for moving and resizing. [Canvas controls](https://support.infogram.com/hc/en-us/articles/360000539854-Adding-moving-and-layering-objects) · [Contextual toolbar](https://infogram.com/blog/edit-visual-elements-faster-with-the-new-floating-toolbar/) |
| **Observable Canvases and Miro** | Let authors position work freely. Give each named frame an explicit place in the outline so the spatial layout and reading sequence can serve different purposes. [Canvas-to-dashboard demo](https://www.youtube.com/watch?v=4mjMKxjOTHk) · [Miro frames](https://help.miro.com/hc/en-us/articles/360018261813-Frames) |
| **Hex** | Show available insights beside the canvas. When an author drops an insight into a row, show how the editor will make room for it. [App Builder](https://learn.hex.tech/docs/share-insights/apps/app-builder) |
| **Datawrapper** | Give the insight a title that states the finding. Put the source directly below the graphic and keep the explanation with it. [Chart anatomy](https://www.datawrapper.de/docs/annotate-tab) |
| **Flourish** | Keep the source visualization linked. Let one placement show a different annotation or view when its story needs it. [Story editor](https://helpcenter.flourish.studio/hc/en-us/articles/8761559998351-Creating-a-story) |
| **Google Data Studio** | Let sections move as units. Show when a filter applies to one section and which widgets it affects. [Responsive sections](https://docs.cloud.google.com/data-studio/create-a-responsive-report) |
| **Figma Slides** | Use a thumbnail overview for changes to the sequence and a focused view for changes within a page or slide. [Slide and grid views](https://help.figma.com/hc/en-us/articles/24170630629911-Explore-Figma-Slides) |
| **Gamma and Framer** | Default to structured layouts that resize together. Offer free placement for a deliberate overlap or exact alignment. [Gamma grid and freeform](https://help.gamma.app/en/articles/17572896-how-do-grids-and-freeform-editing-work-in-gamma) · [Framer stacks and frames](https://www.framer.com/academy/lessons/frames-vs-stacks) |
| **Shorthand and the Atlas of Global Development** | Give each web section one question. Use a clear heading, a short explanation, and space for readers to inspect the chart. Preview the result at desktop and phone sizes. [Shorthand editor](https://shorthand.com/features/editor-and-layout/) · [World Bank story](https://data360.worldbank.org/en/atlas/global-progress/) |

## What to implement first

1. **Make the current canvas easier to read.** Soften the canvas grid and reduce the page corner radius. Keep the tool surfaces neutral. Put the report title, current page, and Preview in stable positions. Use the existing page, outline, and widget components for the first pass. [Current editor](src/atlas/features/editor/EditorScreen.tsx) · [Canvas styling](src/atlas/canvas/reactflow/canvas.module.css)
2. **Make selection and placement clear.** Match the canvas selection to the outline. Give sections a label and a visible drop target. Show where an inserted insight will land. Add keyboard actions to insert and move items through the outline. Build on the existing section model and canvas drop logic. [Outline](src/atlas/features/editor/OutlinePanel.tsx) · [Section model](src/atlas/domain/studio-widget.ts) · [Canvas drop logic](src/atlas/canvas/reactflow/ReactFlowCanvas.tsx)
3. **Make reuse and preview part of the main workflow.** Let an author insert a saved insight, pick a section layout, and check the result in Preview. Then add the overview and the HTML and slide views. Use one insight source and give each output its own placement, size, and display style.

Check the design with one task. Ask an author to open a report, find an insight, place it in a section, change that section to two columns, and preview the page. The author must be able to identify the current selection and find the insight's source.

This direction comes from public reference material and the current editor source. The concept illustrates the proposed report editor with sample data.
