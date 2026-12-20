// src/controllers/summary.controller.js
const prisma = require("../prismaClient");
const { getUserId, round2 } = require("../utils/helpers");
const { monthRange } = require("../utils/date");
const v = require("../utils/validators");

const monthly = async (req, res) => {
  const userId = getUserId(req);
  const now = new Date();
  const year = v.num(req.query.year, "year", { integer: true, min: 1970, max: 2200, optional: true }) ?? now.getUTCFullYear();
  const month = v.num(req.query.month, "month", { integer: true, min: 1, max: 12, optional: true }) ?? now.getUTCMonth() + 1;

  const where = { userId, date: monthRange(year, month) };

  const [groups, recordCount] = await Promise.all([
    prisma.record.groupBy({ by: ["categoryId", "type"], where, _sum: { amount: true } }),
    prisma.record.count({ where }),
  ]);

  const categories = await prisma.category.findMany({
    where: { id: { in: [...new Set(groups.map((g) => g.categoryId))] } },
  });
  const names = new Map(categories.map((c) => [c.id, c.name]));

  let totalIncome = 0;
  let totalExpense = 0;
  const map = new Map();

  for (const g of groups) {
    const sum = g._sum.amount || 0;
    if (!map.has(g.categoryId)) {
      map.set(g.categoryId, {
        categoryId: g.categoryId,
        categoryName: names.get(g.categoryId) ?? "Bilinmiyor",
        income: 0,
        expense: 0,
      });
    }
    const item = map.get(g.categoryId);
    if (g.type === "income") {
      item.income += sum;
      totalIncome += sum;
    } else if (g.type === "expense") {
      item.expense += sum;
      totalExpense += sum;
    }
  }

  const byCategory = [...map.values()]
    .map((c) => ({
      ...c,
      income: round2(c.income),
      expense: round2(c.expense),
      net: round2(c.income - c.expense),
    }))
    .sort((a, b) => b.expense - a.expense);

  res.json({
    year,
    month,
    totalIncome: round2(totalIncome),
    totalExpense: round2(totalExpense),
    balance: round2(totalIncome - totalExpense),
    recordCount,
    byCategory,
  });
};

module.exports = { monthly };
