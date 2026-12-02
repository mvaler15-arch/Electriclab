/** Estructura curricular d'ElectroLab (els vuit blocs dels apunts i els espais transversals). */

export const BLOCKS = [
  {
    id: 'b1', n: 1, title: 'La composició de la matèria i l\'electricitat', short: 'Matèria i electricitat',
    lead: 'Tot està fet d\'àtoms. Els electrons que es mouen o s\'acumulen expliquen els fenòmens elèctrics.',
    sections: [['atom', 'L\'àtom'], ['carregues', 'Càrregues elèctriques'], ['estatica', 'Electricitat estàtica']],
  },
  {
    id: 'b2', n: 2, title: 'El corrent elèctric', short: 'El corrent elèctric',
    lead: 'Què vol dir que «passa corrent»? Mira dins d\'un cable i compara el corrent continu amb l\'altern.',
    sections: [['conductor', 'Dins d\'un conductor'], ['sentit', 'Sentit real i convencional'], ['ccca', 'Continu i altern'], ['carregador', 'El carregador del mòbil']],
  },
  {
    id: 'b3', n: 3, title: 'El circuit elèctric', short: 'El circuit elèctric',
    lead: 'Un circuit és un camí tancat pel qual circulen els electrons per obtenir un efecte útil.',
    sections: [['primer', 'El meu primer circuit'], ['energia', 'Transformacions d\'energia'], ['families', 'Famílies de components'], ['materials', 'Conductors i aïllants']],
  },
  {
    id: 'b4', n: 4, title: 'Esquemes elèctrics', short: 'Esquemes elèctrics',
    lead: 'Del muntatge real a l\'esquema: símbols normalitzats, línies rectes i connexions clares.',
    sections: [['dual', 'Circuit real i esquema'], ['transforma', 'Del component al símbol'], ['regles', 'Com es dibuixa un esquema'], ['practica', 'Practica la simbologia']],
  },
  {
    id: 'b5', n: 5, title: 'Components d\'un circuit elèctric', short: 'Components',
    lead: 'Generadors, receptors, elements de control i de protecció: com són per dins i com funcionen.',
    sections: [['generadors', 'Generadors'], ['receptors', 'Receptors'], ['control', 'Elements de control'], ['escenes', 'Escenes reals'], ['proteccio', 'Protecció i seguretat']],
  },
  {
    id: 'b6', n: 6, title: 'Magnituds elèctriques', short: 'Magnituds elèctriques',
    lead: 'Resistència, tensió, intensitat i potència: descobreix com es relacionen abans de fer servir les fórmules.',
    sections: [['resistencia', 'Resistència'], ['tensio', 'Tensió'], ['intensitat', 'Intensitat'], ['potencia', 'Potència'], ['ohm', 'Llei d\'Ohm']],
  },
  {
    id: 'b7', n: 7, title: 'Consum elèctric i medi ambient', short: 'Consum i medi ambient',
    lead: 'Quanta energia gasten els aparells de casa, quant costa i quin impacte té.',
    sections: [['habitatge', 'L\'habitatge virtual'], ['auditoria', 'Auditoria de la meva habitació'], ['etiqueta', 'L\'etiqueta energètica'], ['compara', 'Compara tecnologies'], ['sostenibilitat', 'Electricitat i sostenibilitat']],
  },
  {
    id: 'b8', n: 8, title: 'Connexió de components', short: 'Connexió de components',
    lead: 'Sèrie, paral·lel i mixt: com es reparteixen la tensió i la intensitat.',
    sections: [['serie', 'Circuit en sèrie'], ['parallel', 'Circuit en paral·lel'], ['mixt', 'Circuit mixt pas a pas'], ['comparador', 'Comparador'], ['piles', 'Connexió de piles']],
  },
];

export const SPACES = [
  { id: 'laboratori', title: 'Laboratori de circuits', desc: 'Munta i prova qualsevol circuit de corrent continu', icon: 'circuit' },
  { id: 'simbols', title: 'Biblioteca de símbols', desc: 'Fitxes de tots els components i els seus símbols', icon: 'library' },
  { id: 'polimetre', title: 'Polímetre', desc: 'Aprèn a mesurar tensió, intensitat i resistència', icon: 'meter' },
  { id: 'demostracions', title: 'Demostracions', desc: '32 demostracions pas a pas per a la pissarra digital', icon: 'presentation' },
  { id: 'taller', title: 'Taller de muntatge', desc: '15 pràctiques amb comprovació automàtica', icon: 'wrench' },
  { id: 'avaria', title: 'Detecta l\'avaria', desc: 'Fes d\'electricista: mesura, diagnostica i repara', icon: 'search' },
  { id: 'reptes', title: 'Reptes i projectes', desc: 'Missions d\'enginyeria elèctrica', icon: 'trophy' },
  { id: 'activitats', title: 'Practica i avalua\'t', desc: 'Activitats autocorregibles', icon: 'check' },
  { id: 'quadern', title: 'Quadern de laboratori', desc: 'Desa pràctiques i imprimeix l\'informe', icon: 'notebook' },
  { id: 'formulari', title: 'Formulari', desc: 'Fórmules, unitats i calculadora', icon: 'sigma' },
];

export const blockById = (id) => BLOCKS.find((b) => b.id === id);
