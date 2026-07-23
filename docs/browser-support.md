# Browser support

The primary target is current desktop Chrome on Windows because Ollama and the
reference interface are being used there. Current Edge, Firefox, and Safari
receive the same chat, persistence, model selection, and streaming behavior.

Speech input uses the browser’s `SpeechRecognition` or
`webkitSpeechRecognition` implementation. When neither is available, the mic
button is disabled and normal text chat remains fully functional.

The mobile layout is a responsive browser layout, not a native application. It
uses safe-area insets, a modal sidebar drawer, touch-sized controls, and an
86-percent maximum user-bubble width.
