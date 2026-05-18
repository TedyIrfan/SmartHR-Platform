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
        
        # -> Click the 'Admin' demo account button to sign in as an admin and open the admin user management page.
        # button "Admin
Kontrol penuh"
        elem = page.locator("xpath=/html/body/div[2]/div[2]/div/div[3]/div/div[2]/button[4]").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Click the 'Masuk ke dashboard' button to sign in as the admin and open the admin area.
        # button "Masuk ke dashboard"
        elem = page.locator("xpath=/html/body/div[2]/div[2]/div/div[3]/form/button").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Open the Settings (Pengaturan) page to find the user/account management section.
        # button "Pengaturan"
        elem = page.locator("xpath=/html/body/div[2]/aside/div/div/nav/button[7]").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Open the Pengaturan (Settings) page contents and locate the user/account management section (labelled 'Pengguna', 'Akun', or similar).
        # button "Pengaturan"
        elem = page.locator("xpath=/html/body/div[2]/aside/div/div/nav/button[7]").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Click the '+ Tambah Akun' button to open the new user creation form/modal, then observe the visible fields before filling them.
        # button "+ Tambah Akun"
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div[3]/button").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Fill the Email and Password fields for the new Admin account, submit the 'Buat Akun' form, then verify the new account appears in the user list with role 'Admin'.
        # email input placeholder="Email"
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div[4]/div/form/input").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.fill("admin_created_20260507_01@tirta.id")
        
        # -> Fill the Email and Password fields for the new Admin account, submit the 'Buat Akun' form, then verify the new account appears in the user list with role 'Admin'.
        # password input placeholder="Password"
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div[4]/div/form/input[2]").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.fill("Password123!")
        
        # -> Fill the Email and Password fields for the new Admin account, submit the 'Buat Akun' form, then verify the new account appears in the user list with role 'Admin'.
        # button "Buat Akun"
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div[4]/div/form/button").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Open the '+ Tambah Akun' form again so the visible form fields can be observed and then filled.
        # button "+ Tambah Akun"
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div[3]/button").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.click()
        
        # -> Fill the Email and Password fields (ensure values persist) and submit the 'Buat Akun' form to create the admin account, then verify the new account appears in the account list with role 'Admin'.
        # email input placeholder="Email"
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div[4]/div/form/input").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.fill("admin_created_20260507_03@tirta.id")
        
        # -> Fill the Email and Password fields (ensure values persist) and submit the 'Buat Akun' form to create the admin account, then verify the new account appears in the account list with role 'Admin'.
        # password input placeholder="Password"
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div[4]/div/form/input[2]").nth(0)
        await elem.wait_for(state="visible", timeout=10000)
        await elem.fill("Password123!")
        
        # -> Fill the Email and Password fields (ensure values persist) and submit the 'Buat Akun' form to create the admin account, then verify the new account appears in the account list with role 'Admin'.
        # button "Buat Akun"
        elem = page.locator("xpath=/html/body/div[2]/div/main/div/div[4]/div/form/button").nth(0)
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
    