# Duolingo — Style Reference
> Playground Starter Kit

**Theme:** light

The design feels like an energetic, gamified classroom. Its core is built on a trinity of exuberant choices: the plump, ultra-rounded 'Feather' headline font, the vibrant 'Duo Green' that saturates all primary actions and logos, and the cast of charming, blob-like character illustrations. The layout uses vast white space as a clean canvas, making these colorful elements pop. A signature detail is the 3D-style button, which uses a solid bottom shadow to feel tactile and pressable, a stark contrast to the otherwise flat UI. The entire experience is crafted to feel fun, friendly, and encouraging, turning language learning from a chore into a game.

## Tokens — Colors

| Name | Value | Token | Role |
|------|-------|-------|------|
| Duo Green | `#58cc02` | `--color-duo-green` | Primary CTAs, logos, headlines, interactive highlights — the brand's key signifier of action and identity. |
| Sky Blue | `#1cb0f6` | `--color-sky-blue` | Secondary outline buttons, inline text links — provides a clear, alternative interactive cue. |
| Duo Green Light | `#d7ffb8` | `--color-duo-green-light` | Background tints for highlighted or active states, often paired with Duo Green. |
| Sunshine Yellow | `#ffc700` | `--color-sunshine-yellow` | Used exclusively within illustrations for pops of warmth and energy. |
| Grape Soda | `#a570ff` | `--color-grape-soda` | Used exclusively within illustrations as a cool, playful accent. |
| Bubblegum Pink | `#cc348d` | `--color-bubblegum-pink` | Used exclusively within illustrations for vibrant, friendly details. |
| Snow White | `#ffffff` | `--color-snow-white` | Page backgrounds, button text, card surfaces. |
| Cloud Gray | `#e5e5e5` | `--color-cloud-gray` | Borders for secondary buttons and dividers. |
| Silver | `#afafaf` | `--color-silver` | Placeholder text, disabled states, secondary info text. |
| Graphite | `#777777` | `--color-graphite` | Body copy, descriptive text. |
| Charcoal | `#4b4b4b` | `--color-charcoal` | Subheadings, secondary headlines. |
| Almost Black | `#3c3c3c` | `--color-almost-black` | Primary body and UI text. |

## Tokens — Typography

### feather — Used exclusively for large, impactful headlines (H1, H2). Its extremely rounded, heavy, and slightly condensed character gives the brand its signature playful and confident voice. · `--font-feather`
- **Substitute:** Fredoka One, Baloo 2
- **Weights:** 700
- **Sizes:** 48px, 64px
- **Line height:** 1.20
- **Letter spacing:** -0.02em
- **Role:** Used exclusively for large, impactful headlines (H1, H2). Its extremely rounded, heavy, and slightly condensed character gives the brand its signature playful and confident voice.

### din-round — The workhorse font for all UI text, body copy, and buttons. The noticeably wide letter-spacing (`0.053em`) is a key trait, creating a very open and readable texture. Weight 700 is used for buttons and emphasized text. · `--font-din-round`
- **Substitute:** Nunito Sans, Varela Round
- **Weights:** 500, 700
- **Sizes:** 13px, 14px, 15px, 17px, 19px, 32px
- **Line height:** 1.15-1.47
- **Letter spacing:** 0.053em
- **Role:** The workhorse font for all UI text, body copy, and buttons. The noticeably wide letter-spacing (`0.053em`) is a key trait, creating a very open and readable texture. Weight 700 is used for buttons and emphasized text.

### Type Scale

| Role | Size | Line Height | Letter Spacing | Token |
|------|------|-------------|----------------|-------|
| caption | 13px | 1.4 | 0.69px | `--text-caption` |
| body | 15px | 1.4 | 0.8px | `--text-body` |
| heading-sm | 19px | 1.2 | 1.01px | `--text-heading-sm` |
| heading | 32px | 1.2 | 1.7px | `--text-heading` |
| heading-lg | 48px | 1.2 | -0.96px | `--text-heading-lg` |
| display | 64px | 1.2 | -1.28px | `--text-display` |

