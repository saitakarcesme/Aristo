# Accessibility

CheapGPT’s controls use native buttons, textareas, form submission, menus, and
dialogs. Icon-only controls carry accessible names; concise browser tooltips are
provided where the action benefits from an additional visible label.

Keyboard behavior:

- `Enter` sends a prompt.
- `Shift+Enter` inserts a newline.
- `Escape` closes model, conversation, More, search, data-transfer, and
  workspace dialogs or menus.
- `Ctrl+Shift+O` starts a new chat.
- `Ctrl+Shift+S` toggles the desktop sidebar.
- Arrow keys move through search results and supported tablists.
- Active token-activity cells are keyboard focusable and reveal the same exact
  token tooltip available on pointer hover.
- The skip link moves focus directly to the conversation surface.

Streaming state is exposed through labelled loading content, and destructive
conversation, project, asset, task, and site deletion uses a confirmation
dialog. Modal focus is trapped and restored to its trigger when possible.
Reduced-motion preferences disable nonessential animation. Forced-colors mode
adds explicit surface borders.
