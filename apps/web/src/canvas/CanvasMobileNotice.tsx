import { HugeiconsIcon } from "@hugeicons/react";
import { InformationCircleIcon } from "@hugeicons/core-free-icons";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export function CanvasMobileNotice() {
  return (
    <Alert className="m-3 border-amber-400/40 bg-amber-400/10 text-amber-100 md:hidden" aria-label="Desktop-first canvas notice">
      <HugeiconsIcon icon={InformationCircleIcon} data-icon="inline-start" strokeWidth={1.5} />
      <AlertTitle>Desktop canvas first</AlertTitle>
      <AlertDescription>
        Mobile and tablet screens open for review. Full editing stays desktop-first until touch tools are hardened.
      </AlertDescription>
    </Alert>
  );
}