## Tokens — Spacing & Shapes

**Base unit:** 4px

**Density:** comfortable

### Spacing Scale

| Name | Value | Token |
|------|-------|-------|
| 8 | 8px | `--spacing-8` |
| 12 | 12px | `--spacing-12` |
| 16 | 16px | `--spacing-16` |
| 24 | 24px | `--spacing-24` |
| 32 | 32px | `--spacing-32` |
| 40 | 40px | `--spacing-40` |
| 48 | 48px | `--spacing-48` |
| 64 | 64px | `--spacing-64` |
| 80 | 80px | `--spacing-80` |
| 96 | 96px | `--spacing-96` |

### Border Radius

| Element | Value |
|---------|-------|
| cards | 12px |
| inputs | 12px |
| buttons | 12px |

### Layout

- **Page max-width:** 1140px
- **Section gap:** 80-120px
- **Card padding:** 24px
- **Element gap:** 16px

## Components

### Green Headline
**Role:** Feature section titles like 'free. fun. effective.'

Uses the 'feather' font at 48px or 64px with '700' weight and tight letter-spacing (-0.02em). The color is 'Duo Green' ('#58cc02'), making it a vibrant focal point.

### Character Illustration
**Role:** Visual anchors for every major page section.

Large, organic vector illustrations featuring diverse, playful characters. Built with a palette of 'Duo Green', 'Sunshine Yellow', 'Grape Soda', and 'Bubblegum Pink'. They are flat but use simple layering and occasional gradients for depth.

### Inline Text Link
**Role:** Clickable text within a paragraph.

Text is colored 'Sky Blue' ('#1cb0f6') and often includes a subtle underline on hover. It uses the standard 'din-round' body font.

### AWANA Attendance Diamonds
**Role:** Four-diamond attendance reward progress beside each AWANA child name.

Show exactly four 20px diamond outlines in one non-wrapping row. Empty diamonds use 'Silver' (`#afafaf`) on white. Each recorded attendance fills one seventh of the next diamond with 'Sky Blue' (`#1cb0f6`), so seven attendances complete one diamond and all four diamonds represent 28 attendances. A completed diamond contains a dark blue (`#075985`) check mark to distinguish completion from partial progress without relying on color alone. Keep the group beside the child name when space allows; on narrow screens, wrap the entire diamond group below the name without shrinking the attendance controls, and expose the attendance count, completed diamonds, and current n/7 progress as accessible text.

The four diamonds share one button with a minimum 44px height. Hover or keyboard focus reveals an informational tooltip; clicking or tapping pins it. Show all four ordinal positions with x/7 counts and completed/in-progress/waiting labels, plus the attendance remaining until the next completion. Use a white, 12px-rounded surface with a subtle blue border and dark readable text. Keep the tooltip within the viewport and linked to the trigger while scrolling. Allow pointer movement into the tooltip, and dismiss on repeated tap, outside press, Escape or focus exit. Opening these details must not expand the parent attendance card or change attendance data.

### Teacher Login Group Selector
**Role:** Choose the ministry group before choosing the active teacher for the first login.

Place the two-option `초등부`/`AWANA` segmented selector above the teacher field. Each option has a minimum 44px touch target, the selected option uses a white surface with 'Seed Green' emphasis, and changing the option keeps the modal visible while the selected group's teacher list loads or is empty.

### Language Flag Item
**Role:** Used in the language selector list.

A small rectangular flag icon followed by uppercase text (e.g., 'ENGLISH') in 'Graphite' ('#777777'). Uses the 'din-round' font. The whole item is a link.

## Do's and Don'ts

