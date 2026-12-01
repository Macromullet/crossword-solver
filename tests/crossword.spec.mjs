import { expect, test } from '@playwright/test';

const language = (page, code) => page.locator(`[data-language="${code}"]`);
const status = page => page.locator('#result-status');
const dictionary = page => page.locator('#dictionary-status');
const cells = page => page.locator('.letter-box');

async function fixtureDictionaries(page, words) {
    await page.route(/\/dictionaries\/(en|es|fr|de)\.txt$/, route => {
        const lang = route.request().url().slice(-6, -4);
        return route.fulfill({ contentType: 'text/plain; charset=utf-8', body: words[lang] ?? 'apple' });
    });
}

async function paste(cell, text) {
    await cell.evaluate((input, value) => {
        const event = new Event('paste', { bubbles: true, cancelable: true });
        Object.defineProperty(event, 'clipboardData', { value: { getData: () => value } });
        input.dispatchEvent(event);
    }, text);
}

test.describe('interface', () => {
    test.use({ serviceWorkers: 'block' });

    test('wraps long patterns without shrinking touch cells and keeps all themes usable', async ({ page }) => {
        await fixtureDictionaries(page, { en: 'apple\nangle' });
        await page.goto('/');
        await expect(status(page)).toContainText('Enter a letter');
        await page.locator('#word-size-slider').fill('15');
        const positions = page.locator('.cell-position');
        await expect(positions).toHaveText(Array.from({ length: 15 }, (_, i) => String(i + 1)));
        for (const [width, height] of [[320, 640], [390, 844], [700, 390], [768, 1024], [1440, 900]]) {
            await page.setViewportSize({ width, height });
            for (const theme of ['newspaper', 'modern', 'google', 'apple', 'microsoft', 'silly']) {
                await page.locator('#theme-picker').selectOption(theme);
                await expect(page.locator('main')).toHaveClass(`container ${theme}-theme`);
                const metrics = await page.evaluate(() => {
                    const box = document.querySelector('.letter-box');
                    const tiles = document.querySelectorAll('.letter-tile');
                    const input = document.querySelector('.input-section').getBoundingClientRect();
                    const results = document.querySelector('.results').getBoundingClientRect();
                    return {
                        noOverflow: document.documentElement.scrollWidth <= window.innerWidth,
                        targetWidth: box.offsetWidth,
                        targetHeight: box.offsetHeight,
                        wraps: tiles[0].offsetTop !== tiles[14].offsetTop,
                        split: results.left > input.left
                    };
                });
                expect(metrics.noOverflow, `${width} px: ${theme}`).toBe(true);
                expect(metrics.targetWidth).toBeGreaterThanOrEqual(44);
                expect(metrics.targetHeight).toBeGreaterThanOrEqual(44);
                if (width === 320) expect(metrics.wraps).toBe(true);
                expect(metrics.split).toBe(width >= 832);
            }
        }
        await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
        await page.locator('#theme-picker').selectOption('newspaper');
        await page.reload();
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
        await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
    });

    test('supports typing, paste, virtual keys and keyboard result activation', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await fixtureDictionaries(page, { en: 'able\naxle\nbake' });
        await page.goto('/');
        const first = page.getByRole('textbox', { name: 'Letter 1 of 4' });
        const second = page.getByRole('textbox', { name: 'Letter 2 of 4' });
        await expect(status(page)).toContainText('Enter a letter');
        await first.press('a');
        await expect(second).toBeFocused();
        await expect(status(page)).toHaveText('2 matches');
        await second.press('Tab');
        await expect(cells(page).nth(2)).toBeFocused();
        await cells(page).last().press('Tab');
        await expect(page.getByRole('button', { name: 'Clear', exact: true })).toBeFocused();
        await page.keyboard.press('Tab');
        const toggle = page.getByRole('button', { name: 'On-screen keyboard' });
        await expect(toggle).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(page.getByRole('button', { name: 'able' })).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(status(page)).toHaveText('1 match');
        await expect(page.getByRole('button', { name: 'able' })).toBeFocused();
        await expect(cells(page).last()).toHaveValue('E');
        await page.getByRole('button', { name: 'Clear', exact: true }).click();
        await paste(first, 'a.le');
        await expect(status(page)).toHaveText('2 matches');
        await expect(second).toHaveValue('');
        await second.focus();
        await toggle.click();
        await page.getByRole('group', { name: 'On-screen keyboard' }).getByRole('button', { name: 'X', exact: true }).click();
        await expect(second).toHaveValue('X');
        await expect(status(page)).toHaveText('1 match');
        await page.getByRole('button', { name: 'Done' }).click();
        await expect(toggle).toBeFocused();
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    });

    test('theme styling stays on individual tiles and keeps the active border even', async ({ page }) => {
        await fixtureDictionaries(page, { en: 'apple' });
        await page.goto('/');
        await page.locator('#word-size-slider').fill('7');
        const grid = page.locator('#word-input');
        const active = page.locator('.current-cell');
        for (const theme of ['apple', 'google', 'microsoft', 'modern', 'silly', 'newspaper']) {
            await page.locator('#theme-picker').selectOption(theme);
            await expect(grid, theme).toHaveCSS('box-shadow', 'none');
            await expect(active, theme).toHaveCSS('border-width', '2px');
            await expect(active, theme).toHaveCSS('border-style', 'solid');
            const colors = await active.evaluate(cell => {
                const style = getComputedStyle(cell);
                return [style.borderTopColor, style.borderRightColor, style.borderBottomColor, style.borderLeftColor];
            });
            expect(new Set(colors).size, theme).toBe(1);
        }
    });

    test('restores a saved language and applies grid length rules atomically', async ({ page }) => {
        await page.addInitScript(() => localStorage.setItem('crossword_language', 'de'));
        await fixtureDictionaries(page, { de: 'schön\nstraße', es: 'año\nano', fr: 'été\ncœur', en: 'any' });
        await page.goto('/');
        await expect(language(page, 'de')).toHaveAttribute('aria-pressed', 'true');
        await expect(page.locator('html')).toHaveAttribute('lang', 'de');
        await page.locator('#word-size-slider').fill('6');
        await paste(cells(page).first(), 'schön');
        await expect(status(page)).toHaveText('1 Treffer');
        await expect(page.getByRole('button', { name: 'schoen' })).toBeVisible();
        const last = cells(page).last();
        await paste(last, 'ü');
        await expect(last).toHaveValue('N');
        await expect(page.locator('#input-status')).toContainText('mehr Felder');
        await language(page, 'es').click();
        await page.locator('#word-size-slider').fill('3');
        await paste(cells(page).first(), 'an\u0303o');
        await expect(page.getByRole('button', { name: 'año', exact: true })).toBeVisible();
        await expect(page.getByRole('button', { name: 'ano', exact: true })).toHaveCount(0);
        await language(page, 'fr').click();
        await expect(cells(page).nth(1)).toHaveValue('');
        await expect(page.locator('#input-status')).toContainText('effacées');
        await paste(cells(page).first(), 'été');
        await expect(page.getByRole('button', { name: 'ete' })).toBeVisible();
    });

    test('an older dictionary request cannot replace the latest selection', async ({ page }) => {
        await page.addInitScript(() => {
            const fetchDictionary = window.fetch;
            window.fetch = (url, options) => {
                if (String(url).endsWith('/fr.txt')) {
                    return new Promise(resolve => {
                        window.finishFrench = () => resolve(new Response('chat'));
                    });
                }
                return fetchDictionary(url, options);
            };
        });
        await fixtureDictionaries(page, { es: 'casa' });
        await page.goto('/');
        await language(page, 'fr').click();
        await expect.poll(() => page.evaluate(() => typeof window.finishFrench)).toBe('function');
        await language(page, 'es').click();
        await paste(cells(page).first(), 'casa');
        await expect(page.getByRole('button', { name: 'casa' })).toBeVisible();
        await page.evaluate(() => window.finishFrench());
        await expect(page.locator('html')).toHaveAttribute('lang', 'es');
        await expect(page.getByRole('button', { name: 'casa' })).toBeVisible();
    });

    test('keeps the active cell visible while the touch keyboard is open', async ({ browser, browserName }) => {
        test.skip(browserName !== 'chromium', 'Touch layout is covered with Chromium mobile emulation.');
        const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 640 } });
        try {
            const page = await context.newPage();
            await fixtureDictionaries(page, { en: 'able' });
            await page.goto('http://127.0.0.1:8765/');
            await expect(status(page)).toContainText('Enter a letter');
            await page.locator('#word-size-slider').fill('15');
            await cells(page).nth(11).tap();
            await page.getByRole('button', { name: 'On-screen keyboard' }).tap();
            const virtualKeyboard = page.getByRole('group', { name: 'On-screen keyboard' });
            await virtualKeyboard.getByRole('button', { name: 'A', exact: true }).tap();
            await expect(cells(page).nth(11)).toHaveValue('A');
            const active = await page.locator('.current-cell').boundingBox();
            const keyboardBox = await virtualKeyboard.boundingBox();
            expect(active.y + active.height).toBeLessThan(keyboardBox.y);
            await page.addStyleTag({ content: 'html { font-size: 32px }' });
            expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
        } finally {
            await context.close();
        }
    });
});

