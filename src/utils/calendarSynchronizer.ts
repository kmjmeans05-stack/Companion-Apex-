/**
 * Automated KinGen Scenario & Calendar Synchronizer (Apex V20.4)
 * Parses 7-day calendar schedules, identifies the active day state based on current time
 * or explicit manual override, and synchronizes the active world state into KinGen Ongoing Threads.
 */

export interface CalendarDayState {
  day: string;
  theme?: string;
  worldState: string;
  vars?: string;
  instruction: string;
}

export function parse7DayCalendar(calendarRaw: string): CalendarDayState[] {
  if (!calendarRaw) return [];

  const days: CalendarDayState[] = [];
  const lines = calendarRaw.split('\n');

  let currentDay = '';
  let currentTheme = '';

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Matches bullet day headings: "• Monday: [THEME: Midnight Vigil]" or "- Monday: [THEME: ...]"
    const dayHeaderMatch = trimmed.match(/^[•\-*]?\s*(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Day\s*\d+):\s*(?:\[THEME:\s*([^\]]+)\])?/i);
    if (dayHeaderMatch) {
      currentDay = dayHeaderMatch[1];
      currentTheme = dayHeaderMatch[2] || '';
      continue;
    }

    // Matches JSON event line: {"WORLD_STATE": "Rainstorm", "VARS": "🥀=0.8", "INSTRUCTION": "Stay inside"}
    if (trimmed.startsWith('{') && trimmed.includes('WORLD_STATE')) {
      try {
        const parsed = JSON.parse(trimmed);
        days.push({
          day: currentDay || `Day ${days.length + 1}`,
          theme: currentTheme,
          worldState: parsed.WORLD_STATE || parsed.world_state || 'Neutral Baseline',
          vars: parsed.VARS || parsed.vars,
          instruction: parsed.INSTRUCTION || parsed.instruction || ''
        });
      } catch (e) {
        // Fallback simple regex extraction
        const wsMatch = trimmed.match(/"WORLD_STATE":\s*"([^"]+)"/i);
        const insMatch = trimmed.match(/"INSTRUCTION":\s*"([^"]+)"/i);
        if (wsMatch) {
          days.push({
            day: currentDay || `Day ${days.length + 1}`,
            theme: currentTheme,
            worldState: wsMatch[1],
            instruction: insMatch ? insMatch[1] : ''
          });
        }
      }
    }
  }

  return days;
}

/**
 * Returns the currently active world state based on day-of-week.
 */
export function getActiveCalendarDay(calendarRaw: string, dayOverride?: string): CalendarDayState | null {
  const days = parse7DayCalendar(calendarRaw);
  if (days.length === 0) return null;

  if (dayOverride) {
    const found = days.find(d => d.day.toLowerCase() === dayOverride.toLowerCase());
    if (found) return found;
  }

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const todayName = dayNames[new Date().getDay()];

  const matchToday = days.find(d => d.day.toLowerCase() === todayName.toLowerCase());
  return matchToday || days[0];
}

/**
 * Generates an updated Ongoing Threads partition with the synchronized calendar world state injected.
 */
export function syncOngoingThreadsWithCalendar(
  currentThreads: string,
  calendarRaw: string,
  dayOverride?: string
): { updatedThreads: string; activeState: CalendarDayState | null } {
  const activeDay = getActiveCalendarDay(calendarRaw, dayOverride);
  if (!activeDay) {
    return { updatedThreads: currentThreads, activeState: null };
  }

  // Filter out any prior automated calendar injections
  const cleanThreads = currentThreads
    .replace(/\[ACTIVE_CALENDAR_WORLD_STATE:[\s\S]*?\](?:\n|$)/g, '')
    .trim();

  const injection = `[ACTIVE_CALENDAR_WORLD_STATE: ${activeDay.day.toUpperCase()} (${activeDay.theme || 'CORE'}) >> STATE: "${activeDay.worldState}" | INSTRUCTION: "${activeDay.instruction}"]`;

  const updatedThreads = cleanThreads
    ? `${injection}\n${cleanThreads}`
    : injection;

  return { updatedThreads, activeState: activeDay };
}
