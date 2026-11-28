import katex from 'katex';
import { useMemo } from 'react';

interface KaTeXInlineProps {
  math: string;
  displayMode?: boolean;
  className?: string;
}

export function KaTeXInline({ math, displayMode = false, className = '' }: KaTeXInlineProps) {
  const html = useMemo(
    () =>
      katex.renderToString(math, {
        displayMode,
        throwOnError: false,
        strict: false,
      }),
    [math, displayMode],
  );

  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
