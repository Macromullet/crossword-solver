import { loadFallbackDictionary, loadFullDictionary } from './dictionary.js';
import { formatMessage, initialLanguage, saveLanguage } from './js/language.js';
import { gridProfiles, normalizeGridText } from './solver.mjs';

const byId = id => document.getElementById(id);
const languageButtons = byId('language-buttons');
const main = byId('main-container');
const themePicker = byId('theme-picker');
const size = byId('word-size-slider');
const wordInput = byId('word-input');
const resultStatus = byId('result-status');
const resultWords = byId('result-words');
const resultLimit = byId('result-limit');
const inputStatus = byId('input-status');
const dictionaryStatus = byId('dictionary-status');
const retry = byId('dictionary-retry');
const keyboardToggle = byId('keyboard-toggle');
const keyboard = byId('virtual-keyboard');
const displayLimit = 200;

let lang = initialLanguage();
let activeIndex = 0;
let cells = [];
let solver;
let dictionaryRequest;

const message = (key, values) => formatMessage(lang, key, values);
const number = value => value.toLocaleString(lang);
const themeClass = () => `${themePicker.value}-theme`;

function localize() {
    document.documentElement.lang = lang;
    document.title = message('appTitle');
    for (const element of document.querySelectorAll('[data-text]')) {
        element.textContent = message(element.dataset.text);
    }
    languageButtons.setAttribute('aria-label', message('language'));
    keyboard.setAttribute('aria-label', message('keyboard'));
    byId('grid-spelling').textContent = message('spelling', gridProfiles[lang]);
    for (const button of languageButtons.querySelectorAll('[data-language]')) {
        button.setAttribute('aria-pressed', String(button.dataset.language === lang));
    }
    labelCells();
    if (!keyboard.hidden) renderKeyboard();
}

function labelCells() {
    cells.forEach((cell, index) => {
        cell.setAttribute('aria-label', message('letter', { position: index + 1, total: cells.length }));
    });
}

function rotate(element) {
    element.style.setProperty('--random-rotate', `${Math.random() * 6 - 3}deg`);
}

function setActive(index, focus = false) {
    cells[activeIndex]?.classList.remove('current-cell');
    activeIndex = Math.max(0, Math.min(cells.length - 1, index));
    const cell = cells[activeIndex];
    cell.classList.add('current-cell');
    if (focus) {
        cell.focus();
        cell.select();
    }
}

function buildCells({ focus = false } = {}) {
    const count = Number(size.value);
    byId('size-display').textContent = count;
    wordInput.replaceChildren();
    cells = Array.from({ length: count }, (_, index) => {
        const wrapper = document.createElement('span');
        wrapper.className = 'letter-tile';
        const position = document.createElement('span');
        position.className = 'cell-position';
        position.setAttribute('aria-hidden', 'true');
        position.textContent = index + 1;
        const cell = document.createElement('input');
        cell.type = 'text';
        cell.className = 'letter-box';
        cell.dataset.index = index;
        cell.autocomplete = 'off';
        cell.spellcheck = false;
        cell.autocapitalize = 'characters';
        cell.inputMode = keyboard.hidden ? 'text' : 'none';
        if (themePicker.value === 'silly') rotate(cell);
        wrapper.append(position, cell);
        wordInput.append(wrapper);
        return cell;
    });
    labelCells();
    setActive(0, focus);
    inputStatus.textContent = '';
    renderResults();
}

function editCells(index, value, { focus = false } = {}) {
    const spelling = value === '' ? '' : normalizeGridText(value, lang, true);
    if (spelling === null || spelling.length > cells.length - index) {
        cells[index].value = cells[index].dataset.letter ?? '';
        inputStatus.textContent = message(spelling === null ? 'invalid' : 'noRoom', gridProfiles[lang]);
        return;
    }
    inputStatus.textContent = '';
    if (!spelling) updateCell(cells[index], '');
    else {
        for (let i = 0; i < spelling.length; i++) {
            updateCell(cells[index + i], spelling[i] === '.' ? '' : spelling[i].toUpperCase());
        }
    }
    setActive(index + spelling.length, focus);
    renderResults();
}

function updateCell(cell, letter) {
    cell.value = letter;
    cell.dataset.letter = letter;
}

function moveBack(index, { focus = false } = {}) {
    if (cells[index].dataset.letter) editCells(index, '', { focus });
    else setActive(index - 1, focus);
}

function renderResults(refocusWord) {
    resultWords.replaceChildren();
    resultLimit.textContent = '';
    if (!solver) {
        resultStatus.textContent = '';
        return;
    }
    const pattern = cells.map(cell => cell.dataset.letter || '.').join('');
    if (!/[^.]/.test(pattern)) {
        resultStatus.textContent = message('empty');
        return;
    }
    const matches = solver.query(pattern);
    const summary = message(matches.length === 0 ? 'none' : matches.length === 1 ? 'one' : 'count',
        { count: number(matches.length) });
    if (resultStatus.textContent !== summary) resultStatus.textContent = summary;

    const buttons = document.createDocumentFragment();
    let refocus;
    for (const word of matches.slice(0, displayLimit)) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'result-word';
        button.dataset.word = word;
        button.textContent = word;
        if (themePicker.value === 'silly') rotate(button);
        buttons.append(button);
        if (word === refocusWord) refocus = button;
    }
    resultWords.append(buttons);
    refocus?.focus({ preventScroll: true });

    if (matches.length > displayLimit) {
        resultLimit.textContent = message('more', { limit: number(displayLimit), count: number(matches.length) });
    }
}

