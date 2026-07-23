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
and user messages use `#ececec` with dark text. Typography uses the operating
system sans-serif stack so native metrics match the reference browser.

The product name is rendered as text without a leading logo, and assistant
responses begin directly on the conversation column’s left edge.
