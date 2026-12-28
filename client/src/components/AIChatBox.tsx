import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { Check, Copy, Loader2, RotateCcw, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Streamdown } from "streamdown";

export type Message = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type AIChatBoxProps = {
  messages: Message[];
  onSendMessage: (content: string) => void;
  onClear?: () => void;
  isLoading?: boolean;
  placeholder?: string;
  className?: string;
  height?: string | number;
  emptyStateTitle?: string;
  emptyStateMessage?: string;
  suggestedPrompts?: string[];
  contextSlot?: React.ReactNode;
};

export function AIChatBox({
  messages,
  onSendMessage,
  onClear,
  isLoading = false,
  placeholder = "Ask about today’s exercises, pacing, or substitutions",
  className,
  height = "560px",
  emptyStateTitle = "Session Coach",
  emptyStateMessage = "Ask about movement cues, load choices, or why today’s plan is structured this way",
  suggestedPrompts,
  contextSlot,
}: AIChatBoxProps) {
  const [input, setInput] = useState("");
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const displayMessages = messages.filter(msg => msg.role !== "system");

  const scrollToBottom = () => {
    const viewport = scrollAreaRef.current?.querySelector(
      "[data-radix-scroll-area-viewport]"
    ) as HTMLDivElement | null;

    if (viewport) {
      requestAnimationFrame(() => {
        viewport.scrollTo({
          top: viewport.scrollHeight,
          behavior: "smooth",
        });
      });
    }
  };

  useEffect(() => {
    if (displayMessages.length > 0 || isLoading) {
      scrollToBottom();
    }
  }, [displayMessages.length, isLoading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedInput = input.trim();
    if (!trimmedInput || isLoading) return;

    onSendMessage(trimmedInput);
    setInput("");
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleCopy = async (content: string, index: number) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIndex(index);
      window.setTimeout(() => setCopiedIndex(null), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden rounded-[22px] border border-border bg-card text-card-foreground shadow-[0_1px_2px_rgba(17,17,19,0.04)]",
        className
      )}
      style={{ height }}
    >
      {(contextSlot || (onClear && displayMessages.length > 0)) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/70 px-4 py-3">
          <div className="min-w-0 flex-1">{contextSlot}</div>
          {onClear && displayMessages.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClear}
              className="h-8 gap-1.5 rounded-full px-3 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} /> Clear
            </Button>
          )}
        </div>
      )}

      <div ref={scrollAreaRef} className="flex-1 overflow-hidden">
        {displayMessages.length === 0 ? (
          <div className="flex h-full flex-col justify-between p-5 sm:p-6">
            <div className="max-w-lg space-y-2">
              <p className="font-mono text-xs text-muted-foreground">
                Ready for questions
              </p>
              <h2 className="text-lg font-semibold text-foreground">
                {emptyStateTitle}
              </h2>
              <p className="text-sm leading-6 text-secondary-foreground">
                {emptyStateMessage}
              </p>
            </div>

            {suggestedPrompts && suggestedPrompts.length > 0 && (
              <div className="grid gap-2.5 pt-4 sm:grid-cols-2">
                {suggestedPrompts.map((prompt, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => onSendMessage(prompt)}
                    disabled={isLoading}
                    className="rounded-xl border border-border bg-background px-4 py-3 text-left text-sm leading-5 text-secondary-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <ScrollArea className="h-full">
            <div className="flex flex-col space-y-4 p-4 sm:p-5">
              {displayMessages.map((message, index) => {
                const isUser = message.role === "user";
                return (
                  <div
                    key={index}
                    className={cn(
                      "flex flex-col gap-1.5",
                      isUser ? "items-end" : "items-start"
                    )}
                  >
                    {isUser ? (
                      <div className="max-w-[84%] rounded-2xl border border-white/10 bg-[#23262e] px-4 py-2.5 text-sm leading-6 text-[#f4f4f5]">
                        <p className="whitespace-pre-wrap">{message.content}</p>
                      </div>
                    ) : (
                      <div className="group w-full rounded-2xl border border-border bg-background px-4 py-3.5">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-medium text-primary">
                            Coach
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopy(message.content, index)
                            }
                            aria-label="Copy response"
                            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[11px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100 hover:bg-secondary hover:text-foreground"
                          >
                            {copiedIndex === index ? (
                              <>
                                <Check className="h-3 w-3 text-[#4cc38a]" />{" "}
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" /> Copy
                              </>
                            )}
                          </button>
                        </div>
                        <div className="prose prose-sm prose-invert max-w-none leading-6 text-foreground prose-headings:font-semibold prose-p:text-secondary-foreground prose-strong:text-foreground prose-li:text-secondary-foreground prose-code:text-[#b4f135]">
                          <Streamdown>{message.content}</Streamdown>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {isLoading && (
                <div className="flex items-center gap-2.5 rounded-2xl border border-border bg-background px-4 py-3 text-xs text-secondary-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  <span className="font-mono">Reviewing your session…</span>
                </div>
              )}
            </div>
          </ScrollArea>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="border-t border-border bg-background/70 p-3.5 sm:p-4"
      >
        <div className="flex items-end gap-2">
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="min-h-10 max-h-32 flex-1 resize-none rounded-xl border-border bg-card text-sm text-foreground placeholder:text-muted-foreground"
            rows={1}
          />
          <Button
            type="submit"
            size="icon"
            disabled={!input.trim() || isLoading}
            aria-label="Send message"
            className="h-10 w-10 shrink-0 rounded-full"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" strokeWidth={1.75} />
            )}
          </Button>
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
          <span>Guidance complements your deterministic plan</span>
          <span className="hidden items-center gap-1.5 font-mono sm:inline-flex">
            <kbd className="rounded border border-border bg-card px-1.5 py-0.5 text-[11px] text-foreground">
              Enter
            </kbd>
            send ·
            <kbd className="rounded border border-border bg-card px-1.5 py-0.5 text-[11px] text-foreground">
              Shift+Enter
            </kbd>
            newline
          </span>
        </div>
      </form>
    </div>
  );
}
