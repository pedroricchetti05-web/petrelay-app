import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Categorias-base do setor pet (petshop, clínica, agropet) — reaproveita os
// ids de ícone já usados no protótipo (petrelay-prototype.html).
const CATEGORIES = [
  { name: 'Ração', icon: 'i-food' },
  { name: 'Medicamentos', icon: 'i-pill' },
  { name: 'Higiene e Banho', icon: 'i-bath' },
  { name: 'Acessórios', icon: 'i-collar' },
  { name: 'Equipamentos Clínicos', icon: 'i-stethoscope' },
  { name: 'Brinquedos', icon: 'i-toy' },
  { name: 'Vacinas e Insumos Veterinários', icon: 'i-syringe' },
  { name: 'Camas e Casinhas', icon: 'i-bed' },
];

async function main() {
  for (const category of CATEGORIES) {
    await prisma.category.upsert({
      where: { name: category.name },
      update: {},
      create: category,
    });
  }
  // eslint-disable-next-line no-console
  console.log(`Seed concluído: ${CATEGORIES.length} categorias.`);
}

main()
  .catch((e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
