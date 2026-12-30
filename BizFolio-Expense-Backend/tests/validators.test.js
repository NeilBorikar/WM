import assert from "node:assert/strict";
import test from "node:test";
import { loginBizFolioSchema, registerViaBizFolioSchema } from "../src/modules/auth/auth.validator.js";
import { createCategorySchema, listCategoriesSchema } from "../src/modules/categories/category.validator.js";
import { createExpenseSchema, listExpensesSchema } from "../src/modules/expenses/expense.validator.js";

test("auth validators enforce required fields and valid password length", () => {
  assert.equal(
    loginBizFolioSchema.body.safeParse({ phone: "9876543210", password: "secret" }).success,
    true
  );
  assert.equal(
    loginBizFolioSchema.body.safeParse({ phone: "123", password: "secret" }).success,
    false
  );
  assert.equal(
    registerViaBizFolioSchema.body.safeParse({
      name: "Om",
      workshopName: "Shree Arts",
      phone: "9876543210",
      password: "123",
    }).success,
    false
  );
});

test("expense validator accepts inline categoryName OR categoryId and rejects missing both", () => {
  const inlineOk = createExpenseSchema.body.safeParse({
    categoryName: "Bamboo Frame",
    itemName: "Bamboo poles",
    amount: "1250.50",
    paymentMode: "upi",
  });
  assert.equal(inlineOk.success, true);
  assert.equal(inlineOk.data.amount, 1250.5);

  const idOk = createExpenseSchema.body.safeParse({
    categoryId: "65f1a2b3c4d5e6f7a8b9c0d1",
    itemName: "POP bags",
    amount: 500,
  });
  assert.equal(idOk.success, true);

  const missingCat = createExpenseSchema.body.safeParse({
    itemName: "POP bags",
    amount: 500,
  });
  assert.equal(missingCat.success, false);

  const badAmount = createExpenseSchema.body.safeParse({
    categoryName: "POP",
    itemName: "Free?",
    amount: 0,
  });
  assert.equal(badAmount.success, false);
});

test("list query validators coerce pagination & flags properly", () => {
  const catQ = listCategoriesSchema.query.parse({ q: "po", includeStats: "false" });
  assert.equal(catQ.includeStats, false);
  assert.equal(catQ.includeArchived, false);

  const expQ = listExpensesSchema.query.parse({ groupBy: "date", page: "2", limit: "10" });
  assert.equal(expQ.groupBy, "date");
  assert.equal(expQ.page, 2);
  assert.equal(expQ.limit, 10);

  assert.equal(listExpensesSchema.query.safeParse({ limit: "999" }).success, false);
});
