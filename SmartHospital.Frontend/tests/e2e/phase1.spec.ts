import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { submitStaffLogin } from './loginHelper'

type Account = {Role:string;Email:string;Password:string}
const accounts = JSON.parse(readFileSync(path.resolve(
  process.cwd(), '../SmartHospital.Backend/src/SmartHospital.API/appsettings.Development.local.json'
),'utf8')).DevStaffAccounts as Account[]
let suffix: string | null = null

test.afterEach(() => {
  if (!suffix) return
  const name = suffix
  suffix = null
  if (!/^[a-f0-9]{10}$/.test(name)) throw new Error('Invalid QA cleanup suffix')
  const sql = `SET QUOTED_IDENTIFIER ON; SET ANSI_NULLS ON; SET ANSI_WARNINGS ON;
SET ANSI_PADDING ON; SET ARITHABORT ON; SET CONCAT_NULL_YIELDS_NULL ON;
SET NUMERIC_ROUNDABORT OFF; SET XACT_ABORT ON;
BEGIN TRAN;
DECLARE @Dept uniqueidentifier=(SELECT TOP(1) Id FROM dbo.Departments WHERE Name=N'QA Phase1 Department ${name}');
DELETE FROM dbo.DoctorActivities WHERE DoctorId IN (SELECT d.Id FROM dbo.Doctors d JOIN dbo.AspNetUsers u ON u.Id=d.UserId WHERE u.Email=N'qa-doctor-${name}@smarthospital.local');
DELETE FROM dbo.DoctorDepartments WHERE DepartmentId=@Dept OR DoctorId IN (
 SELECT d.Id FROM dbo.Doctors d JOIN dbo.AspNetUsers u ON u.Id=d.UserId WHERE u.Email=N'qa-doctor-${name}@smarthospital.local');
DELETE FROM dbo.Nurses WHERE UserId IN (
 SELECT Id FROM dbo.AspNetUsers WHERE Email=N'qa-nurse-${name}@smarthospital.local');
DELETE FROM dbo.Doctors WHERE UserId IN (
 SELECT Id FROM dbo.AspNetUsers WHERE Email=N'qa-doctor-${name}@smarthospital.local');
DELETE FROM dbo.AspNetUserRoles WHERE UserId IN (
 SELECT Id FROM dbo.AspNetUsers WHERE Email IN (N'qa-nurse-${name}@smarthospital.local',N'qa-doctor-${name}@smarthospital.local'));
DELETE FROM dbo.AspNetUsers WHERE Email IN (N'qa-nurse-${name}@smarthospital.local',N'qa-doctor-${name}@smarthospital.local');
DELETE FROM dbo.Departments WHERE Id=@Dept;
COMMIT TRAN;`
  execFileSync('sqlcmd',['-S','.\\SSQL','-d','SmartHospitalDevelopmentDb','-E','-b','-I','-Q',sql],{timeout:20000,stdio:'pipe'})
})

async function login(page: import('@playwright/test').Page, role:'Admin'|'Doctor') {
  const x = accounts.find(x=>x.Role===role)!
  await page.goto('/')
  await page.locator('input[type="email"]').fill(x.Email)
  await page.locator('input[type="password"]').fill(x.Password)
  await submitStaffLogin(page)
}

