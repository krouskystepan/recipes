import { OfflineBanner } from "@/components/offline-banner";
import { SiteHeader } from "@/components/site-header";

/** Sticky top stack: offline announcement (when needed) + navbar. */
export function SiteChrome() {
  return (
    <div className="site-chrome sticky top-0 z-50">
      <OfflineBanner />
      <SiteHeader />
    </div>
  );
}
