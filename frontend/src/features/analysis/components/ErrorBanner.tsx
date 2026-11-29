import { AlertCircle, RotateCcw } from "lucide-react";
import { Button } from "@/shared/ui/Button";
export function ErrorBanner({
  message,
  retry,
  canRetry,
}: {
  message: string;
  retry: () => void;
  canRetry: boolean;
}) {
  return (
    <div className="error-banner" role="alert">
      <AlertCircle className="size-5 shrink-0" />
      <div>
        <p className="text-sm">{message}</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={retry}>
          <RotateCcw />
          {canRetry ? "Try again" : "Choose another image"}
        </Button>
      </div>
    </div>
  );
}
