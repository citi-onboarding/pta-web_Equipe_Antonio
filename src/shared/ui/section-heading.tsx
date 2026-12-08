type SectionHeadingProps = {
  title: string;
  /** Lets a section use this heading as its name. */
  id?: string;
};

/** A level-2 heading outside a card, with a line that fades to the right. */
export function SectionHeading({ title, id }: SectionHeadingProps) {
  return (
    <div className="flex min-w-0 items-center gap-4">
      <h2
        id={id}
        className="font-display text-ink min-w-0 text-xl font-bold break-words"
      >
        {title}
      </h2>
      <span aria-hidden="true" className="ui-heading-line" />
    </div>
  );
}
