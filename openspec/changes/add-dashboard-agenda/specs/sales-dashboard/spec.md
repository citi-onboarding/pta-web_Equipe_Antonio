## MODIFIED Requirements

### Requirement: The dashboard opens on one page with a greeting

`/painel` SHALL show, in this order: above the level-1 heading, the current date in Recife as the weekday, day and month in Brazilian Portuguese (for example `Segunda, 7 de dezembro`, shown in capitals); the level-1 heading `Bom dia` from 05:00 to 11:59, `Boa tarde` from 12:00 to 17:59 and `Boa noite` from 18:00 to 04:59, by the time in Recife, without the user's name; the subtitle of the weekly matters when there is one; the `Resumo da semana` button once the selected week has loaded; the sample notice in `example` mode; the `Faturamento semana a semana` chart; the indicators; the heading `Detalhes da semana` with `Pautas da semana`, `Análise de vendas` and `Clientes em atraso`; and the `Evolução mensal` section. Managers and finance SHALL see the same chart, indicators, analysis, overdue list and monthly section; their weekly matters differ by the routes each role may read. Leaving aside the menu, which counts the finance queue for both roles (see `portal-navigation`), a manager's page SHALL request only `weekly-revenue`, `overdue-customers`, `monthly-revenue` and `contracts`; a finance user's page SHALL request only `weekly-revenue`, `overdue-customers`, `monthly-revenue` and `finance-queue`. Neither page SHALL send a request that the API would answer with `403` for that role.

#### Scenario: A manager opens the dashboard in the morning

- **WHEN** a manager opens `/painel` on 2026-12-07 at 09:30 in Recife
- **THEN** `Segunda, 7 de dezembro` appears above the level-1 heading `Bom dia`, followed by the chart, the indicators, `Detalhes da semana` with `Pautas da semana`, `Análise de vendas` and `Clientes em atraso`, and `Evolução mensal`.

#### Scenario: The greeting follows the hour in Recife

- **WHEN** the page is opened at 04:59, 05:00, 11:59, 12:00, 17:59 and 18:00 in Recife, whatever the browser's time zone
- **THEN** the heading reads `Boa noite`, `Bom dia`, `Bom dia`, `Boa tarde`, `Boa tarde` and `Boa noite` respectively.

#### Scenario: Each role requests only its routes

- **WHEN** a manager opens `/painel` in `api` mode
- **THEN** every request the page's blocks send is to `weekly-revenue`, `overdue-customers`, `monthly-revenue` or `contracts`, and none of them requests `finance-queue`.

#### Scenario: Finance sees the same page without forbidden requests

- **WHEN** a finance user opens `/painel` in `api` mode and every block loads
- **THEN** every request the page's blocks send is to `weekly-revenue`, `overdue-customers`, `monthly-revenue` or `finance-queue`, no request is sent to `contracts`, and no request is answered `403`.

### Requirement: The normal band is the middle half of the twelve weeks before the newest

When all twelve weeks before the chart's newest week have a bar, the chart SHALL draw the normal band from the first to the third quartile of their twelve totals, computed by linear interpolation between ordered values (the inclusive method) and rounded to whole cents, and SHALL write `Faixa normal: metade central das 12 semanas anteriores, de R$ <Q1> a R$ <Q3>`. Each bar SHALL be shown as below the band (total under Q1), in the band (from Q1 to Q3) or above it (over Q3), with a legend `Abaixo da faixa`, `Na faixa normal`, `Acima da faixa` and `Semana escolhida`, and the revenue indicator SHALL label the selected week `Abaixo do normal`, `Dentro do normal` or `Acima do normal` with an icon and text. The band SHALL NOT change when another week is selected. The chart's baseline is zero: a band whose first quartile is negative SHALL be drawn from the baseline up to its third quartile, and a band entirely below zero SHALL not be drawn, while its sentence keeps the real limits. With fewer than twelve such weeks, the band, its sentence, the three band entries of the legend and the indicator's label SHALL be hidden.

#### Scenario: The band and the labels

