export interface RegexMatchInfo {
  index: number;
  length: number;
  match: string;
  groups: string[];
}

export interface RegexTestResult {
  error: string | null;
  matches: RegexMatchInfo[];
}

export interface ReplaceRule {
  id: string;
  enabled: boolean;
  find: string;
  replace: string;
  useRegex: boolean;
  flags: string;
}

export function runRegexTest(pattern: string, flags: string, input: string): RegexTestResult {
  if (!pattern) {
    return { error: null, matches: [] };
  }
  let rx: RegExp;
  try {
    rx = new RegExp(pattern, flags);
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Invalid regular expression', matches: [] };
  }

  const matches: RegexMatchInfo[] = [];
  if (flags.includes('g')) {
    let m: RegExpExecArray | null;
    let safety = 0;
    while ((m = rx.exec(input)) !== null && safety < 5000) {
      safety++;
      matches.push({
        index: m.index,
        length: m[0].length,
        match: m[0],
        groups: m.slice(1).map((g) => g ?? '')
      });
      if (m[0].length === 0) {
        rx.lastIndex++;
      }
    }
  } else {
    const m = rx.exec(input);
    if (m) {
      matches.push({
        index: m.index,
        length: m[0].length,
        match: m[0],
        groups: m.slice(1).map((g) => g ?? '')
      });
    }
  }

  return { error: null, matches };
}

export function applyReplaceRules(
  input: string,
  rules: ReplaceRule[]
): { output: string; errors: Array<{ ruleId: string; error: string }> } {
  let output = input;
  const errors: Array<{ ruleId: string; error: string }> = [];

  for (const rule of rules) {
    if (!rule.enabled || !rule.find) continue;

    // Interpret common escape sequences in replacement string like \n and \t
    const replacement = rule.replace.replace(/\\n/g, '\n').replace(/\\t/g, '\t');

    if (rule.useRegex) {
      try {
        const rx = new RegExp(rule.find, rule.flags || 'g');
        output = output.replace(rx, replacement);
      } catch (err) {
        errors.push({
          ruleId: rule.id,
          error: err instanceof Error ? err.message : 'Invalid regex'
        });
      }
    } else {
      const flags = rule.flags.includes('i') ? 'gi' : 'g';
      const escaped = rule.find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      output = output.replace(new RegExp(escaped, flags), () => replacement);
    }
  }

  return { output, errors };
}
