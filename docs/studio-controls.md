# ZeroLens studio controls

The shared stylesheet is [studio-controls.css](../src/studio-controls.css), loaded by the main app. Use these tokens for studio navigation and primary generation and playback controls. Keep error, stop, success, and billing states distinct.

| Role | CSS token | Value |
| --- | --- | --- |
| Navigation surface and raised button ink | --zl-nav | #0A0B0E |
| Inactive icon detail | --zl-icon | #94A3B8 |
| Inactive label | --zl-label | #A1A1AA |
| Active icon, label and marker | --zl-accent | #D5FF40 |
| Selected surface | --zl-selected | 8% accent |
| Metallic highlight and focus ring | --zl-pearl | #E2E8F0 |

## Navigation

Edit [studioItems.js](../src/components/panels/studioItems.js) for shared destinations and labels. Match each destination ID to a silhouette in [StudioIcon.jsx](../src/components/panels/StudioIcon.jsx). Inactive artwork uses brushed silver with dark cutouts. Selected artwork uses lime with a brighter top edge. Use aria-current="page" and a visible marker for selection.

The 224px desktop sidebar uses 25px icons and 14px labels. The 84px compact rail uses 28px icons and 11.5px labels. The user controls the width with Expand and Collapse. Keep the selected tool in view after switching widths. The mobile bar uses 26px icons and 11–11.5px labels. Edits, AI, Cinema, Image and Templates stay visible (with Voice moved into More). More opens a native dialog for other available destinations. Check the selected item, Escape, focus return and the 320px layout when changing labels.

## Raised buttons

Use data-zl-action="generate" on primary generation buttons and data-zl-action="play" on playback buttons. Keep dimensions, content, credit amounts, accessible names, loading indicators and handlers in each component. For a control that switches to Stop or Cancel, remove the attribute in that state. Keep the native disabled property.

The raised face grades from #EBFF80 through the brand accent to #A6D519. The lower edge is #5D7D05, 3px deep for Generate and 2px for Play. Both compress to 1px when pressed. Disabled buttons lose their glow and saturation. Test keyboard focus, long labels and cost badges alongside the Edits and Character references.

The Edits workspace switch uses the navigation palette. Generate Motion selects a workspace. The Generate button inside that workspace starts the job. The Edits dock uses 20px icons, 10px labels and a lime underline. Cue opens the teleprompter. The desktop account and settings controls share the same selection colors.