- **WHEN** the twelve weeks before the newest total, in cents, 100, 200, …, 1200 times 1000
- **THEN** the sentence reads `Faixa normal: metade central das 12 semanas anteriores, de R$ 3.750,00 a R$ 9.250,00`, a newest week of R$ 10.000,00 is named above the band and labelled `Acima do normal`, and selecting the week of R$ 5.000,00 labels it `Dentro do normal` without moving the band.

#### Scenario: Too few weeks for a band

- **WHEN** only nine weeks before the newest have bars
- **THEN** no band, band sentence, band legend entries or `normal` label appear.

#### Scenario: A negative first quartile

- **WHEN** the band runs from −R$ 4,00 to R$ 6,00 on a chart whose scale is R$ 10,00
- **THEN** the band starts at the baseline and ends at 60% of the plot height, instead of covering R$ 10,00 from the baseline.

## ADDED Requirements

### Requirement: Weekly matters gather what needs the reader this week

`Pautas da semana` SHALL be the first card of `Detalhes da semana`. It SHALL count every matter and list the five most urgent, each about one customer, built only from what the reader's role may read: for a manager, contracts whose situation is `notice_overdue` or `notify_by` and today's overdue customers; for finance, today's overdue customers and the orders waiting in the finance queue. Finance SHALL NOT request contracts. Signals about the same customer code SHALL form one matter: at most one contract signal (a passed notice deadline before a near one, then the earlier deadline), the overdue signal, and one queue signal for all of the customer's waiting orders. A matter with two or more signals SHALL say `<n> sinais ligados`. Matters SHALL be ordered: a passed notice deadline first; then two or more signals; then a near notice deadline; then waiting orders; then overdue receivables. Only finance has waiting orders and only the manager has contracts, so a manager reads passed deadline, two signals, near deadline, overdue, and finance reads two signals, waiting orders, overdue: a long overdue list never hides the queue. Within a group, the longer delay comes first, then the earlier notice deadline, then the older waiting order, then the company name. Each matter SHALL show its signals as status chips with icon and text (the contract situation label, `Em atraso`, `Na fila do financeiro`), the company name, `· <seller>` when the seller is known, and one sentence per signal from the data:

- passed deadline: `O prazo para avisar sobre a renovação venceu em <dd/mm/aaaa>. O contrato <number> termina em <dd/mm/aaaa>.`
- near deadline: `O prazo para avisar sobre a renovação vence em <dd/mm/aaaa>. O contrato <number> termina em <dd/mm/aaaa>.`
- overdue: `Tem <total> vencidos; o título mais antigo venceu há <n> dias.` and `<n> títulos vencidos`
- waiting orders: `Um pedido de <total> espera a decisão do financeiro desde <dd/mm>.` or `<n> pedidos esperam a decisão do financeiro; o mais antigo desde <dd/mm>.`

