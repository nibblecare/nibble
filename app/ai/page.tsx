"use client";

import { useEffect, useRef, useState } from "react";
import {
  MessageCircle,
  Plus,
  Send,
  Trash2,
  Bot,
  User,
  Menu,
  Sparkles,
  X,
  Paperclip,
  Camera,
  Video as VideoIcon,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Paywall } from "@/components/Paywall";
import { ProfileSwitcher } from "@/components/ProfileSwitcher";
import { useUser, useActiveBaby, useFoods, useGrowthEntries } from "@/lib/hooks";
import { buildAiContext } from "@/lib/ai-context";
import { ageInMonths, todayISO, gestationalWeeks } from "@/lib/utils";
import {
  addTotals,
  emptyTotals,
  getGuidelinesForAge,
  NUTRIENT_LABELS,
} from "@/lib/nutrients/guidelines";
import { allergenLabel } from "@/lib/constants";
import { hasPregnancyData, type BabyProfile, type FoodEntry, type NutrientKey, type UserProfile } from "@/lib/types";
import {
  getGuidelinesForPregnancy,
  PREGNANCY_PROBLEM_NUTRIENTS,
  trimesterFromWeeks,
} from "@/lib/nutrients/pregnancy-guidelines";
import { compressImageDataUrl } from "@/lib/image";
import { compressVideo } from "@/lib/video-compress";
import {
  type ChatMessage,
  type ChatThread,
  type MessageAttachment,
  createThread,
  listThreads,
  appendMessage,
  getThreadMessages,
  deleteThread,
  onChatChange,
} from "@/lib/ai-chat-store";

export default function AIChatPage() {
  return <AIChatRoute />;
}

function AIChatRoute() {
  const user = useUser();
  // All tiers see the chat. Free gets 10 text messages/day; Plus and Pro
  // are unlimited. Image attachments need Plus+; video needs Pro. Tier
  // gating is enforced server-side in /api/ai/chat.
  void user;
  return (
    <AppShell fullBleed>
      <ChatInterface />
    </AppShell>
  );
}

/**
 * Dynamic preset questions personalized to the baby:
 * uses age, allergies, and today's nutrient gaps.
 */
function buildSuggestedPrompts(
  user: UserProfile | null,
  baby: BabyProfile | null,
  todayFoods: FoodEntry[],
): string[] {
  if (!user || !baby) return [];

  // Pregnancy mode: prenatal-focused prompts, no baby age math.
  if (hasPregnancyData(baby)) {
    return buildPregnancyPrompts(baby, todayFoods, user.customGoals);
  }

  return buildBabyPrompts(user, baby, todayFoods);
}

function buildBabyPrompts(
  user: UserProfile,
  baby: BabyProfile,
  todayFoods: FoodEntry[],
): string[] {
  const name = baby.name || "my baby";
  const months = ageInMonths(baby.birthdate);
  const goals = getGuidelinesForAge(months, user.customGoals);
  const totals = todayFoods.reduce(
    (acc, f) => addTotals(acc, f.nutrition),
    emptyTotals(),
  );

  // Find the most-deficient priority nutrient
  const priorityKeys: NutrientKey[] = [
    "iron",
    "calcium",
    "protein",
    "vitaminD",
    "vitaminC",
    "zinc",
  ];
  const lowest = priorityKeys
    .map((k) => ({
      key: k,
      pct: goals[k] > 0 ? (totals[k] / goals[k]) * 100 : 100,
    }))
    .filter((x) => x.pct < 60)
    .sort((a, b) => a.pct - b.pct)[0];

  const prompts: string[] = [];

  // Under 6 months: exclusive milk feeding — never suggest food-based prompts
  if (months < 6) {
    prompts.push(`How often should ${name} be feeding right now?`);
    prompts.push(`Is ${name} getting enough breast milk?`);
    prompts.push(`When can I start introducing solids?`);
    prompts.push(`Common feeding issues at ${months} month${months === 1 ? "" : "s"}?`);
    return prompts.slice(0, 4);
  }

  if (lowest) {
    prompts.push(
      `What can I feed ${name} to boost ${NUTRIENT_LABELS[lowest.key].toLowerCase()}?`,
    );
  }

  // Age-specific suggestions
  if (months < 12) {
    prompts.push(`What's a good dinner idea for ${name}?`);
    if (!lowest) prompts.push(`How is ${name}'s iron looking today?`);
    prompts.push(`Is ${name}'s growth on track for ${months} months?`);
  } else if (months < 24) {
    prompts.push(`Healthy snack ideas for ${name}?`);
    if (!lowest) prompts.push(`Is ${name} getting enough variety this week?`);
    prompts.push(`Should ${name} still be on formula?`);
  } else {
    prompts.push(`Picky-eater strategies for ${name}?`);
    prompts.push(
      `What's a balanced meal for a ${Math.floor(months / 12)}-year-old?`,
    );
  }

  // Allergy-aware
  if (baby.allergies.length > 0) {
    prompts.push(
      `Foods to avoid with a ${allergenLabel(baby.allergies[0]).toLowerCase()} allergy?`,
    );
  }

  // Dedup + cap
  return [...new Set(prompts)].slice(0, 4);
}