### Do
- Use 'Duo Green' '#58cc02' for all primary CTAs and brand-voice headlines.
- Apply a 12px border-radius to all interactive UI components like buttons and inputs.
- Use the 'feather' font exclusively for large, impactful headlines (48px+).
- Create depth on primary buttons with a solid, darker green bottom 'shadow' (e.g., `box-shadow: 0 4px 0 #3f8f01`).
- Pair every major content section with a large, on-brand character illustration.
- Use 'Sky Blue' '#1cb0f6' for all secondary interactive elements like outline buttons and text links.
- Set body copy and UI text with 'din-round' and its distinctive `letter-spacing: 0.053em`.

### Don't
- Don't use sharp corners on any UI element.
- Don't use any color other than 'Duo Green' '#58cc02' for the main 'Get Started' action.
- Don't use the 'feather' headline font for small text or body copy.
- Don't apply traditional `box-shadow` for elevation on panels or cards.
- Don't create text links in any color other than 'Sky Blue' '#1cb0f6'.
- Don't use system fonts; the custom 'feather' and 'din-round' styles are integral to the brand.
- Don't design a section without considering its accompanying illustration.

## Elevation

The system is intentionally flat, avoiding traditional shadows for elevation. Depth is created exclusively on primary buttons using a solid, darker-hue bottom border (emulated via `box-shadow`) that mimics a physical button pad. All other elements like cards and containers remain flat on the Snow White page background.

## Imagery

The visual language is defined by a universe of custom vector illustrations. These are not decorative; they are central characters. The style is flat, friendly, and organic, featuring blobby shapes, simple features, and a diverse cast of people and mascots. The color palette for illustrations is an extension of the brand's core colors, adding warm yellows, purples, and pinks. These illustrations are large, often taking up half the screen width, and are always paired with a key message or feature, making the abstract concepts of learning feel tangible and fun.

## Layout

The site uses a centered, max-width layout (approx. 1140px) on an expansive white background. The hero section is asymmetric, with a large illustration on the left and a text block with CTAs on the right. Below the hero, the page flows in generous, vertically-spaced sections. Most sections are either single-column centered text blocks or two-column layouts that alternate between `illustration-left, text-right` and vice-versa. There are no colored background containers; the content and illustrations 'float' on the white page, creating an open, airy, and focused structure.

## Agent Prompt Guide

### Quick Color Reference
- **Page Background**: `#ffffff` (Snow White)
- **Primary Text**: `#3c3c3c` (Almost Black)
- **Primary CTA**: `#58cc02` (Duo Green)
- **Secondary Action**: `#1cb0f6` (Sky Blue)
- **Borders**: `#e5e5e5` (Cloud Gray)

### Example Component Prompts
1. **Primary Button**: "Create a button with 'GET STARTED' text. Background is '#58cc02', text is '#ffffff'. Use a 12px border-radius. Font is 'din-round' at 15px, weight 700. Padding is 16px 32px. Add a `box-shadow: 0 4px 0 #3f8f01`."
2. **Headline**: "Create a headline 'free. fun. effective.'. Font is 'feather' at 64px, weight 700. Color is '#58cc02'. Set letter-spacing to -1.28px."
3. **Outline Button**: "Create an outline button with 'I ALREADY HAVE AN ACCOUNT' text. Background is transparent. Text color is '#1cb0f6'. Border is 2px solid '#e5e5e5'. Use a 12px border-radius. Font is 'din-round' at 15px, weight 700. Padding is 14px 24px."

## Similar Brands

- **Headspace** — Nearly identical philosophy of using friendly, rounded illustrations and a soft, approachable UI to demystify a complex topic.
- **Kahoot!** — Shares the gamified learning aesthetic, with bold primary colors, simple UI, and a focus on fun.
- **Mailchimp** — Pioneered the use of quirky, brand-defining illustrations and a single-color identity (yellow) in a similar way Duolingo uses green.
- **Discord** — Employs a custom super-rounded font ('gg sans') and mascot-driven illustrations to create a similarly playful and community-focused atmosphere.

## Quick Start

### CSS Custom Properties

