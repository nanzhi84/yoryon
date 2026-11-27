"use client";

import { Check, Copy } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ComponentPropsWithoutRef } from "react";

export function CodeBlockPre({
  language = "",
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<"pre"> & { language?: string }) {
  const preRef = useRef<HTMLPreElement>(null);
  const timerRef = useRef<number | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = useCallback(async () => {
    const text = preRef.current?.textContent ?? "";
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
    }
    setCopied(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 1600);
  }, []);

  /* Chrome labels render via CSS attr() so zero extra Text nodes enter [data-search-body]. */
  return (
    <div className="editorial-code-shell">
      <div className="editorial-code-head">
        <span className="editorial-code-lang" data-lang={language} aria-hidden="true" />
        <button
          type="button"
          className="editorial-code-copy"
          onClick={handleCopy}
          data-copied={copied ? "true" : undefined}
          data-label={copied ? "已复制" : "复制"}
          aria-label={copied ? "已复制代码" : "复制代码"}
        >
          {copied ? (
            <Check className="size-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <Copy className="size-3.5 shrink-0" aria-hidden="true" />
          )}
        </button>
      </div>
      <pre ref={preRef} className={className} {...props}>
        {children}
      </pre>
    </div>
  );
}
