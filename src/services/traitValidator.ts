import { Trait } from '../data/traits';
import { validateTraits, resolveTraitPrerequisites, ValidationResult } from './traitGenerator';

// Static in-app exclusion list for 100% uniqueness guarantees
// This can be expanded or seeded from Apex_Hive_Index.md
export const STATIC_EXCLUSIONS = [
  "Paradoxical_Singularity",
  "Null_Entity",
  "Undefined_Behavior"
  // Add more IDs if needed
];

export class TraitValidator {
  
  /**
   * Pre-generation validation that wraps existing rules and cross-references static exclusions.
   * Guarantees 100% uniqueness against the exclusion list.
   */
  static validate(traits: Trait[], pool?: Trait[]): ValidationResult {
    // 1. Cross-reference static exclusion list
    const excludedDetected = traits.filter(t => STATIC_EXCLUSIONS.includes(t.id));
    if (excludedDetected.length > 0) {
      return {
        isValid: false,
        errors: excludedDetected.map(t => `Static Exclusion Violation: Trait "${t.name}" (${t.id}) is permanently blacklisted by Apex Hive Index.`),
        conflictingIds: excludedDetected.map(t => t.id),
        errorIds: excludedDetected.map(t => t.id)
      };
    }

    // 2. Check for duplicate trait IDs
    const idSet = new Set<string>();
    const duplicates = new Set<string>();
    for (const t of traits) {
      if (idSet.has(t.id)) {
        duplicates.add(t.id);
      }
      idSet.add(t.id);
    }
    
    if (duplicates.size > 0) {
      return {
        isValid: false,
        errors: Array.from(duplicates).map(id => `Uniqueness Violation: Trait ID "${id}" appears multiple times in the selection.`),
        conflictingIds: Array.from(duplicates),
        errorIds: Array.from(duplicates)
      };
    }

    // 3. Defer to core biological/schema validation
    return validateTraits(traits, pool);
  }

  /**
   * Safe prerequisite resolution wrapper
   */
  static resolvePrerequisites(traitId: string, currentSelectedIds: Set<string>, pool?: Trait[]) {
    if (STATIC_EXCLUSIONS.includes(traitId)) {
      return { addedIds: [], error: `Cannot resolve prerequisites: "${traitId}" is on the static exclusion list.` };
    }
    return resolveTraitPrerequisites(traitId, currentSelectedIds, pool);
  }
}
