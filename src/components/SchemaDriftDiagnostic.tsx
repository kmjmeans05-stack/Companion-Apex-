import { useMemo } from 'react';
import { useGeneratorStore } from '../store/generatorStore';
import { Shield, AlertTriangle, CheckCircle2, Wrench } from 'lucide-react';
import { clsx } from 'clsx';
import { SchemaAuditService } from '../services/schemaAuditService';
import { useProfile } from '../contexts/ProfileContext';

interface SchemaDriftDiagnosticProps {
  currentProfile: any;
  currentInternalState: any;
}

export function analyzeSchemaDrift(currentProfile: any, currentInternalState: any, options: any) {
  const analysis = [];
  
  // Check Somatic Entropy Mandate
  const baselineEntropy = currentInternalState?.entropy ?? 0;
  const bodyMapVars = [currentInternalState?.somaticAnchor, currentInternalState?.kineticVariance];
  const isSomaticValid = bodyMapVars.some(v => v !== undefined && v !== null);
  analysis.push({
    metric: 'Somatic Entropy Base',
    expected: 'Continuous body anchoring',
    actual: isSomaticValid ? 'Anchors Present' : 'Missing Anchors',
    isDrift: !isSomaticValid,
    severity: 'high'
  });

  // Check Logic Burger strictness mapping against current profile state
  const burgerLevel = options?.logicBurgerStrictness || 'standard';
  const profileTextLength = JSON.stringify(currentProfile || {}).length;
  let expectedDensity = 'Unknown';
  let isDensityDrift = false;
  
  if (burgerLevel === 'absolute') {
    expectedDensity = 'High (Squeezebox Active)';
    if (profileTextLength < 500 && profileTextLength > 0) isDensityDrift = true;
  } else {
    expectedDensity = 'Standard/Loose';
  }
  
  analysis.push({
    metric: 'Logic Burger Constraints',
    expected: expectedDensity,
    actual: profileTextLength > 0 ? `Payload Length: ${profileTextLength}` : 'No Payload',
    isDrift: isDensityDrift,
    severity: 'medium'
  });

  // Triad Bulkheads Check
  const activeTriad = currentInternalState?.activeTriad;
  const validTriads = ['heart', 'head', 'gut'];
  const isTriadValid = validTriads.includes(activeTriad);
  analysis.push({
    metric: 'Triad Bulkhead Router',
    expected: 'One of: heart, head, gut',
    actual: activeTriad || 'Unbound',
    isDrift: !isTriadValid,
    severity: 'critical'
  });

  return analysis;
}

export function SchemaDriftDiagnostic({ currentProfile, currentInternalState }: SchemaDriftDiagnosticProps) {
  const options = useGeneratorStore(state => state.options);
  const { setProfile } = useProfile();

  const { driftAnalysis, repairPlan, sanitizedProfile } = useMemo(() => {
    const analysis = analyzeSchemaDrift(currentProfile, currentInternalState, options);
    const validatorResult = SchemaAuditService.schemaValidator(currentProfile);
    
    return {
      driftAnalysis: analysis,
      repairPlan: validatorResult.repairPlan,
      sanitizedProfile: validatorResult.sanitizedProfile
    };
  }, [currentProfile, currentInternalState, options]);

  const handleApplyRepair = () => {
    if (sanitizedProfile) {
      setProfile(sanitizedProfile);
      console.log('User-guided migration applied successfully.', repairPlan);
    }
  };

  return (
    <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 h-64 overflow-y-auto space-y-3 custom-scrollbar">
      <div className="flex items-center justify-between border-b border-zinc-900 pb-1.5 mb-2">
        <h4 className="text-[10px] font-mono text-indigo-400 uppercase tracking-widest flex items-center gap-2">
          <Shield size={12} className="text-indigo-400 animate-pulse" /> INTERNAL STATE VS SCHEMA V20
        </h4>
        {repairPlan && (!repairPlan.isCritical && (repairPlan.deletions.length > 0 || repairPlan.typeResets.length > 0)) && (
          <button 
            onClick={handleApplyRepair}
            className="flex items-center gap-1.5 px-2 py-1 bg-indigo-500/10 text-indigo-400 text-[10px] font-mono font-bold rounded border border-indigo-500/30 hover:bg-indigo-500 hover:text-white transition-colors"
            title="Apply user-guided migration to heal stale properties"
          >
            <Wrench size={10} />
            APPLY REPAIR
          </button>
        )}
      </div>
      {driftAnalysis.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-6 text-zinc-600">
          <CheckCircle2 size={16} className="mb-2 opacity-50" />
          <p className="text-[10px] font-mono">ALL SYSTEMS NOMINAL.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {driftAnalysis.map((item, idx) => (
            <div key={idx} className={clsx(
              "flex flex-col gap-1 p-2 rounded border",
              item.isDrift 
                ? (item.severity === 'critical' ? 'bg-red-500/10 border-red-500/30' : 'bg-amber-500/10 border-amber-500/30')
                : "bg-zinc-900/50 border-zinc-800/80"
            )}>
              <div className="flex items-center justify-between">
                <span className={clsx(
                  "text-[9px] font-mono uppercase font-bold",
                  item.isDrift ? (item.severity === 'critical' ? 'text-red-400' : 'text-amber-400') : 'text-zinc-400'
                )}>
                  {item.metric}
                </span>
                {item.isDrift ? (
                  <span className={clsx(
                    "text-[8px] px-1.5 py-0.5 rounded font-mono font-bold uppercase",
                    item.severity === 'critical' ? 'bg-red-500/20 text-red-500' : 'bg-amber-500/20 text-amber-500'
                  )}>
                    Drift Detected
                  </span>
                ) : (
                  <span className="text-[8px] px-1.5 py-0.5 rounded font-mono font-bold uppercase bg-emerald-500/20 text-emerald-500">
                    Aligned
                  </span>
                )}
              </div>
              <div className="flex flex-col gap-0.5 mt-1">
                <div className="flex justify-between text-[8px] font-mono">
                  <span className="text-zinc-600">Expected:</span>
                  <span className="text-zinc-300">{item.expected}</span>
                </div>
                <div className="flex justify-between text-[8px] font-mono">
                  <span className="text-zinc-600">Actual:</span>
                  <span className={item.isDrift ? "text-amber-400" : "text-emerald-400"}>
                    {item.actual}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
