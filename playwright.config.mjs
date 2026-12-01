import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
    testDir: './tests',
    testMatch: '**/*.spec.mjs',
    use: { baseURL: 'http://127.0.0.1:8765' },
    webServer: {
        command: 'node tests/serve.mjs',
        url: 'http://127.0.0.1:8765/',
        reuseExistingServer: !process.env.CI
    },
    projects: [
        { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
        { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
        { name: 'webkit', use: { ...devices['Desktop Safari'] } }
    ]
});