```css
:root {
  /* Colors */
  --color-duo-green: #58cc02;
  --color-sky-blue: #1cb0f6;
  --color-duo-green-light: #d7ffb8;
  --color-sunshine-yellow: #ffc700;
  --color-grape-soda: #a570ff;
  --color-bubblegum-pink: #cc348d;
  --color-snow-white: #ffffff;
  --color-cloud-gray: #e5e5e5;
  --color-silver: #afafaf;
  --color-graphite: #777777;
  --color-charcoal: #4b4b4b;
  --color-almost-black: #3c3c3c;

  /* Typography — Font Families */
  --font-feather: 'feather', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-din-round: 'din-round', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;

  /* Typography — Scale */
  --text-caption: 13px;
  --leading-caption: 1.4;
  --tracking-caption: 0.69px;
  --text-body: 15px;
  --leading-body: 1.4;
  --tracking-body: 0.8px;
  --text-heading-sm: 19px;
  --leading-heading-sm: 1.2;
  --tracking-heading-sm: 1.01px;
  --text-heading: 32px;
  --leading-heading: 1.2;
  --tracking-heading: 1.7px;
  --text-heading-lg: 48px;
  --leading-heading-lg: 1.2;
  --tracking-heading-lg: -0.96px;
  --text-display: 64px;
  --leading-display: 1.2;
  --tracking-display: -1.28px;

  /* Typography — Weights */
  --font-weight-medium: 500;
  --font-weight-bold: 700;

  /* Spacing */
  --spacing-unit: 4px;
  --spacing-8: 8px;
  --spacing-12: 12px;
  --spacing-16: 16px;
  --spacing-24: 24px;
  --spacing-32: 32px;
  --spacing-40: 40px;
  --spacing-48: 48px;
  --spacing-64: 64px;
  --spacing-80: 80px;
  --spacing-96: 96px;

  /* Layout */
  --page-max-width: 1140px;
  --section-gap: 80-120px;
  --card-padding: 24px;
  --element-gap: 16px;

  /* Border Radius */
  --radius-xl: 12px;

  /* Named Radii */
  --radius-cards: 12px;
  --radius-inputs: 12px;
  --radius-buttons: 12px;
}
```

### Tailwind v4

```css
@theme {
  /* Colors */
  --color-duo-green: #58cc02;
  --color-sky-blue: #1cb0f6;
  --color-duo-green-light: #d7ffb8;
  --color-sunshine-yellow: #ffc700;
  --color-grape-soda: #a570ff;
  --color-bubblegum-pink: #cc348d;
  --color-snow-white: #ffffff;
  --color-cloud-gray: #e5e5e5;
  --color-silver: #afafaf;
  --color-graphite: #777777;
  --color-charcoal: #4b4b4b;
  --color-almost-black: #3c3c3c;

  /* Typography */
  --font-feather: 'feather', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-din-round: 'din-round', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;

  /* Typography — Scale */
  --text-caption: 13px;
  --leading-caption: 1.4;
  --tracking-caption: 0.69px;
  --text-body: 15px;
  --leading-body: 1.4;
  --tracking-body: 0.8px;
  --text-heading-sm: 19px;
  --leading-heading-sm: 1.2;
  --tracking-heading-sm: 1.01px;
  --text-heading: 32px;
  --leading-heading: 1.2;
  --tracking-heading: 1.7px;
  --text-heading-lg: 48px;
  --leading-heading-lg: 1.2;
  --tracking-heading-lg: -0.96px;
  --text-display: 64px;
  --leading-display: 1.2;
  --tracking-display: -1.28px;

  /* Spacing */
  --spacing-8: 8px;
  --spacing-12: 12px;
  --spacing-16: 16px;
  --spacing-24: 24px;
  --spacing-32: 32px;
  --spacing-40: 40px;
  --spacing-48: 48px;
  --spacing-64: 64px;
  --spacing-80: 80px;
  --spacing-96: 96px;

  /* Border Radius */
  --radius-xl: 12px;
}
```


## Elementary Long Absence

