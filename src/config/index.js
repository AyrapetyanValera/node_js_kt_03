const dotenv = require('dotenv');
const { PrismaClient } = require('@prisma/client');

dotenv.config();

const prisma = new PrismaClient();

const config = {
  port: Number(process.env.PORT) || 3000,
};

module.exports = {
  config,
  prisma,
};
