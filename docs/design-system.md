# Design system

## Foundation

ML Teaching uses red primary actions and rounded glass surfaces. Light mode pairs
dark text with an off-white background and white panels. Dark mode uses light
text, a black background and smoked glass panels. Local Geist defines both headings
and interface text. `src/lib/fonts.ts` serves its Latin WOFF2 asset through
`next/font/local`. The browser discovers the font from the stylesheet. The
`font-display: optional` policy keeps the fallback readable when the font arrives
too late for the initial paint.
Shared colors, type and shell styles live in `src/site-foundation.css`. The App
Router's `src/index.css` adds the content styles. The native 500 stylesheet
`src/pages-error.css` scopes Tailwind detection to its error scene and shared shell,
including the navigation and deferred appearance menus. Update its source globs
when those components start using utilities from a new source file. Action
variants live in `src/components/button-variants.ts`.
The shared `--glass-surface`, `--glass-highlight` and `--glass-radius` tokens
define panel backgrounds, edge highlights and corner radii.
The shared shadcn `Card` has a neutral one-pixel glass rim with white and silver
reflections. The closing actions on the homepage and the image lesson use
`<Card rim="ruby">` for a ruby reflection and a soft red glow in the lower corner.
Hover and focus within the Card intensify the reflection. Reduced motion makes
this change immediate, and forced colors use the native border.
Font-role aliases also resolve on `.app-body`, where `next/font` exposes the local
font variable; resolving that body-scoped variable only on `:root` would fall back
to the browser's inherited font.
The homepage hero pairs its headline and actions on
the left with a luminous glass loop on the right. On narrow screens the loop
sits above the centered headline. Red accents connect the typography and actions
to the concentrated light inside the loop. Neutral white reflections define the
curved glass. The surrounding glow fades into the page background beyond the artwork.

The introduction pairs the AI question with its definition. The educational
purpose and the opportunities comparison each use one neutral Card. The purpose
Card includes one decorative waveform made of twelve curves. The complete
drawing is present in static HTML. On first viewport entry an Animate UI clip
passes across it once while the page is visible. Leaving the viewport, hiding the
page, pausing or enabling reduced motion during playback settles the complete
drawing without a replay.

Homepage experiments and learning hub topics use the same shadcn Card, glass
surface and title styles. Each homepage Card groups its illustration and
explanation in CardContent and its practice question and action in CardFooter.
Shared rows align their actions at `lg`. On smaller screens each
illustration, explanation and action stay together. Each preview explains the goal and typical
learning process. The image preview uses the shared cat/dog photos and drawn
signal paths. Direction arrows remain visible at rest, and highlights follow the
input-to-features-to-result sequence.
Both previews ship complete, style-free static scenes with stable accessible
descriptions. The playback controller and animated SVGs load after scroll
approach or keyboard focus. Intent on the hero's mini-experiments link starts
loading the same module and preparing the alternate photo in parallel. The cards
and their actions retain their identity as the
graphics switch to playback. On the reward board a ring marks the start, dotted guides show the
two possible paths and hatching marks obstacles. A single Motion timeline advances
the solid trail and samples that same rounded SVG path for the red agent's position.
When the point reaches the destination, that tile darkens and the shared Animate UI
Check draws in green. The tile and check fade out with the route as the turn ends.
The learning hub shows the route to the star as a static scene.
At `lg` and above, the previews alternate in four-second turns: dog classification,
star path, cat classification, then treasure path. After each highlight fades, the
other preview waits one second before starting. A lone visible preview uses each
turn. Below `lg`, the stacked previews loop independently whenever visible. Each
starts a fresh turn on entry and restarts 150 ms after its highlight fades.
System reduced motion and the shared homepage pause control stop the cycle.
Both cycles stop in hidden tabs. The desktop dog turn waits for its image to decode.
On mobile, the next available cat or dog example is selected at the start of each turn.
Photo, feature pattern and result crossfade together. Signal outlines and connectors
draw with overlapping starts using the Animate UI fill curve. The completed highlight
fades as a group before the next draw starts.
If loading fails, the cat classification remains available and the cycle continues.
The previews use small, fixed SVGs and require no ML model or simulation.
The homepage and learning hub share their topics and destinations through
`src/content/learning-areas.ts`; route actions use the native intent links.
The homepage and learning hub use `LearningPracticeAction` for both subjects.
Both subjects link to their explanation and practice routes.
On the homepage, both actions follow the question “Willst du es selbst ausprobieren?”.
The reward board remains visible during the shared preview cycle.
The hero's fragment link focuses the combined experiments section and uses smooth
browser scrolling on activation. Reduced motion uses the native fragment jump.
The opportunities, limitations and entry questions follow the previews.
The Q-learning workspace starts with a compact mission bar, shared run controls and a view switcher (`Programm`, `Nebeneinander` from `lg` upward, and `Spielfeld`). The Blockly editor and playfield use the flat `workspace` surface of the shared Card and the same toolbar. In split view the panels align at both edges and the playfield toolbar opens the full board. The step count and total score appear in equal columns above the grid, with the last move and reward below the totals. The board preview opens the playfield from programming mode. The program preview returns to the editor. Starting a run switches from `Programm` to `Spielfeld` automatically unless `Nebeneinander` was chosen explicitly; single-stepping switches to `Nebeneinander` on desktop so block highlighting and robot movement stay visible together. The playfield and Q-table use separate cards. In the guided course, Missions 1 and 2 hide the Q-table and board Q-value overlay completely; from Mission 3 onward and in the additional exercises, the Q-table card appears on demand when running or via its toggle and lets learners switch between the selected field and all fields. The optional direction overlay follows the same field selection as the table.
The playfield uses a five-column grid of square cells. Static symbols mark
the robot, start, walls and goal. Shared buttons move the robot or reset the round.

