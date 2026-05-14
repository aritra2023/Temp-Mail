import { useState } from "react";
import { format } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import {
  Copy, RefreshCw, Mail, Clock, Inbox, ChevronRight, Check,
  Shield, Zap, Shuffle, Pencil, Trash2, Plus, Minus, MoreHorizontal, X,
} from "lucide-react";
import {
  useGenerateTag,
  useGetInbox,
  useGetNamespace,
  getGetInboxQueryKey,
  getGenerateTagQueryKey,
  getGetNamespaceQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmailDialog } from "@/components/email-dialog";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

function TempMailLogo() {
  return (
    <div className="flex items-center gap-3">
      <svg width="36" height="36" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="36" height="36" rx="10" fill="hsl(238 84% 67%)" />
        <rect x="7" y="11" width="22" height="15" rx="2.5" fill="white" fillOpacity="0.95" />
        <path d="M7 13.5L18 20.5L29 13.5" stroke="hsl(238 84% 67%)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="27" cy="10" r="3" fill="hsl(238 84% 85%)" />
        <circle cx="27" cy="10" r="1.5" fill="white" />
      </svg>
      <div className="flex flex-col leading-none">
        <span className="text-lg font-extrabold tracking-tight text-foreground">
          temp<span className="text-primary">mail</span>
        </span>
        <span className="text-[10px] font-medium text-muted-foreground tracking-widest uppercase">Disposable Inbox</span>
      </div>
    </div>
  );
}

function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text).then(() => true).catch(() => false);
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  textarea.style.top = "-9999px";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(textarea);
  return Promise.resolve(ok);
}

