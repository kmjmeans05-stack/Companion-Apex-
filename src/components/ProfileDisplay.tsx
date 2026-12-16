import { Copy, Check, Save, Sparkles, Loader2, CalendarPlus, X, Activity, Edit2, XCircle, ShieldCheck, Key, AlertCircle } from 'lucide-react';
import { useState, useEffect, useCallback } from 'react';
import { enhanceProfile, analyzeTraits } from '../services/gemini';
import { useAuth } from '../AuthContext';
import { useProfile } from '../contexts/ProfileContext';
import { ResonanceGraph } from '../data/ResonanceGraph';
import { encodeState, decodeState } from '../utils/compression';
import { ALFlowDashboard } from './ALFlowDashboard';
import { KingenExportDock } from './KingenExportDock';
import { generatePortabilityKey, validatePortabilityKey, PortabilityKeyResult } from '../utils/portabilityKey';
import { useGeneratorStore } from '../store/generatorStore';
import { getAdditionalContextLimit, AdditionalContextTier } from '../utils/kingenExporter';
import { triggerTextDownload } from '../utils/fileDownloader';
import { SchemaAuditService } from '../services/schemaAuditService';

interface ProfileDisplayProps {
  profile: any;
  traits: any;
  setProfile: (profile: any) => void;
  history: any[];
  setHistory: (history: any[]) => void;
  currentIndex: number;
  setCurrentIndex: (index: number) => void;
}

