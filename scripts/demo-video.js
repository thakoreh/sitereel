const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: './public', size: { width: 1280, height: 720 } }
  });
  const page = await context.newPage();

  // Navigate to create page
  await page.goto('https://thakoreh.github.io/sitereel/create', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  // Type URL slowly for effect
  const urlInput = page.locator('input[type="text"], input[type="url"]').first();
  await urlInput.click();
  await page.waitForTimeout(500);
  await urlInput.type('thakoreh.github.io/sitereel', { delay: 80 });
  await page.waitForTimeout(800);

  // Select cinematic zoom template
  const cinematicBtn = page.getByText(/cinematic/i).first();
  if (await cinematicBtn.isVisible()) {
    await cinematicBtn.click();
    await page.waitForTimeout(500);
  }

  // Click generate
  const generateBtn = page.getByRole('button', { name: /generate/i }).first();
  if (await generateBtn.isVisible()) {
    await generateBtn.click();
    // Wait for generation to complete (or fail gracefully)
    await page.waitForTimeout(15000);
  }

  // Take a moment to show the result
  await page.waitForTimeout(2000);

  await context.close();
  await browser.close();

  console.log('Demo video recorded');
})();
