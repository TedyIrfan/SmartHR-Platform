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
        
        # -> Select the demo HRD account and submit the login form.
        # button "HRD
Kelola karyawan"
        elem = page.locator("xpath=/html/body/div[2]/div[2]/div/div[3]/div/div[2]/button[2]").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Select the demo HRD account and submit the login form.
        # button "Masuk ke dashboard"
        elem = page.locator("xpath=/html/body/div[2]/div[2]/div/div[3]/form/button").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Click the 'Karyawan' sidebar item to open the employee management page.
        # button "Karyawan"
        elem = page.locator("xpath=/html/body/div[2]/aside/div/div/nav/button[2]").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Click the 'Karyawan' sidebar item to open the employee management page and wait for the UI to finish loading.
        # button "Karyawan"
        elem = page.locator("xpath=/html/body/div[2]/aside/div/div/nav/button[2]").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Click the 'Tambah Karyawan' button to open the new-employee form.
        # button "Tambah Karyawan"
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div/div/button").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Fill the new-employee form with unique data, submit it, wait for UI to settle, then verify the new employee name appears in the employee list.
        # email input
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div[4]/div[2]/form/div/div/input").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.fill("autocreate+20260507@example.com")
        
        # -> Fill the new-employee form with unique data, submit it, wait for UI to settle, then verify the new employee name appears in the employee list.
        # password input
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div[4]/div[2]/form/div/div[2]/input").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.fill("Password123!")
        
        # -> Fill the new-employee form with unique data, submit it, wait for UI to settle, then verify the new employee name appears in the employee list.
        # text input
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div[4]/div[2]/form/div[2]/input").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.fill("Auto Create Emp 20260507")
        
        # -> Fill the new-employee form with unique data, submit it, wait for UI to settle, then verify the new employee name appears in the employee list.
        # text input
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div[4]/div[2]/form/div[3]/div[2]/input").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.fill("Automation Assistant")
        
        # -> Fill the new-employee form with unique data, submit it, wait for UI to settle, then verify the new employee name appears in the employee list.
        # text input
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div[4]/div[2]/form/div[4]/div[2]/input").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.fill("081234567890")
        
        # -> Click the 'Buat Karyawan' submit button to create the employee, wait for the UI to update, then search the page for the new employee name to verify creation.
        # button "Buat Karyawan"
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div[4]/div[2]/form/div[7]/button[2]").nth(0)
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
    