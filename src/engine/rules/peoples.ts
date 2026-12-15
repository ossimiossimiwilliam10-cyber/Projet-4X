export interface PeopleDefinition {
  readonly id: string;
  readonly name: string;
  readonly cityNames: readonly string[];
}

export const PEOPLES: readonly PeopleDefinition[] = [
  { id: 'aveloriens', name: 'Avéloriens', cityNames: ['Aubéclat', 'Rochebrune', 'Valdorme', 'Clairmont', 'Ormeveille', 'Virelande', 'Boisargent', 'Lacourbe', 'Hauterive', 'Bellecombe', 'Fleurac', 'Cendrelune', 'Rivemiel', 'Fontenayre', 'Montserein'] },
  { id: 'brumelins', name: 'Brumelins', cityNames: ['Brumelac', 'Noroît', 'Grisefont', 'Vallonnet', 'Saugebrise', 'Mornelieu', 'Étainbois', 'Rochebrume', 'Froideval', 'Aubépine', 'Mésange', 'Vieuxfrêne', 'Landegrise', 'Oréehaute', 'Belvédor'] },
  { id: 'célérans', name: 'Célérans', cityNames: ['Soleilrive', 'Doréval', 'Cérisande', 'Hélior', 'Riveclaire', 'Mirabel', 'Auroreuil', 'Vermeilac', 'Lumièrelle', 'Sereinor', 'Clairétoile', 'Montdoré', 'Roselande', 'Valdazure', 'Flambeciel'] },
  { id: 'dorsaliens', name: 'Dorsaliens', cityNames: ['Dorselac', 'Hautecombe', 'Pierrefauve', 'Valroc', 'Crêtelune', 'Vauterive', 'Grandesaule', 'Brèchevive', 'Rocavert', 'Sombremont', 'Aigueroche', 'Falaiseau', 'Tournemont', 'Rochelongue', 'Cimebrune'] },
  { id: 'ébréens', name: 'Ébréens', cityNames: ['Ébréval', 'Myrtille', 'Rivepaille', 'Vignebrune', 'Liseron', 'Prévermeil', 'Aveline', 'Chanterive', 'Vergeroux', 'Moulinor', 'Lierrehaut', 'Fontemûre', 'Sablonnière', 'Rosière', 'Valprune'] },
  { id: 'fauvernes', name: 'Fauvernes', cityNames: ['Fauvelac', 'Branchelie', 'Loupierre', 'Aunebois', 'Ronceval', 'Chênebrun', 'Moussegrise', 'Rivemousse', 'Boisfauve', 'Valloncroc', 'Feuillevive', 'Renardel', 'Aiglebois', 'Rochesaule', 'Fauverive'] },
  { id: 'galdoriens', name: 'Galdoriens', cityNames: ['Galdor', 'Écumehaute', 'Portesève', 'Varechac', 'Anseclaire', 'Nacreval', 'Briselune', 'Môlebrun', 'Rivageor', 'Criquevive', 'Sablécume', 'Maréehaute', 'Coraillet', 'Ventemer', 'Aubecôte'] },
  { id: 'hivernois', name: 'Hivernois', cityNames: ['Hivernel', 'Givreval', 'Aubegrise', 'Froidesève', 'Neigebois', 'Rochepâle', 'Blanchelande', 'Vallonivre', 'Toundrelac', 'Brumegivre', 'Hauteneige', 'Oréehivernale', 'Sereinblanc', 'Lacgelé', 'Auroregivre'] },
];
