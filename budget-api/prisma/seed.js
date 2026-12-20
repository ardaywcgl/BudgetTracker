// Varsayılan kategoriler (tablo boşsa eklenir). Çalıştır: npm run seed
const prisma = require("../src/prismaClient");

const DEFAULTS = ["Maaş", "Ek Gelir", "Market", "Kira", "Faturalar", "Ulaşım", "Sağlık", "Eğlence", "Eğitim", "Diğer"];

(async () => {
  const count = await prisma.category.count();
  if (count === 0) {
    await prisma.category.createMany({ data: DEFAULTS.map((name) => ({ name })) });
    console.log(`${DEFAULTS.length} varsayılan kategori eklendi.`);
  } else {
    console.log("Kategoriler zaten mevcut, atlandı.");
  }
  await prisma.$disconnect();
})();
