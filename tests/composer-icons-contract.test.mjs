import assert from "node:assert/strict";
import test from "node:test";
import { readProjectFile } from "./helpers/source-tree.mjs";

test("composer controls use the captured ChatGPT glyph geometry", async () => {
  const [composer, modelSelector, sendButton, voiceButton, plus, chevron, mic, voice] =
    await Promise.all([
      readProjectFile("app/components/Composer.tsx"),
      readProjectFile("app/components/ModelSelector.tsx"),
      readProjectFile("app/components/SendButton.tsx"),
      readProjectFile("app/components/VoiceButton.tsx"),
      readProjectFile("app/icons/ComposerPlusIcon.tsx"),
      readProjectFile("app/icons/ChevronIcon.tsx"),
      readProjectFile("app/icons/MicrophoneIcon.tsx"),
      readProjectFile("app/icons/VoiceIcon.tsx"),
    ]);

  assert.doesNotMatch(composer, /\bPaperclipIcon\b/);
  assert.match(composer, /<ComposerPlusIcon size=\{20\} \/>/);
  assert.match(modelSelector, /<ChevronIcon[\s\S]*?size=\{14\}/);
  assert.match(voiceButton, /<MicrophoneIcon size=\{20\} \/>/);
  assert.match(sendButton, /<VoiceIcon size=\{24\} \/>/);

  for (const [source, viewBox, exactPaths] of [
    [
      plus,
      "0 0 20 20",
      [
        "M10 2.533a.8.8 0 0 1 .8.8V9.2h5.866a.8.8 0 1 1 0 1.6H10.8v5.866a.8.8 0 1 1-1.6 0V10.8H3.333a.8.8 0 0 1 0-1.6H9.2V3.333a.8.8 0 0 1 .8-.8",
      ],
    ],
    [
      chevron,
      "0 0 16 16",
      [
        "M12.134 5.944a.666.666 0 0 1 .922.922l-.085.105-4.5 4.5a.666.666 0 0 1-.942 0l-4.5-4.5-.085-.105a.666.666 0 0 1 .922-.922l.105.085L8 10.06l4.03-4.03z",
      ],
    ],
    [
      mic,
      "0 0 24 24",
      [
        "M18.585 13.412a.9.9 0 0 1 1.668.676 8.91 8.91 0 0 1-7.353 5.516V22a.9.9 0 0 1-1.8 0v-2.396a8.91 8.91 0 0 1-7.352-5.516.9.9 0 0 1 1.668-.676 7.104 7.104 0 0 0 13.169 0",
        "M12 1.35a4.9 4.9 0 0 1 4.9 4.9v4.483a4.9 4.9 0 0 1-9.8 0V6.25a4.9 4.9 0 0 1 4.9-4.9m0 1.8a3.1 3.1 0 0 0-3.1 3.1v4.483a3.1 3.1 0 1 0 6.2 0V6.25a3.1 3.1 0 0 0-3.1-3.1",
      ],
    ],
    [
      voice,
      "0 0 24 24",
      [
        "M10 3.1a.9.9 0 0 1 .9.9v16a.9.9 0 0 1-1.8 0V4a.9.9 0 0 1 .9-.9M15 5.6a.9.9 0 0 1 .9.9v10a.9.9 0 0 1-1.8 0v-10a.9.9 0 0 1 .9-.9M5 8.6a.9.9 0 0 1 .9.9v5a.9.9 0 0 1-1.8 0v-5a.9.9 0 0 1 .9-.9M20 9.1a.9.9 0 0 1 .9.9v4a.9.9 0 0 1-1.8 0v-4a.9.9 0 0 1 .9-.9",
      ],
    ],
  ]) {
    assert.ok(source.includes(`viewBox="${viewBox}"`));
    assert.ok(source.includes('fill="currentColor"'));

    for (const exactPath of exactPaths) {
      assert.ok(source.includes(`d="${exactPath}"`));
    }
  }
});

test("composer controls preserve the measured vertical and horizontal alignment", async () => {
  const [composerStyles, menuStyles] = await Promise.all([
    readProjectFile("app/styles/composer.css"),
    readProjectFile("app/styles/menus.css"),
  ]);

  assert.match(
    composerStyles,
    /\.composer-attach-button\s*\{[\s\S]*?margin-bottom:\s*3px/,
  );
  assert.match(
    composerStyles,
    /\.composer-trailing\s*\{[\s\S]*?gap:\s*8px[\s\S]*?margin-bottom:\s*3px/,
  );
  assert.match(
    composerStyles,
    /\.composer-trailing \.model-selector\s*\{[\s\S]*?margin-right:\s*-4px/,
  );
  assert.match(
    menuStyles,
    /\.model-selector-trigger svg\s*\{[\s\S]*?margin-right:\s*-2px/,
  );
});
