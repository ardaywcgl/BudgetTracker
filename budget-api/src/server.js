// src/server.js
const app = require("./app");
const prisma = require("./prismaClient");
const { PORT } = require("./config");

const server = app.listen(PORT, () => {
  console.log(`Server ${PORT} portunda çalışıyor...`);
});

async function shutdown() {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
