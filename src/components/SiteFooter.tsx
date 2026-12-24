import { LAUNCH_COUNTDOWN_URL, PORTFOLIO_URL, WORTH_IT_URL } from "@/config";

// Shared Rob Spitz Labs footer. A link is hidden when its URL isn't set.
export function SiteFooter() {
  const products = [
    { label: "Launch Countdown", url: LAUNCH_COUNTDOWN_URL },
    { label: "Worth It?", url: WORTH_IT_URL },
  ].filter((product) => product.url !== "");

  return (
    <footer className="mt-16 border-t border-border py-6 text-sm text-muted-foreground print:hidden">
      <p className="mb-2">
        A practical tool for finding and fixing the things stopping your business from growing.
      </p>
      <p>
        {PORTFOLIO_URL ? (
          <a className="underline" href={PORTFOLIO_URL}>
            Built by Rob Spitz | Rob Spitz Labs
          </a>
        ) : (
          "Built by Rob Spitz | Rob Spitz Labs"
        )}
      </p>
      {products.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {products.map((product) => (
            <li key={product.label}>
              <a className="underline" href={product.url}>
                {product.label}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </footer>
  );
}
