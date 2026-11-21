/** Default templates, copied from spec §7. */
export const DEFAULT_TEMPLATES = {
  daily(titleFormat: string): string {
    return `---\ntype: daily\ndate: {{date}}\n---\n# {{date:${titleFormat}}}\n\n\n\n## Carried over\n{{carried}}\n`;
  },
  monthly:
    '---\ntype: monthly\nmonth: {{month}}\n---\n# {{monthName}} {{year}}\n\n## Tasks\n{{tasks}}\n\n## Projects\n{{projects}}\n\n## From future log\n{{future}}\n',
  future: '---\ntype: future-log\n---\n# Future Log\n',
  project: '---\ntype: project\nstatus: active\n---\n# {{title}}\n\n## Tasks\n',
};
