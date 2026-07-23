"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon } from "../icons";

type CodeBlockProps = {
  code: string;
  language?: string;
};

export function CodeBlock({ code, language = "" }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1_500);
  };

  return (
    <div className="code-block">
      <div className="code-block-header">
        <span>{language || "Code"}</span>
        <button type="button" onClick={copy}>
          {copied ? (
            <CheckIcon size={15} strokeWidth={2} />
          ) : (
            <CopyIcon size={15} strokeWidth={1.8} />
          )}
          <span>{copied ? "Copied" : "Copy code"}</span>
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}