Blockly owns block connections, field editing and dragging on the dotted canvas.
The first task starts with an upward move attached to the fixed start block.
At `lg` and above, category labels start expanded in `Programm` and collapsed
in `Nebeneinander`. The toolbar toggle remembers each view's choice while
the editor stays mounted. Collapsed labels appear on hover and focus.
Smaller screens keep the
labeled category row and can hide it with the same toggle.
Categories open a native flyout on the left, or above the program on canvases
narrower than 420 CSS pixels. The category stays open for repeated insertions.
Selecting the active category again closes it and returns the space to the program.
Clicking, tapping or
pressing Enter on a block fills the first compatible open input in expression order or appends
to the selected main, loop or branch sequence. Each direction adds a new move.
A stand-alone value gets a calculation block. The toolbar provides undo, redo,
zoom, return to start and removal from the selected sequence. Shared sliders and
inputs edit probabilities, weights, numbers and variable names.
An empty chain shows a connection hint and running it highlights the start.
Single steps show the confirmed block and calculation. During loop playback
the display groups arithmetic by move to avoid rapid scrolling. Only status
transitions are announced automatically. Playback and pause lock editing and
manual movement. The main action switches between start, pause and resume.
The board and compact feedback expose the robot’s row and column to screen readers without displaying coordinate abbreviations.
Below `lg`, compact results follow the controls. A field selector and
the full table cover all non-wall cells, including unvisited zero rows.
Each programmed move updates the previous field with a learning rate and discount of 0.5
unless the program contains an explicit save block. In that case the learner's
calculation owns the update. A new attempt retains the table until explicitly cleared.
Switching tasks stops playback and keeps both workspaces, hints and results in
memory until the simulation unmounts. Both tasks use the same Blockly editor,
toolbar, flyout and value settings with independent undo histories. Task 2
restricts the palette to sensing, arithmetic and learning. Its fixed rightward
move precedes an editable target. The toolbox fills the first open operand
or wraps a complete expression with addition or multiplication. A hint replaces
the draft with a partial expression. The first step moves without writing, the
second applies the target at a fixed learning rate of 0.5. Restart restores the
prepared board and table while keeping the draft and the last two distinct
calculations for the same cell.
Below `sm`, public learning CTAs use the shared `mobile-action` full-width rule.
The learning hub links share available space and wrap at their card's content
width. Stacked links fill narrow cards. Their 20rem maximum width also applies
to the unavailable action. The one-column mobile layout centers these controls
in their cards.
The homepage hero actions sit side by side with room to wrap. The primary pill
uses a red fill and the secondary pill uses a translucent surface.
The default red Button has a one-pixel white highlight along its inside top edge.
Outline Buttons use a thin border and a subtle neutral shadow. Shared controls use
a solid keyboard focus outline, with the system Highlight color in forced colors.
Quiz cards inset the outline to keep it visible within clipped surfaces; thumbnails
add a contrasting edge against image content.
Each comparison topic groups its heading, opportunity and accessible caution.
From `lg`, the three topics share grid rows so wrapped text keeps the columns
aligned. On narrower screens each topic stacks at its natural height.
Entry questions and answers remain fully visible. These
sections use theme-aware text, translucent surfaces and the shared Typography
and ScrollReveal components. The final learning action uses the shared Card
with a centered title and a footer link to the hub.
The `/lernen` hub introduces labeled examples and rewards, then presents the two
experiments. A reading section below them suggests changing the background of the
training photos and comparing the paths with an imagined cost per step.
The hub reuses `LearningAreas` with leading-aligned actions at the bottom of both
cards. Labels can wrap on narrow screens. Image recognition offers training and
explanation links with native navigation and intent preparation.
From `md`, native nested row subgrids align the headers, illustrations and footer
actions across neighboring Cards without fixed content heights
or JavaScript measurements. Below `md`, Cards stack at their natural heights.
These text-rich cards use the reading reveal, retaining full text contrast while
their entry position animates.
The shared header offers the same navigation on learning, information and home pages.
With enlarged text or limited width, the header reflows the brand, navigation
and appearance controls into multiple rows in keyboard order.
The image explanation opens with the shared example photos on a borderless stage.
Its Animate UI scan loops while visible, stays within the illustration, and can be
paused. It respects reduced motion and document visibility. The title, photos and example
classification are static content. The hero action and final page action both lead
directly to the image-practice route with native intent preparation.
`ExamplePhoto` shares the existing generated cat/dog WebP assets and native
responsive delivery between the image-learning diagram and homepage illustrations.
Photographic inputs use these assets rather than animal glyphs; decorative SVG
scenes embed the same style-free image through a fixed-size foreignObject.
The image explanation keeps the original six-section learning journey below its
hero, with technique before the explanatory animation and training steps. Its workspace
lives on a separate practice route.
The shared Lucide Brain glyph defines the brand. Its stroke uses the local primary color.
The SVG favicon and PNG Apple icon use the same glyph.

The selected foundation is Tailwind CSS 4, shadcn/ui with Base UI and Animate UI 2.4.
`components.json` selects the official `base-nova` registry and shared aliases.
The wrappers in `src/components/ui/` retain the product's geometry, tokens and variants.
`Button`, `Dialog`, `ModalContent` and `PageHeader` retain shared product interfaces.
Use shared controls rather than new copies of native controls.
Native markup inside catalog recipes, semantic content and Next.js navigation
links remain appropriate.

Shared Alert, Empty, Card, Badge, Field, Label and Separator wrappers own recurring
feedback, grouping and form semantics. Landing and training cards compose the same
CardHeader, CardTitle, CardContent, CardAction and CardFooter parts. Do not recreate
feature, explanation or open Card variants. For a card-shaped list or navigation
landmark, use Card on the matching semantic element. Training previews use Dialog.
Destructive training confirmations use the Base Nova Alert Dialog with Animate UI.
DialogFooter groups the actions and ModalContent sets the product width.
The consent footer uses equal columns when each action has room for 7.5rem
and stacks them when the available dialog width is smaller.
The camera and model-error steps put their three actions in one row when the
dialog content is wide enough. Otherwise they stack all three actions, keeping
labels on one line wherever they fit at the current text size.
DialogTitle places optional 1rem icons beside the first line of the heading.
Confirmations use muted icons. Model loading, training and the appearance menu use
the shared shadcn Spinner with its Animate UI glyph. Animate UI repeats one finite
rotation while the glyph is in view and the tab is visible. With reduced motion,
the same glyph pulses in opacity without rotating. Its static SVG, status semantics
and occupied space stay in place when playback stops. Retryable gallery and example
loading errors use the shared Alert, as do camera setup errors and the
training-panel retry fallback.
The everyday quiz composes standard
Cards, whole-card answer Buttons and contextual Alerts, including its feedback retry fallback.
Notices use Alert. Badges use default, secondary, outline and
destructive variants for their roles. Consent groups and class-name
editors reuse FieldSet/Legend/Group/Label/Error as applicable, with shared Input
and DialogTitle variants. Semantic color and state tokens live in `src/site-foundation.css`.
FieldLabel keeps descendant links underlined, including the required consent links,
so they remain distinguishable without relying on color.

Global notifications use the shared shadcn Toast composition through Animate UI.
Its single viewport appears at the top center on mobile and at the bottom right
from the desktop breakpoint. Toast code is prepared on training consent and
mounted on the first notification. Camera and image import failures in the training
workspace use this viewport. Import errors stay available without a timer. Image
upload and camera retry remain in the workspace, and notifications do not move
focus on arrival. The provider owns announcements, timers and
dismissal. If the viewport chunk fails, pending notices use a lightweight alert
and another notification retries the same module. Both views show at most three
notices; dismissing a visible notice reveals another pending one. Before the
viewport connects, the queue bounds persistent notices by the class limit and
other notices by the visible limit, replacing an older notice of the same lifetime
when needed. Field errors, exercise results
and recovery for a blocked step stay with their controls.

The standalone appearance switch uses Base UI Toggle. Consent checkboxes use the
shared native checkbox input with an animated checkmark. The Base UI 1.9 form
primitives emit an inline-styled hidden input, which the static CSP rejects.
The shared wrappers keep each control stable through hydration and preserve the
animated thumb and checkmark. These controls update local React state.
Dropdown menu items retain full opacity while Animate UI staggers their translation
and blur in the legal dropdown. The shared content wrapper fixes enabled-item
opacity with an important utility to preserve text contrast during entry. Disabled
items retain their separate opacity state.
Base UI owns keyboard activation in dropdowns. Animate UI owns popup entry,
exit and pointer feedback. A closing popup immediately becomes inert during exit.
The appearance menu uses the same popup fade and scale as the header navigation
at both breakpoints. The installed Animate UI primitive exposes no row-stagger
option, so scoped styles keep the rows sharp and stationary inside the popup
and show its label and separator with it. All rows share the same inset and leading
icon alignment. The remember option shows an X when off and a check when on. The
selected appearance and the checked remember option each keep semibold red text and a
background that blends the shared highlight color into the popup surface. One
red highlight glides over the rows with hover or keyboard focus.
`LearningCard` composes CardHeader, CardTitle and CardDescription for each of
the three training steps. A red icon and step number share a row above the title.
The image explanation presents the technique before its interactive animation
and training steps. The technique section groups MobileNet and KNN in a single
glass panel with a divider. From `lg`, it places the introduction beside the
panel and the training-tip introduction beside its numbered list. Smaller screens
stack these sections. Between `md` and `lg`, the technique introduction and body
copy share a wider reading column above the panel. Each tip groups its number, icon
and title above the description.
The chapter's six numbered section labels use the shared Text component with red
type. Everyday examples form a quiz grid, followed by a KNN exercise. The final
training link sits in a rounded glass panel with a red glow.
The everyday quiz presents six choices in one column, two at
`md` and three at `lg`. Each is a one-shot answer action, not a persistent toggle
or submitted questionnaire. The official Questionnaire/ToggleGroup catalogs own
multi-step forms and switchable selections; ordinary Buttons fit this reveal flow.
Each Card's initial surface has one overlaid native Button using the central
`quiz-card` variant and size and a stable accessible answer name. The animated
icon sits beside the heading and responds to card hover, press, and answer focus.
All choices in a round share the height of the tallest choice through flexible
grid rows. The height follows text wrapping and uses equal top and bottom
padding around the choice content. The animated result overlays the card.
Inline feedback can reserve extra space when a retry is needed.
The quiz keeps answers in local React state. Pointer entry, keyboard
focus and pointer down on a choice preload one shared module for the result and
completion feedback. The explanation tooltip becomes available after an answer.
The first round keeps the same three matching and three nonmatching examples
from static HTML through hydration. A replay draws a new selection from the
40-entry pool and restores focus to the first choice after commit.
A shared result component dims the entire Card, including its one-pixel glass rim,
with an 82% black overlay. A green Check or red X sits above it. Its `quiz-result`
Button opens the standard shared shadcn Tooltip with Animate UI primitives on hover,
focus or tap. Escape, blur and outside interaction dismiss the explanation. Tooltip
content mounts on demand and respects available viewport width.
The result glyph combines the Card's existing AnimateIcon context with its own
Button context: entering any part of the card starts the icon animation, while
keyboard focus and pressing the result control retain the same feedback. Moving
from the card to its result icon does not restart the active animation. The Tooltip
remains tied to the result Button.
The shared Tooltip
retains Animate UI's scale spring with instantaneous opacity to preserve text contrast.
Its portal surface uses presence to become inert and hidden from assistive technology
as soon as an exit begins; Animate UI retains ownership of visual exit and cleanup.
The `success-on-scrim` and `destructive-on-scrim` colors keep the unframed result
icons visible over the dimmed surface in either theme.
The dimmed copy is hidden from the accessibility tree; the original answer Button
retains its name and focus. Decorative preference remounts stay below the stable
Tooltip trigger so changing reduced motion preserves its focus. Reduced motion
shows the result immediately. Presence owns dimmer exit on reset; departing result
controls become inert and their Tooltip closes immediately. One persistent
polite status region announces
each answer. Answers and score remain in memory; the quiz sends no answers and
writes no browser storage.