function buildPregnancyPrompts(
  baby: BabyProfile,
  todayFoods: FoodEntry[],
  customGoals: UserProfile["customGoals"],
): string[] {
  const weeks = gestationalWeeks({
    dueDate: baby.dueDate,
    lmp: baby.lastMenstrualPeriod,
  });
  const trimester = trimesterFromWeeks(weeks);
  const goals = getGuidelinesForPregnancy(weeks, customGoals);
  const totals = todayFoods.reduce(
    (acc, f) => addTotals(acc, f.nutrition),
    emptyTotals(),
  );

  // Look for the most-deficient priority nutrient to anchor the top prompt.
  const lowest = PREGNANCY_PROBLEM_NUTRIENTS.map((k) => ({
    key: k,
    pct: goals[k] > 0 ? (totals[k] / goals[k]) * 100 : 100,
  }))
    .filter((x) => x.pct < 60)
    .sort((a, b) => a.pct - b.pct)[0];

  const prompts: string[] = [];

  if (lowest) {
    prompts.push(
      `What can I eat to boost my ${NUTRIENT_LABELS[lowest.key].toLowerCase()}?`,
    );
  }

  // Trimester-specific concerns
  if (trimester === 1) {
    prompts.push("How do I manage morning sickness?");
    if (!lowest) prompts.push("Am I getting enough folate this week?");
    prompts.push("Is it safe to eat sushi during pregnancy?");
    prompts.push(`What's a good first-trimester breakfast?`);
  } else if (trimester === 2) {
    prompts.push("How much extra should I be eating in trimester 2?");
    if (!lowest) prompts.push("Am I getting enough iron?");
    prompts.push("How do I prevent heartburn after meals?");
    prompts.push("What helps with leg cramps at night?");
  } else {
    prompts.push("How much protein do I need in the third trimester?");
    if (!lowest) prompts.push("Am I getting enough calcium?");
    prompts.push("What foods help with constipation safely?");
    prompts.push("Easy meals to prep for after baby arrives?");
  }

  return [...new Set(prompts)].slice(0, 4);
}

