"use client";

import katex from "katex";

interface MathTextProps {
  text: string;
  enableLatex?: boolean;
  className?: string;
}

/**
 * Renderiza formulas inline $...$ com KaTeX apenas quando enableLatex for true.
 * Texto comum e sempre escapado pelo React (sem dangerouslySetInnerHTML).
 */
export function MathText({ text, enableLatex = false, className }: MathTextProps) {
  if (!enableLatex || !text.includes("$")) {
    return <span className={className}>{text}</span>;
  }

  const parts = text.split(/(\$[^$]+\$)/g);
  return (
    <span className={className}>
      {parts.map((part, idx) => {
        if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
          const expr = part.slice(1, -1);
          try {
            const html = katex.renderToString(expr, {
              throwOnError: false,
              displayMode: false,
              strict: "ignore",
              trust: false,
            });
            return (
              <span
                key={idx}
                className="font-mono text-[0.95em]"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            );
          } catch {
            return (
              <code key={idx} className="font-mono text-[0.95em]">
                {expr}
              </code>
            );
          }
        }
        return <span key={idx}>{part}</span>;
      })}
    </span>
  );
}
