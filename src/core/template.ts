import { monthOf, type DateFormatter } from './dates';

const TOKEN_RE = /\{\{(\w+)(?::([^}]*))?\}\}/g;

/**
 * Renders a template. `sections` maps a token name (e.g. `carried`) to lines; a section with lines
 * whose token is absent is appended at the end of the note. Unknown tokens are left as they are.
 */
export function renderTemplate(
  tpl: string,
  vars: { date: string; title?: string },
  sections: Record<string, string[]>,
  fmt: DateFormatter,
): string {
  const used = new Set<string>();
  let out = tpl.replace(TOKEN_RE, (whole, name: string, arg: string | undefined) => {
    if (Object.prototype.hasOwnProperty.call(sections, name) && arg === undefined) {
      used.add(name);
      return sections[name]!.join('\n');
    }
    switch (name) {
      case 'date':
        return arg === undefined ? vars.date : fmt.format(vars.date, arg);
      case 'weekday':
        return fmt.format(vars.date, 'dddd');
      case 'month':
        return monthOf(vars.date);
      case 'monthName':
        return fmt.format(vars.date, 'MMMM');
      case 'year':
        return fmt.format(vars.date, 'YYYY');
      case 'title':
        return vars.title ?? whole;
      default:
        return whole;
    }
  });
  for (const [name, lines] of Object.entries(sections)) {
    if (used.has(name) || lines.length === 0) continue;
    if (!out.endsWith('\n')) out += '\n';
    out += `${lines.join('\n')}\n`;
  }
  return out;
}
