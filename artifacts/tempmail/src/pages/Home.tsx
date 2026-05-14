import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import {
  Copy, RefreshCw, Mail, Check, Plus, Minus, X, Pencil,
  ShieldCheck, Zap, Eraser, EyeOff, UserCircle2, Shuffle, Trash2,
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

/* ─── helpers ─── */
function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text).then(() => true).catch(() => false);
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.cssText = "position:fixed;left:-9999px;top:-9999px";
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(ta);
  return Promise.resolve(ok);
}

/* ─── static data ─── */
const FEATURES = [
  {
    icon: ShieldCheck,
    title: "Secure Layer",
    desc: "End-to-end encrypted temporary storage for all incoming mail.",
  },
  {
    icon: Zap,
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
    q: "What does 'Edit' do?",
    a: "Edit lets you set a custom tag. For example, typing 'mytest' gives you esl4f.mytest@inbox.testmail.app.",
  },
  {
    q: "Is my data private?",
    a: "Yes. We do not store any emails on our servers. Emails are fetched directly via the API and displayed only in your browser.",
  },
];

/* ─── FAQ accordion ─── */
function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-blue-100 last:border-0">
      <button
        className="w-full flex items-center justify-between gap-4 py-[18px] text-left group"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="font-semibold text-[15px] text-[#0b1c30]">{q}</span>
        <span className="shrink-0 w-6 h-6 rounded-full border border-blue-200 flex items-center justify-center text-blue-400 group-hover:border-blue-500 group-hover:text-blue-600 transition-colors">
          {open ? <Minus className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="ans"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <p className="pb-4 text-sm leading-relaxed text-[#434655]">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─── avatar ─── */
function Avatar({ from }: { from: string }) {
  const letter = from.charAt(0).toUpperCase();
  const colors = [
    "bg-blue-100 text-blue-700",
    "bg-teal-100 text-teal-700",
    "bg-purple-100 text-purple-700",
    "bg-amber-100 text-amber-700",
    "bg-rose-100 text-rose-700",
  ];
  const color = colors[letter.charCodeAt(0) % colors.length];
  return (
    <div className={`relative w-12 h-12 rounded-full flex items-center justify-center font-bold text-base border border-blue-100 shrink-0 ${color}`}>
      {letter}
      <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#2563eb] border-2 border-white" />
    </div>
  );
}

/* ─── main page ─── */
export default function Home() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);
  const [showEdit, setShowEdit] = useState(false);
  const [customTag, setCustomTag] = useState("");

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
    toast({ title: ok ? "Copied!" : "Copy manually", description: ok ? "Address copied to clipboard." : emailAddress });
    setTimeout(() => setCopied(false), 2500);
  };

  const handleRefresh = () => { if (tag) refetchInbox(); };

  const handleEditSubmit = () => {
    const t = customTag.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!t) { toast({ title: "Enter a valid tag" }); return; }
    queryClient.removeQueries({ queryKey: getGetInboxQueryKey({ tag: tag || "" }) });
    queryClient.setQueryData(getGenerateTagQueryKey(), {
      tag: t,
      email: `${namespace}.${t}@inbox.testmail.app`,
    });
    setShowEdit(false);
    setCustomTag("");
    toast({ title: "Address changed!" });
  };

  const handleRandom = () => {
    queryClient.removeQueries({ queryKey: getGetInboxQueryKey({ tag: tag || "" }) });
    generateNewTag();
    toast({ title: "New address generated" });
  };

  const handleDelete = () => {
    queryClient.removeQueries({ queryKey: getGetInboxQueryKey({ tag: tag || "" }) });
    generateNewTag();
    toast({ title: "Inbox cleared", description: "A fresh address has been generated." });
  };

  return (
    <div className="min-h-screen mesh-bg text-[#0b1c30]">

      {/* ── Header ── */}
      <header className="fixed top-0 w-full z-50 bg-white/70 backdrop-blur-xl border-b border-[#2563eb]/10 h-16 flex items-center justify-between px-4 md:px-8">
        <div className="flex items-center gap-2">
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="28" height="28" rx="7" fill="#004ac6" />
            <rect x="5" y="9" width="18" height="11" rx="2" fill="white" fillOpacity="0.95" />
            <path d="M5 11L14 16.5L23 11" stroke="#004ac6" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <span className="text-lg font-bold tracking-tight text-[#004ac6]">TempMail</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={handleRandom}
            disabled={isGenerating}
            title="Random address"
            className="p-2 rounded-full text-[#434655] hover:bg-[#004ac6]/5 transition-colors active:scale-95"
          >
            <Shuffle className="w-5 h-5" />
          </button>
          <button
            onClick={handleDelete}
            disabled={isGenerating}
            title="Delete inbox"
            className="p-2 rounded-full text-[#434655] hover:bg-red-50 hover:text-red-500 transition-colors active:scale-95"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* ── Main ── */}
      <main className="pt-24 pb-12 px-4 md:px-8 max-w-[860px] mx-auto space-y-6">

        {/* Address card */}
        <section>
          <div className="glass-card rounded-xl shadow-[0_8px_32px_rgba(37,99,235,0.05)] text-center px-8 py-10 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#434655]">
              Your Temporary Address
            </p>

            {isGenerating ? (
              <Skeleton className="h-10 w-64 mx-auto rounded-lg" />
            ) : (
              <motion.h1
                key={emailAddress}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                className="font-mono text-2xl sm:text-3xl font-semibold text-[#2563eb] break-all select-all tracking-wide"
                data-testid="text-email-address"
              >
                {emailAddress}
              </motion.h1>
            )}

            {/* 3 action buttons */}
            <div className="flex flex-wrap justify-center items-center gap-3 pt-3">
              <button
                onClick={handleCopy}
                disabled={!emailAddress || isGenerating}
                data-testid="button-copy-address"
                className="premium-glow flex items-center gap-2 bg-[#2563eb] text-white px-6 py-2.5 rounded-full text-sm font-semibold hover:brightness-110 active:scale-95 transition-all duration-200 disabled:opacity-40"
              >
                {copied ? <Check className="w-[18px] h-[18px]" /> : <Copy className="w-[18px] h-[18px]" />}
                {copied ? "Copied!" : "Copy Address"}
              </button>
              <button
                onClick={handleRefresh}
                disabled={isRefetching || !tag}
                data-testid="button-refresh-inbox"
                className="glass-card flex items-center gap-2 text-[#004ac6] px-6 py-2.5 rounded-full text-sm font-semibold hover:bg-[#004ac6]/5 active:scale-95 transition-all duration-200 disabled:opacity-40"
              >
                <RefreshCw className={`w-[18px] h-[18px] ${isRefetching ? "animate-spin" : ""}`} />
                Refresh
              </button>
              <button
                onClick={() => setShowEdit((v) => !v)}
                disabled={isGenerating}
                data-testid="button-edit-address"
                className="glass-card flex items-center gap-2 text-[#434655] px-6 py-2.5 rounded-full text-sm font-semibold hover:bg-[#004ac6]/5 active:scale-95 transition-all duration-200 disabled:opacity-40"
              >
                <Pencil className="w-[18px] h-[18px]" />
                Edit
              </button>
            </div>

            {/* Inline edit input */}
            <AnimatePresence>
              {showEdit && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="overflow-hidden pt-2"
                >
                  <div className="flex flex-col sm:flex-row items-center gap-2 max-w-sm mx-auto">
                    <div className="flex-1 flex items-center gap-1 bg-white border border-blue-200 rounded-full px-4 py-2 w-full">
                      <span className="text-xs text-blue-300 font-mono shrink-0">{namespace}.</span>
                      <input
                        autoFocus
                        type="text"
                        placeholder="your-tag"
                        value={customTag}
                        onChange={(e) => setCustomTag(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleEditSubmit()}
                        className="flex-1 text-sm font-mono outline-none bg-transparent text-[#0b1c30] placeholder-blue-300 min-w-0"
                        data-testid="input-custom-tag"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={handleEditSubmit}
                        className="bg-[#2563eb] text-white px-5 py-2 rounded-full text-sm font-semibold hover:brightness-110 transition-all"
                        data-testid="button-edit-submit"
                      >
                        Apply
                      </button>
                      <button
                        onClick={() => { setShowEdit(false); setCustomTag(""); }}
                        className="glass-card px-3 py-2 rounded-full text-gray-400 hover:text-gray-600 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>

        {/* Inbox */}
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-2xl font-bold flex items-center gap-2 text-[#0b1c30]">
              Inbox
              {!isInboxPending && (
                <span className="bg-[#004ac6]/10 text-[#004ac6] text-xs px-2.5 py-0.5 rounded-full font-bold">
                  {totalCount}
                </span>
              )}
            </h3>
            {emails.length > 0 && (
              <button className="text-sm font-semibold text-[#004ac6] hover:underline transition-all">
                Mark all as read
              </button>
            )}
          </div>

          {isInboxPending && !!tag ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="glass-card rounded-xl p-4 flex items-center gap-4">
                  <Skeleton className="h-12 w-12 rounded-full shrink-0" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-3.5 w-1/3" />
                    <Skeleton className="h-3 w-1/2" />
                    <Skeleton className="h-3 w-3/4" />
                  </div>
                  <Skeleton className="h-3 w-10 shrink-0" />
                </div>
              ))}
            </div>
          ) : emails.length === 0 ? (
            <div className="glass-card rounded-xl py-14 flex flex-col items-center justify-center text-center gap-4 px-6">
              <div className="w-16 h-16 rounded-2xl bg-blue-50 flex items-center justify-center">
                <Mail className="w-7 h-7 text-blue-300" />
              </div>
              <div>
                <p className="font-semibold text-lg text-[#0b1c30]">Waiting for emails...</p>
                <p className="text-sm mt-1 max-w-xs mx-auto text-[#434655]">
                  Send something to your address above and it will appear here.
                </p>
              </div>
              <span className="text-xs px-3 py-1.5 rounded-full bg-blue-50 text-blue-400 border border-blue-100">
                Auto-refreshes every 10 seconds
              </span>
            </div>
          ) : (
            <AnimatePresence>
              {emails.map((email, index) => (
                <motion.div
                  key={email.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.04 }}
                >
                  <div
                    className="glass-card hover:bg-white/90 rounded-xl p-4 transition-all duration-300 cursor-pointer flex items-center gap-4 group"
                    onClick={() => setSelectedEmailId(email.id)}
                    data-testid={`card-email-${email.id}`}
                  >
                    <Avatar from={email.from} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-sm text-[#0b1c30] truncate">
                          {email.from}
                        </span>
                        <span className="text-xs text-[#434655] shrink-0">
                          {formatDistanceToNow(email.timestamp, { addSuffix: true })}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#2563eb] truncate">
                        {email.subject || "No Subject"}
                      </p>
                      <p className="text-xs text-[#434655] truncate mt-0.5">
                        {email.text ? email.text.slice(0, 90) : "No preview available..."}
                      </p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          )}
        </section>

        {/* Features grid */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="glass-card rounded-xl p-5 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#dce9ff] flex items-center justify-center">
                <Icon className="w-5 h-5 text-[#004ac6]" />
              </div>
              <div>
                <p className="font-semibold text-[15px] text-[#0b1c30]">{title}</p>
                <p className="text-sm text-[#434655] leading-relaxed mt-1">{desc}</p>
              </div>
            </div>
          ))}
        </section>

        {/* FAQ */}
        <section className="pt-2">
          <h2 className="text-xl font-bold text-[#0b1c30] mb-4">Frequently asked questions</h2>
          <div className="glass-card rounded-xl px-6">
            {FAQ_ITEMS.map((item) => (
              <FaqItem key={item.q} q={item.q} a={item.a} />
            ))}
          </div>
        </section>

      </main>

      {/* Footer */}
      <footer className="border-t border-[#2563eb]/10 bg-white/70 backdrop-blur-xl">
        <div className="max-w-[860px] mx-auto px-4 md:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <svg width="22" height="22" viewBox="0 0 28 28" fill="none">
              <rect width="28" height="28" rx="7" fill="#004ac6" />
              <rect x="5" y="9" width="18" height="11" rx="2" fill="white" fillOpacity="0.95" />
              <path d="M5 11L14 16.5L23 11" stroke="#004ac6" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span className="text-sm font-bold text-[#004ac6]">TempMail</span>
          </div>
          <p className="text-sm text-[#434655] text-center">
            Powered by{" "}
            <a href="https://testmail.app" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#004ac6] hover:underline">
              testmail.app
            </a>
            {" "}· Free disposable email for everyone.
          </p>
          <div className="flex items-center gap-3 text-xs text-[#434655]">
            <span>No data stored</span>
            <span>·</span>
            <span>Privacy first</span>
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
