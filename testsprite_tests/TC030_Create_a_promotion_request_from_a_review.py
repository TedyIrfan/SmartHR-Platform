import asyncio
import re
from playwright import async_api
from playwright.async_api import expect

async def run_test():
    pw = None
    browser = None
    context = None

    try:
        pw = await async_api.async_playwright().start()
        browser = await pw.chromium.launch(
            headless=True,
            args=[
                "--window-size=1280,720",
                "--disable-dev-shm-usage",
                "--ipc=host",
                "--single-process"
            ],
        )
        context = await browser.new_context()
        context.set_default_timeout(15000)
        page = await context.new_page()
        # -> navigate
        await page.goto("http://localhost:3000")
        try:
            await page.wait_for_load_state("domcontentloaded", timeout=5000)
        except Exception:
            pass
        
        # -> Click the 'HRD' demo account button to load HRD demo credentials (element index 20).
        # button "HRD
Kelola karyawan"
        elem = page.locator("xpath=/html/body/div[2]/div[2]/div/div[3]/div/div[2]/button[2]").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Submit the login form by clicking the 'Masuk ke dashboard' button.
        # button "Masuk ke dashboard"
        elem = page.locator("xpath=/html/body/div[2]/div[2]/div/div[3]/form/button").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Open the 'Penilaian' (Performance review) section to find promotion/recommendation items.
        # button "Penilaian"
        elem = page.locator("xpath=/html/body/div[2]/aside/div/div/nav/button[7]").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Click the 'Penilaian' (Performance review) menu item to open the performance review page.
        # button "Penilaian"
        elem = page.locator("xpath=/html/body/div[2]/aside/div/div/nav/button[7]").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Click the 'Ajukan Promosi' button to open the promotion request form (element index 542).
        # button "Ajukan Promosi"
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div[3]/div[2]/div/div/div[2]/div[2]/button").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Click the 'Ajukan Promosi' button to open the promotion request form and wait for the form fields to appear.
        # button "Ajukan Promosi"
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div[3]/div[2]/div/div/div[2]/div[2]/button").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Fill the 'Usulan Gaji Baru' field with a proposed salary (e.g., 5000000), then click 'Ajukan ke Finance' to submit the promotion request and verify it appears in the promotion/promotion request list.
        # number input placeholder="Contoh: 5000000"
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div[4]/div[2]/div[2]/div[2]/div/input").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.fill("5000000")
        
        # -> Fill the 'Usulan Gaji Baru' field with a proposed salary (e.g., 5000000), then click 'Ajukan ke Finance' to submit the promotion request and verify it appears in the promotion/promotion request list.
        # button "Ajukan ke Finance"
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div[4]/div[2]/div[2]/div[4]/button[2]").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Open the Pengajuan Promosi list (click element index 476) and verify the newly created promotion request appears by searching the page for 'Andi Pratama'.
        # button "Pengajuan Promosi (
1
)"
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div[3]/div/div/button").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        await asyncio.sleep(5)
    finally:
        if context:
            await context.close()
        if browser:
            await browser.close()
        if pw:
            await pw.stop()

asyncio.run(run_test())
    