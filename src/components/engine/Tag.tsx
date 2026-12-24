/** Marks a figure as entered by the user ("yours") or calculated ("estimate"). */
export function Tag({ kind }: { kind: "yours" | "estimate" }) {
  return (
    <span
      className={
        kind === "yours"
          ? "ml-1 rounded-sm border border-foreground px-1 text-[11px] font-medium text-foreground"
          : "ml-1 rounded-sm border border-dashed border-muted-foreground px-1 text-[11px] italic text-muted-foreground"
      }
    >
      {kind}
    </span>
  );
}