const FAQ_ITEMS = [
  {
    q: "What is a temporary email address?",
    a: "A temporary email address is a disposable inbox that lets you receive emails without revealing your real email. It's perfect for signups, trials, and avoiding spam.",
  },
  {
    q: "How long does the inbox last?",
    a: "The inbox is tied to your session. As long as you keep the page open, your address stays active. Closing or generating a new address clears the inbox.",
  },
  {
    q: "Can I send emails from this address?",
    a: "No — tempmail is receive-only. You can only receive emails sent to your temporary address.",
  },
  {
    q: "What does 'Change' do?",
    a: "Change lets you set a custom tag for your email address. For example, typing 'mytest' gives you esl4f.mytest@inbox.testmail.app.",
  },
  {
    q: "What does 'Delete' do?",
    a: "Delete clears your current inbox and generates a completely fresh address, removing access to all previous emails.",
  },
  {
    q: "Is my data private?",
    a: "Yes. We do not store any emails on our servers. Emails are fetched directly from testmail.app's API and displayed in your browser.",
  },
  {
    q: "Can I use this on my phone?",
    a: "Absolutely. The site is fully responsive and works great on all mobile devices.",
  },
];

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-border last:border-0">
      <button
        className="w-full flex items-center justify-between gap-4 py-4 text-left"
        onClick={() => setOpen((v) => !v)}
        data-testid={`faq-${q.slice(0, 20)}`}
      >
        <span className="font-medium text-foreground text-sm sm:text-base">{q}</span>
        <span className="shrink-0 w-6 h-6 rounded-full border border-border flex items-center justify-center text-muted-foreground transition-colors hover:border-primary hover:text-primary">
          {open ? <Minus className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="answer"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <p className="pb-4 text-sm text-muted-foreground leading-relaxed">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Home() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);
  const [customTagInput, setCustomTagInput] = useState("");
  const [showChangeInput, setShowChangeInput] = useState(false);

  const { data: tagData, isPending: isGenerating, refetch: generateNewTag } = useGenerateTag({
    query: { staleTime: Infinity, refetchOnWindowFocus: false, queryKey: getGenerateTagQueryKey() },
  });

  const tag = tagData?.tag;
  const emailAddress = tagData?.email;

  const { data: namespaceData } = useGetNamespace({
    query: { staleTime: Infinity, refetchOnWindowFocus: false, queryKey: getGetNamespaceQueryKey() },
  });

  const namespace = namespaceData?.namespace ?? "esl4f";

  const {
    data: inboxData,
    isPending: isInboxPending,
    isRefetching,
    refetch: refetchInbox,
    dataUpdatedAt,
  } = useGetInbox(
    { tag: tag || "" },
    {
      query: {
        enabled: !!tag,
        queryKey: getGetInboxQueryKey({ tag: tag || "" }),
        refetchInterval: 10000,
      },
    }
  );

  const emails = inboxData?.emails || [];
  const totalCount = inboxData?.totalCount || 0;

  const handleCopy = async () => {
    if (!emailAddress) return;
    const ok = await copyToClipboard(emailAddress);
    setCopied(true);
    toast({ title: ok ? "Address copied!" : "Select and copy manually", description: ok ? "Ready to paste anywhere." : emailAddress });
    setTimeout(() => setCopied(false), 2500);
  };

  const handleManualRefresh = () => {
    if (tag) refetchInbox();
  };

  const handleRandom = () => {
    queryClient.removeQueries({ queryKey: getGetInboxQueryKey({ tag: tag || "" }) });
    generateNewTag();
    toast({ title: "New random address generated" });
  };

  const handleDelete = () => {
    queryClient.removeQueries({ queryKey: getGetInboxQueryKey({ tag: tag || "" }) });
    generateNewTag();
    toast({ title: "Inbox deleted", description: "A fresh address has been generated." });
  };

  const handleChangeSubmit = () => {
    const trimmed = customTagInput.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!trimmed) {
      toast({ title: "Enter a valid tag", description: "Only letters and numbers allowed." });
      return;
    }
    queryClient.removeQueries({ queryKey: getGetInboxQueryKey({ tag: tag || "" }) });
    // Override the tag by manually setting the query cache
    const newEmail = `${namespace}.${trimmed}@inbox.testmail.app`;
    queryClient.setQueryData(getGenerateTagQueryKey(), { tag: trimmed, email: newEmail });
    setShowChangeInput(false);
    setCustomTagInput("");
    toast({ title: "Address changed", description: newEmail });
  };

  const actions = [
    {
      icon: copied ? Check : Copy,
      label: copied ? "Copied!" : "Copy",
      onClick: handleCopy,
      disabled: !emailAddress || isGenerating,
      testId: "button-copy-address",
    },
    {
      icon: Shuffle,
      label: "Random",
      onClick: handleRandom,
      disabled: isGenerating,
      testId: "button-random-address",
    },
    {
      icon: Pencil,
      label: "Change",
      onClick: () => setShowChangeInput((v) => !v),
      disabled: isGenerating,
      testId: "button-change-address",
    },
    {
      icon: Trash2,
      label: "Delete",
      onClick: handleDelete,
      disabled: isGenerating,
      testId: "button-delete-address",
      danger: true,
    },
  ];

  return (
    <div className="min-h-screen w-full bg-background text-foreground flex flex-col">

      <div className="h-1 w-full bg-gradient-to-r from-primary via-indigo-400 to-violet-400" />

      {/* Navbar */}
      <header className="w-full border-b border-border bg-white/80 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <TempMailLogo />
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {namespaceData?.namespace && (
              <span className="hidden sm:inline-flex items-center gap-1 bg-accent text-accent-foreground px-2.5 py-1 rounded-full font-medium">
                namespace: {namespaceData.namespace}
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-10 pb-4 sm:py-12 space-y-8">

          {/* Hero */}
          <div className="text-center space-y-3 pb-4">
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-foreground">
              Disposable email,{" "}
              <span className="text-primary">instantly.</span>
            </h1>
            <p className="text-muted-foreground text-lg max-w-xl mx-auto">
              Get a temporary inbox in seconds. No signup, no spam, no nonsense.
            </p>
          </div>

          {/* Address card */}
          <div className="rounded-2xl border border-border bg-white shadow-sm overflow-hidden">
            <div className="bg-gradient-to-br from-primary/5 to-violet-50 px-6 pt-8 pb-6 flex flex-col items-center text-center gap-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                Your temporary address
              </p>

              {isGenerating ? (
                <Skeleton className="h-12 w-80 rounded-xl" />
              ) : (
                <motion.div
                  key={emailAddress}
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="font-mono text-2xl sm:text-3xl font-bold text-foreground break-all select-all"
                  data-testid="text-email-address"
                >
                  {emailAddress}
                </motion.div>
              )}

              {/* Action toolbar */}
              <div className="flex items-center gap-1 sm:gap-2 bg-white border border-border rounded-xl px-3 py-2 shadow-sm">
                {actions.map(({ icon: Icon, label, onClick, disabled, testId, danger }) => (
                  <button
                    key={label}
                    onClick={onClick}
                    disabled={disabled}
                    data-testid={testId}
                    className={`flex flex-col items-center gap-1 px-3 sm:px-4 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed
                      ${danger
                        ? "text-destructive hover:bg-destructive/10"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Change address inline input */}
            <AnimatePresence>
              {showChangeInput && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="overflow-hidden border-t border-border"
                >
                  <div className="px-6 py-4 bg-muted/30 flex flex-col sm:flex-row items-start sm:items-center gap-3">
                    <div className="flex-1 flex items-center gap-2 bg-white border border-border rounded-lg px-3 py-2 w-full sm:w-auto">
                      <span className="text-xs text-muted-foreground font-mono shrink-0">{namespace}.</span>
                      <input
                        autoFocus
                        type="text"
                        placeholder="your-custom-tag"
                        value={customTagInput}
                        onChange={(e) => setCustomTagInput(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleChangeSubmit()}
                        className="flex-1 text-sm font-mono outline-none bg-transparent text-foreground placeholder:text-muted-foreground min-w-0"
                        data-testid="input-custom-tag"
                      />
                      <span className="text-xs text-muted-foreground font-mono shrink-0">@inbox.testmail.app</span>
                    </div>
                    <div className="flex gap-2 w-full sm:w-auto">
                      <Button size="sm" onClick={handleChangeSubmit} className="flex-1 sm:flex-none" data-testid="button-change-submit">
                        Apply
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => { setShowChangeInput(false); setCustomTagInput(""); }} data-testid="button-change-cancel">
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Inbox section */}
          <div className="rounded-2xl border border-border bg-white shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <div className="flex items-center gap-2">
                <Inbox className="w-5 h-5 text-primary" />
                <span className="font-semibold text-foreground">Inbox</span>
                {!isInboxPending && (
                  <span className="text-xs bg-primary/10 text-primary font-semibold px-2 py-0.5 rounded-full">
                    {totalCount}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 text-sm">
                {dataUpdatedAt ? (
                  <span className="hidden sm:flex items-center gap-1 text-muted-foreground text-xs">
                    <Clock className="w-3.5 h-3.5" />
                    Updated {format(dataUpdatedAt, "HH:mm:ss")}
                  </span>
                ) : null}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleManualRefresh}
                  disabled={isRefetching || !tag}
                  className="h-8 text-primary hover:text-primary hover:bg-primary/10"
                  data-testid="button-refresh-inbox"
                >
                  <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isRefetching ? "animate-spin" : ""}`} />
                  Refresh
                </Button>
              </div>
            </div>

            <div className="divide-y divide-border">
              {isInboxPending && !!tag ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-4 px-6 py-4">
                    <Skeleton className="h-10 w-10 rounded-full shrink-0" />
                    <div className="space-y-2 flex-1">
                      <Skeleton className="h-3.5 w-1/3" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                    <Skeleton className="h-3 w-12 hidden sm:block" />
                  </div>
                ))
              ) : emails.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="py-10 sm:py-16 flex flex-col items-center justify-center text-center gap-4 px-6"
                >
                  <div className="w-16 h-16 rounded-2xl bg-primary/8 flex items-center justify-center">
                    <Mail className="w-7 h-7 text-primary/60" />
                  </div>
                  <div>
                    <p className="font-semibold text-foreground text-lg">Waiting for emails...</p>
                    <p className="text-muted-foreground text-sm mt-1 max-w-sm">
                      Send an email to your temporary address above and it will appear here automatically.
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground bg-muted px-3 py-1.5 rounded-full">
                    Auto-refreshes every 10 seconds
                  </p>
                </motion.div>
              ) : (
                <AnimatePresence>
                  {emails.map((email, index) => (
                    <motion.div
                      key={email.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.04 }}
                    >
                      <div
                        className="flex items-center gap-4 px-6 py-4 hover:bg-muted/40 cursor-pointer transition-colors group"
                        onClick={() => setSelectedEmailId(email.id)}
                        data-testid={`card-email-${email.id}`}
                      >
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm shrink-0">
                          {email.from.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-foreground text-sm truncate">{email.from}</p>
                          <p className="text-sm text-muted-foreground truncate">{email.subject || "No Subject"}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-muted-foreground hidden sm:block">
                            {format(email.timestamp, "MMM d, HH:mm")}
                          </span>
                          <ChevronRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}
            </div>
          </div>

          {/* Feature pills */}
          <div className="flex sm:hidden items-center justify-center gap-2 pt-0 text-xs text-muted-foreground whitespace-nowrap">
            <span>Instant</span>
            <span className="text-border">|</span>
            <span>No signup</span>
            <span className="text-border">|</span>
            <span>Auto-refresh 10s</span>
          </div>
          <div className="hidden sm:flex flex-wrap justify-center gap-3 pt-2">
            {[
              { icon: Zap, label: "Instant delivery" },
              { icon: Shield, label: "No registration needed" },
              { icon: RefreshCw, label: "Auto-refreshes every 10s" },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-2 text-sm text-muted-foreground bg-muted px-4 py-2 rounded-full">
                <Icon className="w-3.5 h-3.5 text-primary" />
                {label}
              </div>
            ))}
          </div>

          {/* FAQ section */}
          <div className="pt-4">
            <h2 className="text-2xl font-bold text-foreground mb-6">Frequently asked questions</h2>
            <div className="rounded-2xl border border-border bg-white shadow-sm px-6 divide-y divide-border">
              {FAQ_ITEMS.map((item) => (
                <FaqItem key={item.q} q={item.q} a={item.a} />
              ))}
            </div>
          </div>

        </div>
      </main>

      {/* Footer */}
      <footer className="w-full border-t border-border bg-white mt-auto">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <TempMailLogo />
            <p className="text-sm text-muted-foreground text-center">
              Powered by{" "}
              <a
                href="https://testmail.app"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline font-medium"
              >
                testmail.app
              </a>
              {" "}· Free disposable email addresses for everyone.
            </p>
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <span>No data stored</span>
              <span>|</span>
              <span>Privacy first</span>
            </div>
          </div>
        </div>
      </footer>

      <EmailDialog
        emailId={selectedEmailId}
        open={!!selectedEmailId}
        onOpenChange={(open) => !open && setSelectedEmailId(null)}
      />
    </div>
  );
}
