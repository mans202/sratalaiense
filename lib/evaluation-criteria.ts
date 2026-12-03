export const legacyCombinedMotorCriterion = 'Velocidade de deslocamento e coordenação de movimentos' as const;
export const legacyMotorCriteria = ['Velocidade de deslocamento', 'Coordenação de movimentos'] as const;
export const evaluationGroups=[
 {title:'Competências psicológicas',criteria:[
 'Controlo emocional perante as adversidades',
 'Mudança de comportamento após a recuperação de bola',
 'Atitude agressiva e persistente na reação à perda de bola',
 'Liderança e personalidade para animar os colegas em momentos difíceis']},
 {title:'Competências técnicas',criteria:[
 'Técnica ofensiva 1x1 — criatividade',
 'Técnica defensiva 1x1 — eficácia',
 'Qualidade de passe — curto e longo, a jogar na largura e profundidade',
 'Ação/eficácia de remate',
 'Utilização do pé não dominante',
 'Ação/eficácia de cabeceamento']},
 {title:'Competências táticas',criteria:[
 'Reconhecer o tempo propício para pressionar e recuperar a posse de bola',
 'Defesa zona — controlo de bola, colega, espaço e adversário',
 'Ocupação de espaços livres, procurando criar linhas de passe',
 'Reconhecer o espaço e o tempo adequado para conduzir, passar ou rematar',
 'Disciplina tática — assumir o seu posicionamento de forma adequada']},
 {title:'Competências motoras',criteria:[
 'Velocidade',
 'Deslocamento',
 'Coordenação motora',
 'Força nos duelos 1x1, choques e cargas',
 'Capacidade de resistir a esforços durante todo o jogo',
 'Agilidade, destreza']},
 {title:'Competências sociais',criteria:[
 'Comunicação','Compromisso','Autonomia — decisões / responsabilidade',
 'Solidariedade','Esforço, dedicação, superação']}
] as const;
export const evaluationCriteria=evaluationGroups.flatMap(group=>[...group.criteria]);
export const legacyEvaluationCriteria=['Passe','Receção','Condução','Remate','Posicionamento'] as const;
export const fieldPositions=['Guarda-redes','Defesa esquerdo','Defesa central','Defesa direito','Médio defensivo','Médio centro','Médio ofensivo','Extremo esquerdo','Extremo direito','Avançado'] as const;
