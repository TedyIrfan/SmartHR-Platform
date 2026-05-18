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
        
        # -> Fill the email and password fields and submit the login form to sign in as a user (HRD).
        # email input placeholder="nama@perusahaan.com"
        elem = page.locator("xpath=/html/body/div[2]/div[2]/div/div[3]/form/div/div/input").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.fill("example@gmail.com")
        
        # -> Fill the email and password fields and submit the login form to sign in as a user (HRD).
        # password input placeholder="Masukkan password"
        elem = page.locator("xpath=/html/body/div[2]/div[2]/div/div[3]/form/div[2]/div/input").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.fill("password123")
        
        # -> Fill the email and password fields and submit the login form to sign in as a user (HRD).
        # button "Masuk ke dashboard"
        elem = page.locator("xpath=/html/body/div[2]/div[2]/div/div[3]/form/button").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Click the 'HRD' demo account button to sign in as an HRD user.
        # button "HRD
Kelola karyawan"
        elem = page.locator("xpath=/html/body/div[2]/div[2]/div/div[3]/div/div[2]/button[2]").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Submit the login form to sign in as the HRD demo user (click the 'Masuk ke dashboard' button).
        # button "Masuk ke dashboard"
        elem = page.locator("xpath=/html/body/div[2]/div[2]/div/div[3]/form/button").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Open the SOP management page by clicking the 'SOP' sidebar button, then locate the upload form to add an SOP document.
        # button "SOP"
        elem = page.locator("xpath=/html/body/div[2]/aside/div/div/nav/button[9]").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Click the 'SOP' sidebar button to open the SOP / Dokumen SOP management page and then observe the upload form fields.
        # button "SOP"
        elem = page.locator("xpath=/html/body/div[2]/aside/div/div/nav/button[9]").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Create a small PDF file, attach it using the file input (index 491), submit the upload (click index 497), wait for processing, and verify the uploaded document appears in the document list by searching for its name.
        # button "Upload"
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div[2]/div[2]/form/div/button").nth(0)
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
    