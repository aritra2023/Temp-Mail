import { useEffect, useRef } from "react";
import { format } from "date-fns";
import { useGetEmail, getGetEmailQueryKey } from "@workspace/api-client-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";

interface EmailDialogProps {
  emailId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EmailDialog({ emailId, open, onOpenChange }: EmailDialogProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const { data: email, isPending } = useGetEmail(emailId || "", {
    query: {
      enabled: !!emailId && open,
      queryKey: getGetEmailQueryKey(emailId || ""),
    },
  });

  useEffect(() => {
    if (email?.html && iframeRef.current) {
      const doc = iframeRef.current.contentDocument;
      if (doc) {
        doc.open();
        doc.write(email.html);
        doc.close();
      }
    }
  }, [email?.html, isPending]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl w-full h-[85vh] flex flex-col bg-white border-border font-sans p-0 overflow-hidden rounded-2xl shadow-xl">
        {isPending || !email ? (
          <div className="p-6 space-y-6 flex-1">
            <div className="space-y-2">
              <Skeleton className="h-7 w-3/4" />
              <Skeleton className="h-4 w-1/3" />
            </div>
            <div className="space-y-2 pt-4">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          </div>
        ) : (
          <>
            <DialogHeader className="px-6 py-5 border-b border-border shrink-0 bg-muted/30">
              <div className="flex justify-between items-start gap-4">
                <div className="space-y-2 flex-1 min-w-0">
                  <DialogTitle className="text-xl font-bold leading-tight text-foreground truncate">
                    {email.subject || "No Subject"}
                  </DialogTitle>
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <Badge variant="secondary" className="bg-primary/10 text-primary border-none font-medium">
                      {email.from}
                    </Badge>
                    <span className="text-muted-foreground text-xs">To: {email.to}</span>
                  </div>
                </div>
                <div className="text-xs text-muted-foreground whitespace-nowrap shrink-0 pt-1">
                  {format(email.timestamp, "MMM d, yyyy HH:mm")}
                </div>
              </div>
            </DialogHeader>

            <div className="flex-1 overflow-auto relative">
              {email.html ? (
                <iframe
                  ref={iframeRef}
                  title="Email Content"
                  className="w-full h-full min-h-[500px] border-0 bg-white"
                  sandbox="allow-same-origin allow-popups"
                />
              ) : (
                <div className="p-6 whitespace-pre-wrap font-mono text-sm text-foreground leading-relaxed">
                  {email.text || "No content."}
                </div>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
