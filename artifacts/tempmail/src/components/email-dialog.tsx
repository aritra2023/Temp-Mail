import { useEffect, useState, useRef } from "react";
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
    }
  });

  // Inject HTML into iframe safely when it loads
  useEffect(() => {
    if (email?.html && iframeRef.current) {
      const doc = iframeRef.current.contentDocument;
      if (doc) {
        doc.open();
        // Add a base base to reset styling in iframe so it looks good on dark mode if we want,
        // or just let it render naturally. Usually emails have their own styling.
        doc.write(email.html);
        doc.close();
      }
    }
  }, [email?.html, isPending]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl w-full h-[85vh] flex flex-col bg-card/95 backdrop-blur-xl border-primary/20 font-sans p-0 overflow-hidden">
        {isPending || !email ? (
          <div className="p-6 space-y-6 flex-1">
            <div className="space-y-2">
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-4 w-1/3" />
            </div>
            <div className="space-y-2 pt-6">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          </div>
        ) : (
          <>
            <DialogHeader className="p-6 border-b border-border/50 shrink-0 bg-background/50">
              <div className="flex justify-between items-start gap-4">
                <div className="space-y-1">
                  <DialogTitle className="text-xl md:text-2xl font-bold leading-tight">
                    {email.subject || "No Subject"}
                  </DialogTitle>
                  <div className="flex flex-wrap items-center gap-2 text-sm mt-2">
                    <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
                      From: {email.from}
                    </Badge>
                    <span className="text-muted-foreground">To: {email.to}</span>
                  </div>
                </div>
                <div className="text-xs text-muted-foreground whitespace-nowrap">
                  {format(email.timestamp, 'MMM d, yyyy HH:mm')}
                </div>
              </div>
            </DialogHeader>
            
            <div className="flex-1 overflow-auto bg-white/5 relative">
              {email.html ? (
                <iframe
                  ref={iframeRef}
                  title="Email Content"
                  className="w-full h-full min-h-[500px] border-0 bg-white"
                  sandbox="allow-same-origin allow-popups"
                />
              ) : (
                <div className="p-6 whitespace-pre-wrap font-mono text-sm text-foreground">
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
