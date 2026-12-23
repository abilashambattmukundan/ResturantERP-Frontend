import type { AppDefinition } from '../../config/apps';

export type WorkspaceCommand = {
  id: string;
  label: string;
  group: string;
  description: string;
  href: string;
};

export function buildWorkspaceCommands(app: AppDefinition): WorkspaceCommand[] {
  const modules = app.modules
    .filter((module) => module.id !== 'overview')
    .map((module) => ({
      id: module.id,
      label: module.label,
      group: module.group,
      description: module.description,
      href: '/modules/' + module.id,
    }));

  return [
    {
      id: 'overview',
      label: 'Overview',
      group: 'Workspace',
      description: app.description,
      href: '/',
    },
    ...modules,
  ];
}

export function filterWorkspaceCommands(
  commands: WorkspaceCommand[],
  searchTerm: string,
): WorkspaceCommand[] {
  const tokens = searchTerm.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return commands;

  return commands.filter((command) => {
    const searchableText = [
      command.label,
      command.group,
      command.description,
    ].join(' ').toLocaleLowerCase();

    return tokens.every((token) => searchableText.includes(token));
  });
}
