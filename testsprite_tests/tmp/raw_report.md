
# TestSprite AI Testing Report(MCP)

---

## 1️⃣ Document Metadata
- **Project Name:** Hosroeium
- **Date:** 2026-05-07
- **Prepared by:** TestSprite AI Team

---

## 2️⃣ Requirement Validation Summary

#### Test TC001 Log in as employee and reach the employee dashboard
- **Test Code:** [TC001_Log_in_as_employee_and_reach_the_employee_dashboard.py](./TC001_Log_in_as_employee_and_reach_the_employee_dashboard.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/087dcfed-4b89-40d4-a85b-77a91ac5b802
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC002 Log in as HRD and reach the HRD dashboard
- **Test Code:** [TC002_Log_in_as_HRD_and_reach_the_HRD_dashboard.py](./TC002_Log_in_as_HRD_and_reach_the_HRD_dashboard.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/aab4d09a-2522-4c90-8760-834c2b2430e5
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC003 Log in as finance and reach the finance dashboard
- **Test Code:** [TC003_Log_in_as_finance_and_reach_the_finance_dashboard.py](./TC003_Log_in_as_finance_and_reach_the_finance_dashboard.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/eb7cce9f-2612-49f2-99d9-a314c59c6aca
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC004 Log in as admin and reach the admin dashboard
- **Test Code:** [TC004_Log_in_as_admin_and_reach_the_admin_dashboard.py](./TC004_Log_in_as_admin_and_reach_the_admin_dashboard.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/9a69da54-214c-481a-8703-bc36b0d4cc0e
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC005 Clock in from the employee attendance page
- **Test Code:** [TC005_Clock_in_from_the_employee_attendance_page.py](./TC005_Clock_in_from_the_employee_attendance_page.py)
- **Test Error:** TEST BLOCKED

The test could not be run — the Dian account credentials supplied were rejected and there is no way via the UI to sign in as or create the specific Dian account needed for this verification.

Observations:
- The login page shows the error banner 'Email atau password salah' after submitting dian@tirta.id / dian123.
- The login form remains on the screen and no authenticated session for Dian was established.
- Demo 'Pegawai' sign-in yields a different demo user (previously observed as 'andi'), which does not satisfy the requirement to test Dian's attendance.

- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/25572458-c0c0-46ed-ac55-6b86f55a949a
- **Status:** BLOCKED
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC006 Run bulk payroll for a selected period
- **Test Code:** [TC006_Run_bulk_payroll_for_a_selected_period.py](./TC006_Run_bulk_payroll_for_a_selected_period.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/532a314c-e6aa-4439-b703-4cc51a2dbc1b
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC007 View payroll summary and open a payslip
- **Test Code:** [TC007_View_payroll_summary_and_open_a_payslip.py](./TC007_View_payroll_summary_and_open_a_payslip.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/8401147e-19b2-4997-affb-9253339e8c66
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC008 Finance user sets department budgets for a period
- **Test Code:** [TC008_Finance_user_sets_department_budgets_for_a_period.py](./TC008_Finance_user_sets_department_budgets_for_a_period.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/8d6e9a06-4782-442e-ae28-4b9d4679f90f
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC009 Submit a leave request from the employee request page
- **Test Code:** [TC009_Submit_a_leave_request_from_the_employee_request_page.py](./TC009_Submit_a_leave_request_from_the_employee_request_page.py)
- **Test Error:** TEST FAILURE

The new-request form could not be opened — clicking the Ajukan / + control did not reveal the form fields so a leave request could not be created.

Observations:
- The Pengajuan page is visible and shows existing submissions, but the new-request form fields (leave type selector, start and end date inputs, reason textarea, and submit button) are not present in the interactive elements.
- The Ajukan / + control was clicked multiple times (several element indexes tried) but no modal or form content appeared.
- No UI errors or form elements were rendered that would allow creating a new leave request.
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/c5a15314-40ec-4f47-b473-fe4ed76ea485
- **Status:** ❌ Failed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC010 Update a salary approval decision
- **Test Code:** [TC010_Update_a_salary_approval_decision.py](./TC010_Update_a_salary_approval_decision.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/e4d72a4f-e183-46b2-90e1-5d44fd8e0c05
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC011 Ask the employee chatbot a question and see sources
- **Test Code:** [TC011_Ask_the_employee_chatbot_a_question_and_see_sources.py](./TC011_Ask_the_employee_chatbot_a_question_and_see_sources.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/3c69ab44-b9e6-4ddc-8b89-d62868d73415
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC012 Generate a payslip from a payroll record
- **Test Code:** [TC012_Generate_a_payslip_from_a_payroll_record.py](./TC012_Generate_a_payslip_from_a_payroll_record.py)
- **Test Error:** TEST FAILURE

The payslip viewing/generation could not be verified — clicking the payroll 'Slip' actions did not display or download a payslip.

Observations:
- The payroll list page loaded and each employee row shows a 'Slip' button (e.g., Bambang Hermawan, Nina Kusuma, Test Flow Final).
- Clicking the 'Slip' buttons (multiple rows and attempts) did not open a modal, navigate to a payslip page, or show a download — the UI remained on the payroll list.
- Multiple attempts using different employee rows and action buttons were made, but no payslip content became visible.

- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/2655d808-19a0-4899-a34e-b194a6d6eb00
- **Status:** ❌ Failed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC013 Finance user records an income transaction
- **Test Code:** [TC013_Finance_user_records_an_income_transaction.py](./TC013_Finance_user_records_an_income_transaction.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/ff463270-9776-49b7-a7a9-f7ce0b436a2e
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC014 Approve a leave request
- **Test Code:** [TC014_Approve_a_leave_request.py](./TC014_Approve_a_leave_request.py)
- **Test Error:** TEST BLOCKED

No pending leave request is available to approve — the UI contains no 'Menunggu' items so the approval action cannot be exercised.

Observations:
- The status filter 'Menunggu' was selected and the table displayed 'Tidak ada pengajuan'.
- Viewing 'Semua Status' shows entries but none with status 'Menunggu' (only 'Disetujui' and 'Ditolak').
- No control on the Pengajuan page was available to create a new pending request from this HRD session, so the prerequisite data cannot be created here.
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/d75e3497-8352-4652-bb92-452470035f43
- **Status:** BLOCKED
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC015 Change password from profile settings
- **Test Code:** [TC015_Change_password_from_profile_settings.py](./TC015_Change_password_from_profile_settings.py)
- **Test Error:** TEST BLOCKED

The test could not be run — the user could not log in with the provided credentials, preventing access to the profile page to change the password.

Observations:
- The login page displayed an error: 'Email atau password salah'.
- The application remained on the login screen after submitting the credentials

- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/6f3a0013-ec5c-471a-a752-99db50a64646
- **Status:** BLOCKED
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC016 Reject a leave request
- **Test Code:** [TC016_Reject_a_leave_request.py](./TC016_Reject_a_leave_request.py)
- **Test Error:** TEST BLOCKED

No pending leave requests are available to exercise the reject flow — the prerequisite data is missing.

Observations:
- The requests table shows 'Tidak ada pengajuan' while the status filter is set to 'Menunggu'.
- No pending rows are visible to open or to apply the 'Tolak' action.
- Without a pending request, the reject (Tolak) action cannot be performed or verified.
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/66c75068-93f3-4542-8433-c6fc6a62ffe7
- **Status:** BLOCKED
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC017 Pay a finalized payroll record
- **Test Code:** [TC017_Pay_a_finalized_payroll_record.py](./TC017_Pay_a_finalized_payroll_record.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/ab0492a6-599d-4b6f-987e-b93059a072b5
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC018 Admin views the system overview dashboard
- **Test Code:** [TC018_Admin_views_the_system_overview_dashboard.py](./TC018_Admin_views_the_system_overview_dashboard.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/b3afee73-679e-4356-8ee7-0ad45be4a8a8
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC019 Bulk pay final payroll records
- **Test Code:** [TC019_Bulk_pay_final_payroll_records.py](./TC019_Bulk_pay_final_payroll_records.py)
- **Test Error:** TEST FAILURE

Bulk payment did not complete — clicking the "Bayar Semua (3)" button did not change payroll statuses from Final to Dibayar.

Observations:
- The page shows a "Bayar Semua (3)" button and three rows with status "Final".
- After clicking the button multiple times, the same rows still display "Final" and no confirmation or status change appeared.
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/1834bff9-61ae-41e1-a31d-670135a32093
- **Status:** ❌ Failed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC020 Update profile contact details
- **Test Code:** [TC020_Update_profile_contact_details.py](./TC020_Update_profile_contact_details.py)
- **Test Error:** TEST FAILURE

Profile changes were not saved — the updated contact information was not persisted after saving.

Observations:
- After clicking 'Simpan', a green "Profil berhasil diperbarui" banner was displayed.
- The Edit Kontak fields currently show the original values: Telepon = 0812-3456-7890, Alamat = Jl. Merdeka No. 45, Jakarta Selatan, Kontak Darurat = Budi (Saudara), Telepon Darurat = 0813-9876-5432.
- The profile does not show the previously-entered updated values (e.g. 0812-0000-0000, Jl. Sudirman No. 10, Siti (Ibu), 0812-1111-2222).
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/ff4a6b22-8f4b-480a-a177-97225f2c81ac
- **Status:** ❌ Failed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC021 Create a new employee record
- **Test Code:** [TC021_Create_a_new_employee_record.py](./TC021_Create_a_new_employee_record.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/e35314d6-c987-4bea-a0a5-ae57c9560be4
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC022 Create a new user account
- **Test Code:** [TC022_Create_a_new_user_account.py](./TC022_Create_a_new_user_account.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/88a2fa5f-b08a-48ed-8050-9037438d7310
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC023 Compare salary changes across months
- **Test Code:** [TC023_Compare_salary_changes_across_months.py](./TC023_Compare_salary_changes_across_months.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/f23c9ff7-bac0-4159-8a0d-4b53be37490f
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC024 Finance user views the budget management page
- **Test Code:** [TC024_Finance_user_views_the_budget_management_page.py](./TC024_Finance_user_views_the_budget_management_page.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/27ccbaff-8d97-4dfb-9f38-13cb6e79633b
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC025 Upload a new SOP document
- **Test Code:** [TC025_Upload_a_new_SOP_document.py](./TC025_Upload_a_new_SOP_document.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/e3a2e1a9-5d18-4a06-ac7c-13ab5a8cf632
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC026 Review and approve a purchase request
- **Test Code:** [TC026_Review_and_approve_a_purchase_request.py](./TC026_Review_and_approve_a_purchase_request.py)
- **Test Error:** TEST BLOCKED

No pending purchase request was available to approve — the test could not run to completion because the prerequisite data is missing.

Observations:
- The page displays an empty state message: "Belum ada pengajuan dana" (no purchase requests).
- The Status filter is set to 'Menunggu' but the list shows "0 data · Hal 1/1".
- No request rows or approval action buttons are visible on the page.
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/aad38867-9b55-47f7-ac86-6191403c112f
- **Status:** BLOCKED
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC027 Submit a work report and see it in history
- **Test Code:** [TC027_Submit_a_work_report_and_see_it_in_history.py](./TC027_Submit_a_work_report_and_see_it_in_history.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/6f02b88c-33b1-4ddb-ae01-c3d80eab7bac
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC028 Edit an employee record
- **Test Code:** [TC028_Edit_an_employee_record.py](./TC028_Edit_an_employee_record.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/a5d97e72-9a27-4089-b9fb-7d43d9bc1ca3
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC029 Finance user opens the financial transaction page
- **Test Code:** [TC029_Finance_user_opens_the_financial_transaction_page.py](./TC029_Finance_user_opens_the_financial_transaction_page.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/7e3db818-1212-40a4-85de-b84bd7bd4c12
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---

#### Test TC030 Create a promotion request from a review
- **Test Code:** [TC030_Create_a_promotion_request_from_a_review.py](./TC030_Create_a_promotion_request_from_a_review.py)
- **Test Visualization and Result:** https://www.testsprite.com/dashboard/mcp/tests/8a8490a0-0482-4b27-ba99-58a4c0a5aa0c/b710b0f1-7458-48fd-a5bb-33c57834475e
- **Status:** ✅ Passed
- **Analysis / Findings:** {{TODO:AI_ANALYSIS}}.
---


## 3️⃣ Coverage & Matching Metrics

- **70.00** of tests passed

| Requirement        | Total Tests | ✅ Passed | ❌ Failed  |
|--------------------|-------------|-----------|------------|
| ...                | ...         | ...       | ...        |
---


## 4️⃣ Key Gaps / Risks
{AI_GNERATED_KET_GAPS_AND_RISKS}
---