A contract carries no seller: the seller SHALL be taken from the same customer code in the overdue list or the finance queue, and when none is found the matter SHALL show no seller and no `Falar com`. The card and the window SHALL show `<n> de <N> tratados` for the matters listed, with a decorative progress bar, and, when more matters exist than are listed, `Os <N> mais urgentes de <total> assuntos.`; the card SHALL show the first two matters without controls, their last one faded when more follow, and `Ver tudo`, which opens the window `Pautas da semana` with every listed matter and, for each, `Falar com <seller>` (when the seller is known), `Já tratei` and `Ver ficha` (a link to the customer's record). While any of the role's sources loads, the card SHALL say it is loading; when any of them fails, it SHALL show `Não foi possível montar as pautas.` with `Tentar de novo`, which repeats only the failed requests, and no partial list; without matters it SHALL say `Nenhum assunto pede a sua atenção agora.` A failure here SHALL NOT hide the other blocks of the page. Each source SHALL join the matters only when it uses the same kind of data (`example` or `api`) as the dashboard, so sample and real records are never mixed; a source of the other kind is left out.

#### Scenario: The manager's matters are grouped and ordered

- **WHEN** a manager's contracts include `EX-C44` with `notice_overdue` and the overdue list includes `C-1` (20 days) and `C-3` (44 days), and a contract of `C-1` has `notify_by`
- **THEN** the matters read, in order, the passed deadline of `EX-C44` without seller or `Falar com`, `C-1` with `2 sinais ligados`, its seller, both sentences and `Falar com <seller>`, and then `C-3` with `Em atraso`.

#### Scenario: Finance sees overdue customers and waiting orders

- **WHEN** a finance user opens the dashboard and the finance queue holds two orders of `C-2`
- **THEN** no contracts request is sent, `C-2` shows `Em atraso`, `Na fila do financeiro`, `2 sinais ligados` and `2 pedidos esperam a decisão do financeiro; o mais antigo desde <dd/mm>.`

#### Scenario: Five matters listed, every matter counted

- **WHEN** eight customers are overdue
- **THEN** the window lists the five with the longest delays, the card and the window read `Os 5 mais urgentes de 8 assuntos.` and `0 de 5 tratados`, and the subtitle reads `8 assuntos pedem a sua atenção.`

#### Scenario: The finance queue is not hidden by overdue customers

- **WHEN** a finance user has seven overdue customers and one order of another customer waits in the queue
- **THEN** the order's customer is the first matter listed, with `Na fila do financeiro`, followed by the four overdue customers with the longest delays, and the subtitle reads `8 assuntos pedem a sua atenção.`

#### Scenario: A source fails

- **WHEN** the contracts request fails for a manager
- **THEN** the card shows `Não foi possível montar as pautas.` and `Tentar de novo`, no matter and no subtitle appear, the rest of the page keeps its figures, and `Tentar de novo` sends only the contracts request again.

### Requirement: Já tratei is kept only in the open page

`Já tratei` SHALL be a toggle button that marks its matter as handled, shows the matter with `Tratado`, and updates `<n> de <N> tratados`. The mark SHALL live only in the page: it is not sent to the API, not written to browser storage, and it is gone after leaving the page, reloading or signing out.

#### Scenario: Marking and unmarking a matter

- **WHEN** the user activates `Já tratei` on the first matter and then activates it again
- **THEN** the button is pressed and the card reads `1 de 5 tratados`, then it is not pressed and the card reads `0 de 5 tratados`, and no request is sent.

#### Scenario: The mark does not survive the page

- **WHEN** the user marks a matter and opens `/painel` again
- **THEN** every matter is unmarked and browser storage holds no mark.

### Requirement: The subtitle counts the open matters

Under the greeting, the dashboard SHALL read `<n> assuntos pedem a sua atenção.` or `1 assunto pede a sua atenção.`, where `<n>` is the number of every matter, listed or not, minus the listed matters marked as handled, only after every source of the matters has loaded and while that number is above zero. It SHALL show no count while loading, after a failure, or without matters.

#### Scenario: Subtitle with matters

- **WHEN** the manager's sources load with three matters and the user marks one as handled
- **THEN** the subtitle reads `3 assuntos pedem a sua atenção.` and then `2 assuntos pedem a sua atenção.`

#### Scenario: Matters beyond the list keep the subtitle

- **WHEN** there are eight matters and the user marks the five listed ones as handled
- **THEN** the window reads `5 de 5 tratados` and the subtitle reads `3 assuntos pedem a sua atenção.`

#### Scenario: No subtitle without a count

- **WHEN** a source of the matters is loading or failed, or there are no matters
- **THEN** no subtitle appears.

### Requirement: Falar com prepares a message without sending it

`Falar com <seller>` SHALL open the window `Mensagem para <seller>` with an editable text labelled `Revise o texto antes de enviar`, the note `O portal não envia nada sozinho. O WhatsApp abre numa nova aba com este texto, sem destinatário: escolha a conversa lá.`, `Cancelar` and the link `Abrir no WhatsApp`. The first text SHALL be `<seller>, sobre o cliente <company>: <subjects>. Consegue falar com eles esta semana e me contar como foi?`, with the subjects `o prazo para avisar sobre a renovação do contrato venceu`, `o prazo para avisar sobre a renovação do contrato está perto de vencer`, `há pagamentos em atraso` and `há um pedido esperando a decisão do financeiro` (or `há pedidos esperando a decisão do financeiro`). Because the text travels in the address of an external service, the first text MUST NOT contain a CNPJ, an amount, a contract number or a receivable number. The link SHALL point to `https://wa.me/?text=` followed by the encoded current text, with no phone number, and SHALL open in a new tab without giving that tab access to the portal (`noopener` and `noreferrer`). The portal SHALL send nothing by itself.

#### Scenario: The message names only the company and the subject

- **WHEN** the user activates `Falar com Lívia Prado` on an overdue matter of `Elétrica Exemplo Ltda`
- **THEN** the text reads `Lívia Prado, sobre o cliente Elétrica Exemplo Ltda: há pagamentos em atraso. Consegue falar com eles esta semana e me contar como foi?`, with no `R$`, digit group of a CNPJ, contract or receivable number.

#### Scenario: The link carries the edited text and no number

- **WHEN** the user adds ` Obrigado.` to the text
- **THEN** `Abrir no WhatsApp` points to `https://wa.me/?text=` with the encoded edited text, has no phone number, opens in a new tab and has `rel` `noopener noreferrer`, and no request is sent.

### Requirement: Resumo da semana copies a text built from the figures on screen

Once the selected week has loaded, the dashboard heading SHALL offer `Resumo da semana`, which opens the window `Resumo da semana` with an editable text labelled `Revise antes de copiar`, the note `O texto usa a semana escolhida no gráfico. Cole no WhatsApp ou no e-mail da diretoria.`, `Cancelar` and `Copiar resumo`. The text SHALL be built only from figures already on the page, one line each, leaving out a line whose figures did not load:

- `Semana de <dd/mm a dd/mm>: faturamento de <total>` plus ` (<change> sobre a semana anterior)` when the previous total is not zero, plus `, <abaixo do|dentro do|acima do> normal` when the band is shown, then `.`, plus ` <seller> liderou com <total>.` for the seller with the highest total when there is one;
- `Hoje: <n> clientes com títulos vencidos (<total>).`, `Hoje: 1 cliente com títulos vencidos (<total>).` or `Hoje: nenhum cliente com títulos vencidos.`;
- `<n> assuntos na pauta desta semana.`, counting every matter, listed or not,, `1 assunto na pauta desta semana.` or `Nenhum assunto na pauta desta semana.`

`Copiar resumo` SHALL copy the current text and announce `Resumo copiado.` as a status, or, when the browser refuses, announce `Não foi possível copiar. Selecione o texto e copie manualmente.` as an alert. Closing the window SHALL discard edits; opening it again SHALL rebuild the text.

#### Scenario: The summary of the selected week

- **WHEN** the selected week 30/11 to 06/12 totals R$ 10.000,00 against R$ 12.000,00 above the band, Seller B leads with R$ 6.000,00, three customers owe R$ 4.700,00 and there are three matters
- **THEN** the text is `Semana de 30/11 a 06/12: faturamento de R$ 10.000,00 (−16,7% sobre a semana anterior), acima do normal. Seller B liderou com R$ 6.000,00.`, `Hoje: 3 clientes com títulos vencidos (R$ 4.700,00).` and `3 assuntos na pauta desta semana.`, one per line.

#### Scenario: Copying

- **WHEN** the user edits the text and selects `Copiar resumo`
- **THEN** the clipboard receives the edited text and `Resumo copiado.` is announced.

#### Scenario: Copying is refused

- **WHEN** the browser refuses to write to the clipboard
- **THEN** `Não foi possível copiar. Selecione o texto e copie manualmente.` is announced as an alert and the text stays in the window.

### Requirement: A cut card list fades into its window

When a card of `Detalhes da semana` shows only the start of a list that continues in its window, the last row shown SHALL fade out towards the bottom of the card. A card that shows every row SHALL NOT fade. The fade SHALL be static, so it needs no reduced-motion alternative.

#### Scenario: A long overdue list

- **WHEN** six customers are overdue
- **THEN** the card shows five and its list fades at the bottom.

#### Scenario: A short list

- **WHEN** three customers are overdue and two sellers sold in the week
- **THEN** neither list fades.
