export type PlanningCycleKind = 'MACRO' | 'MESO' | 'MICRO';
export const planningKinds: readonly PlanningCycleKind[] = ['MACRO', 'MESO', 'MICRO'];

export function validatePlanningCycle(input: {
  kind: string; name: string; startsAt: Date; endsAt: Date;
  parent?: { kind: PlanningCycleKind; startsAt: Date; endsAt: Date } | null;
}): string | null {
  if (!planningKinds.includes(input.kind as PlanningCycleKind)) return 'Tipo de ciclo inválido';
  if (!input.name.trim() || input.name.trim().length > 160) return 'Designação inválida';
  if (!Number.isFinite(input.startsAt.getTime()) || !Number.isFinite(input.endsAt.getTime()) || input.startsAt > input.endsAt) return 'Intervalo de datas inválido';
  if (input.kind === 'MACRO' && input.parent) return 'Um macrociclo não pode ter ciclo superior';
  if (input.kind !== 'MACRO' && !input.parent) return 'Seleciona o ciclo superior';
  if (input.parent) {
    const expected = input.kind === 'MESO' ? 'MACRO' : 'MESO';
    if (input.parent.kind !== expected) return 'Hierarquia de ciclos inválida';
    if (input.startsAt < input.parent.startsAt || input.endsAt > input.parent.endsAt) return 'O ciclo deve estar dentro das datas do ciclo superior';
  }
  return null;
}

export function canWritePlanning(role: string, assignedCoach: boolean): boolean {
  return ['SUPER_ADMIN', 'CLUB_MANAGER', 'ADMIN', 'COORDINATOR', 'ADMINISTRATIVE'].includes(role) ||
    (role === 'COACH' && assignedCoach);
}

export function canReadPlanning(role: string, assignedCoach: boolean): boolean {
  return canWritePlanning(role, assignedCoach) || role === 'GUARDIAN' || role === 'COACH';
}