export function ProfileDisplay({ profile, traits, setProfile, history, setHistory, currentIndex, setCurrentIndex }: ProfileDisplayProps) {
  const { user, token } = useAuth();
  const { traitInteractions, archetypeCohesion } = useProfile();
  const options = useGeneratorStore(state => state.options);
  const setOptions = useGeneratorStore(state => state.setOptions);
  const additionalContextTier = options.additionalContextTier || 'standard';
  const addCtxLimit = getAdditionalContextLimit(additionalContextTier);
  const [copiedSection, setCopiedSection] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState('');
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [enhanceAttempts, setEnhanceAttempts] = useState(0);
  const [isCalendarModalOpen, setIsCalendarModalOpen] = useState(false);
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDescription, setNewEventDescription] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  
  const [isEditing, setIsEditing] = useState(false);
  const [editedProfile, setEditedProfile] = useState<any>(profile);

  // Portability Key & Validation State
  const [portabilityKeyData, setPortabilityKeyData] = useState<PortabilityKeyResult | null>(null);
  const [isValidationModalOpen, setIsValidationModalOpen] = useState(false);
  const [isValidating, setIsValidating] = useState(false);

  // Recalculate portability key on profile/traits change
  const refreshPortabilityKey = useCallback(async () => {
    try {
      const res = await generatePortabilityKey(profile, traits, addCtxLimit);
      setPortabilityKeyData(res);
    } catch (e) {
      console.error("Portability key generation failed", e);
    }
  }, [profile, traits, addCtxLimit]);

  useEffect(() => {
    refreshPortabilityKey();
  }, [refreshPortabilityKey]);

  useEffect(() => {
    setEditedProfile(profile);
  }, [profile]);

  const handleManualValidationCheck = async () => {
    setIsValidating(true);
    try {
      const audit = await validatePortabilityKey(profile, traits, portabilityKeyData?.portabilityKey, addCtxLimit);
      setPortabilityKeyData(audit);
      setIsValidationModalOpen(true);
    } catch (err) {
      console.error("Validation failed", err);
    } finally {
      setIsValidating(false);
    }
  };

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    try {
      const result = await analyzeTraits(traits);
      setAnalysisResult(result);
    } catch (error) {
      console.error("Analysis failed", error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleRevert = (index: number) => {
    setCurrentIndex(index);
    setProfile(history[index]);
  };

  if (!profile) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-zinc-500 space-y-4">
        <div className="w-16 h-16 rounded-full border border-dashed border-zinc-700 flex items-center justify-center">
          <span className="font-mono text-xs">AWAITING</span>
        </div>
        <p className="text-sm">No profile generated yet. Initialize kernel first.</p>
      </div>
    );
  }

  const handleCopy = (text: string, section: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(section);
    setTimeout(() => setCopiedSection(null), 2000);
  };

  const handleSave = async () => {
    try {
      const profileToSave = isEditing ? editedProfile : profile;
      if (isEditing) {
        setProfile(editedProfile);
        setHistory([...history, editedProfile]);
        setCurrentIndex(history.length);
        setIsEditing(false);
      }

      // Always save to local storage
      const savedData = localStorage.getItem('apex_saved_profiles');
      const existing = savedData ? (decodeState(savedData) || []) : [];
      const newProfile = {
        id: Date.now().toString(),
        date: new Date().toISOString(),
        traits,
        profile: profileToSave,
        history,
        currentIndex
      };
      localStorage.setItem('apex_saved_profiles', encodeState([newProfile, ...existing]));
      let statusMsg = 'Profile Saved Locally!';

      if (user && token) {
        // Save to backend
        const res = await fetch('/api/profiles', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            name: traits?.name || 'Untitled Profile',
            data: { traits, profile: profileToSave }
          })
        });
        
        if (!res.ok) throw new Error('Failed to save to database');
        
        statusMsg = 'Profile Saved to Account & Locally!';
      }
      
      setSaveStatus(statusMsg);
      setTimeout(() => setSaveStatus(''), 2000);
    } catch (error) {
      console.error("Error saving profile", error);
      setSaveStatus('Error saving');
    }
  };

  const handleEnhance = async () => {
    if (enhanceAttempts >= 2) return;
    
    setIsEnhancing(true);
    try {
      const savedOptions = localStorage.getItem('apex_options');
      const options = savedOptions ? JSON.parse(savedOptions) : {};
      const savedRng = localStorage.getItem('apex_rng_options');
      const rngOptions = savedRng ? JSON.parse(savedRng) : {};
      const enhanced = await enhanceProfile(profile, traits, options, enhanceAttempts + 1, rngOptions, traitInteractions, archetypeCohesion);
      setProfile(enhanced);
      setHistory([...history, enhanced]);
      setCurrentIndex(history.length);
      setEnhanceAttempts(prev => prev + 1);
    } catch (error) {
      console.error("Enhancement failed", error);
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleVerifyAndExport = async () => {
    try {
      const payload = JSON.stringify({ profile, traits });
      const hash = await SchemaAuditService.generateSHA256(payload);
      const crcHex = SchemaAuditService.generateCRC32(payload);

      const exportObject = {
        version: "V20.4",
        timestamp: new Date().toISOString(),
        sha256_checksum: hash,
        crc32_checksum: crcHex,
        engineManifest: ["ICS", "DML", "TROJAN_CALENDAR", "CAL_INJECT", "PROACTIVE", "KINGEN_2026_PARTITIONS"],
        profile,
        traits
      };

      triggerTextDownload(
        JSON.stringify(exportObject, null, 2),
        `Apex_Verified_${crcHex}.json`,
        'application/json;charset=utf-8'
      );
      setSaveStatus('Verified & Exported');
      setTimeout(() => setSaveStatus(''), 3000);
    } catch (e) {
      console.error(e);
      setSaveStatus('Export Failed');
    }
  };

  const handleAddCalendarEvent = () => {
    if (!newEventTitle || !newEventDescription) return;
    
    const newEvent = `\n\nEvent (Manual):\n{"WORLD_STATE": "${newEventTitle}", "LOGIC": "[VARS: Manual]", "INSTRUCTION": "[STRICT_ADHERENCE] ${newEventDescription}", "OUTPUT": "Manual Event"}`;
    
    const updatedProfile = {
      ...profile,
      calendar: (profile.calendar || '') + newEvent
    };
    
    setProfile(updatedProfile);
    setHistory([...history, updatedProfile]);
    setCurrentIndex(history.length);
    
    setIsCalendarModalOpen(false);
    setNewEventTitle('');
    setNewEventDescription('');
  };

  const sections = [
    { id: 'backstory', title: '1. BACKSTORY FIELD', content: profile.backstory },
    { id: 'additionalContext', title: '2. ADDITIONAL CONTEXT FIELD', content: profile.additionalContext },
    { id: 'keyMemories', title: '3. KEY MEMORIES FIELD', content: profile.keyMemories },
    { id: 'responseDirective', title: '4. RESPONSE DIRECTIVE FIELD', content: profile.responseDirective },
    { id: 'proactiveDirective', title: '5. PROACTIVE DIRECTIVE FIELD', content: profile.proactiveDirective },
    { id: 'exampleMessage', title: '6. EXAMPLE MESSAGE FIELD', content: profile.exampleMessage },
    { id: 'greetingMessage', title: '7. GREETING MESSAGE', content: profile.greetingMessage },
    { id: 'calendar', title: '8. CALENDAR', content: profile.calendar },
    { id: 'journal', title: '9. JOURNAL ENTRIES', content: profile.journal },
    { id: 'dynamicMemories', title: '10. DYNAMIC MEMORIES', content: profile.dynamicMemories },
    { id: 'alFramework', title: '11. APEX-LOGIC (A-L) FRAMEWORK DIAGNOSTIC', content: profile.alFramework ? JSON.stringify(profile.alFramework, null, 2) : null },
  ];

  return (
    <div className="max-w-5xl mx-auto pb-12">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3 mb-2">
            <h2 className="text-2xl font-semibold tracking-tight text-zinc-100">Compiled Profile</h2>
            <select
              aria-label="Additional Context tier capacity"
              value={additionalContextTier}
              onChange={(e) => setOptions({ additionalContextTier: e.target.value as AdditionalContextTier })}
              className="bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1 text-xs font-mono text-zinc-300 focus:outline-none focus:border-emerald-500/50"
            >
              <option value="standard">Std 2.5k</option>
              <option value="plus">Plus 5k</option>
              <option value="max">Max 7.5k</option>
            </select>
          </div>
          <p className="text-zinc-400 text-sm">
            {profile?.engineMode === 'v3_0'
              ? 'Closed-loop allostatic profile ready for deployment.'
              : profile?.engineMode === 'hybrid'
                ? 'Hybrid Triad + Allostatic closed-loop profile ready for deployment.'
                : 'High-fidelity Apex V20.4 Ember Sovereign output ready for deployment.'}
          </p>
          {history.length > 1 && (
            <div className="flex flex-wrap gap-2 mt-3">
              {history.map((h, idx) => (
                <button
                  key={idx}
                  onClick={() => handleRevert(idx)}
                  className={`px-3 py-1 text-xs font-mono rounded-md border transition-colors ${
                    currentIndex === idx 
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400' 
                      : 'bg-zinc-900 border-zinc-700 text-zinc-400 hover:bg-zinc-800'
                  }`}
                  title={h.generatedAt ? new Date(h.generatedAt).toLocaleString() : ''}
                >
                  Version {history.length - idx} {idx === 0 ? '(Latest)' : ''}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          {saveStatus && <span className="text-xs font-mono text-emerald-400">{saveStatus}</span>}
          
          <button
            onClick={handleEnhance}
            disabled={isEnhancing || enhanceAttempts >= 2}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 transition-all text-sm font-medium disabled:opacity-50"
          >
            {isEnhancing ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            {enhanceAttempts >= 2 ? 'Max Enhanced' : `Enhance Profile (${2 - enhanceAttempts} left)`}
          </button>

          <button
            onClick={() => setIsEditing(!isEditing)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-all text-sm font-medium ${
              isEditing 
                ? 'bg-zinc-800 border-zinc-600 text-zinc-200' 
                : 'border-zinc-700 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            {isEditing ? <XCircle size={16} /> : <Edit2 size={16} />}
            {isEditing ? 'Cancel Edit' : 'Edit Profile'}
          </button>

          <button
            onClick={handleSave}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-zinc-700 text-zinc-300 hover:bg-zinc-800 transition-all text-sm font-medium"
          >
            <Save size={16} />
            {isEditing ? 'Save Changes' : 'Save Profile'}
          </button>
          <button
            onClick={handleVerifyAndExport}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-900/60 transition-all text-sm font-semibold shadow-[0_0_15px_rgba(16,185,129,0.1)]"
            title="Generate SHA-256 Checksum & Export JSON"
          >
            <Check size={16} />
            Verify & Export
          </button>
          <button
            onClick={() => handleCopy(JSON.stringify(profile, null, 2), 'all')}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 text-zinc-950 hover:bg-emerald-400 transition-all text-sm font-semibold"
          >
            {copiedSection === 'all' ? <Check size={16} /> : <Copy size={16} />}
            Copy Full JSON
          </button>
        </div>
      </div>

      {/* Cryptographic Portability Key & Pre-Export Validation Bar */}
      <div className="mb-6 p-4 bg-zinc-950/80 border border-emerald-500/30 rounded-xl shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4 font-mono">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-500/10 rounded-lg border border-emerald-500/20 text-emerald-400">
            <Key size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                Cryptographic Portability Key
              </span>
              {portabilityKeyData && (
                <span
                  className={`text-[9px] px-2 py-0.5 rounded font-bold uppercase ${
                    portabilityKeyData.status === 'TAMPER_FREE_VERIFIED'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  }`}
                >
                  {portabilityKeyData.status === 'TAMPER_FREE_VERIFIED' ? '✓ TAMPER-FREE VERIFIED' : '⚠ CEILING AUDIT REQUIRED'}
                </span>
              )}
            </div>
            <p className="text-xs text-emerald-300 font-bold select-all tracking-wider mt-0.5">
              {portabilityKeyData?.portabilityKey || 'APEX-PK20-CALCULATING...'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {portabilityKeyData && (
            <button
              onClick={() => handleCopy(portabilityKeyData.portabilityKey, 'portabilityKey')}
              className="px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 rounded-lg text-xs font-mono flex items-center gap-1.5 transition-all"
              title="Copy Portability Key"
            >
              {copiedSection === 'portabilityKey' ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
              <span>Copy Key</span>
            </button>
          )}

          <button
            onClick={handleManualValidationCheck}
            disabled={isValidating}
            className="px-3.5 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 transition-all shadow-[0_0_10px_rgba(16,185,129,0.15)]"
          >
            {isValidating ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
            <span>Manual Validation Check</span>
          </button>
        </div>
      </div>

      {/* Manual Validation Audit Modal */}
      {isValidationModalOpen && portabilityKeyData && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-emerald-500/40 rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto shadow-2xl font-mono">
            <div className="p-4 border-b border-emerald-500/20 bg-emerald-950/20 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <h3 className="text-sm font-bold text-emerald-300 uppercase tracking-wider">
                  Apex Portability & Integrity Verification Audit
                </h3>
              </div>
              <button
                onClick={() => setIsValidationModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-200"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {/* Status Header */}
              <div className={`p-3 rounded-lg border flex items-center justify-between ${
                portabilityKeyData.status === 'TAMPER_FREE_VERIFIED'
                  ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-300'
                  : 'bg-amber-950/30 border-amber-500/30 text-amber-300'
              }`}>
                <div className="flex items-center gap-2">
                  {portabilityKeyData.status === 'TAMPER_FREE_VERIFIED' ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-400" />
                  )}
                  <span className="font-bold">
                    {portabilityKeyData.status === 'TAMPER_FREE_VERIFIED'
                      ? 'Integrity Verified: Safe for KinGen 2026 Export'
                      : 'Warning: Partition Character Overflows Detected'}
                  </span>
                </div>
                <span className="text-[10px] text-zinc-400">{new Date(portabilityKeyData.timestamp).toLocaleTimeString()}</span>
              </div>

              {/* Cryptographic Keys */}
              <div className="p-3 bg-zinc-900/80 rounded-lg border border-zinc-800 space-y-1.5">
                <div className="flex justify-between items-center text-[11px]">
                  <span className="text-zinc-400">Portability Key:</span>
                  <span className="text-emerald-300 font-bold">{portabilityKeyData.portabilityKey}</span>
                </div>
                <div className="flex justify-between items-center text-[10px]">
                  <span className="text-zinc-500">SHA-256 Digest:</span>
                  <span className="text-zinc-300 font-mono truncate max-w-[280px]">{portabilityKeyData.sha256Checksum}</span>
                </div>
                <div className="flex justify-between items-center text-[10px]">
                  <span className="text-zinc-500">CRC-32 Checksum:</span>
                  <span className="text-cyan-400 font-mono">0x{portabilityKeyData.crc32Checksum}</span>
                </div>
              </div>

              {/* Partition Audit Table */}
              <div>
                <h4 className="text-xs font-bold text-zinc-300 mb-2 uppercase tracking-wider">
                  KinGen 2026 Partition Boundary Audit
                </h4>
                <div className="space-y-1.5">
                  {portabilityKeyData.partitionAudit.map((part) => (
                    <div
                      key={part.field}
                      className={`p-2.5 rounded border flex items-center justify-between text-[11px] ${
                        part.status === 'VALID'
                          ? 'bg-black/40 border-zinc-800 text-zinc-300'
                          : 'bg-red-950/30 border-red-500/40 text-red-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${part.status === 'VALID' ? 'bg-emerald-500' : 'bg-red-500 animate-ping'}`} />
                        <span className="font-medium">{part.name}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={part.current > part.max ? 'text-red-400 font-bold' : 'text-zinc-400'}>
                          {part.current} / {part.max} chars
                        </span>
                        <span className={`px-1.5 py-0.5 text-[9px] rounded font-bold uppercase ${
                          part.status === 'VALID' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                        }`}>
                          {part.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {portabilityKeyData.issues.length > 0 && (
                <div className="p-3 bg-red-950/20 border border-red-500/30 rounded-lg text-red-300 text-[11px] space-y-1">
                  <span className="font-bold block">Detected Issues:</span>
                  {portabilityKeyData.issues.map((issue, idx) => (
                    <p key={idx}>• {issue}</p>
                  ))}
                </div>
              )}

              <div className="pt-3 border-t border-zinc-800 flex justify-end gap-2">
                <button
                  onClick={() => setIsValidationModalOpen(false)}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-xs font-mono"
                >
                  Close Audit
                </button>
                <button
                  onClick={() => {
                    setIsValidationModalOpen(false);
                    handleVerifyAndExport();
                  }}
                  className="px-4 py-2 bg-emerald-500 text-zinc-950 font-bold hover:bg-emerald-400 rounded-lg text-xs font-mono flex items-center gap-1.5"
                >
                  <Check size={14} />
                  <span>Proceed to Export</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* KinGen 2026 Partition Export Station & Squeezebox Compression Dock */}
      <KingenExportDock
        profile={isEditing ? editedProfile : profile}
        traits={traits}
        onUpdateProfile={(updatedProfile) => {
          if (isEditing) {
            setEditedProfile(updatedProfile);
          } else {
            setProfile(updatedProfile);
            setHistory([...history, updatedProfile]);
            setCurrentIndex(history.length);
          }
          refreshPortabilityKey();
        }}
      />

      {/* Real-time A-L Synthesis Flow Dashboard */}
      <div className="mb-8">
        <ALFlowDashboard 
          traits={traits} 
          activeALFramework={profile?.alFramework} 
        />
      </div>

      <div className="space-y-8">
        {sections.map((section) => {
          const sectionLimit =
            section.id === 'backstory'
              ? 2500
              : section.id === 'additionalContext'
                ? addCtxLimit
                : section.id === 'keyMemories'
                  ? 1000
                  : section.id === 'responseDirective'
                    ? 250
                    : section.id === 'proactiveDirective'
                      ? 300
                      : section.id === 'exampleMessage' || section.id === 'greetingMessage'
                        ? 750
                        : 3000;
          const activeLen = isEditing ? (editedProfile[section.id]?.length || 0) : (section.content?.length || 0);
          const isMajorBlock = section.id === 'backstory' || section.id === 'additionalContext';
          return (isEditing || section.content) && (
            <div key={section.id} className="bg-zinc-900/50 border border-zinc-800 rounded-xl overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-900">
                <div className="flex items-center gap-3">
                  <h3 className="font-mono text-sm font-semibold text-emerald-400">{section.title}</h3>
                  {typeof section.content === 'string' && (
                    <span className="text-[11px] font-mono text-zinc-500 tabular-nums">
                      {activeLen} / {sectionLimit}{isMajorBlock ? ' (1,000–1,500 target)' : ''}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {section.id === 'calendar' && !isEditing && (
                    <button
                      onClick={() => setIsCalendarModalOpen(true)}
                      className="text-zinc-400 hover:text-emerald-400 transition-colors flex items-center gap-1 text-xs font-medium px-2 py-1 rounded bg-zinc-800"
                      title="Add Calendar Event"
                    >
                      <CalendarPlus size={14} />
                      Add Event
                    </button>
                  )}
                  <button
                    onClick={() => handleCopy(isEditing ? editedProfile[section.id] : section.content, section.id)}
                    className="text-zinc-500 hover:text-zinc-300 transition-colors"
                    title="Copy section"
                  >
                    {copiedSection === section.id ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
                  </button>
                </div>
              </div>
              <div className="p-6 overflow-x-auto">
                {isEditing ? (
                  <div className="space-y-2">
                    <textarea
                      value={editedProfile[section.id] || ''}
                      onChange={(e) => setEditedProfile({ ...editedProfile, [section.id]: e.target.value })}
                      maxLength={sectionLimit}
                      className="w-full h-64 bg-zinc-950 border border-zinc-800 rounded-lg p-4 text-sm font-mono text-zinc-300 focus:outline-none focus:ring-1 focus:ring-emerald-500/50 resize-y"
                      placeholder={`Enter ${section.title.toLowerCase()}...`}
                    />
                    <div className="flex justify-end">
                      <span className={`text-[10px] font-mono tabular-nums ${(editedProfile[section.id]?.length || 0) > sectionLimit * 0.9 ? 'text-amber-400' : 'text-zinc-500'}`}>
                        {(editedProfile[section.id]?.length || 0)} / {sectionLimit}
                      </span>
                    </div>
                  </div>
                ) : (
                  <pre className="text-sm font-mono text-zinc-300 whitespace-pre-wrap leading-relaxed">
                    {section.content}
                  </pre>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <ResonanceGraph traits={traits?.generatedTraits || []} journalString={profile.journal} />

      <div className="mt-8 bg-zinc-900/50 border border-zinc-800 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-900">
          <h3 className="font-mono text-sm font-semibold text-emerald-400 flex items-center gap-2">
            <Activity size={16} />
            Trait Analysis
          </h3>
          <button
            onClick={handleAnalyze}
            disabled={isAnalyzing}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 transition-all text-sm font-medium disabled:opacity-50"
          >
            {isAnalyzing ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            Analyze Traits
          </button>
        </div>
        {analysisResult && (
          <div className="p-6">
            <div className="mb-6">
              <h4 className="text-sm font-semibold text-zinc-300 mb-2">Overall Vibe</h4>
              <p className="text-sm text-zinc-400 leading-relaxed">{analysisResult.overallVibe}</p>
            </div>
            <div className="space-y-4">
              <h4 className="text-sm font-semibold text-zinc-300">Trait Breakdown</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {analysisResult.analysis?.map((item: any, idx: number) => (
                  <div key={idx} className="bg-zinc-950/50 border border-zinc-800 rounded-lg p-4">
                    <div className="flex items-start justify-between mb-2">
                      <span className="text-sm font-medium text-emerald-400">{item.trait}</span>
                      <span className="text-xs font-mono text-zinc-500 bg-zinc-900 px-2 py-1 rounded">{item.value}</span>
                    </div>
                    <p className="text-xs text-zinc-400 leading-relaxed">{item.influence}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        {!analysisResult && !isAnalyzing && (
          <div className="p-6 text-center text-zinc-500 text-sm">
            Click "Analyze Traits" to generate a breakdown of how the selected traits influence the character's behavior.
          </div>
        )}
      </div>

      {isCalendarModalOpen && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-zinc-800">
              <h3 className="font-semibold text-zinc-100">Add Calendar Event</h3>
              <button onClick={() => setIsCalendarModalOpen(false)} className="text-zinc-400 hover:text-zinc-200">
                <X size={20} />
              </button>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Event Title / World State</label>
                <input
                  type="text"
                  value={newEventTitle}
                  onChange={(e) => setNewEventTitle(e.target.value)}
                  placeholder="e.g., Work_Stress, Late_Night"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-emerald-500/50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Description / Instruction</label>
                <textarea
                  value={newEventDescription}
                  onChange={(e) => setNewEventDescription(e.target.value)}
                  placeholder="e.g., Act tired, short replies."
                  rows={3}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-emerald-500/50 resize-none"
                />
              </div>
              <button
                onClick={handleAddCalendarEvent}
                disabled={!newEventTitle || !newEventDescription}
                className="w-full py-2 bg-emerald-500 text-zinc-950 font-semibold rounded-lg hover:bg-emerald-400 transition-colors disabled:opacity-50"
              >
                Add Event
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
