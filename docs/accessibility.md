# Accessibility

CheapGPT’s controls use native buttons, textareas, form submission, menus, and
dialogs. Icon-only buttons always carry an accessible name and a visible
tooltip.

Keyboard behavior:

- `Enter` sends a prompt.
- `Shift+Enter` inserts a newline.
- `Escape` closes open model and conversation menus.
- `Ctrl+Shift+O` starts a new chat.
- `Ctrl+Shift+S` toggles the desktop sidebar.
- The skip link moves focus directly to the conversation surface.

Streaming state is exposed through labelled loading content, and destructive
conversation deletion uses an alert dialog. Reduced-motion preferences disable
nonessential animation. Forced-colors mode adds explicit surface borders.
