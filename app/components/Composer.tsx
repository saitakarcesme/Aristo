"use client";

import { useEffect, useRef } from "react";
import type { ChangeEvent, FormEvent, KeyboardEvent } from "react";
import { useAutoResize } from "../hooks/use-auto-resize";
import { useSpeechInput } from "../hooks/use-speech-input";
import { ComposerPlusIcon } from "../icons";
import { ACCEPTED_TEXT_FILES, MAX_PROMPT_CHARACTERS } from "../lib/constants";
import type {
  IntelligenceLevel,
  OllamaModel,
  TextAttachment,
} from "../lib/types";
import { AttachmentChip } from "./AttachmentChip";
import { IconButton } from "./IconButton";
import { ModelSelector } from "./ModelSelector";
import { SendButton } from "./SendButton";
import { VoiceButton } from "./VoiceButton";

type ComposerProps = {
  value: string;
  attachments: TextAttachment[];
  models: OllamaModel[];
  intelligenceLevel: IntelligenceLevel;
  modelOverride: string;
  selectedModel: string;
  connected: boolean;
  loadingModels: boolean;
  modelError: string;
  generating: boolean;
  focusRequest?: number;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onStop: () => void;
  onFiles: (files: File[]) => void;
  onRemoveAttachment: (attachmentId: string) => void;
  onSelectIntelligence: (level: IntelligenceLevel) => void;
  onSelectModel: (model: OllamaModel) => void;
  onRefreshModels: () => void;
  onVoiceUnavailable: () => void;
};

export function Composer({
  value,
  attachments,
  models,
  intelligenceLevel,
  modelOverride,
  selectedModel,
  connected,
  loadingModels,
  modelError,
  generating,
  focusRequest = 0,
  onChange,
  onSubmit,
  onStop,
  onFiles,
  onRemoveAttachment,
  onSelectIntelligence,
  onSelectModel,
  onRefreshModels,
  onVoiceUnavailable,
}: ComposerProps) {
  const textareaRef = useAutoResize<HTMLTextAreaElement>(value);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previousFocusRequestRef = useRef(focusRequest);
  const { supported, listening, start, stop } = useSpeechInput((transcript) => {
    onChange(`${value}${value.trim() ? " " : ""}${transcript}`);
  });
  const canSend =
    Boolean(value.trim() || attachments.length) &&
    Boolean(selectedModel) &&
    !generating;

  useEffect(() => {
    if (focusRequest === previousFocusRequestRef.current) return;
    previousFocusRequestRef.current = focusRequest;
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.focus();
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
  }, [focusRequest, textareaRef]);

  const toggleVoice = () => {
    if (!supported) {
      onVoiceUnavailable();
      return;
    }
    if (listening) stop();
    else start();
  };

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (canSend) onSubmit();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      submit();
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (files.length) onFiles(files);
    event.target.value = "";
  };

  return (
    <form className="composer-form" onSubmit={submit}>
      <div className="composer-surface">
        {attachments.length > 0 && (
          <div className="attachment-row">
            {attachments.map((attachment) => (
              <AttachmentChip
                key={attachment.id}
                attachment={attachment}
                onRemove={() => onRemoveAttachment(attachment.id)}
              />
            ))}
          </div>
        )}

        <div className="composer-grid">
          <IconButton
            label="Add files"
            compact
            className="composer-attach-button"
            onClick={() => fileInputRef.current?.click()}
            disabled={generating}
          >
            <ComposerPlusIcon size={20} />
          </IconButton>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={ACCEPTED_TEXT_FILES}
            className="sr-only"
            onChange={handleFileChange}
          />

          <textarea
            ref={textareaRef}
            value={value}
            rows={1}
            maxLength={MAX_PROMPT_CHARACTERS}
            placeholder="Ask CheapGPT"
            aria-label="Chat with CheapGPT"
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={handleKeyDown}
          />

          <div className="composer-trailing">
            <ModelSelector
              models={models}
              intelligenceLevel={intelligenceLevel}
              modelOverride={modelOverride}
              selectedModel={selectedModel}
              connected={connected}
              loading={loadingModels}
              error={modelError}
              onSelectIntelligence={onSelectIntelligence}
              onSelectModel={onSelectModel}
              onRefresh={onRefreshModels}
            />
            <VoiceButton
              supported={supported}
              listening={listening}
              onClick={toggleVoice}
            />
            <SendButton
              canSend={canSend}
              generating={generating}
              listening={listening}
              onStop={onStop}
              onVoice={toggleVoice}
            />
          </div>
        </div>
      </div>
    </form>
  );
}
