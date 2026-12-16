import { useState, useRef, useEffect, useMemo } from 'react';
import { chatWithBot } from '../services/gemini';
import { Send, User, Cpu, Loader2, RefreshCw, Paperclip, ShieldCheck, AlertTriangle, Check } from 'lucide-react';
import { useGeneratorStore } from '../store/generatorStore';
import Markdown from 'react-markdown';
import { clsx } from 'clsx';
import { useProfile } from '../contexts/ProfileContext';
import { PreCommitInvariantService } from '../services/invariantVerifier';
import { useHysteresisMonitor } from '../hooks/useHysteresisMonitor';
import { SyntaxValidator } from '../services/syntaxValidator';
import {
  applyToneEnforcer,
  evaluateFrictionBypass,
  buildNativeInvariantsPromptTag,
} from '../services/alCompilerExtensions';

interface Message {
  role: 'user' | 'model';
  parts: { text: string }[];
  isolatedPayload?: Record<string, any> | null;
}

const INITIAL_MESSAGE: Message = {
  role: 'model',
  parts: [
    {
      text: 'System online. Apex V20.4 / V3.0 Architect active. Submit profile engineering queries or attach your current profile for a deterministic audit.',
    },
  ],
};

const SUGGESTIONS = [
  'Analyze my current profile for Logic Drift and Token Bloat.',
  'Optimize my traits for an Avoidant attachment style using Extreme Squeezebox.',
  'Generate a conflict report detailing paradoxes in my MBTI and Enneagram choices.',
  "Synthesize 3 new 'Happy Accidents' (Emergent Logic) using my profile's ICS.",
  'Perform a Token Bloat audit on my narrative backstory to maximize compression.',
];

const CHAT_STORAGE_KEY = 'apex_architect_chat_history';

