import { gridProfiles } from '../solver.mjs';

const translations = {
    en: {
        appTitle: 'Crossword Solver', tagline: 'Find the word that fits.', skip: 'Skip to content',
        language: 'Dictionary language', theme: 'Theme', wordSize: 'Word length',
        pattern: 'Your pattern', instructions: 'Enter the letters you know. Leave unknown cells blank.',
        spelling: 'Grid spelling: {example}', clear: 'Clear', keyboard: 'On-screen keyboard',
        backspace: 'Backspace', blank: 'Blank', done: 'Done', letter: 'Letter {position} of {total}',
        loading: 'Loading dictionary…', fallback: 'Using a small built-in dictionary.', retry: 'Retry full dictionary',
        results: 'Matches', empty: 'Enter a letter to see matching words.', none: 'No matching words.',
        count: '{count} matches', one: '1 match', more: 'Showing {limit} of {count}. Add more letters to narrow the results.',
        invalid: 'Use letters for this grid: {example}.', noRoom: 'That text needs more cells. Grid spelling: {example}.',
        cleared: 'Letters not used in this grid were cleared.'
    },
    es: {
        appTitle: 'Solucionador de crucigramas', tagline: 'Encuentra la palabra que encaja.', skip: 'Saltar al contenido',
        language: 'Idioma del diccionario', theme: 'Tema', wordSize: 'Número de letras',
        pattern: 'Tu patrón', instructions: 'Escribe las letras que sabes. Deja en blanco las casillas desconocidas.',
        spelling: 'Escritura en la cuadrícula: {example}', clear: 'Borrar', keyboard: 'Teclado en pantalla',
        backspace: 'Retroceso', blank: 'En blanco', done: 'Listo', letter: 'Letra {position} de {total}',
        loading: 'Cargando diccionario…', fallback: 'Se está usando un diccionario reducido.', retry: 'Reintentar con el diccionario completo',
        results: 'Coincidencias', empty: 'Escribe una letra para ver las coincidencias.', none: 'No hay coincidencias.',
        count: '{count} coincidencias', one: '1 coincidencia', more: 'Se muestran {limit} de {count}. Escribe más letras para acotar la búsqueda.',
        invalid: 'Usa letras válidas para esta cuadrícula: {example}.', noRoom: 'El texto necesita más casillas. Escritura en la cuadrícula: {example}.',
        cleared: 'Se borraron las letras que no se usan en esta cuadrícula.'
    },
    fr: {
        appTitle: 'Solveur de mots croisés', tagline: 'Trouvez le mot qui convient.', skip: 'Aller au contenu',
        language: 'Langue du dictionnaire', theme: 'Thème', wordSize: 'Nombre de lettres',
        pattern: 'Votre grille', instructions: 'Saisissez les lettres connues. Laissez les autres cases vides.',
        spelling: 'Orthographe dans la grille : {example}', clear: 'Effacer', keyboard: 'Clavier à l’écran',
        backspace: 'Retour arrière', blank: 'Case vide', done: 'Terminé', letter: 'Lettre {position} sur {total}',
        loading: 'Chargement du dictionnaire…', fallback: 'Utilisation d’un dictionnaire intégré réduit.', retry: 'Réessayer le dictionnaire complet',
        results: 'Correspondances', empty: 'Saisissez une lettre pour voir les résultats.', none: 'Aucun mot trouvé.',
        count: '{count} correspondances', one: '1 correspondance', more: '{limit} sur {count}. Ajoutez des lettres pour affiner la recherche.',
        invalid: 'Utilisez les lettres de cette grille : {example}.', noRoom: 'Il faut plus de cases. Orthographe dans la grille : {example}.',
        cleared: 'Les lettres non utilisées dans cette grille ont été effacées.'
    },
    de: {
        appTitle: 'Kreuzworträtsel-Löser', tagline: 'Finde das passende Wort.', skip: 'Zum Inhalt springen',
        language: 'Wörterbuchsprache', theme: 'Design', wordSize: 'Wortlänge',
        pattern: 'Dein Suchmuster', instructions: 'Gib die bekannten Buchstaben ein. Lass unbekannte Felder leer.',
        spelling: 'Schreibweise im Raster: {example}', clear: 'Löschen', keyboard: 'Bildschirmtastatur',
        backspace: 'Rücktaste', blank: 'Leer', done: 'Fertig', letter: 'Buchstabe {position} von {total}',
        loading: 'Wörterbuch wird geladen…', fallback: 'Ein kleines integriertes Wörterbuch wird verwendet.', retry: 'Vollständiges Wörterbuch erneut laden',
        results: 'Treffer', empty: 'Gib einen Buchstaben ein, um Treffer zu sehen.', none: 'Keine Treffer.',
        count: '{count} Treffer', one: '1 Treffer', more: '{limit} von {count} Treffern. Gib weitere Buchstaben ein.',
        invalid: 'Verwende Buchstaben für dieses Raster: {example}.', noRoom: 'Der Text braucht mehr Felder. Schreibweise im Raster: {example}.',
        cleared: 'Buchstaben, die dieses Raster nicht verwendet, wurden gelöscht.'
    }
};

const storageKey = 'crossword_language';

export function initialLanguage() {
    let saved;
    try {
        saved = localStorage.getItem(storageKey);
    } catch {
        // A disabled preference store must not prevent startup.
    }
    if (Object.hasOwn(gridProfiles, saved)) return saved;
    const detected = navigator.language?.split('-')[0].toLowerCase();
    return Object.hasOwn(gridProfiles, detected) ? detected : 'en';
}

export function saveLanguage(lang) {
    try {
        localStorage.setItem(storageKey, lang);
    } catch {
        // The current selection still works without storage.
    }
}

export function formatMessage(lang, key, values = {}) {
    return translations[lang][key].replace(/\{(\w+)\}/g, (_, name) => values[name]);
}
