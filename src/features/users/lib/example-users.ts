import type { UserList } from "../types/users";

// Invented accounts, ordered by e-mail like the API's answer. The long address
// has no break point, so the phone layout is checked against it.
export const exampleUsers: UserList = {
  users: [
    {
      id: "5c0e9b1a-2d3f-4a5b-9c6d-7e8f9a0b1c01",
      email: "administracao@example.test",
      role: "ADMIN",
      sellerCode: null,
    },
    {
      id: "5c0e9b1a-2d3f-4a5b-9c6d-7e8f9a0b1c02",
      email: "contasareceberecobrancadaregiaonordeste@example.test",
      role: "FINANCE",
      sellerCode: null,
    },
    {
      id: "5c0e9b1a-2d3f-4a5b-9c6d-7e8f9a0b1c03",
      email: "gestaocomercial@example.test",
      role: "MANAGER",
      sellerCode: null,
    },
    {
      id: "5c0e9b1a-2d3f-4a5b-9c6d-7e8f9a0b1c04",
      email: "vendedor.exemplo@example.test",
      role: "SELLER",
      sellerCode: "Vendedor Exemplo",
    },
  ],
};
