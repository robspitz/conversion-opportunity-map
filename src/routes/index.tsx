import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { Diagnosis } from "@/components/Diagnosis";
import { SharedDiagnosis, type SharedView } from "@/components/SharedDiagnosis";
import { decodeShare, decodeTeamShare } from "@/journey/share";
import { Opening } from "@/components/Opening";
import { QuickDiagnosis } from "@/components/QuickDiagnosis";
import { Workbench } from "@/components/Workbench";
import { useWorkspace } from "@/hooks/use-workspace";
import { SiteFooter } from "@/components/SiteFooter";

const TITLE = "Growth Leak - Find the leak. Calculate the opportunity. Fix what matters.";
const DESCRIPTION =
  "You're getting traffic. You're getting signups. So where's your growth disappearing?";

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
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESCRIPTION },
    ],
  }),
  component: Index,
});

function Index() {
  const workspace = useWorkspace();
  const [shared, setShared] = useState<SharedView | null>(null);

  // A share link carries what it shares after the #, which only this browser ever sees.
  useEffect(() => {
    const read = () => {
      const hash = window.location.hash;
      const open = decodeShare(hash);
      const team = open ? null : decodeTeamShare(hash);
      setShared(open ? { kind: "public", shared: open } : team ? { kind: "team", team } : null);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  const leaveShared = () => {
    window.history.replaceState(null, "", window.location.pathname);
    setShared(null);
    workspace.setScreen("quiz");
  };

  return (
    <main>
      {shared ? (
        <SharedDiagnosis view={shared} onExit={leaveShared} />
      ) : (
        <>
          {workspace.screen === "opening" ? <Opening workspace={workspace} /> : null}
          {workspace.screen === "quiz" ? <QuickDiagnosis workspace={workspace} /> : null}
          {workspace.screen === "workbench" ? <Workbench workspace={workspace} /> : null}
          {workspace.screen === "diagnosis" ? <Diagnosis workspace={workspace} /> : null}
        </>
      )}
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <SiteFooter />
      </div>
    </main>
  );
}