Use a compact `장결` badge with a pale Sky Blue background and readable dark blue text. Keep the child name and attendance buttons easy to scan; do not dim or shrink the attendance controls.

Place native checkboxes aligned to the right of the roster totals row: `장결포함` in attendance, `장결` in the children list. Give the full label a minimum 44px height, preserve keyboard focus, and let the header wrap on narrow screens. The existing-child detail modal places two equal-width panels side by side: `장기결석` and `비활동`, each with independent immediate-save feedback and retry. Use short wrapping descriptions, minimum 44px checkbox labels, and preserve this readable two-column layout from 360px. Mark inactive children with a neutral gray `비활동` badge and keep them last in the children list.

The elementary report donut uses Duo Green for `활동` and Sky Blue for `장결`, with the total count centered inside the ring. Exclude inactive children from all three counts and omit the click-instruction footer. Pair both colors with text and counts. Clicking the blue segment or the minimum 48px legend button opens the existing report-detail sheet; keyboard users use the native legend button and focus returns there after dismissal. Keep the same avatar/list/copy layout as weekly attendee details. An empty roster shows a gray ring and 0, while an all-absent roster shows a complete blue ring.
## Weekly QT Quiz Projection

Use a checkmark alongside the revealed answer number. Keep both language lines in the option's accessible name. In the teacher roster, a mixed checkbox represents a partially selected grade band and filtered bulk actions apply to visible children.

Before projection, open a native `참여 아이들` dialog in the teacher screen. Use lower/upper-grade columns (one column on mobile), large checkboxes, selected counts, name search and grade-level select-all. Show previous-week correct answerers unchecked and disabled with a concise reason. Keep the roster scrollable within the bounded dialog and the confirmation footer visible. Include names and grades only. Support Escape, focus return and retry without discarding changes silently. Save the selection before navigation; started quizzes show a read-only roster and continue action.

Use a separate full-window presentation surface with a calm pale green background, dark green high-contrast bilingual text, visible question position and grade band, and three vertically stacked large choice buttons. Keep the selected child's display name prominent beside the question after the reveal. Never project attendance states, contact details, or the teacher answer editor. Bound the stage to the viewport without scrolling. After a correct answer, show a brief confetti celebration, then a native modal with the chosen answer and bilingual explanations. Long passages are measured at the displayed font size and paged with previous/next controls, preserving all text. Offer Korean/English switching, return to the question, Escape dismissal and a manual next-question button.

The fourteen 2.7-second reveals use distinct movement and name entrances: a comet and expanding star, a sheep jumping out of its flock, a hinged treasure lid and rising card, a descending balloon with an unfurling gift ribbon, a launching rocket, blooming petals, a sailing boat on waves, clouds parting around a rainbow, a decelerating spinner, tumbling dice, a flipping coin, three staggered slot reels, tossed yut sticks, and a parade of original dinosaur/panda/robot friends. Persist the shuffled effect sequence with each server draw; no repeats within a bag or across the cycle boundary. Layer melody, bell overtones, warm bass, gentle percussion and a reveal chord in brief draw and correct-answer sounds locally after user interaction, with a visible sound toggle. Avoid flashes. Reduced motion replaces the draw with a 250ms fade and hides moving confetti. Use 390px mobile and both 1280×720 and 1920×1080 projector checks, including complete explanation pagination without clipping.

The sound toggle names its action: `소리 켜기` / `소리 끄기`. Enabling plays a short confirmation chime. Show an enabled state only when browser audio is running; surface a short failure message when unavailable. Wait for a pending browser resume before playing a result and cancel queued sounds when muted or superseded.

The teacher management screen uses four status totals, a compact date-list sidebar and a content pane with four question tabs. Highlight the selected quiz and question, show draft/in-progress/completed status, and keep save/projection actions in a visible toolbar. Original bilingual paste is collapsible. Keep reset in teacher controls, with confirmation of the removed draw/answer history and next-week winner exclusion. Preserve the questions. Use a single-column layout on mobile.
