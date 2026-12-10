/** One account per role, deliberately out of alphabetical order. */
export const usersFixture = [
  {
    id: "7a1f0c2e-3b4d-4e5f-8a6b-1c2d3e4f5a01",
    email: "vendas@example.test",
    role: "SELLER",
    sellerCode: "Vendedora Teste",
  },
  {
    id: "7a1f0c2e-3b4d-4e5f-8a6b-1c2d3e4f5a02",
    email: "gerencia@example.test",
    role: "MANAGER",
    sellerCode: null,
  },
  {
    id: "7a1f0c2e-3b4d-4e5f-8a6b-1c2d3e4f5a03",
    email: "titulos@example.test",
    role: "FINANCE",
    sellerCode: null,
  },
  {
    id: "7a1f0c2e-3b4d-4e5f-8a6b-1c2d3e4f5a04",
    email: "acessos@example.test",
    role: "ADMIN",
    sellerCode: null,
  },
];