async function selectLanguage(next, { retrying = false } = {}) {
    if (dictionaryRequest && next === lang && !retrying) return;
    dictionaryRequest?.abort();
    const request = new AbortController();
    dictionaryRequest = request;
    const retryHadFocus = retry === document.activeElement;
    lang = next;
    solver = undefined;
    localize();
    let cleared = false;
    for (const cell of cells) {
        if (cell.dataset.letter && !normalizeGridText(cell.dataset.letter, lang)) {
            updateCell(cell, '');
            cleared = true;
        }
    }
    if (!retrying) inputStatus.textContent = cleared ? message('cleared') : '';
    renderResults();
    dictionaryStatus.textContent = message('loading');
    if (retryHadFocus) retry.setAttribute('aria-disabled', 'true');
    else retry.hidden = true;

    try {
        const loaded = await loadFullDictionary(lang, request.signal);
        if (dictionaryRequest !== request) return;
        solver = loaded;
        dictionaryStatus.textContent = '';
        if (document.activeElement === retry) setActive(activeIndex, true);
        retry.hidden = true;
    } catch (error) {
        if (dictionaryRequest !== request) return;
        solver = loadFallbackDictionary(lang);
        dictionaryStatus.textContent = message('fallback');
        retry.hidden = false;
        console.info('Using the built-in dictionary:', error.message);
    }
    retry.removeAttribute('aria-disabled');
    renderResults();
}

function renderKeyboard() {
    keyboard.replaceChildren();
    const rows = gridProfiles[lang].keys.map(row => Array.from(row, value => [value, value.toUpperCase()]));
    const utilityKeys = [['backspace', message('backspace')], ['blank', message('blank')], ['done', message('done')]];
    for (const keys of [...rows, utilityKeys]) {
        const row = document.createElement('div');
        row.className = 'keyboard-row';
        if (keys !== utilityKeys) {
            row.classList.add('keyboard-letters');
            row.style.setProperty('--key-count', keys.length);
        }
        for (const [value, label] of keys) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'keyboard-key';
            button.dataset.key = value;
            button.textContent = label;
            row.append(button);
        }
        keyboard.append(row);
    }
}

function toggleKeyboard(open) {
    keyboard.hidden = !open;
    keyboardToggle.setAttribute('aria-expanded', String(open));
    if (open) renderKeyboard();
    for (const cell of cells) cell.inputMode = open ? 'none' : 'text';
}

wordInput.addEventListener('focusin', event => {
    if (event.target.matches('.letter-box')) setActive(Number(event.target.dataset.index));
});
wordInput.addEventListener('click', event => {
    if (event.target.matches('.letter-box')) event.target.select();
});
wordInput.addEventListener('input', event => {
    if (!event.isComposing && event.target.matches('.letter-box') &&
        !(event.inputType?.includes('Composition') && event.target.value === event.target.dataset.letter)) {
        editCells(Number(event.target.dataset.index), event.target.value, { focus: Boolean(event.target.value) });
    }
});
wordInput.addEventListener('compositionend', event => {
    if (event.target.matches('.letter-box')) {
        editCells(Number(event.target.dataset.index), event.target.value, { focus: true });
    }
});
wordInput.addEventListener('paste', event => {
    if (!event.target.matches('.letter-box')) return;
    event.preventDefault();
    editCells(Number(event.target.dataset.index), event.clipboardData.getData('text/plain'), { focus: true });
});
wordInput.addEventListener('keydown', event => {
    if (event.isComposing || !event.target.matches('.letter-box')) return;
    const index = Number(event.target.dataset.index);
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        setActive(index + (event.key === 'ArrowLeft' ? -1 : 1), true);
    } else if (event.key === 'Backspace') {
        event.preventDefault();
        moveBack(index, { focus: true });
    } else if (event.key === ' ' || event.key === '.') {
        event.preventDefault();
        editCells(index, '.', { focus: true });
    }
});

languageButtons.addEventListener('click', event => {
    const selected = event.target.closest('[data-language]')?.dataset.language;
    if (!selected) return;
    saveLanguage(selected);
    void selectLanguage(selected);
});
retry.addEventListener('click', () => {
    if (!retry.hasAttribute('aria-disabled')) void selectLanguage(lang, { retrying: true });
});
resultWords.addEventListener('click', event => {
    const word = event.target.closest('[data-word]')?.dataset.word;
    if (!word) return;
    cells.forEach((cell, i) => updateCell(cell, word[i].toUpperCase()));
    renderResults(word);
});
keyboardToggle.addEventListener('click', () => toggleKeyboard(keyboard.hidden));
keyboard.addEventListener('click', event => {
    const key = event.target.closest('[data-key]')?.dataset.key;
    if (key === 'done') {
        toggleKeyboard(false);
        keyboardToggle.focus();
    } else if (key === 'backspace') moveBack(activeIndex);
    else if (key) editCells(activeIndex, key === 'blank' ? '.' : key);
});
keyboard.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
        toggleKeyboard(false);
        keyboardToggle.focus();
    }
});
byId('reset-btn').addEventListener('click', () => buildCells({ focus: true }));
size.addEventListener('input', () => buildCells());
themePicker.addEventListener('change', () => {
    main.className = `container ${themeClass()}`;
    if (themePicker.value === 'silly') {
        for (const element of [...cells, ...resultWords.children]) rotate(element);
    }
});

buildCells();
void selectLanguage(lang);

if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register(new URL('./service-worker.js', import.meta.url)).catch(error => {
        console.info('Offline installation is unavailable:', error.message);
    });
}
