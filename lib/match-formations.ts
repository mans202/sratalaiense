export type TeamGameFormat = 'F5' | 'F7' | 'F11';
export const formationsByGameFormat: Record<TeamGameFormat, readonly string[]> = {
 F5: ['1-2-1','2-1-1','1-1-2','2-2'],
 F7: ['2-3-1','3-2-1','3-1-2','2-2-2','1-3-2','2-1-3'],
 F11: ['4-3-3','4-4-2','4-2-3-1','3-5-2','3-4-3','4-1-4-1','5-3-2'],
};
export function maxStartersForTeamFormat(format:unknown):number { return format==='F5'?5:format==='F7'?7:11; }
export function formationsForTeamFormat(format:unknown):readonly string[] {
 return format==='F5'||format==='F7'||format==='F11'?formationsByGameFormat[format]:formationsByGameFormat.F11;
}
export function defaultFormationForTeamFormat(format:unknown):string { return formationsForTeamFormat(format)[0]; }