function ChatInterface() {
  const user = useUser();
  const baby = useActiveBaby();
  const foods = useFoods();
  const growth = useGrowthEntries();

  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [pendingAttachment, setPendingAttachment] =
    useState<MessageAttachment | null>(null);
  const [attachmentBusy, setAttachmentBusy] = useState<
    null | "loading" | "compressing"
  >(null);
  const [attachmentProgress, setAttachmentProgress] = useState(0);
  const [streamingText, setStreamingText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [proPaywallOpen, setProPaywallOpen] = useState(false);
  const [plusPaywallOpen, setPlusPaywallOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const isPro = user?.planType === "pro";

  // Load threads + watch for changes
  useEffect(() => {
    let alive = true;
    const refresh = async () => {
      const list = await listThreads();
      if (alive) setThreads(list);
    };
    refresh();
    return onChatChange(refresh);
  }, []);

  // Load messages for active thread
  useEffect(() => {
    if (!activeThreadId) {
      setMessages([]);
      return;
    }
    let alive = true;
    getThreadMessages(activeThreadId).then((m) => {
      if (alive) setMessages(m);
    });
    return () => {
      alive = false;
    };
  }, [activeThreadId]);

  // Auto-scroll
  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, streamingText]);

  async function startNewThread() {
    const t = await createThread();
    setActiveThreadId(t.id);
    setSidebarOpen(false);
  }

  // ===== Attachments =====

  async function onImagePicked(file: File) {
    setAttachMenuOpen(false);
    setAttachmentBusy("compressing");
    setError(null);
    try {
      const reader = new FileReader();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const compressed = await compressImageDataUrl(dataUrl, 1400, 0.85);
      const sizeBytes = Math.ceil(compressed.length * 0.75);
      setPendingAttachment({
        type: "image",
        dataUrl: compressed,
        sizeBytes,
        name: file.name,
      });
    } catch (err) {
      console.error(err);
      setError("Couldn't load that image. Try another.");
    } finally {
      setAttachmentBusy(null);
    }
  }

  async function onVideoPicked(file: File) {
    setAttachMenuOpen(false);
    setAttachmentBusy("loading");
    setAttachmentProgress(0);
    setError(null);
    try {
      const { dataUrl, sizeBytes } = await compressVideo(file, {
        maxDimension: 480,
        fps: 24,
        bitrate: "800k",
        onStage: (stage) => {
          if (stage === "loading") setAttachmentBusy("loading");
          else if (stage === "encoding") setAttachmentBusy("compressing");
        },
        onProgress: (r) => setAttachmentProgress(r),
      });
      if (sizeBytes > 20 * 1024 * 1024) {
        setError(
          `Compressed video is ${(sizeBytes / 1024 / 1024).toFixed(1)}MB — too large. Try a shorter clip.`,
        );
        return;
      }
      setPendingAttachment({
        type: "video",
        dataUrl,
        sizeBytes,
        name: file.name,
      });
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? `Compression failed: ${err.message}`
          : "Couldn't process the video.",
      );
    } finally {
      setAttachmentBusy(null);
      setAttachmentProgress(0);
    }
  }

  function clearAttachment() {
    setPendingAttachment(null);
  }

  // ===== Send =====

  async function send() {
    if ((!input.trim() && !pendingAttachment) || loading || !user) return;
    setError(null);

    let threadId = activeThreadId;
    if (!threadId) {
      const t = await createThread();
      threadId = t.id;
      setActiveThreadId(threadId);
    }

    const text = input.trim();
    const attachment = pendingAttachment ?? undefined;
    const userMsg = await appendMessage(threadId, "user", text, attachment);
    setMessages((m) => [...m, userMsg]);
    setInput("");
    setPendingAttachment(null);
    setLoading(true);
    setStreamingText("");

    const context = baby ? buildAiContext(user, baby, foods, growth, todayISO()) : "";

    // Build messages for API — include attachment on the latest message
    const history = [...messages, userMsg].map((m) => ({
      role: m.role,
      content: m.content,
      attachment: m.attachment
        ? { type: m.attachment.type, dataUrl: m.attachment.dataUrl }
        : undefined,
    }));

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history, context }),
      });
      if (res.status === 503) {
        setError("AI is temporarily unavailable. Please try again in a moment.");
        setLoading(false);
        return;
      }
      // Tier-gating responses: 402 = upgrade required, 429 = daily cap.
      // Parse the JSON body to know which paywall to show.
      if (res.status === 402 || res.status === 429) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        if (body.error === "video_requires_pro") {
          setProPaywallOpen(true);
        } else {
          // image_requires_plus + daily_limit_reached both upgrade to Plus.
          setPlusPaywallOpen(true);
        }
        setLoading(false);
        return;
      }
      if (!res.ok || !res.body) {
        setError("Couldn't reach the AI. Try again.");
        setLoading(false);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setStreamingText(acc);
      }
      const assistantMsg = await appendMessage(threadId, "assistant", acc);
      setMessages((m) => [...m, assistantMsg]);
      setStreamingText("");
    } catch {
      setError("Network error. Try again.");
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    send();
  }

  async function onDeleteThread(id: string) {
    if (!confirm("Delete this chat?")) return;
    await deleteThread(id);
    if (activeThreadId === id) setActiveThreadId(null);
  }

  const showEmpty = !activeThreadId || messages.length === 0;
  const canSend =
    (input.trim() || pendingAttachment) && !loading && !attachmentBusy;

  return (
    <div
      className="relative flex h-[calc(100dvh-65px)] flex-col overflow-hidden bg-white md:mx-auto md:my-6 md:h-[calc(100dvh-118px)] md:max-w-5xl md:flex-row md:rounded-3xl md:shadow-sm md:ring-1 md:ring-stone-100"
    >
      {/* Sidebar (desktop) / drawer (mobile) */}
      <aside
        className={`${
          sidebarOpen ? "block" : "hidden"
        } absolute inset-0 z-20 flex flex-col bg-white md:relative md:block md:w-72 md:border-r md:border-stone-100`}
      >
        <div className="flex items-center justify-between border-b border-stone-100 p-4">
          <p className="font-display text-sm font-semibold text-stone-900">
            Chats
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={startNewThread}
              className="flex items-center gap-1 rounded-full bg-peach-500 px-3 py-1 text-xs font-semibold text-white"
            >
              <Plus size={12} /> New
            </button>
            <button
              onClick={() => setSidebarOpen(false)}
              className="rounded-full p-1 text-stone-400 hover:bg-stone-100 md:hidden"
            >
              <X size={16} />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {threads.length === 0 ? (
            <p className="px-3 py-4 text-xs text-stone-500">No chats yet.</p>
          ) : (
            <ul className="space-y-1">
              {threads.map((t) => (
                <li key={t.id} className="group flex items-center gap-1">
                  <button
                    onClick={() => {
                      setActiveThreadId(t.id);
                      setSidebarOpen(false);
                    }}
                    className={`flex-1 truncate rounded-xl px-3 py-2 text-left text-sm ${
                      activeThreadId === t.id
                        ? "bg-peach-100 font-medium text-peach-700"
                        : "text-stone-700 hover:bg-stone-50"
                    }`}
                  >
                    {t.title}
                  </button>
                  <button
                    onClick={() => onDeleteThread(t.id)}
                    className="flex-shrink-0 rounded-full p-1.5 text-stone-300 opacity-0 transition group-hover:opacity-100 hover:text-red-500"
                    title="Delete"
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2 border-b border-stone-100 px-4 py-3">
          <button
            onClick={() => setSidebarOpen(true)}
            className="flex-shrink-0 rounded-full p-1 text-stone-600 hover:bg-stone-100 md:hidden"
          >
            <Menu size={20} />
          </button>
          <p className="min-w-0 flex-1 truncate font-display text-sm font-semibold">
            {activeThreadId
              ? threads.find((t) => t.id === activeThreadId)?.title ?? "Chat"
              : "New chat"}
          </p>
          <ProfileSwitcher />
          <button
            onClick={startNewThread}
            className="flex-shrink-0 rounded-full p-1 text-stone-600 hover:bg-stone-100"
            aria-label="New chat"
          >
            <Plus size={20} />
          </button>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 pb-[140px] md:pb-4">
          {showEmpty ? (
            <EmptyState
              onPick={(t) => setInput(t)}
              prompts={buildSuggestedPrompts(
                user ?? null,
                baby ?? null,
                foods.filter((f) => f.date === todayISO()),
              )}
            />
          ) : (
            <div className="space-y-3">
              {messages.map((m) => (
                <Bubble key={m.id} message={m} />
              ))}
              {streamingText && (
                <Bubble
                  message={{
                    id: "stream",
                    threadId: "",
                    role: "assistant",
                    content: streamingText,
                    createdAt: Date.now(),
                  }}
                  streaming
                />
              )}
              {loading && !streamingText && (
                <div className="flex items-center gap-2 px-4 py-2 text-sm text-stone-500">
                  <Loader2 size={14} className="animate-spin" />
                  Thinking…
                </div>
              )}
              {error && (
                <div className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-xs text-red-700 ring-1 ring-red-200">
                  <AlertTriangle size={12} className="mt-0.5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Composer */}
        <form
          onSubmit={onSubmit}
          className="fixed bottom-[57px] left-0 right-0 z-10 border-t border-stone-100 bg-stone-50/95 p-3 backdrop-blur md:static md:bottom-auto md:bg-stone-50/50 md:p-3 md:backdrop-blur-none"
        >
          {/* Attachment preview */}
          {pendingAttachment && (
            <div className="mb-2 flex items-center gap-3 rounded-2xl bg-white p-2 ring-1 ring-stone-200">
              {pendingAttachment.type === "image" ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={pendingAttachment.dataUrl}
                  alt=""
                  className="h-12 w-12 flex-shrink-0 rounded-xl object-cover"
                />
              ) : (
                <video
                  src={pendingAttachment.dataUrl}
                  className="h-12 w-12 flex-shrink-0 rounded-xl bg-black object-cover"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-stone-900">
                  {pendingAttachment.type === "image" ? "Image" : "Video"} ready
                </p>
                <p className="text-[10px] text-stone-500">
                  {(pendingAttachment.sizeBytes / 1024 / 1024).toFixed(1)}MB
                </p>
              </div>
              <button
                type="button"
                onClick={clearAttachment}
                className="rounded-full p-1 text-stone-400 hover:bg-stone-100"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* Attachment busy state */}
          {attachmentBusy && (
            <div className="mb-2 rounded-2xl bg-mint-50 p-3 ring-1 ring-mint-200">
              <div className="flex items-center gap-2 text-xs font-medium text-mint-500">
                <Loader2 size={14} className="animate-spin" />
                {attachmentBusy === "loading"
                  ? "Loading video compressor…"
                  : "Compressing…"}
              </div>
              {attachmentProgress > 0 && (
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-stone-100">
                  <div
                    className="h-full bg-mint-400 transition-all"
                    style={{
                      width: `${Math.round(attachmentProgress * 100)}%`,
                    }}
                  />
                </div>
              )}
            </div>
          )}

          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => setAttachMenuOpen((o) => !o)}
              disabled={loading || !!attachmentBusy}
              className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-stone-600 transition hover:bg-stone-100 disabled:opacity-40"
              aria-label="Attach"
            >
              <Paperclip size={18} />
            </button>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder={
                pendingAttachment
                  ? "Add a note (optional)…"
                  : "Ask anything about your baby"
              }
              rows={1}
              disabled={loading}
              className="max-h-32 min-h-[44px] flex-1 resize-none rounded-2xl border border-stone-200 bg-white px-4 py-2.5 text-base text-stone-900 placeholder:text-stone-400 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!canSend}
              className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-peach-500 text-white shadow-md transition hover:bg-peach-600 disabled:opacity-40"
            >
              <Send size={16} />
            </button>
          </div>

          <p className="mt-2 px-1 text-[10px] text-stone-400">
            AI assistance is informational. Consult your pediatrician for
            medical decisions.
          </p>
        </form>

        {/* Attachment menu (popover above composer) */}
        {attachMenuOpen && (
          <>
            <div
              className="absolute inset-0 z-10"
              onClick={() => setAttachMenuOpen(false)}
            />
            <div className="absolute bottom-20 left-3 z-20 w-64 rounded-2xl bg-white p-2 shadow-xl ring-1 ring-stone-200">
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition hover:bg-stone-50"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-mint-100 text-mint-500">
                  <Camera size={18} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-stone-900">
                    Image
                  </p>
                  <p className="text-[11px] text-stone-500">
                    Medical report, lab result, rash photo…
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAttachMenuOpen(false);
                  if (isPro) {
                    videoInputRef.current?.click();
                  } else {
                    setProPaywallOpen(true);
                  }
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition hover:bg-stone-50"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-500">
                  <VideoIcon size={18} />
                </div>
                <div className="flex-1">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-stone-900">
                    Video
                    {!isPro && (
                      <span className="rounded-full bg-stone-900 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                        Pro
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-stone-500">
                    {isPro
                      ? "Short clip showing symptoms (≤3 min)"
                      : "Doctor video consultation — upgrade to Pro"}
                  </p>
                </div>
              </button>
            </div>
          </>
        )}

        {/* Hidden file inputs */}
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onImagePicked(f);
            e.target.value = "";
          }}
        />
        <input
          ref={videoInputRef}
          type="file"
          accept="video/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onVideoPicked(f);
            e.target.value = "";
          }}
        />
      </div>

      <Paywall
        open={proPaywallOpen}
        onClose={() => setProPaywallOpen(false)}
        initialTier="pro"
        reason="Video symptom consultations are a Pro feature — unlimited use, no daily caps."
      />

      <Paywall
        open={plusPaywallOpen}
        onClose={() => setPlusPaywallOpen(false)}
        initialTier="plus"
        reason="Upgrade to Plus for unlimited AI chat and medical image analysis."
      />
    </div>
  );
}

function Bubble({
  message,
  streaming,
}: {
  message: ChatMessage;
  streaming?: boolean;
}) {
  const isUser = message.role === "user";
  return (
    <div
      className={`flex items-start gap-2 ${isUser ? "flex-row-reverse" : ""}`}
    >
      <div
        className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full ${
          isUser
            ? "bg-stone-200 text-stone-600"
            : "bg-peach-100 text-peach-600"
        }`}
      >
        {isUser ? <User size={14} /> : <Bot size={14} />}
      </div>
      <div
        className={`max-w-[85%] overflow-hidden rounded-2xl ${
          isUser
            ? "bg-peach-500 text-white"
            : "bg-stone-100 text-stone-900"
        } ${streaming ? "animate-pulse-soft" : ""}`}
      >
        {message.attachment && (
          <div className="bg-black/10 p-1">
            {message.attachment.type === "image" ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={message.attachment.dataUrl}
                alt=""
                className="max-h-64 w-full rounded-xl object-cover"
              />
            ) : (
              <video
                src={message.attachment.dataUrl}
                controls
                playsInline
                className="max-h-64 w-full rounded-xl"
              />
            )}
          </div>
        )}
        {message.content && (
          <p className="whitespace-pre-wrap px-4 py-2.5 text-sm leading-relaxed">
            {message.content}
          </p>
        )}
      </div>
    </div>
  );
}

function EmptyState({
  onPick,
  prompts,
}: {
  onPick: (text: string) => void;
  prompts: string[];
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-4 text-center">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-peach-100 text-peach-600">
        <MessageCircle size={26} />
      </div>
      <h3 className="font-display text-lg font-semibold text-stone-900">
        Ask me anything
      </h3>
      <p className="mt-1 max-w-sm text-sm leading-relaxed text-stone-500">
        I can analyse your baby's nutrition health. You can also attach any
        medical images or symptom videos for immediate medical consultation.
      </p>
      {prompts.length > 0 && (
        <div className="mt-5 grid w-full max-w-md gap-2">
          {prompts.map((p) => (
            <button
              key={p}
              onClick={() => onPick(p)}
              className="flex items-center gap-2 rounded-2xl bg-white px-4 py-3 text-left text-sm text-stone-700 ring-1 ring-stone-200 transition hover:bg-stone-50"
            >
              <Sparkles size={14} className="flex-shrink-0 text-peach-500" />
              {p}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
