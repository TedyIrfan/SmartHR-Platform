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
        
        # -> Click the 'Pegawai' demo account button to sign in as an employee (element index 19).
        # button "Pegawai
Absensi & gaji"
        elem = page.locator("xpath=/html/body/div[2]/div[2]/div/div[3]/div/div[2]/button").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Click the 'Masuk ke dashboard' (submit) button to sign in as the Pegawai demo account and load the employee dashboard (/pegawai/gaji).
        # button "Masuk ke dashboard"
        elem = page.locator("xpath=/html/body/div[2]/div[2]/div/div[3]/form/button").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Click the 'Slip Gaji' link to open the payslip page and then verify salary summary and expand a payslip for detailed breakdown.
        # link "Slip Gaji
Lihat rincian & download PDF"
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div[3]/div/a[2]").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Click the 'Mei 2026' payslip entry to expand it and verify the detailed salary breakdown is displayed.
        # button "Mei 2026
Slip gaji periode 
2026-05
Rp 9..."
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div[4]/div[2]/button").nth(0)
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
    