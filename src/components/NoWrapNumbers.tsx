import { Fragment } from 'react';

// Digit runs joined by plain hyphens ("7-6-5", "119-189").
const RUN = /(\d+(?:-\d+)+)/;

/**
 * Renders text with every digit-hyphen run ("7-6-5") kept on one line: CSS
 * `white-space: nowrap` on a span, so a line can't break after "7-". The
 * hyphens stay ordinary hyphens and the text content is unchanged (search
 * engines, tests and copy-paste see the same string). Pure, so it works in
 * server and client components.
 */
export function NoWrapNumbers({ text }: { text: string }) {
  const parts = text.split(RUN);
  if (parts.length === 1) return <>{text}</>;
  // split() with a capturing group puts the runs at the odd indexes.
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <span key={i} className="whitespace-nowrap">
            {p}
          </span>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}