test('Admin manages staff accounts, departments and linked clinical profiles',async ({page})=>{
  test.setTimeout(140000)
  suffix=crypto.randomUUID().replaceAll('-','').slice(0,10)
  const doctorName='QA Doctor '+suffix
  const nurseName='QA Nurse '+suffix
  const deptName='QA Phase1 Department '+suffix
  await login(page,'Admin')
  const nav=page.getByRole('navigation',{name:'Hospital navigation'})
  await nav.getByRole('link',{name:'Staff'}).click()
  await expect(page.getByRole('heading',{name:'Staff',level:2})).toBeVisible()

  await page.getByRole('button',{name:'Add staff account'}).click()
  let dialog=page.getByRole('dialog',{name:'Add staff account'})
  await dialog.getByLabel('Full name').fill(doctorName)
  await dialog.getByLabel('Email address').fill('qa-doctor-'+suffix+'@smarthospital.local')
  await dialog.getByLabel('New password').fill('QaSecure!12345Ab')
  await dialog.getByRole('button',{name:'Save'}).click()
  await expect(page.getByText(doctorName,{exact:true})).toBeVisible()

  await page.getByRole('button',{name:'Add staff account'}).click()
  dialog=page.getByRole('dialog',{name:'Add staff account'})
  await dialog.getByLabel('Full name').fill(nurseName)
  await dialog.getByLabel('Email address').fill('qa-nurse-'+suffix+'@smarthospital.local')
  await dialog.getByLabel('New password').fill('QaSecure!12345Ab')
  await dialog.getByLabel('Role').selectOption('Nurse')
  await dialog.getByRole('button',{name:'Save'}).click()
  await expect(page.getByText(nurseName,{exact:true})).toBeVisible()

  await nav.getByRole('link',{name:'Departments'}).click()
  await page.getByRole('button',{name:'Create department'}).click()
  dialog=page.getByRole('dialog',{name:'Create department'})
  await dialog.getByLabel('Department name').fill(deptName)
  await dialog.getByLabel('Description').fill('Temporary Phase 1 browser test')
  await dialog.getByRole('button',{name:'Save'}).click()
  await expect(page.getByRole('heading',{name:deptName})).toBeVisible()

  await nav.getByRole('link',{name:'Doctors'}).click()
  await page.getByRole('button',{name:'Create profile'}).click()
  dialog=page.getByRole('dialog',{name:'Create profile'})
  await dialog.getByLabel('Staff account').selectOption({label:doctorName+' — qa-doctor-'+suffix+'@smarthospital.local'})
  await dialog.getByLabel('Specialty').fill('Emergency Medicine QA')
  await dialog.getByRole('button',{name:'Save'}).click()
  await expect(page.getByRole('heading',{name:doctorName})).toBeVisible()
  await page.getByRole('combobox',{name:'Assign department '+doctorName}).selectOption({label:deptName})
  await page.locator('article').filter({hasText:doctorName}).getByRole('button',{name:'Assign',exact:true}).click()
  await expect(page.locator('article').filter({hasText:doctorName})
    .locator('span').filter({hasText:deptName})).toBeVisible()
  await page.locator('article').filter({hasText:doctorName})
    .getByRole('button',{name:'Full doctor profile'}).click()
  const profile=page.getByRole('dialog',{name:'Full doctor profile'})
  await expect(profile.getByText(doctorName,{exact:true})).toBeVisible()
  await expect(profile.getByText('No clinical activity has been recorded for this doctor.')).toBeVisible()
  await profile.getByRole('button',{name:'Log clinical activity'}).click()
  await profile.getByLabel('Find registered patient').fill('DEMO - Layla Hassan')
  const patientOption=profile.getByLabel('Select patient').locator('option').nth(1)
  await expect(patientOption).toBeAttached()
  await profile.getByLabel('Select patient').selectOption((await patientOption.getAttribute('value'))!)
  await profile.getByLabel('Work performed').fill('QA Test Examination '+suffix)
  await profile.getByRole('button',{name:'Save',exact:true}).click()
  await expect(profile.getByText('QA Test Examination '+suffix)).toBeVisible()
  await expect(profile.getByText('Patient:')).toBeVisible()
  await expect(profile.getByText('DEMO - Layla Hassan',{exact:true})).toBeVisible()
  await profile.getByRole('button',{name:'Close'}).click()

  await nav.getByRole('link',{name:'Nurses'}).click()
  await page.getByRole('button',{name:'Create profile'}).click()
  dialog=page.getByRole('dialog',{name:'Create profile'})
  await dialog.getByLabel('Staff account').selectOption({label:nurseName+' — qa-nurse-'+suffix+'@smarthospital.local'})
  await dialog.getByLabel('Department').selectOption({label:deptName})
  await dialog.getByRole('button',{name:'Save'}).click()
  await expect(page.getByRole('heading',{name:nurseName})).toBeVisible()
  await expect(page.getByText('Department: '+deptName,{exact:true})).toBeVisible()
})

test('Doctor can browse clinical directory but cannot manage staff accounts',async ({page})=>{
  test.setTimeout(90000)
  await login(page,'Doctor')
  const nav=page.getByRole('navigation',{name:'Hospital navigation'})
  await expect(nav.getByRole('link',{name:'Staff'})).toHaveCount(0)
  await expect(nav.getByRole('link',{name:'Departments'})).toHaveCount(0)
  await page.evaluate(()=>{window.history.pushState({},'', '/departments');window.dispatchEvent(new PopStateEvent('popstate'))})
  await expect(page.getByText('Only administrators may manage departments, rooms and beds.')).toBeVisible()
  await nav.getByRole('link',{name:'Doctors'}).click()
  await expect(page.getByRole('button',{name:'Create profile'})).toHaveCount(0)
  await page.evaluate(()=>{window.history.pushState({},'', '/staff');window.dispatchEvent(new PopStateEvent('popstate'))})
  await expect(page.getByText('Only administrators may manage staff accounts.')).toBeVisible()
})
