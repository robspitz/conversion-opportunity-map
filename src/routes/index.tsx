import { createFileRoute } from "@tanstack/react-router";

import { Workbench } from "@/components/Workbench";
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
    <main>
      <Workbench />
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <SiteFooter />
      </div>
    </main>
  );
}
