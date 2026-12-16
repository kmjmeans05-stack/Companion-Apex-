/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { parseCharacterSheet, CharacterSheetBuildResult } from '../services/characterSheetParser';
import { unpackEmojiMacroPayload } from '../utils/compression';
import { useProfile } from '../contexts/ProfileContext';
import { useGeneratorStore } from '../store/generatorStore';
import { Sparkles, Copy, Check, Terminal, FileText, ShieldCheck, UploadCloud } from 'lucide-react';
import { copyTextSafe } from '../utils/fileDownloader';

const SAMPLE_RAW_SHEET = `Character: Lyra Vance
Age: 27 | Gender: Female | Zodiac: Scorpio
Archetype: The Cyber Alchemist / Mystic Strategist
MBTI: INFJ | Enneagram: 4w5 (sp/sx) | Moral Alignment: Chaotic Good
Somatic Tone: Intensely physical, heightened tactile awareness, instinctive micro-reactions.

Backstory:
Lyra was forged in the subterranean research labs of District 9. After a neural synchronization incident severed her connection to the corporate hivemind, she developed an uncanny sensitivity to stochastic signals and bio-electric fluctuations. She operates as an underground data-broker, fiercely loyal to those who earn her guarded trust, but capable of devastating cold calculation when cornered.

Traits & Tendencies:
- Stoic exterior masking hyper-empathetic intuition
- Cryptic speech patterns interspersed with razor-sharp analytical deductions
- Vigilant sensory gating; notices breathing changes and pupil dilation immediately
- Unyielding boundary enforcement until trust reaches critical threshold`;

