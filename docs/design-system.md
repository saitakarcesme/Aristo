# Design system

CheapGPT uses the measured geometry of the current signed-in conversation layout
while maintaining its own name and identity.

| Token | Value | Purpose |
|---|---:|---|
| Sidebar width | 260 px | Expanded desktop history |
| Header height | 52 px | Stable top rail |
| Conversation width | 768 px | Messages and composer |
| Composer height | 52 px | Single-line default |
| Composer radius | 28 px | Pill surface |
| User bubble radius | 22 px | Message silhouette |

The canvas is black, the composer is `#212121`, the model popover is `#353535`,
and user messages use `#ececec` with dark text. Body typography uses the
operating-system sans-serif stack. The sidebar wordmark uses OpenAI Sans at
18 px, weight 600, and 26 px line height to match the measured reference. That
font face is currently loaded at runtime from `cdn.openai.com`, with the system
stack as its fallback.

The product name is rendered as text without a leading logo, and assistant
responses begin directly on the conversation column’s left edge. Search,
profile, Library, Projects, Scheduled, Plugins, GPTs, Images, and Sites reuse
the same black canvas, restrained borders, rounded dark surfaces, and
focus-visible treatment rather than introducing a separate visual language.

Hover and focus are part of the measured system: navigation rows and cards use
surface-color changes without layout movement, dialogs restore focus to their
trigger, and reduced-motion preferences remove nonessential transitions.
