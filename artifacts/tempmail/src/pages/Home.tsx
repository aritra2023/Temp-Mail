import { useState } from "react";
import { format, formatDistanceToNow } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import {
  Copy, RefreshCw, Mail, Inbox, ChevronRight, Check,
  Shield, Zap, Shuffle, Pencil, Trash2, Plus, Minus, X,
  Lock, Wifi, Eraser,
} from "lucide-react";
import {
  useGenerateTag,
  useGetInbox,
  useGetNamespace,
  getGetInboxQueryKey,
  getGenerateTagQueryKey,
  getGetNamespaceQueryKey,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { EmailDialog } from "@/components/email-dialog";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

function TempMailLogo() {
  return (
    <div className="flex items-center gap-2.5">
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="32" height="32" rx="8" fill="hsl(222 100% 39%)" />
        <rect x="6" y="10" width="20" height="13" rx="2.5" fill="white" fillOpacity="0.95" />
        <path d="M6 12L16 18.5L26 12" stroke="hsl(222 100% 39%)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="24" cy="9" r="2.5" fill="hsl(200 100% 70%)" />
        <circle cx="24" cy="9" r="1.2" fill="white" />
      </svg>
      <span className="text-xl font-bold tracking-tight" style={{ color: "hsl(222 100% 39%)" }}>
        TempMail
      </span>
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

const FEATURES = [
  {
    icon: Lock,
    title: "Secure Layer",
    desc: "End-to-end encrypted temporary storage for all incoming mail.",
  },
  {
    icon: Wifi,
    title: "Real-time Sync",
    desc: "Instant updates as soon as an email hits your temporary inbox.",
  },
  {
    icon: Eraser,
    title: "Auto Wipe",
    desc: "Complete data deletion upon session expiry for ultimate privacy.",
  },
];

const FAQ_ITEMS = [
  {
    q: "What is a temporary email address?",
    a: "A temporary email address is a disposable inbox that lets you receive emails without revealing your real email. Perfect for signups, trials, and avoiding spam.",
  },
  {
    q: "How long does the inbox last?",
    a: "The inbox is tied to your session. As long as you keep the page open, your address stays active. Generating a new address clears the current inbox.",
  },
  {
    q: "Can I send emails from this address?",
    a: "No — tempmail is receive-only. You can only receive emails sent to your temporary address.",
  },
  {
    q: "What does 'Change' do?",
    a: "Change lets you set a custom tag. For example, typing 'mytest' gives you esl4f.mytest@inbox.testmail.app.",
  },
  {
    q: "Is my data private?",
    a: "Yes. We do not store any emails on our servers. Emails are fetched directly via API and displayed only in your browser.",
  },
];

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-blue-100 last:border-0">
      <button
        className="w-full flex items-center justify-between gap-4 py-4 text-left group"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="font-semibold text-sm sm:text-base" style={{ color: "hsl(214 62% 11%)" }}>{q}</span>
        <span className="shrink-0 w-6 h-6 rounded-full border border-blue-200 flex items-center justify-center text-blue-400 group-hover:border-blue-400 group-hover:text-blue-600 transition-colors">
          {open ? <Minus className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="a"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <p className="pb-4 text-sm leading-relaxed" style={{ color: "hsl(225 18% 40%)" }}>{a}</p>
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
  const [showChangeInput, setShowChangeInput] = useState(false);
  const [customTagInput, setCustomTagInput] = useState("");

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
    toast({ title: ok ? "Address copied!" : "Copy manually", description: ok ? "Ready to paste anywhere." : emailAddress });
    setTimeout(() => setCopied(false), 2500);
  };

  const handleRandom = () => {
    queryClient.removeQueries({ queryKey: getGetInboxQueryKey({ tag: tag || "" }) });
    generateNewTag();
    toast({ title: "New address generated" });
  };

  const handleDelete = () => {
    queryClient.removeQueries({ queryKey: getGetInboxQueryKey({ tag: tag || "" }) });
    generateNewTag();
    toast({ title: "Inbox deleted", description: "A fresh address has been generated." });
  };

  const handleChangeSubmit = () => {
    const trimmed = customTagInput.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!trimmed) { toast({ title: "Enter a valid tag" }); return; }
    queryClient.removeQueries({ queryKey: getGetInboxQueryKey({ tag: tag || "" }) });
    const newEmail = `${namespace}.${trimmed}@inbox.testmail.app`;
    queryClient.setQueryData(getGenerateTagQueryKey(), { tag: trimmed, email: newEmail });
    setShowChangeInput(false);
    setCustomTagInput("");
    toast({ title: "Address changed", description: newEmail });
  };

  return (
    <div className="min-h-screen w-full mesh-bg flex flex-col">

      {/* Navbar */}
      <header className="fixed top-0 w-full z-50 bg-white/70 backdrop-blur-xl border-b border-blue-100">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <TempMailLogo />
          <div className="flex items-center gap-2">
            {namespaceData?.namespace && (
              <span className="hidden sm:inline-flex text-xs font-semibold px-3 py-1 rounded-full bg-blue-50 text-blue-600 border border-blue-100">
                ns: {namespaceData.namespace}
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full pt-24 pb-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-5">

          {/* Address card */}
          <div className="glass-card rounded-2xl shadow-[0_8px_32px_rgba(37,99,235,0.06)] text-center overflow-hidden">
            <div className="px-6 pt-8 pb-6 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-blue-400">
                Your Temporary Address
              </p>

              {isGenerating ? (
                <Skeleton className="h-10 w-72 mx-auto rounded-xl" />
              ) : (
                <motion.div
                  key={emailAddress}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="font-mono text-xl sm:text-2xl font-semibold break-all select-all"
                  style={{ color: "hsl(222 100% 39%)" }}
                  data-testid="text-email-address"
                >
                  {emailAddress}
                </motion.div>
              )}

              {/* Pill action buttons */}
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  onClick={handleCopy}
                  disabled={!emailAddress || isGenerating}
                  data-testid="button-copy-address"
                  className="premium-glow flex items-center gap-2 text-white px-6 py-2.5 rounded-full text-sm font-semibold transition-all hover:brightness-110 active:scale-95 disabled:opacity-40"
                  style={{ background: "hsl(222 100% 39%)" }}
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? "Copied!" : "Copy Address"}
                </button>
                <button
                  onClick={() => refetchInbox()}
                  disabled={isRefetching || !tag}
                  data-testid="button-refresh-inbox"
                  className="glass-card flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all hover:bg-blue-50 active:scale-95 disabled:opacity-40"
                  style={{ color: "hsl(222 100% 39%)" }}
                >
                  <RefreshCw className={`w-4 h-4 ${isRefetching ? "animate-spin" : ""}`} />
                  Refresh
                </button>
                <button
                  onClick={() => setShowChangeInput((v) => !v)}
                  disabled={isGenerating}
                  data-testid="button-change-address"
                  className="glass-card flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all hover:bg-blue-50 active:scale-95 disabled:opacity-40"
                  style={{ color: "hsl(225 18% 40%)" }}
                >
                  <Pencil className="w-4 h-4" />
                  Edit
                </button>
                <button
                  onClick={handleRandom}
                  disabled={isGenerating}
                  data-testid="button-random-address"
                  className="glass-card flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all hover:bg-blue-50 active:scale-95 disabled:opacity-40"
                  style={{ color: "hsl(225 18% 40%)" }}
                >
                  <Shuffle className="w-4 h-4" />
                  Random
                </button>
                <button
                  onClick={handleDelete}
                  disabled={isGenerating}
                  data-testid="button-delete-address"
                  className="glass-card flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all hover:bg-red-50 active:scale-95 disabled:opacity-40 text-red-500"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete
                </button>
              </div>
            </div>

            {/* Change input slide */}
            <AnimatePresence>
              {showChangeInput && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="overflow-hidden border-t border-blue-100"
                >
                  <div className="px-6 py-4 bg-blue-50/60 flex flex-col sm:flex-row items-start sm:items-center gap-3">
                    <div className="flex-1 flex items-center gap-1 bg-white border border-blue-200 rounded-full px-4 py-2 w-full">
                      <span className="text-xs text-blue-300 font-mono shrink-0">{namespace}.</span>
                      <input
                        autoFocus
                        type="text"
                        placeholder="custom-tag"
                        value={customTagInput}
                        onChange={(e) => setCustomTagInput(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleChangeSubmit()}
                        className="flex-1 text-sm font-mono outline-none bg-transparent min-w-0"
                        style={{ color: "hsl(214 62% 11%)" }}
                        data-testid="input-custom-tag"
                      />
                      <span className="text-xs text-blue-300 font-mono shrink-0">@inbox.testmail.app</span>
                    </div>
                    <div className="flex gap-2 w-full sm:w-auto">
                      <button
                        onClick={handleChangeSubmit}
                        className="flex-1 sm:flex-none text-white px-5 py-2 rounded-full text-sm font-semibold transition-all hover:brightness-110"
                        style={{ background: "hsl(222 100% 39%)" }}
                        data-testid="button-change-submit"
                      >
                        Apply
                      </button>
                      <button
                        onClick={() => { setShowChangeInput(false); setCustomTagInput(""); }}
                        className="glass-card px-3 py-2 rounded-full text-sm text-gray-400 hover:text-gray-600 transition-colors"
                        data-testid="button-change-cancel"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Inbox */}
          <div className="glass-card rounded-2xl shadow-[0_8px_32px_rgba(37,99,235,0.06)] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-blue-100">
              <h3 className="font-bold text-lg flex items-center gap-2" style={{ color: "hsl(214 62% 11%)" }}>
                Inbox
                {!isInboxPending && (
                  <span className="text-xs bg-blue-100 font-bold px-2 py-0.5 rounded-full" style={{ color: "hsl(222 100% 39%)" }}>
                    {totalCount}
                  </span>
                )}
              </h3>
              {emails.length > 0 && (
                <button className="text-sm font-semibold hover:underline" style={{ color: "hsl(222 100% 39%)" }}>
                  Mark all as read
                </button>
              )}
            </div>

            <div className="divide-y divide-blue-50">
              {isInboxPending && !!tag ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-4 px-5 py-4">
                    <Skeleton className="h-12 w-12 rounded-full shrink-0" />
                    <div className="space-y-2 flex-1">
                      <Skeleton className="h-3.5 w-1/3" />
                      <Skeleton className="h-3 w-1/2" />
                      <Skeleton className="h-3 w-3/4" />
                    </div>
                  </div>
                ))
              ) : emails.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="py-14 flex flex-col items-center justify-center text-center gap-4 px-6"
                >
                  <div className="w-16 h-16 rounded-2xl bg-blue-50 flex items-center justify-center">
                    <Mail className="w-7 h-7 text-blue-300" />
                  </div>
                  <div>
                    <p className="font-semibold text-lg" style={{ color: "hsl(214 62% 11%)" }}>Waiting for emails...</p>
                    <p className="text-sm mt-1 max-w-xs mx-auto" style={{ color: "hsl(225 18% 40%)" }}>
                      Send something to your address above and it will appear here.
                    </p>
                  </div>
                  <span className="text-xs px-3 py-1.5 rounded-full bg-blue-50 text-blue-400 border border-blue-100">
                    Auto-refreshes every 10 seconds
                  </span>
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
                        className="flex items-center gap-4 px-5 py-4 hover:bg-white/60 cursor-pointer transition-all group"
                        onClick={() => setSelectedEmailId(email.id)}
                        data-testid={`card-email-${email.id}`}
                      >
                        {/* Avatar */}
                        <div className="relative shrink-0">
                          <div className="w-12 h-12 rounded-full bg-blue-100 border border-blue-200 flex items-center justify-center text-blue-700 font-bold text-base">
                            {email.from.charAt(0).toUpperCase()}
                          </div>
                          <div className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white" style={{ background: "hsl(222 100% 39%)" }} />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-sm truncate" style={{ color: "hsl(214 62% 11%)" }}>
                              {email.from}
                            </span>
                            <span className="text-xs shrink-0" style={{ color: "hsl(225 18% 40%)" }}>
                              {formatDistanceToNow(email.timestamp, { addSuffix: true })}
                            </span>
                          </div>
                          <p className="text-sm font-semibold truncate" style={{ color: "hsl(222 100% 39%)" }}>
                            {email.subject || "No Subject"}
                          </p>
                          <p className="text-xs truncate mt-0.5" style={{ color: "hsl(225 18% 40%)" }}>
                            {email.text ? email.text.slice(0, 80) : "No preview available..."}
                          </p>
                        </div>

                        <ChevronRight className="w-4 h-4 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity text-blue-300" />
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}
            </div>
          </div>

          {/* Features */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="glass-card rounded-2xl p-5 space-y-2 shadow-[0_4px_16px_rgba(37,99,235,0.04)]">
                <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center">
                  <Icon className="w-5 h-5 text-blue-500" />
                </div>
                <p className="font-semibold text-sm" style={{ color: "hsl(214 62% 11%)" }}>{title}</p>
                <p className="text-xs leading-relaxed" style={{ color: "hsl(225 18% 40%)" }}>{desc}</p>
              </div>
            ))}
          </div>

          {/* FAQ */}
          <div className="pt-2">
            <h2 className="text-xl font-bold mb-4" style={{ color: "hsl(214 62% 11%)" }}>
              Frequently asked questions
            </h2>
            <div className="glass-card rounded-2xl px-6 shadow-[0_4px_16px_rgba(37,99,235,0.04)]">
              {FAQ_ITEMS.map((item) => (
                <FaqItem key={item.q} q={item.q} a={item.a} />
              ))}
            </div>
          </div>

          {/* Feature pills — mobile only */}
          <div className="flex sm:hidden items-center justify-center gap-2 text-xs whitespace-nowrap" style={{ color: "hsl(225 18% 40%)" }}>
            <span>Instant</span>
            <span className="text-blue-200">|</span>
            <span>No signup</span>
            <span className="text-blue-200">|</span>
            <span>Auto-refresh 10s</span>
          </div>

        </div>
      </main>

      {/* Footer */}
      <footer className="w-full border-t border-blue-100 bg-white/70 backdrop-blur-xl mt-auto">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <TempMailLogo />
            <p className="text-sm text-center" style={{ color: "hsl(225 18% 40%)" }}>
              Powered by{" "}
              <a href="https://testmail.app" target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline" style={{ color: "hsl(222 100% 39%)" }}>
                testmail.app
              </a>
              {" "}· Free disposable email addresses for everyone.
            </p>
            <div className="flex items-center gap-4 text-xs" style={{ color: "hsl(225 18% 40%)" }}>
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