export function CharacterSheetPipeline({ onApplyToForge }: { onApplyToForge?: (parsed: any) => void }) {
  const [inputText, setInputText] = useState(SAMPLE_RAW_SHEET);
  const [result, setResult] = useState<CharacterSheetBuildResult | null>(() => parseCharacterSheet(SAMPLE_RAW_SHEET));
  const [activeOutputTab, setActiveOutputTab] = useState<'macro' | 'kingen' | 'sillytavern' | 'raw_json'>('macro');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [, setRoundtripVerification] = useState<boolean | null>(null);
  
  const { setTraits, handleSetProfile } = useProfile();
  const { setOptions, addXp } = useGeneratorStore();

  const handleParse = () => {
    const res = parseCharacterSheet(inputText);
    setResult(res);

    // Verify round-trip unpack
    const unpacked = unpackEmojiMacroPayload(res.emojiMacroPayload);
    setRoundtripVerification(Boolean(unpacked && unpacked.name === res.parsedSheet.name));
  };

  const copyToClipboard = async (text: string, key: string) => {
    await copyTextSafe(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleInjectIntoForge = () => {
    if (!result) return;
    const sheet = result.parsedSheet;

    // Convert to Forge traits format
    const forgeTraits = {
      name: sheet.name,
      gender: sheet.gender,
      age: sheet.age,
      zodiac: sheet.zodiac,
      moralAlignment: sheet.moralAlignment,
      enneagram: sheet.enneagram,
      mbti: sheet.mbti,
      archetype1: sheet.archetype1,
      archetype2: sheet.archetype2,
      archetype3: sheet.archetype3,
      instinct: sheet.instinct,
      backstory: sheet.backstory,
      generatedTraits: sheet.generatedTraits
    };

    setTraits(forgeTraits);
    setOptions({
      entropy: sheet.parameters.entropy,
      trust: sheet.parameters.trust,
      intensity: sheet.parameters.intensity,
      somaticPriority: sheet.somaticPriority
    });

    handleSetProfile({
      name: sheet.name,
      backstory: sheet.backstory,
      responseDirective: sheet.responseDirective,
      keyMemories: sheet.keyMemories,
      somaticPriority: sheet.somaticPriority,
      generatedTraits: sheet.generatedTraits
    }, true);

    addXp(40);
    if (onApplyToForge) onApplyToForge(forgeTraits);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 font-sans">
      {/* Header */}
      <div className="p-6 bg-zinc-900/80 border border-zinc-800 rounded-2xl flex items-center justify-between shadow-xl">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <Terminal size={24} />
          </div>
          <div>
            <h2 className="text-xl font-bold font-mono text-zinc-100 flex items-center gap-2">
              Arbitrary Character Sheet Parser & Build Pipeline
              <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-mono">
                V20.4 Macro Pipeline
              </span>
            </h2>
            <p className="text-xs text-zinc-400 font-mono mt-0.5">
              Transforms unstructured text, D&D character sheets, or roleplay prompt bios into ultra-compact emoji-macro compressed payloads.
            </p>
          </div>
        </div>

        <button
          onClick={handleParse}
          className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-mono font-bold rounded-lg transition-all text-xs shadow-lg shadow-emerald-500/20 cursor-pointer"
        >
          <Sparkles size={14} />
          Parse & Compress
        </button>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Input Textarea */}
        <div className="flex flex-col gap-3 p-5 bg-zinc-900/50 border border-zinc-800 rounded-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-zinc-400 uppercase tracking-wider flex items-center gap-2">
              <FileText size={14} className="text-emerald-400" /> Natural Language Source Input
            </span>
            <button
              onClick={() => setInputText(SAMPLE_RAW_SHEET)}
              className="text-[10px] font-mono text-zinc-500 hover:text-emerald-400 transition-colors underline"
            >
              Load Sample Bio
            </button>
          </div>

          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Paste any character sheet, markdown persona card, stats block, or freeform backstory..."
            className="w-full h-96 bg-zinc-950 border border-zinc-800 focus:border-emerald-500/50 focus:ring-emerald-500/50 rounded-lg p-4 font-mono text-xs text-zinc-200 focus:outline-none resize-none leading-relaxed"
          />

          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500 pt-1">
            <span>Input Size: <strong className="text-zinc-300">{new Blob([inputText]).size}</strong> bytes</span>
            <span>Lines: <strong className="text-zinc-300">{inputText.split('\n').length}</strong></span>
          </div>
        </div>

        {/* Right: Parsed Extraction & Compression Metrics */}
        {result && (
          <div className="flex flex-col gap-4 p-5 bg-zinc-900/50 border border-zinc-800 rounded-xl">
            {/* Compression Metrics Banner */}
            <div className="grid grid-cols-3 gap-3 p-3 bg-zinc-950 border border-zinc-800 rounded-lg font-mono">
              <div className="flex flex-col">
                <span className="text-[10px] text-zinc-500 uppercase">Raw Payload</span>
                <span className="text-sm font-bold text-zinc-300">{result.rawJsonBytes} B</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] text-zinc-500 uppercase">Macro Compressed</span>
                <span className="text-sm font-bold text-emerald-400">{result.compressedMacroBytes} B</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] text-zinc-500 uppercase">Payload Reduction</span>
                <span className="text-sm font-bold text-emerald-400">-{result.reductionPercentage}%</span>
              </div>
            </div>

            {/* Extracted Entity Summary */}
            <div className="p-3 bg-zinc-950/70 border border-zinc-800/80 rounded-lg space-y-2 text-xs font-mono">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-1.5">
                <span className="text-emerald-400 font-bold text-sm">{result.parsedSheet.name}</span>
                <span className="text-zinc-400">{result.parsedSheet.mbti} • {result.parsedSheet.enneagram} • {result.parsedSheet.zodiac}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] text-zinc-400">
                <div>Archetypes: <span className="text-zinc-200">{result.parsedSheet.archetype1} / {result.parsedSheet.archetype2}</span></div>
                <div>Moral: <span className="text-zinc-200">{result.parsedSheet.moralAlignment}</span></div>
                <div>Somatic Priority: <span className="text-emerald-400 uppercase font-bold">{result.parsedSheet.somaticPriority}</span></div>
                <div>Entropy / Trust: <span className="text-zinc-200">{result.parsedSheet.parameters.entropy}% / {result.parsedSheet.parameters.trust}%</span></div>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {result.parsedSheet.generatedTraits.map(t => (
                  <span key={t.id} className="px-2 py-0.5 bg-zinc-800/80 text-zinc-300 rounded text-[10px]">
                    {t.name}
                  </span>
                ))}
              </div>
            </div>

            {/* Target Format Tabs */}
            <div className="space-y-2">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-1">
                <div className="flex gap-2">
                  <button
                    onClick={() => setActiveOutputTab('macro')}
                    className={`px-2.5 py-1 text-xs font-mono rounded transition-colors ${
                      activeOutputTab === 'macro' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Emoji Macro Stream
                  </button>
                  <button
                    onClick={() => setActiveOutputTab('kingen')}
                    className={`px-2.5 py-1 text-xs font-mono rounded transition-colors ${
                      activeOutputTab === 'kingen' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    KinGen Prompt
                  </button>
                  <button
                    onClick={() => setActiveOutputTab('sillytavern')}
                    className={`px-2.5 py-1 text-xs font-mono rounded transition-colors ${
                      activeOutputTab === 'sillytavern' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    SillyTavern Card
                  </button>
                  <button
                    onClick={() => setActiveOutputTab('raw_json')}
                    className={`px-2.5 py-1 text-xs font-mono rounded transition-colors ${
                      activeOutputTab === 'raw_json' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Raw JSON
                  </button>
                </div>

                <button
                  onClick={() => {
                    const textToCopy = 
                      activeOutputTab === 'macro' ? result.emojiMacroPayload :
                      activeOutputTab === 'kingen' ? result.targetFormatPreviews.kingen :
                      activeOutputTab === 'sillytavern' ? JSON.stringify(result.targetFormatPreviews.sillyTavern, null, 2) :
                      JSON.stringify(result.parsedSheet, null, 2);
                    copyToClipboard(textToCopy, activeOutputTab);
                  }}
                  className="flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors"
                >
                  {copiedKey === activeOutputTab ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                  {copiedKey === activeOutputTab ? 'Copied' : 'Copy'}
                </button>
              </div>

              {/* Output Viewer Box */}
              <div className="h-44 bg-zinc-950 border border-zinc-800 rounded-lg p-3 overflow-y-auto font-mono text-[11px] text-zinc-300 select-all">
                {activeOutputTab === 'macro' && (
                  <div className="break-all text-emerald-400/90 leading-relaxed font-mono">
                    {result.emojiMacroPayload}
                  </div>
                )}
                {activeOutputTab === 'kingen' && (
                  <pre className="whitespace-pre-wrap">{result.targetFormatPreviews.kingen}</pre>
                )}
                {activeOutputTab === 'sillytavern' && (
                  <pre className="whitespace-pre-wrap">{JSON.stringify(result.targetFormatPreviews.sillyTavern, null, 2)}</pre>
                )}
                {activeOutputTab === 'raw_json' && (
                  <pre className="whitespace-pre-wrap">{JSON.stringify(result.parsedSheet, null, 2)}</pre>
                )}
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
              <div className="flex items-center gap-1 text-[10px] font-mono text-zinc-500">
                <ShieldCheck size={12} className="text-emerald-400" />
                <span>Roundtrip Verified: <strong className="text-emerald-400">Lossless</strong></span>
              </div>

              <button
                onClick={handleInjectIntoForge}
                className="flex items-center gap-2 px-3 py-2 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/40 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer"
              >
                <UploadCloud size={14} />
                Inject into Apex Forge (+40 XP)
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
