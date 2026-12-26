import { expect, test } from '@playwright/test';

declare global {
  interface Window {
    __lastSpeechLanguage?: string;
    __emitLastSpeech?: (transcript: string) => void;
    __kitchenApplied?: number;
  }
}

const locales = [
  { code: 'en-IN', waiter: 'two Cappuccino', kitchen: 'mark cappuccino ready for order 101' },
  { code: 'ml-IN', waiter: 'രണ്ട് കാപ്പുച്ചിനോ', kitchen: 'കാപ്പുച്ചിനോ തയ്യാറായി ഓർഡർ 101' },
  { code: 'ta-IN', waiter: 'இரண்டு கப்புச்சினோ', kitchen: 'கப்புச்சினோ தயார் ஆர்டர் 101' },
  { code: 'te-IN', waiter: 'రెండు కాపుచినో', kitchen: 'కాపుచినో సిద్ధంగా ఉంది ఆర్డర్ 101' },
  { code: 'kn-IN', waiter: 'ಎರಡು ಕ್ಯಾಪುಚಿನೋ', kitchen: 'ಕ್ಯಾಪುಚಿನೋ ಸಿದ್ಧವಾಗಿದೆ ಆರ್ಡರ್ 101' },
  { code: 'hi-IN', waiter: 'दो कैपुचीनो', kitchen: 'कैपुचीनो तैयार है ऑर्डर 101' },
  { code: 'de-DE', waiter: 'zwei Milchkaffee', kitchen: 'Milchkaffee fertig Bestellung 101' },
  { code: 'fr-FR', waiter: 'deux café cappuccino', kitchen: 'café cappuccino prêt commande 101' },
  { code: 'es-ES', waiter: 'dos capuchino', kitchen: 'capuchino listo pedido 101' },
  { code: 'ar-SA', waiter: 'اثنان كابتشينو', kitchen: 'كابتشينو جاهز طلب 101' },
] as const;

test('Waiter and Kitchen components pass all ten selected locales to the browser speech API', async ({ page }) => {
  await page.goto('/e2e/voice-browser-harness.html');
  const languageSelectors = page.getByLabel('Speech language');
  await expect(languageSelectors).toHaveCount(2);

  let expectedKitchenMutations = 0;
  for (const locale of locales) {
    const waiterLanguage = languageSelectors.nth(0);
    await waiterLanguage.selectOption(locale.code);
    await page.getByRole('button', { name: 'Start speaking' }).nth(0).click();
    expect(await page.evaluate(() => window.__lastSpeechLanguage)).toBe(locale.code);
    await page.evaluate(transcript => window.__emitLastSpeech?.(transcript), locale.waiter);
    await expect(page.locator('.voice-order-review-line')).toContainText('Cappuccino');
    await page.getByRole('button', { name: 'Clear' }).nth(0).click();

    const kitchenLanguage = languageSelectors.nth(1);
    await kitchenLanguage.selectOption(locale.code);
    await page.getByRole('button', { name: 'Start speaking' }).nth(1).click();
    expect(await page.evaluate(() => window.__lastSpeechLanguage)).toBe(locale.code);
    await page.evaluate(transcript => window.__emitLastSpeech?.(transcript), locale.kitchen);
    await expect(page.getByRole('heading', { name: 'Confirm ticket update' })).toBeVisible();
    expect(await page.evaluate(() => window.__kitchenApplied)).toBe(expectedKitchenMutations);
    await page.getByRole('button', { name: /Confirm · Mark ready/ }).click();
    expectedKitchenMutations += 1;
    await expect.poll(() => page.evaluate(() => window.__kitchenApplied)).toBe(expectedKitchenMutations);
  }
});