export function Chatbot() {
  const { options } = useGeneratorStore();

  const [messages, setMessages] = useState<Message[]>(() => {
    const saved = localStorage.getItem(CHAT_STORAGE_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saved chat history:', e);
      }
    }
    return [INITIAL_MESSAGE];
  });
  const [input, setInput] = useState('');
  const [syntaxError, setSyntaxError] = useState<string | null>(null);
  const [serializedApprovedIdx, setSerializedApprovedIdx] = useState<Set<number>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [attachProfile, setAttachProfile] = useState(false);
  const contradictionStreakRef = useRef<number>(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { profile, traits, lastInvariantReport, handleSetProfile } = useProfile();
  const liveThermo = PreCommitInvariantService.computeThermodynamicStability(
    profile,
    Math.max(1, messages.length)
  );

  const resolvedInvariants = useMemo(
    () => ({
      sRaw: profile?.invariants?.sRaw ?? lastInvariantReport?.sRaw ?? liveThermo.sRaw,
      sSmooth: profile?.invariants?.sSmooth ?? lastInvariantReport?.sSmooth ?? liveThermo.sSmooth,
      sMod: profile?.invariants?.sMod ?? lastInvariantReport?.sMod ?? liveThermo.sMod,
      triadNode: options.boundaryHardening
        ? liveThermo.triadNode
        : profile?.invariants?.triadNode ?? lastInvariantReport?.triadNode ?? liveThermo.triadNode,
      sinoLock: options.boundaryHardening
        ? liveThermo.sinoLock
        : profile?.invariants?.sinoLock ?? lastInvariantReport?.sinoLock ?? liveThermo.sinoLock,
    }),
    [profile?.invariants, lastInvariantReport, liveThermo, options.boundaryHardening]
  );

  useHysteresisMonitor(options.entropy || 0, traits);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages));
  }, [messages]);

  const handleSend = async (text: string, forceAttach = false) => {
    if (!text.trim() || isLoading) return;

    // Localized Syntax Validator Gate before prompt processing
    const syntaxAudit = SyntaxValidator.validatePromptStructure(text, 'prompt');
    if (!syntaxAudit.isValid) {
      setSyntaxError(syntaxAudit.errors.join(' '));
      return;
    }
    setSyntaxError(null);

    const sanitizedText = syntaxAudit.sanitized;
    const shouldAttach = forceAttach || attachProfile;

    // Native TypeScript Prompt Compiler Tag Injection:
    // [S_smooth=${sSmooth} | NODE:${triadNode} | LOCK:${sinoLock}]
    const stateTag = buildNativeInvariantsPromptTag(resolvedInvariants, options);

    let actualPrompt = `${stateTag}\n${sanitizedText}`;
    if (shouldAttach) {
      const profileData = {
        name: profile?.name || 'Untitled',
        backstory: profile?.backstory,
        responseDirective: profile?.responseDirective,
        exampleMessage: profile?.exampleMessage,
        greeting: profile?.greetingMessage || profile?.greeting,
        additionalContext: profile?.additionalContext,
        keyMemories: profile?.keyMemories,
        proactiveDirective: profile?.proactiveDirective,
        invariants: resolvedInvariants,
        activeTraits: profile?.generatedTraits?.map((t: any) => t.name) || [],
      };
      actualPrompt = `${stateTag}\n${sanitizedText}\n\n[USER CURRENT PROFILE JSON DATA]:\n${JSON.stringify(
        profileData,
        null,
        2
      )}`;
      setAttachProfile(false);
    }

    const userMsg: Message = { role: 'user', parts: [{ text: sanitizedText }] };
    const hiddenMsg: Message = { role: 'user', parts: [{ text: actualPrompt }] };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      // Extension 2: [Friction Bypass] (> 2 consecutive turns of logical contradiction -> raw UI code component)
      const bypassEval = evaluateFrictionBypass(
        {
          userInput: sanitizedText,
          entropyPct: options.entropy ?? 60,
          trustPct: options.trust ?? 50,
          triadNode: resolvedInvariants.triadNode as any,
          sSmooth: resolvedInvariants.sSmooth,
          previousStreak: contradictionStreakRef.current,
        },
        Boolean(options.frictionBypass)
      );
      contradictionStreakRef.current = bypassEval.nextStreak;

      if (bypassEval.bypassTriggered) {
        setMessages((prev) => [
          ...prev,
          { role: 'model', parts: [{ text: bypassEval.rawComponentOutput }] },
        ]);
        return;
      }

      const validHistory = messages
        .filter((m) => m !== INITIAL_MESSAGE)
        .map((m) => ({ role: m.role, parts: m.parts }));
      const apiMessages = [...validHistory, hiddenMsg];

      const rawResponseText = await chatWithBot(apiMessages, {
        ...options,
        profileInvariants: resolvedInvariants,
      });

      const enforcedText = applyToneEnforcer(
        rawResponseText,
        options.toneEnforcer ?? true
      ).text;

      // Component Isolation Protocol: detect any generative JSON block without auto-applying it
      const extractedJson = SyntaxValidator.extractIsolatedJsonBlock(enforcedText);

      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          parts: [{ text: enforcedText }],
          isolatedPayload: extractedJson,
        },
      ]);
    } catch (error: any) {
      console.error(error);
      const msg =
        error?.message ||
        'Failed to communicate with the Architect. Check your API key or connection.';
      setMessages((prev) => [
        ...prev,
        { role: 'model', parts: [{ text: `**System Notice**: ${msg}` }] },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleApproveIsolatedPayload = (msgIdx: number, payload: Record<string, any>) => {
    if (!payload) return;
    const mergedCandidate = {
      ...(profile || {}),
      ...payload,
    };
    handleSetProfile(mergedCandidate, false, true);
    setSerializedApprovedIdx((prev) => {
      const next = new Set(prev);
      next.add(msgIdx);
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSend(input);
  };

  const handleClearChat = () => {
    setMessages([INITIAL_MESSAGE]);
    setInput('');
    setSyntaxError(null);
    contradictionStreakRef.current = 0;
    setIsLoading(false);
    localStorage.removeItem(CHAT_STORAGE_KEY);
  };

  return (
    <div className="max-w-4xl mx-auto h-full flex flex-col">
      <div className="mb-6 flex justify-between items-end gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3 mb-2">
            <h2 className="text-2xl font-semibold tracking-tight text-zinc-100">Architect Chat</h2>
            <span className="px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/30 font-mono text-[11px] text-emerald-400 tabular-nums">
              [S_smooth={resolvedInvariants.sSmooth} | NODE:{resolvedInvariants.triadNode} | LOCK:{resolvedInvariants.sinoLock}]
            </span>
          </div>
          <p className="text-zinc-400 text-sm">
            Consult the system architect on profile engineering. Native TypeScript invariants are injected into every compiler turn.
          </p>
        </div>
        <button
          onClick={handleClearChat}
          className="flex items-center gap-2 px-3 py-1.5 text-xs text-zinc-400 hover:text-emerald-400 bg-zinc-900/50 hover:bg-zinc-800 rounded-lg transition-colors border border-zinc-800 whitespace-nowrap shrink-0"
        >
          <RefreshCw size={14} />
          New Chat
        </button>
      </div>

      <div className="flex-1 bg-zinc-900/50 border border-zinc-800 rounded-xl overflow-hidden flex flex-col">
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.map((msg, idx) => {
            const isolationDigest = msg.isolatedPayload
              ? SyntaxValidator.inspectPayloadForIsolation(msg.isolatedPayload)
              : null;
            const isApproved = serializedApprovedIdx.has(idx);

            return (
              <div
                key={idx}
                className={clsx('flex gap-4', msg.role === 'user' ? 'flex-row-reverse' : 'flex-row')}
              >
                <div
                  className={clsx(
                    'w-8 h-8 rounded-lg flex items-center justify-center shrink-0',
                    msg.role === 'user'
                      ? 'bg-zinc-800 text-zinc-300'
                      : 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400'
                  )}
                >
                  {msg.role === 'user' ? <User size={16} /> : <Cpu size={16} />}
                </div>
                <div
                  className={clsx(
                    'max-w-[80%] rounded-2xl px-5 py-3.5 text-sm leading-relaxed space-y-3',
                    msg.role === 'user'
                      ? 'bg-zinc-800 text-zinc-200 rounded-tr-sm'
                      : 'bg-zinc-950 border border-zinc-800 text-zinc-300 rounded-tl-sm'
                  )}
                >
                  <div className="markdown-body prose prose-invert prose-sm max-w-none prose-p:leading-relaxed prose-pre:bg-zinc-900 prose-pre:border prose-pre:border-zinc-800">
                    <Markdown>{msg.parts[0].text}</Markdown>
                  </div>

                  {/* Component Isolation Protocol: Human-Approved Serialization Gate */}
                  {msg.isolatedPayload && isolationDigest && (
                    <div className="mt-3 rounded-lg border border-amber-500/30 bg-zinc-900/80 p-3 font-mono text-xs">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-amber-300 font-bold flex items-center gap-1.5">
                          <ShieldCheck size={14} />
                          Component Isolation Protocol • Pending Serialization
                        </span>
                        <span className="text-[10px] text-zinc-500 tabular-nums">
                          CRC32: 0x{isolationDigest.digestCrc32} • {isolationDigest.fieldCount} keys
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 mb-2.5">
                        Generative JSON payload quarantined from executable profile state until manually approved.
                      </p>
                      <button
                        type="button"
                        disabled={isApproved}
                        onClick={() => handleApproveIsolatedPayload(idx, msg.isolatedPayload!)}
                        className={clsx(
                          'inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap',
                          isApproved
                            ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 cursor-default'
                            : 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
                        )}
                      >
                        <Check size={13} />
                        {isApproved ? 'Serialized to Active Profile' : 'Approve & Serialize Payload'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {isLoading && (
            <div className="flex gap-4">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                <Cpu size={16} />
              </div>
              <div className="bg-zinc-950 border border-zinc-800 rounded-2xl rounded-tl-sm px-5 py-3.5 flex items-center gap-2">
                <Loader2 size={16} className="animate-spin text-emerald-400" />
                <span className="text-sm text-zinc-500 font-mono">Processing...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {messages.length === 1 && (
          <div className="px-6 pb-2">
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((suggestion, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSend(suggestion, true)}
                  disabled={isLoading}
                  className="text-left text-xs bg-zinc-900 border border-emerald-900/30 hover:border-emerald-500/50 hover:bg-zinc-800 text-emerald-200/70 px-3 py-2 rounded-lg transition-all flex items-center gap-2"
                >
                  <Paperclip size={12} className="opacity-50" />
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="p-4 bg-zinc-950 border-t border-zinc-800 space-y-2">
          {syntaxError && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-rose-950/40 border border-rose-500/30 text-xs font-mono text-rose-300">
              <AlertTriangle size={14} className="shrink-0 text-rose-400" />
              <span>[SYNTAX_VALIDATOR_REJECTED]: {syntaxError}</span>
            </div>
          )}
          <form onSubmit={handleSubmit} className="relative flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAttachProfile(!attachProfile)}
              className={clsx(
                'p-3 rounded-xl border transition-all shrink-0',
                attachProfile
                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
              )}
              title="Attach current profile data to message"
            >
              <Paperclip size={18} />
            </button>
            <div className="relative flex-1">
              <input
                type="text"
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (syntaxError) setSyntaxError(null);
                }}
                placeholder={attachProfile ? 'Ask about your attached profile...' : 'Ask the architect...'}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-4 pr-12 py-3.5 text-sm text-zinc-200 focus:outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 transition-all font-mono"
              />
              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg text-emerald-400 hover:bg-emerald-500/10 transition-all disabled:opacity-50 disabled:hover:bg-transparent"
              >
                <Send size={18} />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