for (const mount of ['/', '/crossword-solver/']) {
    test(`installs at ${mount} and uses first-use cache, fallback and online recovery`, async ({ page, context, browserName }) => {
        test.skip(browserName !== 'chromium', 'Install and service-worker lifecycle are covered in Chromium.');
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.goto(mount + '?clawpilotTheme=dark');
        await expect(status(page)).toContainText('Enter a letter');
        await expect.poll(() => page.evaluate(async () => {
            const registration = await navigator.serviceWorker.getRegistration();
            return registration?.active?.state;
        })).toBe('activated');
        const manifest = await page.evaluate(async () => {
            const value = await fetch('manifest.json').then(response => response.json());
            return Promise.all(value.icons.map(async icon => {
                const blob = await fetch(icon.src).then(response => response.blob());
                const image = await createImageBitmap(blob);
                return `${image.width}x${image.height}`;
            }));
        });
        expect(manifest).toEqual(['192x192', '512x512']);
        await context.setOffline(true);
        await page.reload();
        await expect(status(page)).toContainText('Enter a letter');
        await page.locator('#word-size-slider').fill('5');
        await paste(cells(page).first(), 'zebra');
        await expect(page.getByRole('button', { name: 'zebra' })).toBeVisible();
        await language(page, 'fr').click();
        await expect(dictionary(page)).toContainText('réduit');
        await page.locator('#word-size-slider').fill('4');
        await paste(cells(page).first(), 'chat');
        await expect(page.getByRole('button', { name: 'chat' })).toBeVisible();
        await context.setOffline(false);
        await page.locator('#dictionary-retry').click();
        await expect(dictionary(page)).toBeEmpty();
        await expect(page.locator('#dictionary-retry')).toBeHidden();
        await expect(page.getByRole('button', { name: 'chat' })).toBeVisible();
        expect(errors).toEqual([]);
    });
}
