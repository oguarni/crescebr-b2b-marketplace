import { test, expect } from '@playwright/test';
import { signIn } from '../fixtures/accounts';
import { apiUrl, sessionFor } from '../fixtures/api';

/**
 * Who may change a product, on the real API. The administrator's edit form used
 * to be refused by the route while its own tests, against mocks, passed.
 */
interface ProductRecord {
  name: string;
  description: string;
  price: string | number;
  imageUrl: string | null;
  category: string;
}

test('an administrator edits a supplier product and PostgreSQL keeps it', async ({
  page,
  request,
}) => {
  const admin = await sessionFor(request, 'admin');

  await signIn(page, 'admin');
  await page.goto('/admin/products');
  await page.locator('tbody tr').first().getByRole('button').first().click();
  const description = page.getByRole('dialog').locator('textarea:not([aria-hidden])');
  const original = await description.inputValue();
  const edited = `${original} (edited ${Date.now()})`;
  await description.fill(edited);

  const saved = page.waitForResponse(
    response => /\/products\/\d+$/.test(response.url()) && response.request().method() === 'PUT'
  );
  await page.getByRole('dialog').getByRole('button').last().click();
  const response = await saved;

  try {
    expect(response.status()).toBe(200);
    const stored = (await (await request.get(response.url())).json()) as { data: ProductRecord };
    expect(stored.data.description).toBe(edited);
  } finally {
    const sent = response.request().postDataJSON() as ProductRecord;
    await request.put(response.url(), {
      headers: admin.headers,
      data: { ...sent, description: original },
    });
  }
});

test('creating a product is refused to administrators and editing it to buyers', async ({
  request,
}) => {
  const data = { name: 'Refused', description: 'Refused', price: 10, category: 'components' };
  const admin = await sessionFor(request, 'admin');
  const buyer = await sessionFor(request, 'buyer');

  const created = await request.post(`${apiUrl}/products`, { headers: admin.headers, data });
  expect(created.status()).toBe(403);
  const edited = await request.put(`${apiUrl}/products/1`, { headers: buyer.headers, data });
  expect(edited.status()).toBe(403);
});
