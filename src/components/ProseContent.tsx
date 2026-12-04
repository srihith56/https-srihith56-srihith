import React from 'react';

interface ProseContentProps {
  text: string;
  className?: string;
}

/**
 * Clean, safe React prose formatter for Gemini responses.
 * Renders paragraphs, bold spans (**text**), inline code (`code`), and bullet/numbered lists
 * without using raw HTML injection.
 */
export const ProseContent: React.FC<ProseContentProps> = ({ text, className = '' }) => {
  const blocks = text.split(/\n{2,}/).filter((b) => b.trim().length > 0);

  const renderInline = (line: string) => {
    const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return tokens.map((token, idx) => {
      if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
        return (
          <strong key={idx} className="font-semibold text-slate-900">
            {token.slice(2, -2)}
          </strong>
        );
      }
      if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
        return (
          <code
            key={idx}
            className="font-mono text-[0.875em] bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded"
          >
            {token.slice(1, -1)}
          </code>
        );
      }
      return <React.Fragment key={idx}>{token}</React.Fragment>;
    });
  };

  return (
    <div className={`space-y-3 text-[15px] leading-relaxed text-slate-700 ${className}`}>
      {blocks.map((block, bIdx) => {
        const lines = block.split('\n').map((l) => l.trimEnd());
        const isBulletList = lines.every((l) => /^[-*]\s+/.test(l.trim()) || l.trim() === '');
        const isNumberedList = lines.every((l) => /^\d+[.)]\s+/.test(l.trim()) || l.trim() === '');

        if (isBulletList) {
          return (
            <ul key={bIdx} className="space-y-1.5 pl-4 list-disc marker:text-slate-400">
              {lines
                .filter((l) => l.trim().length > 0)
                .map((l, lIdx) => (
                  <li key={lIdx}>{renderInline(l.trim().replace(/^[-*]\s+/, ''))}</li>
                ))}
            </ul>
          );
        }

        if (isNumberedList) {
          return (
            <ol key={bIdx} className="space-y-1.5 pl-4 list-decimal marker:text-slate-500">
              {lines
                .filter((l) => l.trim().length > 0)
                .map((l, lIdx) => (
                  <li key={lIdx}>{renderInline(l.trim().replace(/^\d+[.)]\s+/, ''))}</li>
                ))}
            </ol>
          );
        }

        return (
          <div key={bIdx} className="space-y-1.5">
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (trimmed.startsWith('### ')) {
                return (
                  <h4 key={lIdx} className="font-display font-semibold text-slate-900 text-base pt-1">
                    {renderInline(trimmed.slice(4))}
                  </h4>
                );
              }
              if (trimmed.startsWith('## ')) {
                return (
                  <h3 key={lIdx} className="font-display font-semibold text-slate-900 text-lg pt-1">
                    {renderInline(trimmed.slice(3))}
                  </h3>
                );
              }
              if (/^[-*]\s+/.test(trimmed)) {
                return (
                  <div key={lIdx} className="flex gap-2 pl-1">
                    <span className="text-slate-400 select-none" aria-hidden="true">
                      •
                    </span>
                    <span>{renderInline(trimmed.replace(/^[-*]\s+/, ''))}</span>
                  </div>
                );
              }
              return <p key={lIdx}>{renderInline(trimmed)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
};
