# DATA-ANALYTIX: PRD and User Stories

## Product Vision & Experience Principles
1. **Owner / VIP Persona First**: Every surface—from the interactive Board View to exported 13-slide PPTX and PDF board decks—must feel cohesive, authoritative, and effortless for a C-suite or business owner reviewing quarterly or monthly operations.
2. **First Impression Above the Fold (Experience Principle 2)**: After dataset upload or template selection, Board View must immediately present **4–6 KPIs, 2–3 charts, and one executive narrative above the fold** at `1440 px`, `1280 px`, and `1024 px` viewports, with zero empty panels across all 14 industry packs.
3. **Truthful Numbers & Honest Performance Copy**: Never display invented metrics, synthetic trends, or unverified millisecond latency claims. Every displayed KPI, comparison, and benchmark must derive from actual dataset columns or a reproducible CI benchmark script.
4. **Strict Visual Discipline**:
   - **Additive only**: Classic dashboard and existing workflows remain intact.
   - **Semantic tokens only**: All surfaces, text, borders, and accents must use semantic CSS custom properties (`node scripts/check-colors.mjs` passes with 0 violations) across dark and light modes at WCAG AA contrast.
   - **Unified Design System**: One spacing scale (`4 / 8 / 12 / 16 / 24 / 32 / 48 px`), one type scale (`12 / 14 / 16 / 20 / 28 / 40 px`), 3 border radii (`--radius-sm: 6px`, `--radius-md: 10px`, `--radius-lg: 14px`), 2 elevation shadows (`--elevation-1`, `--elevation-2`), and one icon style (`lucide-react` 1.75px stroke).
   - **Performance Budget**: Eager JavaScript bundle `<= 150 kB` gzip; no new dependencies.

---

## Core User Stories

### Story B1 — Board View First Impression
- **As an** Owner / VIP user landing on Board View after uploading data or selecting any of the 14 industry packs,
- **I want** to see 4–6 headline KPIs, 2–3 key charts, and 1 concise executive narrative above the fold at `1440 px`, `1280 px`, and `1024 px`,
- **So that** I can grasp business performance immediately without scrolling past oversized banners or encountering empty placeholder panels.

### Story C3 — Key Influencers Compact Fallback
- **As an** executive viewing a dataset with fewer than 30 rows or insufficient variance for multivariable driver regression,
- **I want** Key Influencers to render a compact one-line note explaining the sample threshold without leaving an empty panel or blank grid column,
- **So that** the boardroom layout stays dense and free of dead space.

### Story E1 — PPTX Slide 11 Action Table & Overlap Detection
- **As an** executive exporting a 13-slide PPTX deck,
- **I want** the Slide 11 (`Recommended Actions — Owner, Timeline & Impact`) action table to be sized cleanly to its rows (up to 4 high-priority actions) with the three supporting decision-lens cards positioned clearly below it,
- **So that** the table never sits under or overlaps the three cards in PowerPoint, Keynote, or LibreOffice Impress, and `estimateSlideOverflow` automatically detects any shape-over-shape bounding-box overlap.

### Story E2 — PPTX Slide 1 Clean Executive Cover
- **As an** executive opening Slide 1 (`Cover`) of the board deck,
- **I want** Slide 1 to present the report title, a short executive headline (`soWhat`), and the 5-row dataset scope table without repeating the 4 KPI tiles from Slide 3,
- **So that** the cover slide is clean, focused, and non-redundant.

### Story E3 — Honest Chart Types & Chronological Time Ordering
- **As an** analyst or executive reviewing charts and tables in Board View and exported decks,
- **I want** charts with fewer than 5 data points to render as a bar or line chart instead of a filled area chart, and every time/date axis in every chart and table to be ordered chronologically ascending (oldest to newest),
- **So that** sparse series are never distorted by large filled polygons and temporal trends always read left-to-right.

### Story F6 — Non-Intrusive Guided Tour
- **As a** first-time user at `1024 px` (or any desktop/mobile viewport),
- **I want** the guided tour to be immediately skippable with the `Esc` key and positioned so the popover card never covers the control it explains,
- **So that** I can inspect the highlighted UI control clearly or dismiss the tour instantly via keyboard.
