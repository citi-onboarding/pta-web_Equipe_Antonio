## MODIFIED Requirements

### Requirement: The seller sees their own overdue customers without seller controls

`/clientes-em-atraso` SHALL show the heading `Clientes em atraso`, above it `Cobrança · situação em dd/mm` with the list's reference date (the current day in Recife while the list is loading or has failed), and, when the list has customers, the subtitle `<n> clientes da sua carteira têm títulos vencidos, somando <total>. O atraso mais antigo vem primeiro.` (`1 cliente da sua carteira tem títulos vencidos, …` for one), where the total is the sum of the customers' overdue amounts. It SHALL use the list the API returns for the signed-in seller in its order, without a seller name and without the seller filter. Each customer SHALL be one expandable entry with the company name, the number of overdue titles as `1 título` or `<n> títulos`, the longest delay as `há 1 dia` or `há <n> dias`, and the customer's total overdue. An entry SHALL expand and collapse by pointer and keyboard, SHALL expose whether it is expanded, and SHALL list when expanded each overdue title as `Título <number> · venceu em dd/mm/aaaa (há <n> dias)` with its amount. An empty list SHALL show `Nenhum cliente em atraso.`. The manager's list on `/painel` SHALL keep its columns. In `example` mode the page SHALL show a single fictitious seller's portfolio, never customers of other sample sellers.

#### Scenario: A seller opens their overdue list

- **WHEN** a seller opens `/clientes-em-atraso` and the API returns two customers
- **THEN** both entries appear in the returned order with the name, the number of titles, the longest delay and the total, collapsed, and neither a seller name nor a seller filter is present
- **AND** `Cobrança · situação em` with the list's date appears above the heading, and the subtitle states that two customers of the seller's portfolio have overdue titles and their total

#### Scenario: A seller expands a customer

- **WHEN** the seller activates an entry with the keyboard
- **THEN** the entry reports itself as expanded and lists each overdue title with number, due date, days overdue and amount in reais; activating it again collapses it

#### Scenario: The sample seller list holds one portfolio

- **WHEN** a seller opens `/clientes-em-atraso` in `example` mode
- **THEN** only the customers of one fictitious seller appear, while the manager's sample list on `/painel` keeps every sample portfolio.
