import { expect, test } from '@playwright/test'
import { e2ePorts } from '../ports'
import { guardExternalCalls } from './external'

test('visitante vê o empreendimento publicado', async ({ page, context }) => {
  await guardExternalCalls(context)

  await page.goto(`http://www.localhost:${e2ePorts.astro}/`)
  await expect(page.getByRole('heading', { name: 'Residencial E2E' })).toBeVisible()

  await page.getByRole('link', { name: /Residencial E2E/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Residencial E2E' })).toBeVisible()
  await expect(page.getByText('São Paulo / SP')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Unidades disponíveis' })).toBeVisible()
  await expect(page.getByText('101')).toBeVisible()
})

test('modelo detalhe oferece WhatsApp com lead nomeado e link de corretor', async ({ page, context }) => {
  await guardExternalCalls(context)

  await page.goto(`http://www.localhost:${e2ePorts.astro}/modelo/empreendimentos/residencial-e2e`)
  await expect(page.getByRole('heading', { level: 1, name: 'Residencial E2E' })).toBeVisible()

  const whatsapp = page.getByRole('link', { name: 'Quero informações no WhatsApp' })
  await expect(whatsapp).toBeVisible()
  const href = await whatsapp.getAttribute('href')
  expect(href).toMatch(/^https:\/\/wa\.me\/5511999990000\?text=/)
  expect(decodeURIComponent(href ?? '')).toContain(
    'Olá, vi o empreendimento Residencial E2E e quero mais informações.',
  )

  await expect(
    page.getByRole('button', { name: 'É corretor? Solicite acesso para comercializar' }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: /Solicitar acesso para comercializar esse empreendimento/ }),
  ).toHaveCount(0)
})
