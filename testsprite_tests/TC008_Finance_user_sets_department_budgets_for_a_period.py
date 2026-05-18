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
        
        # -> Click the 'Keuangan' (Finance) demo button to sign in as a finance user (element index 23).
        # button "Keuangan
Penggajian & laporan"
        elem = page.locator("xpath=/html/body/div[2]/div[2]/div/div[3]/div/div[2]/button[3]").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Submit the login form to sign in as the Finance user.
        # button "Masuk ke dashboard"
        elem = page.locator("xpath=/html/body/div[2]/div[2]/div/div[3]/form/button").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Open the Anggaran (Budget) page by clicking the 'Anggaran' button in the left navigation.
        # button "Anggaran"
        elem = page.locator("xpath=/html/body/div[2]/aside/div/div/nav/button[8]").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Open the Anggaran (Budget) page and wait for it to load so period selection, department budget entries, notes, and save can be performed.
        # button "Anggaran"
        elem = page.locator("xpath=/html/body/div[2]/aside/div/div/nav/button[8]").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Click the 'Set Budget' button to open the budget entry form/modal so department budgets and notes can be entered.
        # button "Set Budget"
        elem = page.locator("xpath=/html/body/div[2]/div/main/div[2]/div/button").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Select department 'Human Resources' from the Departemen dropdown to set its budget and note, then save and verify the updated budget appears on the page.
        # number input placeholder="50000000"
        elem = page.locator("xpath=/html/body/div[2]/div/main/div[2]/div[2]/form/div[2]/input").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.fill("6000000")
        
        # -> Select department 'Human Resources' from the Departemen dropdown to set its budget and note, then save and verify the updated budget appears on the page.
        # text input placeholder="Opsional"
        elem = page.locator("xpath=/html/body/div[2]/div/main/div[2]/div[2]/form/div[3]/input").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.fill("Increase training allocation")
        
        # -> Select department 'Human Resources' from the Departemen dropdown to set its budget and note, then save and verify the updated budget appears on the page.
        # button "Simpan"
        elem = page.locator("xpath=/html/body/div[2]/div/main/div[2]/div[2]/form/button").nth(0)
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
    