The KNN exercise uses the same dog circle, cat square, query diamond and drawn
selection rings as the explanatory diagram. In both diagrams each line ends at
the near edge of its neighbor's ring. Twelve separated targets keep the
whole quiz plot operable on mobile. Native container units scale every point's
distance to the query by the shorter side of the plot and size each line to the
selected point's ring. Changing K clears selections and feedback within the
same point arrangement and input image. A new round generates a new arrangement.
Standard Button hit areas remain separated and
44px wide; the glyph inside owns the official Animate UI field-error shake recipe.
An incorrect point selection opens the shared Tooltip at the selected point.
The point is marked invalid and a polite status announces its number. Escape,
focus leaving the point or an outside press dismisses the Tooltip. The
[accepted overlap](decisions/training-visual-accessibility.md) applies on narrow
screens.
Animate UI Effect owns path drawing and its reduced-motion alternative; placement
and Button press feedback remain separate properties/surfaces. The shared shadcn
Slider uses Animate UI Base UI primitives for K=1 through 10 in steps of one,
defaulting to 3. The thumb owns the accessible label and value. The answer
controls include a tie for equal vote counts. Feedback sits beside the answer
controls when their shared container can fit both columns, and below them in
narrow containers. Input/settings, plot and class actions stack
in that order below `lg`, with a plot that fills the Card's content width and caps
only its height at 24rem, a 64px input image and compact spacing. The Card always
fills its section's content width; standard side padding is retained.
At `lg`, a centered layout limits controls to 18rem and
gives the plot up to 42rem across both control rows. The Card header shares its
reading edges with this inner layout.
The KNN exercise loads automatically near the viewport or on pointer, touch and
keyboard focus intent. The static loading card shares the exercise's responsive
layout to preserve scroll restoration. On a load failure it offers a retry.
Keyboard focus can wait on the exercise group and Tab into the loaded controls.
The compact Footer contains the brand, copyright and information links. Below `md`,
the groups stack and center, including wrapped information-link rows. While training
consent is active or remembered, the footer offers the labeled training settings.
From `2xl`, the same settings are also available from the shield in the lower-left
gutter. The footer provides an unobstructed action at smaller widths. The settings
dialog separates camera shutdown from full withdrawal. Model loading also provides
withdrawal, which cancels setup on the source page or clears the training workspace.
The consent step and privacy policy explain local processing.
Badge icons inherit the surrounding Card or control's AnimateIcon context instead
of introducing a nested provider that would restrict their hover trigger to the badge.
Destructive Buttons and Badges use the theme's foreground/background pair without
the upstream translucent dark fill, keeping text contrast in rest and hover states.
Neural demonstration actions use standard outline/default Buttons and the large
size. Static and interactive controls share the same Card and input-row geometry.
The gallery alone retains a thumbnail Button variant for image preview/selection;
it preserves asset framing and virtualized keyboard focus rather than restyling
ordinary actions. Typography composes the official h1/h2/h3/h4, paragraph, lead and
muted recipes in `ui/typography.tsx`; the hero has an explicit large display role.
Legal pages use a shared document title role and the same heading recipes for
controlled semantic HTML. `PageLayout` pairs a sticky utility navigation with the
document at `lg`. Its sticky offset shares the document's block-padding token and
the header's height/border tokens, keeping the initial navigation position while
the document scrolls. Gavel, LockKeyhole and Accessibility identify the three legal
destinations in both navigation variants. The current link and its icon use
the primary color. On desktop each link fills the menu's inner width. The vertical
shadcn Navigation Menu shares the header's moving Animate UI highlight across
the full row. The sidebar and header dropdown share the same panel radius and
inner padding. The links' hit areas meet between rows so crossing the spacing
keeps the highlight moving directly between destinations. Base UI's `render`
prop composes the links with native anchors and their current-page semantics.
The server renders the desktop links as native anchors with style-free SVGs.
After hydration, the shared `AnimatedLink` and icon entries provide pointer,
keyboard and touch feedback while the desktop highlight module loads or if it
fails. The browser loads the moving highlight at `lg` or wider. The initial links
stay in place while the pointer or focus is in the list.
Below `lg`, the toolbar pairs the back action with the Informationen dropdown.
Back traverses the previous browser entry when available and uses the homepage for a direct entry.
The dropdown's three native links use the shared Animate UI menu, including
current-page semantics, shared intent-based native route prefetching and whole-control icon
feedback.
Pointer, keyboard focus and touch intent prepare the three legal items through
one retryable module. If the menu opens while the module is still loading, a
visible status with a spinner appears below the trigger. The portal owns focus
and exit once the menu content mounts. Keyboard activation focuses the first
highlighted item once the deferred content is ready if the trigger still has focus;
the prediction class menu uses the same behavior.
The [header menus](#header-menu-loading) load their own modules on intent.
`PageContent` composes Card, CardHeader and CardContent around one semantic article
and one h1. The reading column has a bounded width. Documents use the neutral
Card. Privacy-policy paragraphs and lists are left-aligned with automatic German
hyphenation.
The legal text remains visible in SSG. Heading-led reading groups keep full
opacity as they enter. Document typography, reading width and spacing live
in `src/components/legal.css`; route transitions retain the existing native owner.

The static 404 and 500 documents and the App Router recovery screen share
`PublicErrorScene`. Status text and recovery actions remain visible in the initial
render. The 404 uses three separately modeled glass digits. The 500 and recovery
screen use the same ring as the homepage. See
[glass artwork playback](#glass-artwork-playback) for their shared behavior.

Official project-local Codex guidance lives in `.agents/skills/shadcn/` and
`.agents/skills/animate-ui/`, installed from `shadcn/ui` (canonical upstream
`shadcn-ui/ui`) and `imskyleen/animate-ui`. `skills-lock.json` records provenance.
The local `shadcn`, `animate-ui` and `skills` executables provide discovery/audits;
do not install a second UI foundation.

## Layout and interaction

Learning pages, the image-training workspace and legal pages share the centered
content width and responsive side padding. Training step transitions use that
inset to move the outgoing panel past the viewport edge. The legal layout groups
its navigation and document inside the shared width, with a separate reading
measure for the text.

The image-training workspace mounts one step at a time on the same route. It starts
with the class collection, whose Cards share equal-height rows in two columns from
Tailwind's `lg` breakpoint and stack on narrower screens. From `lg`, the Training
Card is centered and capped at 48 rem. Below `lg`, it fills the workspace width.
The training heading aligns with the centered feedback panel. The class and image
counts share a footer with the training action from `sm`. On narrower screens,
the centered counts sit above the full-width action.
Prediction fills the workspace width at every breakpoint. Switching steps preserves
class data and the current model and stops any running prediction when leaving its step.
Each class reserves space for its gallery toolbar and scrollable
thumbnails from the empty state onward. With the camera enabled, the gallery and the capture
surface share one row and height from 35 rem of class-card width. Narrower cards stack the
two surfaces. The stacked gallery keeps room for two full rows of thumbnails at phone
widths. The capture toggle spans the width below the video. A click, tap or keyboard
activation toggles capture. Holding the touch button records until release or gesture
cancellation. Capture ends when the document is hidden.
The collection requirements keep their space when training becomes available so
the camera controls stay in place during capture.
Adding or removing images leaves the surrounding controls in place. Container queries set
thumbnail columns from the gallery's own width. TanStack Virtual reads the same CSS column count.
It retains the focused row and mounts only the current window with overscan.
Browser Find cannot locate gallery items whose rows are unmounted. Scroll the
gallery to bring those rows into view.
The homepage hero places the glass beside the text at `md`. The loop and droplets
share one scroll-parallax layer.

The persistent SiteHeader places the brand and theme controls on either side of the centered
navigation. The desktop shadcn Navigation Menu groups explanations and practice routes by
subject under Lernlabor and collects the three information pages under Rechtliches.
The image-recognition lesson and practice routes render a shared Breadcrumb
navigation labeled `Seitenpfad`. Ancestor items use `IntentLink` with the
`nav-back` transition type. The current page is plain text with
`aria-current="page"`, and decorative separators are hidden from assistive
technology. The ordered list wraps on narrow screens. The visible trail and
`BreadcrumbList` structured data come from the same route entries. On the
training route, the breadcrumb is inside the inert workspace while consent
or another setup step blocks interaction.
The lab overview precedes a single column of topics. Each topic lists its explanation
before its exercise. Section labels align with the leading edge of the Animate UI
icons. A lightbulb marks each explanation. Exercises use icons for their respective activities.
Link text starts in the next column and availability occupies the trailing column.
The desktop learning panel grows to fit its labels and status badges. On narrow
mobile panels, the status can move below the label to keep both readable.
Enabled rows trigger their icon on hover, keyboard focus and press. The current
page or section owns the red label and icon. A single Animate UI Highlight
follows the pointer or keyboard focus in each menu and returns to the current item
when idle. Menus with no current item show the highlight during interaction.
The header, legal navigation and appearance menu share the theme's `--primary-soft`
highlight color.
Each desktop panel opens from the center of its trigger. The 32 px trigger pills
have a 44 px pointer target. Menu rows use compact spacing for mouse input and
retain their larger touch targets on coarse-pointer devices.
Below `md`, one Menü trigger exposes the same destinations. Unavailable learning items
show their availability without a navigable URL. Enabled links use native intent preparation.

### Header menu loading

Both lightweight trigger lists are delivered in static HTML and CSS selects the
visible list at the 48rem `md` breakpoint. The runtime viewport query and responsive
poster selection share the same 48rem source in `src/lib/media-queries.ts`.
The shared navigation control uses a Base
UI button for the initial trigger. It shares its label, chevron and styles with
the trigger inside the interactive menu. Once the browser resolves the viewport,
it keeps just the matching trigger list. Pointer and focus intent prepare the
selected menu's retryable module. Opening either menu also loads its module on
demand. Shared dependencies are reused by the browser.
The navigation hands off the active trigger, pending opening and keyboard focus
when the module arrives. Crossing the breakpoint closes the old panel.
Base UI owns keyboard navigation and the trigger-to-panel relationship.
Animate UI owns the panel transitions and the moving row highlight.
Each header trigger uses the shared Animate UI chevron with a static glyph through
hydration. Its rotation follows popup state and reduced-motion rules.
Opening during the download shows a loading status at the trigger. The visitor
can dismiss the pending opening or retry a failed download. Base UI positions
the loaded popup and manages its navigation rows. Link intent prepares
destination routes.
The header list applies isolation through CSS because Animate UI's list would
emit an inline style in the static document.
Header, footer and legal pages share the legal destinations.

### Training workspace controls

ThemeProvider and the shared header/footer sit outside the route
ViewTransition. Theme changes update the root appearance without remounting the
learning workspace. Three buttons mark the current training step and focus the
new section heading on activation. The two collection continue buttons require
enough images in distinctly named classes. After successful training, the same
primary button keeps its focus and changes from training to continuing to
prediction. Changing the training images restores the training action. On narrow
screens the step buttons share the full width. Each step's
visible surface, label, and number scale together inside a 44 px minimum touch
target. The add-class action is below the last card, beside the bottom continue
button. On small screens the add action fills the remaining width and the continue
button uses a compact text style. Animate UI Auto Height follows the class grid as
rows appear or disappear, moving the actions and footer with the list. Reduced
motion applies the new height immediately. Adding a class preserves the page's
scroll position. Keyboard activation focuses the new name field without scrolling.
The class name fills the card header beside the compact, vertically centered
image count. The shared shadcn tooltip stays open above an invalid name, including
after focus leaves, and closes when the name becomes valid. It sits outside the
card layout, so validation leaves the card height stable. The invalid input uses
the field's error border and references a screen-reader-only `FieldError` for its
description and live announcement. The training status reserves space for its
wrapped messages. A full-width row groups upload, reset and removal.
Narrow cards retain more space for the upload label and show reset and removal
as icons with accessible names. The gallery's fixed-height area includes its
selection controls so collecting the first image keeps the card height stable.
Each class card names its group and its upload and capture actions. The image
counter announces the class and final count after an import or capture. Below
`md`, reaching the image limit opens the shared Tooltip above the one-line count.
It stays open while the class is full. Wider viewports show the limit in the badge. The
upload action describes the remaining capacity. The shared notification viewport,
available with F6, retains one notification per class. The notice distinguishes
failed files from files skipped at the [selection or class limit](architecture.md#browser-ml-flow).
Limit-only notices use the neutral information variant. File errors retain
their details.
A persistent live status announces the selected image count during selection mode.
Holding a thumbnail and releasing it within the same target enters selection mode
and toggles that image. Moving away or cancelling the gesture leaves selection
unchanged. A short press opens its preview outside selection mode and toggles it
inside selection mode.
The toolbar also opens selection mode for keyboard and pointer users. The selected
thumbnail uses the same primary red for its border and plain Animate UI checkmark.
A neutral backing keeps the checkmark readable on arbitrary photos. The class
marker and empty gallery illustration use the theme-aware class accent.
React Hook Form owns the class-name fields. The shared Zod schema reports blank
or duplicate names inline and gates training. Stable class IDs link names to
local examples and preserve other cards during image updates.
Class names identify each group. Class counters show
progress toward the training minimum, then the collected total.
Each class card has a camera preview, including before camera permission is granted.
Capture and prediction previews share the same controls. Play and pause
share the lower-left button, and the camera switch sits in the lower-right corner.
An inactive preview centers the animated VideoOff glyph and retains a screen-reader
status. The icon plays once when the inactive preview comes into view.
A connecting preview centers the shared spinner with a screen-reader status.
Failed connection attempts keep the pending state for at least two seconds.
Successful connections display the live preview as soon as the stream is ready.
An unavailable camera centers its status text below a white Animate UI alert icon.
Both buttons stay mounted in place during stream changes. Pause releases the
stream and preserves camera consent. Play reconnects when consent is active and
opens the camera choice when consent is missing. The training settings provide
the separate action to withdraw camera consent. Recording requires a live stream.
Local image uploads remain available.
With active camera consent and no manual pause, live inference runs while the
prediction panel is in view. Scrolling away pauses inference and keeps the
authorized camera stream connected. Inference resumes when the panel returns.
The prediction card keeps its camera frame and result areas in place, and confidence
bars are empty until results arrive.
The camera and confidence readout share a row when the card is wide enough.
The PCA diagram reserves its plot and legend below the
confidence bars before prediction starts.
If feature-space preparation fails, the plot offers an inline retry. Retrying
prepares the projection again while live prediction continues.
During live prediction, it shows a scatter plot with one point per training image
and a diamond for the current camera frame. When the panel uses two columns, the
camera frame stretches to the bottom of the legend. The title identifies the 2D
projection, and the figure caption explains the edge marker for assistive technology.
Point positions are visual only. The predicted class and confidence values are
available as text above the plot.
The plot reuses the lesson's diamond, class palette and typography. Each of the
15 supported classes has its own compact shape, starting with a circle, a square
and a triangle. The plot and the legend or filter share that shape. It is assigned
from the complete class order and stays stable when classes are renamed or hidden.
Up to three classes use the inline legend. For larger class sets, the
camera key shares a row with a single trigger for the shared shadcn dropdown.
The preview placeholder reserves this row while the projection prepares.
Pointer, keyboard and touch intent prepare the menu module. Its scrollable
viewport fits the available space with up to 15 classes. Checkbox items use the
shared Animate UI checkmark indicator and keep the menu open during selection.
Class names stay sharp throughout the menu entrance so they are readable as
soon as the rows appear.
All classes are initially visible, and the first
item toggles them together. The trigger summarizes the visible classes. The
camera marker and projection scale remain stable even when no classes are
selected. One packed SVG path per class renders the training points separately
from the animated camera marker.
The workspace panels, dialogs, gallery and camera preview use shared theme and media tokens.
SiteBrand is a small client boundary so Animate UI's press Slot receives a concrete
Link element. Passing the server-produced Link through that Slot can resolve to an
opaque child during development and omit the brand. Header and Footer remain server
compositions; header actions keep their logical end alignment independently.
On the homepage, the brand clears any fragment and scrolls to the top. Reduced
motion uses an immediate scroll. From other App Router pages, the brand opens
the homepage with the shared backward Flow transition.

The shared dialog surface fits the dynamic viewport height (`dvh`), including
when browser toolbars reduce the available space. The heading and actions stay
visible while `DialogBody` scrolls. Base UI and the initial native dialog handle
focus and Escape. React Remove Scroll contains scrolling.
The training setup focuses each new step's title and announces loading progress
in place. On narrow screens the consent text uses the available width inside the
dialog, which retains vertical scrolling for short viewports and zoom.
Controlled dialogs restore focus when they close.
Closing an image preview returns focus to its thumbnail when available, otherwise
to its gallery or another valid return target. The class actions and legal toolbar
wrap within the available width at narrow sizes and zoom.
The gallery, dialog bodies, and menus share Animate UI's Scroll Fade. The fade
appears at the edges with more content. The scroll containers keep their CSS
overflow, scrollbars, and keyboard behavior. Only the content viewport fades,
so surrounding surfaces and dialog scrims stay separate. The gallery also applies
a slight blur to mounted thumbnails near the scroll edge. Its scroll viewport
reaches the bottom edge, where the gallery's rounded corners clip the thumbnails.

Native scrollbars use a theme-colored pill with a transparent track. Chromium and
WebKit hide the arrow buttons and inset the track ends where rounded surfaces meet
the scrollport. Browsers without scrollbar part styling use a thin native thumb
and inset the viewport at those corners. Forced-color modes retain the system
scrollbar and the viewport inset. Wheel, touch, keyboard and thumb dragging use
the browser's native scrolling and can reach the full content.

Buttons share disabled, keyboard and touch behavior. Error messages, empty data,
loading state and deletion confirmations stay explicit.

## Theme and optional interfaces

The default follows the operating system. Light, dark and system selections remain
temporary unless the user explicitly enables remembering for future visits. Only
the enum selection is stored under `ml-teaching-theme`. Remembered training consent
and training data stay in document memory. System changes, storage events and invalid values never
write defaults. Blocked reads fall back to the system; failed writes or deletion
produce an honest status message. The trusted build-known bootstrap is rendered
in static HTML for exact CSP hashing.
Both document owners declare light and dark color schemes so the browser can
match the system canvas while the stylesheets load.
The App Router root metadata and the native 500 document both reference
`/favicon.svg`. Its built-in `prefers-color-scheme` rule follows the browser's
color scheme. An in-app appearance change leaves the favicon URL stable. The
trusted bootstrap sets the app appearance and browser toolbar color before
hydration, and both continue to follow the user's in-app appearance selection.

The static switch takes its initial position, track color and glyph from the
bootstrapped root theme. React adopts that position as it reads the preference.
The shared switch thumb and icons prepare Motion on pointer, touch or focus
intent in the appearance controls. Press feedback and the switch node stay stable.
The switch and menu button remain available initially. The menu button uses the
shared header menu loading behavior described above. Mouse hover opens
the menu after a short delay and the loaded popup anchors to the same button.
Hover leaves keyboard focus in place and allows the pointer to cross into the
popup. Click, touch and keyboard activation also open it. The portal mounts the
content on opening. During a pending opening, the chevron stays mounted and a small
spinner appears beside it. Below `md` the menu matches the glass header's width and aligns
with its outer edges. From `md` it anchors to the shared button and uses the same
`13rem` minimum width as the legal dropdown.
The menu trigger sets the shared Button's Animate UI tap scale to 1 so Base UI
positions the panel against a stable rectangle during pointer and keyboard press.
The toolbar centers the brand mark and appearance trigger in the rounded ends.
Their inline insets derive from the toolbar radius and each element's size.
The mobile and desktop menu offsets align the appearance menu with the navigation
flyouts.
Direct-entry consent remains part of the static document. While the dialog is open
before hydration, the surrounding navigation is inert or hidden. The native
cancel link remains usable without JavaScript. Hydration upgrades the same dialog
to native modality. Pointer entry, keyboard
focus and pointer down on a training link prepare the shared setup dialog,
workspace module and browser resource host in parallel. On direct entry, intent on
the enabled consent action prepares the workspace module and host. The host mounts
after model consent as a sibling of
the page, preserving the inline consent dialog.
It stays mounted during the transition from source-page setup into the workspace.
Source-page setup uses one dialog for consent, model loading and the camera decision.
While its dialog module loads, the activated training link replaces its icon
with the shared spinner. Escape cancels the opening. A menu item keeps its menu
open during loading and closes it when the setup dialog takes focus.
The model error step offers a retry for the host import or model loading. Intent on
a confirmation or image-preview trigger prepares one shared module. The workspace
mounts one active dialog at a time. A pending first opening shows a spinner on the
activated class action or image thumbnail and can be cancelled with Escape. Upload and capture
intent warm the thumbnail module. Its virtualizer mounts when there are images
to display. Prediction intent prepares the local feature projection when the camera
can start automatically. Play intent can prepare or retry the same projection. The
video attaches when the trained prediction step is active and the authorized stream
is ready.
TensorFlow and model imports require model consent. Camera access also requires
separate camera consent and browser permission.

## Motion ownership

`EntryReveal` composes Animate UI `Effect` for one-time scroll admission and
explicit user activation, such as restarting the image-recognition quiz. Small peer
groups stagger by 80 ms on activation and 50 ms on scroll, each capped at two steps.
Initially visible content stays in place from the first paint through hydration on
direct entry and reload.
On first arrival from below, cards and navigation surfaces fade in with a short
14–16 px slide. Standalone text, reading groups and the footer stay opaque during
scroll reveals. The shared header stays in place from the first paint through
hydration. Legal documents reveal by heading-led group through one shared
viewport observer and a Motion transform at admission. The text groups are
rendered on the server. The training and prediction sections enter independently
after workspace setup.
Virtualized thumbnails keep their existing list lifecycle.
Reduced motion and keyboard focus reveal immediately without spatial movement.
SSG and hydration start with visible content and no initial style attributes.
The installed Animate UI Effect remounts its descendants when its reduced-motion
setting changes. `EntryTarget` therefore isolates only that motion boundary with a
fixed setting and restores the actual inherited Animate UI/Motion preference below
it. EntryReveal applies the user's preference itself and retires completed activation
keyframes. Changing the preference preserves controls and completed entries.

The persistent PageTransition tracks document arrival versus subsequent pathname
changes. Flow owns the initially visible content of internal navigation, so local
entries do not replay over its snapshots. Offscreen groups still reveal on first
scroll admission. Initial viewport classification follows the native transition's
completion and Next.js scroll restoration; content stays visible and usable during
that preparation. No animation adds a navigation delay or mounts destination pages
speculatively. The footer reveals once if it starts below the viewport. Theme changes
preserve the shared header and footer instances and completed entries.

Landing supporting hero copy, step cards, demonstrations, quiz cards, guidance
rows and the closing action use the shared roles. The learning hub groups each question
with its answer for scroll admission. Its main heading is stationary, and its
introduction uses the reading role.
Legal text is grouped at existing
h2/h3 boundaries without changing controlled copy, while its H1 stays visible.
The training title, description, step navigation and two initial class cards are
visible from first paint. The inert frame shares the card and gallery layout with
the active collection. The workspace becomes interactive when the model and
workspace module are ready and setup exits. A separate setup step shows pending
workspace loading and offers a retry when the workspace module fails. Panels below the viewport
admit scroll reveals once the workspace is ready. Training settings remain
available while consent is active or remembered. Their Alert Dialog pairs the
footer shield with the title and gives each action a full-width row on narrow
screens. The actions sit side by side from `sm`. The initial focus goes to Close.
Later camera prompts retain the workspace layout. Virtual thumbnails and live
prediction updates never replay decorative entries. Dialogs,
success feedback, icons and the educational sequence retain their existing owners.
During classifier training, the shared progress bar and the converging paths
follow the number of images prepared for the classifier. Animate UI gives the
final fill 850 ms and leaves it visible at full width briefly before the success
announcement. The bar sits in the lower padding while the figure and status stay
centered as a group. Pending messages reserve their wrapped height during training.
Reduced motion applies
progress updates without interpolation or the final animation wait.
On training completion Animate UI `Effect` crossfades the classifier's brain
glyph and the shared `CircleCheckBig` success icon as it draws its check stroke.
Returning to an existing result shows the settled icon. Reduced motion shows
the finished icon immediately. Motion preference changes update the effect while
keeping the icon mounted. The same glyph appears without an extra outline or
badge in the KNN result and the consent withdrawal dialog. It also marks
completed image counts, other correct answers, quiz completion and reward arrival.

Quiz completion and KNN answer feedback share `AnimatedFeedback`. Animate UI's
`AutoHeight` owns expansion and collapse, including the space above the Alert;
`Effect` owns its short fade and upward entrance. Presence retains outgoing content
until exit finishes, while immediately hiding it from assistive technology. KNN
answer corrections replay the content entrance without replacing the height owner.
The correct class shows the animated check. The same polite status region that
announces point selections also announces class answers, including the vote
sentence and title on success.
Reduced motion uses the library's instant height change and opacity feedback.
KNN results, quiz completion and training completion share `success-surface`.
It combines a thin green border, rounded corners and a light green tint over the
themed card. The tint follows the alert icon or the centered training
illustration. When the withdrawal dialog fails to load, a neutral Alert confirms
completed withdrawal with the shared check and an outline action. Its action
stacks below the message on narrow screens and receives focus when the previous
dialog has returned focus to the page. The notice respects viewport safe areas.

- The shared adaptation of Animate UI's `PageTransition` uses React 19.3
  ViewTransition directly so that snapshot eligibility follows the navigation
  type. Next links tag forward navigation with `nav-forward`. The Flow keyframes
  use Animate UI's 30% horizontal slide, 12 px motion blur and opacity fade.
  Content enters in 350 ms and exits in 250 ms. The registry component emits
  inline styles and writes runtime rules into a style element. This integration
  keeps the animation rules in external CSS for the static site's strict hash CSP.
  Explicit return links use `nav-back` to mirror the direction. Header, footer
  and ThemeProvider remain outside the main content boundary. The transition overlay
  clips to the viewport below the sticky header, which stays visible and interactive.
  Query/hash changes and subsequent updates leave the main content out of capture.
  Eligible browser Back and Forward traversals use the Navigation API's precommit
  support when available. The legal Back control
  also applies Flow layers to native history traversal. The browser owns this capture
  because a cached history restore can bypass React's view transition. Capture
  follows the matching history entry and rendered route commit. Intercepted browser
  traversal restores the entry's scroll position before capturing the new view.
  A repeated Back action for the same destination keeps the pending traversal. A
  different Back destination skips the superseded capture and uses native history. Interruption,
  failed navigation or browser cancellation releases the pending capture.
  Reduced motion opts out of page capture. Unsupported browsers retain
  normal navigation. Full withdrawal clears the remembered consent and discards
  the in-memory workspace. The confirmation uses the red primary action to return
  from training to the homepage with `nav-back`. On other pages, the gray secondary
  action dismisses the confirmation in place.
  Concurrent theme, menu and route updates can supersede a pending native snapshot.
  Activating an eligible route link starts navigation immediately. `IntentLink`
  skips an earlier forward or backward transition only once its snapshot is
  ready and that transition is still active.
  Source-page training setup uses its own dialog exit. Flow starts only after the
  portal has left the DOM, so the page snapshot contains the workspace alone.
  Direct entry opens the inline dialog immediately when consent is required.
  History navigation waits for route capture to settle before opening a fresh dialog.
  The native 500 document and the homepage opt in to the browser's document
  transition for recovery. The shared fade captures the main content, with the
  shell outside the capture. Every App Router document includes the same hashed
  stylesheet in its head, so its document CSP permits the rule across client
  navigation. A media condition enables it only on the homepage or native 500
  document and when motion is allowed. Initially visible homepage content skips
  the additional component entrance after a 500 recovery.
  The static 500 document prepares one canonical same-origin homepage, learning or
  legal destination on intent using its hashed Speculation Rules. Supporting
  browsers can prerender the selected document. The link keeps native document
  navigation, and only the homepage crossing opts into the recovery transition.
  Animate UI's ThemeToggler reveals the new theme from left to right with native
  root snapshots. The browser pauses pointer hit-testing during the capture;
  keyboard controls remain available. The header switch is captured separately
  for the theme wipe, so its live thumb spring is visible from the start.
  The appearance popup is captured through its positioner, which keeps its
  existing exit animation visible while the page wipe runs. After exit, the
  hidden positioner stays available to the browser until that wipe finishes.
  The Base UI switch retains its DOM node. A second keyboard activation applies
  the latest choice and ends the active wipe. Reduced motion and browsers
  without View Transitions apply the selection directly.
  Each pathname change alternates the main content's capture name. This keeps
  the departing and arriving pages at their own sizes and scroll positions.
  External CSS animates their opacity, horizontal translation and blur and excludes
  the document root from route captures. Motion's exact constant reset style
  is emitted during SSG for the shared legal selection and covered by the hash CSP.
  Destination preparation uses the native Next router cache.

### Glass artwork playback

The hero adapts the Animate UI Topography WebGL renderer. The first pass computes
the loop's reflections and refraction. Its front-surface search is bounded to the
ring and its soft edge. The two ellipsoid droplets use direct ray intersections
and surface normals. The second pass resolves edge coverage at output resolution.

The homepage starts at up to 1.5× display scaling, 150,000 field texels and
2,073,600 output pixels on mobile. On desktop it starts at up to 2× display scaling,
300,000 field texels and 4,147,200 output pixels. Error artwork starts at up to
0.5× display scaling, 16,000 field texels and 100,000 output pixels.
Stable startup timing on the desktop homepage allows one early quality increase
after 300 ms. The one-second measurement window checks for sustained load in all
profiles. Sustained frame cadence can raise both passes
to 3× display scaling, 600,000 field texels and 8,294,400 output pixels,
subject to GPU dimension limits. Sustained slow frames can lower the renderer
to 0.5× display scaling, 16,000 field texels and 100,000 output pixels.
After a reduction, six stable measurement windows allow the next higher tier
to be tried again. Quality changes retain the canvas and animation time.

The loop's cross-section varies gently around its circumference. Its mobile
and desktop WebP posters in `src/assets/hero/` show the shader's resting pose.
They preserve the alpha channel so the themed stage shows through the glass.
Native optimizer URLs for the homepage, 404, 500 and in-app recovery posters
are versioned by their static imports. Each source uses the first optimizer
width that reaches its native resolution so equivalent requests can share a
cache entry. The homepage tries the shader first at every viewport
size when scripting and motion are available. Reduced motion and disabled
scripting select a responsive still from the initial markup. Navigation intent
warms that image only under reduced motion, and Save-Data skips speculative
route and image preparation.

Both themes use the same ruby glass material. The loop turns and the droplets
drift with moving highlights at up to 30 frames per second during autonomous
playback. Each droplet follows its own path with a visible gap from the loop.
Hover and light pulses use the available display cadence.
Hovering pulls the glass toward the pointer. Motion measures the canvas at most
once per animation frame and applies the latest pointer position. Leaving, cancelling
or pausing playback clears queued movement. Clicking or tapping
a droplet intensifies its light and motion; the loop carries a light pulse
from the chosen angle. Overlapping pulses finish their full 2.6-second circuit.
The shader runs up to 32 at once within the GPU's uniform budget. Up to 16
activations can wait for a slot, including repeated taps at the same pixel.
Expired requests are discarded before new activations are admitted to a full
queue. If it is still full, the new activation is dropped. A queued activation
expires after 7.8 seconds of active playback, excluding pause and offscreen time.
The artwork itself accepts Enter and Space and keeps
the normal pointer cursor. The only separate control pauses or resumes playback.

The initial markup reserves the artwork area, and the same picture remains
mounted when the first successful draw takes over. The static error pages
preload the matching still below the shared medium breakpoint. The native
500 page emits this preload in its document head. The App Router recovery
screen requests its still as soon as it renders.
After 500 ms of active waiting for the first frame, the shared Spinner mounts.
On the homepage and the Q-learning introduction, the Spinner also requests the matching still. Once it decodes,
the still replaces the Spinner while the renderer continues. A first draw or
the end of waiting also clears the Spinner. If the homepage draws the first frame
within 500 ms and no still is visible, only the canvas fades in over 200 ms.
Where parallel compilation is available, the renderer checks the readiness of
both GPU programs on its frame loop.

Visibility and intent share one renderer import promise. When the artwork and
document are visible and motion is allowed, setup starts after the initial
paint. The module can load while the artwork waits for paint. GPU setup begins
when the renderer mounts. Automatic startup on the native 500 page also waits
for document load and, where supported, an idle opportunity. Pointer or keyboard
intent can prepare it sooner. See the
[shader playback decision](decisions/error-artwork-and-menus.md#shader-playback).
The resolved component mounts directly on the client after any incoming page
transition to avoid a second Suspense reveal. With OffscreenCanvas support, a
same-origin worker checks for a WebGL context with standard derivatives before
importing its shader renderer.
The caller keeps one draw in flight and coalesces pending resizes. Browsers
without canvas transfer use the same context requirements on the main thread. A
worker that fails before its first draw gets one main-thread attempt on a fresh
canvas.

After two seconds of active startup the still takes over while the renderer
continues preparing. The first successful draw reveals the interactive artwork.
If startup fails or the mounted renderer produces no frame within fifteen seconds
of active waiting, the still remains. Pausing before the first draw also shows the
still until playback draws a frame. Static error pages reuse the preloaded still on
narrow viewports and request it on wider viewports as needed. Page exit, reduced
motion, a hidden tab or a lost context releases the renderer. If the
light-impulse button has focus, its removal returns focus to the adjacent
playback control, including when the control is disabled.

The homepage and error artwork pause the render loop when the artwork leaves
the viewport and retain a single bounded canvas for the active page. Scrolling
back resumes the same frame without reinitializing WebGL. After the first
frame, pausing retains the current GPU image, stops the render loop, pointer
spring and ripples, and freezes parallax. Pausing
or scrolling away detaches the parallax scroll subscription. On resume, the
current scroll position updates the retained offset and playback continues at
the same animation time. Resizing can redraw the paused image without
advancing time. No CPU animation fallback runs. The scene performs
no ML inference or external data request.
The artwork responds to a completed tap and leaves touch scrolling available.
The headline pairs light type with a red accent. Its full text is visible in
static HTML.

### Component interactions

- Animate UI owns action presses, dialog entry, checkbox indicators, progress and
  icon interaction. Shared `ActionFeedback` combines whole-control pointer hover,
  primary press and keyboard focus into one icon animation state for Button and
  native Next.js `AnimatedLink` anchors. Ending one interaction preserves the
  feedback while another remains active. Disabled buttons suppress it. Landing calls to action,
  the not-found action and page-header navigation use the shared link wrapper;
  ordinary footer text links retain native text-link behavior.
  In App Router documents, `IntentLink` prepares eligible destinations through the
  native router cache on pointer entry, focus or touch intent without changing the
  link's prefetch mode, key or motion owner. The
  [inline navigation feedback decision](decisions/inline-navigation-feedback.md)
  defines spinner placement on the activated link. The static 500 document uses the
  Speculation Rules described above. Modal focus, entry playback and consent-dependent
  effects remain tied to App Router navigation.
- Training step activation uses the native Flow keyframes from route changes
  with a shorter glide and a crossfade for the workspace. Explicit step changes
  from the step bar or panel actions capture the outgoing and incoming panels
  separately. The snapshots glide across the workspace gutters to the viewport
  edges. The outgoing panel's snapshot fades out while only the new panel
  is interactive and its heading takes focus. The heading scrolls into view when
  needed. Prepared panels stay hidden until activation, and any remaining module
  update commits with the selection. Reduced motion and unsupported browsers
  switch without capture.
- The training status card reserves room for its wrapping messages across
  states. Animate UI Effect fades the shared success surface over the stable
  card background at completion and reverses the fade for retraining. Status
  announcements and controls update independently of the decorative fade.
  Reduced motion switches the surface without a fade.
- The shared animated-list recipe owns class insertion, removal and positional
  reflow, using stable class IDs, reduced-motion configuration and hydration-safe
  initial markup. Exiting classes become inert and hidden from assistive technology
  immediately; focus moves to a remaining neighbor or the workspace heading.
  Supported `AnimatePresence mode="sync"` retains the fading exit in document flow,
  then Motion's `layout="position"` reflows the remaining classes. Motion's
  `popLayout` appends a style element at runtime before inserting the positioning rule.
  The strict SSG hash CSP blocks that style element. Sync presence preserves one
  motion owner without adding an empty-style hash, nonce, custom geometry engine
  or relaxed policy.
- The educational illustration has four ordered stages: an empty placeholder replaced
  by a 112px image after selection, labeled conceptual feature maps, a nearest-neighbor diagram and a separate vote
  readout. Animate UI Shine scans the selected example; Effect reveals edges,
  patterns and a feature vector, draws neighbor connections and introduces the result.
  The three nearest synthetic points determine both highlighted neighbors and the
  shared Progress vote bars. No invented confidence percentage is shown.
  Domain timers select nine finite stages while the diagram intersects the viewport
  and the document is visible. Losing either visibility condition pauses the stage
  timer and settles the decorative effects. On return, the example continues from
  the current stage without replaying those effects. A new visible example can
  animate again. Sequence identities restart only the decorative surfaces, preserving
  the Buttons and focus.
  Reduced motion omits the scan and traveling pulse and changes feature states
  without interpolation. The same `NetworkScene` reserves geometry in the SSG
  preview and deferred animation. The `network-demo` inline-size container owns its
  responsive layout: below 34 rem it uses a compact vertical sequence; from 34 rem
  it follows a two-by-two serpentine (01 right to 02, down to 03, left to 04);
  from 64 rem all four steps share a row. The DOM retains the numerical order.
  Full labels and captions remain available. Connectors and traveling signals turn
  together inside the reserved gutters, with no duplicated animation owner. Connectors are clipped
  inside reserved gaps, outside all labels and readouts.
  Each connection draws its shaft over the first 70% of the existing stage interval;
  both arrowhead wings then grow from the tip over the remaining 30%. The moving
  packet follows the shaft timing. Reduced motion draws the complete arrow at once.
  Pointer, focus and touch intent warm the optional module and selected image;
  a hidden React Activity prepares the visual tree. The sequence starts after
  image decoding and visible commit. Image failures and the eight-second deadline
  offer explicit retry. No real inference or user-image processing occurs here.
  The result Alert presents the recognized class and vote sentence immediately.
  Beside them, the three neighbors retain their circle or square shapes. Their
  paths converge into one line that reveals the winning animal in a ruby seal.
  Animate UI draws this sequence once per prediction. Reduced motion shows the
  completed diagram immediately. The painted Alert owns hover and tap feedback
  for the animal icon, and the outer status region announces the text. The
  footer reserves space across replay states.
  Below-fold reveals use `EntryReveal`; Effect measures the actual content surface,
  outside display-contents icon wrappers. ScrollReveal keeps the shared whole-group
  icon hover context and delegates entry to this composition.
  Primary headings and actions remain visible in static HTML.
- The home experiments keep the static SVGs in the initial HTML. The shared
  preview loader prepares playback as the cards approach the viewport or when a
  relevant control receives focus. Intent at the mini-experiments link also
  prepares the example image.
- The gallery virtualizer owns placement. Scroll admission does not replay entry
  effects. The illustration is bounded to two 6-by-6 feature maps, six vector bars,
  18 synthetic points, three neighbor connections and two readout bars. Finite user-triggered sequences
  need no virtualizer, continuous rendering loop or scene engine.

Avoid competing CSS transitions on properties already owned by Animate UI.
See [Explicit integration boundaries](#explicit-integration-boundaries) for
dialog focus and scroll locking.

## Explicit integration boundaries

The MobileNet feature maps and KNN neighborhood are explanatory SVG illustrations,
not measured model activations or an interactive statistical chart. The official
[Chart catalog](https://ui.shadcn.com/docs/components/base/chart) has no algorithm
primitive for the feature-map pipeline, query marker, nearest-neighbor connections
and synchronized selection. These bounded illustrations reuse Animate UI Effect;
Card, Button, Typography and Progress remain the shared shadcn interfaces.

The demonstration portraits were generated with OpenAI ImageGen rather than
downloaded from an external photo provider. They are versioned native static WebP imports.
`src/components/network/examples.ts` uses Next.js `getImageProps` for responsive
optimizer URLs and AVIF-first negotiation. Its shared `exampleImageProps` helper
omits the native transparent-color style so CSS owns image appearance, preserving
strict SSG `style-src-attr 'none'`. `ExamplePhoto.tsx` renders these prepared props
through the shared img element; its exact Oxlint exception permits that native element.
Check initial styles and optimizer sources directly in the production browser when
changing this path.

The official animated Lucide catalog lacks the existing Brain, Calculator, Car, Cat, Dog,
ImagePlus, Square, SwitchCamera and VideoOff producers and several Q-learning
symbols. Their original Lucide geometry lives in `src/components/animated-icon-glyphs.ts`
and `src/components/learning-icon-glyphs.ts`. Q-learning controls and the native
select use the shared action feedback for one gesture on hover, focus or press.
The select keeps its native picker and does not scale on press. Direction buttons,
field markers, value badges and replay items share the same four arrow components.
Field data stays still while reading values. Arrows between numeric values are
textual notation. The theme switch defers its shared icon animation until intent
and uses the static moon for the bootstrapped dark theme before hydration.
The adapter in
`src/components/animated-icon-fallbacks.tsx` composes the public Animate UI
IconWrapper, context, variants and Motion SVG APIs. They receive the same
whole-control interaction, tempo and reduced-motion behavior. They retain static
matching glyphs only in the server/hydration snapshot. Both handwritten adapter
files remain inside all application quality gates. Other matching icons use
official generated variants from `src/components/animate-ui/icons/`.
`src/components/animated-sun.tsx` maps a data array of the original eight rays
instead of copying their markup, preserving geometry and animation.
`src/components/icons/animated-circle-check-big.tsx` adds a declarative draw-in
variant for the client-loaded training illustration and preserves the default
registry gesture for the shared icon entry. The Loader Circle adaptation keeps
the registry glyph and delegates finite spin and pulse playback to Animate UI.
These adapted producers remain outside vendor exclusions.

Generated registry scaffolding is vendor code. Duplication scanning excludes only
that directory; application code retains the five-percent threshold. The unchanged
Smartphone generator function has a narrow function-length exception. Other lint,
source-size, dependency-security and browser controls remain active. Unused public
registry exports are removed rather than silencing application dead-code checks.

SiteLogo reuses the shared animated Brain producer and its style-free server glyph.
The SVG favicon
and PNG Apple icon use the icon-format exception. Camera captures and locally
selected images are already bounded data URLs and use unoptimized Next
Image; sending those private bytes to a server optimizer would violate the local
processing contract. Static social previews use Next's build-time image convention
and have the metadata-source format exception.

Animated icons initially emit Motion style attributes, which conflict with the
static HTML policy. Each icon has its own client entry under `src/components/icons/`.
The shared `client-icon.tsx` hydration helper renders the same static Lucide glyphs
and dimensions on the server, then uses the official Animate UI variants after
hydration. Production consumers import the concrete icon entries directly so
unrelated glyphs and animation producers stay out of their route graph.
Pure icon factory annotations permit unused producers to be removed without
changing the mounted components or their motion owners.
The static educational illustration shows an empty image placeholder, labeled feature
maps, neighbor points, connecting paths and class labels. Selecting a dog or cat
replaces the placeholder with the decoded example photo in the interactive diagram.
These integrations preserve the initial content and the existing CSP with
the installed Animate UI and Motion components.

Shared `ActionFeedback` keeps AnimateIcon in a layout-neutral `display: contents`
parent and places ButtonPrimitive's press Slot directly on the native button or
navigation anchor.
`initial={false}` keeps static HTML style-free. The numeric `whileTap.scale`
uses the existing Animate UI press token and spring. Motion resolves the
untransformed state to a scale of 1, so release and cancellation restore the
control without a post-hydration style write. The shared reduced-motion
preference disables the press transform.

The shared dialog uses Animate UI for the popup and scrim and React Remove Scroll
with `removeScrollBar={false}`, `inert={false}` and pinch zoom enabled.
The translucent scrim uses a flat color and keeps the native scrollbar visible.
Animate UI owns the popup entrance and the scrim's exit. With reduced motion,
portal dialogs use instant transitions and their open state shows the popup at
full opacity without blur from the first frame.

Base UI's Popup requires a portal, which is mounted in the browser. The shared
Dialog's `initialContent` variant renders an open native HTML dialog inline at build
time. Hydration promotes the existing element to modal with `showModal()` before
paint. The original node remains mounted across the setup steps. The inline
dialog and its scrim fade together on close through the Animate UI Effect.
The final setup content remains visible until exit completes, then the workspace
can show the camera-error toast.
Consent, model loading and the optional camera choice share one surface and scrim.
Each step change focuses the incoming heading. The outgoing panel becomes inert
as it slides out of the layout. The incoming Animate UI Effect uses a short
horizontal offset for the step change.
The official Animate UI AutoHeight follows the active panel and can be interrupted
by the next step. When the camera step shows an error or retries the request,
the shared AnimatedFeedback owns the alert's fade and height. The setup frame
follows its content's natural height so the footer moves with the dialog. The
initial panel has its natural height in static HTML without inline styles. CSS
clips the transition and reserves room for focus outlines.
Reduced motion skips the slide and height animation.
Later-opening product dialogs use Animate UI's portal for entry and exit. Closing
releases modality and restores focus to the appropriate workspace control while
the inert visual exit completes.

[Third-party notices](third-party-notices.md) preserve upstream license conditions.
