import { createFileRoute } from "@tanstack/react-router";

import { EngineForm } from "@/components/engine/EngineForm";
import { SiteFooter } from "@/components/SiteFooter";

const TITLE = "Growth Leak - find the leak in your funnel";
const DESCRIPTION =
  "Find the leak. Calculate the opportunity. Fix what matters. A practical tool for finding and fixing the things stopping your business from growing.";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <header className="mb-8">
        <h1 className="text-3xl font-bold">Growth Leak</h1>
        <p className="mt-1">Find the leak. Calculate the opportunity. Fix what matters.</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Phase 1: the engine. A plain form for checking the maths, before the pipes arrive.
        </p>
      </header>
      <EngineForm />
      <SiteFooter />
    </main>
  );
}
