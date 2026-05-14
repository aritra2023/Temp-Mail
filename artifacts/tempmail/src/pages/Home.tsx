import { useState, useEffect } from "react";
import { format } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import { Copy, RefreshCw, Mail, Clock, Inbox, ChevronRight, Check } from "lucide-react";
import { 
  useGenerateTag, 
  useGetInbox, 
  useGetNamespace,
  getGetInboxQueryKey 
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmailDialog } from "@/components/email-dialog";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

export default function Home() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);
  
  // 1. Generate tag on load or manual
  const { data: tagData, isPending: isGenerating, refetch: generateNewTag } = useGenerateTag({
    query: {
      staleTime: Infinity, // Don't auto-refetch the tag
      refetchOnWindowFocus: false,
    }
  });

  const tag = tagData?.tag;
  const emailAddress = tagData?.email;

  // Fetch namespace
  const { data: namespaceData } = useGetNamespace({
    query: {
      staleTime: Infinity,
      refetchOnWindowFocus: false,
    }
  });

  // 2. Fetch inbox with polling
  const { 
    data: inboxData, 
    isPending: isInboxPending,
    isRefetching,
    refetch: refetchInbox,
    dataUpdatedAt
  } = useGetInbox(
    { tag: tag || "" },
    { 
      query: { 
        enabled: !!tag,
        queryKey: getGetInboxQueryKey({ tag: tag || "" }),
        refetchInterval: 10000, // Poll every 10 seconds
      } 
    }
  );

  const emails = inboxData?.emails || [];
  const totalCount = inboxData?.totalCount || 0;

  const handleCopy = () => {
    if (emailAddress) {
      navigator.clipboard.writeText(emailAddress);
      setCopied(true);
      toast({
        title: "Address copied!",
        description: "Ready to paste.",
      });
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleManualRefresh = () => {
    if (tag) {
      refetchInbox();
      toast({
        title: "Refreshing inbox...",
        description: "Checking for new messages.",
      });
    }
  };

  const handleGenerateNew = () => {
    generateNewTag();
    queryClient.removeQueries({ queryKey: getGetInboxQueryKey({ tag: tag || "" }) });
    toast({
      title: "New address generated",
      description: "Your previous inbox is now inaccessible.",
    });
  };

  return (
    <div className="min-h-screen w-full bg-background text-foreground flex flex-col items-center py-12 px-4 font-mono relative overflow-hidden">
      {/* Cyberpunk background accents */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none -z-10">
        <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-primary/10 blur-[120px] rounded-full mix-blend-screen" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[40%] h-[40%] bg-primary/5 blur-[100px] rounded-full mix-blend-screen" />
      </div>

      <div className="max-w-4xl w-full space-y-8 z-10 relative">
        
        {/* Header */}
        <header className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border-b border-border/50 pb-8">
          <div>
            <h1 className="text-4xl font-bold tracking-tighter text-white flex items-center gap-3">
              <span className="text-primary"><Mail className="w-8 h-8" /></span>
              TEMP_MAIL
            </h1>
            <p className="text-muted-foreground mt-2 font-sans">
              Disposable inbox for the privacy-conscious.
              {namespaceData?.namespace && <span className="ml-2 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded">@{namespaceData.namespace}</span>}
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <Button 
              variant="outline" 
              onClick={handleGenerateNew}
              disabled={isGenerating}
              className="border-primary/20 hover:border-primary/50 transition-colors"
              data-testid="button-generate-new"
            >
              {isGenerating ? <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />}
              Generate New Address
            </Button>
          </div>
        </header>

        {/* Address Display */}
        <Card className="border-primary/30 bg-card/50 backdrop-blur-sm relative overflow-hidden group">
          <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
          <CardContent className="p-8 flex flex-col items-center text-center space-y-6">
            <div className="space-y-2">
              <p className="text-sm text-primary uppercase tracking-widest font-semibold">Your temporary address</p>
              
              <div className="relative">
                {isGenerating ? (
                  <Skeleton className="h-14 w-64 md:w-96 mx-auto bg-muted/50" />
                ) : (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    key={emailAddress}
                    className="text-3xl md:text-5xl font-bold text-white tracking-tight break-all"
                    data-testid="text-email-address"
                  >
                    {emailAddress}
                  </motion.div>
                )}
              </div>
            </div>

            <Button 
              size="lg"
              className="w-full md:w-auto bg-primary text-primary-foreground hover:bg-primary/90 font-bold px-12"
              onClick={handleCopy}
              disabled={!emailAddress || isGenerating}
              data-testid="button-copy-address"
            >
              {copied ? (
                <><Check className="w-5 h-5 mr-2" /> Copied!</>
              ) : (
                <><Copy className="w-5 h-5 mr-2" /> Copy Address</>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Inbox Section */}
        <div className="space-y-4 pt-8">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Inbox className="w-5 h-5 text-primary" />
              Inbox
              {!isInboxPending && (
                <span className="bg-primary/20 text-primary text-xs px-2 py-0.5 rounded-full ml-2">
                  {totalCount}
                </span>
              )}
            </h2>
            
            <div className="flex items-center gap-4 text-sm">
              <span className="text-muted-foreground flex items-center gap-1 hidden md:flex">
                <Clock className="w-4 h-4" />
                {dataUpdatedAt ? `Updated ${format(dataUpdatedAt, 'HH:mm:ss')}` : 'Waiting...'}
              </span>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={handleManualRefresh}
                disabled={isRefetching || !tag}
                className="h-8 text-primary hover:text-primary hover:bg-primary/10"
                data-testid="button-refresh-inbox"
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${isRefetching ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </div>
          </div>

          <div className="grid gap-3">
            {isInboxPending && !!tag ? (
              // Loading skeletons
              Array.from({ length: 3 }).map((_, i) => (
                <Card key={i} className="border-border/40 bg-card/20">
                  <CardContent className="p-4 flex gap-4">
                    <Skeleton className="h-10 w-10 rounded-full" />
                    <div className="space-y-2 flex-1">
                      <Skeleton className="h-4 w-1/4" />
                      <Skeleton className="h-4 w-1/2" />
                    </div>
                  </CardContent>
                </Card>
              ))
            ) : emails.length === 0 ? (
              // Empty state
              <motion.div 
                initial={{ opacity: 0 }} 
                animate={{ opacity: 1 }}
                className="py-16 text-center border border-dashed border-border/50 rounded-xl bg-card/10 flex flex-col items-center justify-center"
              >
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4 relative">
                  <div className="absolute inset-0 rounded-full border-2 border-primary/20 border-t-primary animate-spin" />
                  <Mail className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-lg font-medium text-white mb-2">Waiting for emails...</h3>
                <p className="text-muted-foreground font-sans max-w-sm">
                  Send an email to your temporary address and it will automatically appear here.
                </p>
              </motion.div>
            ) : (
              // Email list
              <AnimatePresence>
                {emails.map((email, index) => (
                  <motion.div
                    key={email.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <Card 
                      className="border-border/40 bg-card/40 hover:bg-card/80 hover:border-primary/50 transition-all cursor-pointer group"
                      onClick={() => setSelectedEmailId(email.id)}
                      data-testid={`card-email-${email.id}`}
                    >
                      <CardContent className="p-0">
                        <div className="flex items-center p-4 gap-4">
                          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold shrink-0">
                            {email.from.charAt(0).toUpperCase()}
                          </div>
                          
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-1">
                              <p className="font-semibold text-white truncate pr-4 text-sm">
                                {email.from}
                              </p>
                              <span className="text-xs text-muted-foreground whitespace-nowrap">
                                {format(email.timestamp, 'MMM d, HH:mm')}
                              </span>
                            </div>
                            <p className="text-sm text-muted-foreground truncate font-sans">
                              {email.subject || "No Subject"}
                            </p>
                          </div>
                          
                          <div className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                            <ChevronRight className="w-5 h-5 text-primary" />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
          </div>
        </div>
      </div>

      <EmailDialog 
        emailId={selectedEmailId} 
        open={!!selectedEmailId} 
        onOpenChange={(open) => !open && setSelectedEmailId(null)} 
      />
    </div>
  );
}
