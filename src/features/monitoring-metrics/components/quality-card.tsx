import { formatCount, formatRatio } from "../lib/metric-insights";
import type { PeriodTotals } from "../lib/metric-insights";

function Row({
  title,
  summary,
  children,
}: {
  title: string;
  summary: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-qrow">
      <div className="mt-qhead">
        <h3>{title}</h3>
        <p>{summary}</p>
      </div>
      {children}
    </div>
  );
}

function Legend({
  items,
}: {
  items: { key: string; tone: string; text: string }[];
}) {
  return (
    <ul className="mt-qlegend">
      {items.map((item) => (
        <li key={item.key}>
          <span className={`mt-dot mt-dot-${item.tone}`} aria-hidden="true" />
          {item.text}
        </li>
      ))}
    </ul>
  );
}

function Bar({
  label,
  parts,
}: {
  label: string;
  parts: { key: string; tone: string; value: number }[];
}) {
  const sum = parts.reduce((total, part) => total + part.value, 0);
  return (
    <div className="mt-qbar" role="img" aria-label={label}>
      {parts.map((part) =>
        part.value > 0 ? (
          <span
            key={part.key}
            className={`mt-qseg mt-qseg-${part.tone}`}
            style={{ flexGrow: part.value / sum }}
          />
        ) : null,
      )}
    </div>
  );
}

/** Credit decisions and PDF triage as two quiet rows, one slim bar each. */
export function QualityCard({ totals }: { totals: PeriodTotals }) {
  const approved = totals.approved;
  const rejected = totals.rejected;
  const decisions = approved + rejected;
  const extracted = totals.fieldsExtracted + totals.contractFieldsProposed;
  const corrected = totals.fieldsCorrected + totals.contractFieldsCorrected;
  const clean = extracted - corrected;

  return (
    <section aria-labelledby="mt-quality-title" className="mt-card">
      <h2 id="mt-quality-title" className="mt-title">
        Qualidade e crédito
      </h2>
      <div className="mt-qrows">
        <Row
          title="Decisões de crédito"
          summary={
            decisions > 0
              ? `${formatRatio(approved, decisions)} aprovados`
              : "—"
          }
        >
          {!totals.hasCredit ? (
            <p className="mt-quiet">Sem medição de crédito neste período.</p>
          ) : decisions === 0 ? (
            <p className="mt-quiet">Nenhuma decisão registrada ainda.</p>
          ) : (
            <>
              <Bar
                label={`${formatCount(approved)} aprovados e ${formatCount(rejected)} recusados`}
                parts={[
                  { key: "ok", tone: "ok", value: approved },
                  { key: "bad", tone: "bad", value: rejected },
                ]}
              />
              <Legend
                items={[
                  {
                    key: "ok",
                    tone: "ok",
                    text: `Aprovados ${formatCount(approved)}`,
                  },
                  {
                    key: "bad",
                    tone: "bad",
                    text: `Recusados ${formatCount(rejected)}`,
                  },
                ]}
              />
              <p className="mt-quiet">
                Não inclui recusas por título vencido ou cliente inativo.
              </p>
            </>
          )}
        </Row>
        <Row
          title="Triagem de PDF"
          summary={
            extracted > 0
              ? `${formatRatio(clean, extracted)} sem correção`
              : "—"
          }
        >
          {!totals.hasTriage || extracted === 0 ? (
            <p className="mt-quiet">
              Sem campos extraídos neste período. Quando houver PDFs importados,
              aqui aparece quanto precisou de correção.
            </p>
          ) : (
            <>
              <Bar
                label={`${formatCount(clean)} de ${formatCount(extracted)} campos sem correção`}
                parts={[
                  { key: "clean", tone: "azul", value: clean },
                  { key: "fixed", tone: "muted", value: corrected },
                ]}
              />
              <Legend
                items={[
                  {
                    key: "clean",
                    tone: "azul",
                    text: `Sem correção ${formatCount(clean)}`,
                  },
                  {
                    key: "fixed",
                    tone: "muted",
                    text: `Corrigidos ${formatCount(corrected)}`,
                  },
                ]}
              />
            </>
          )}
        </Row>
      </div>
    </section>
  );
}
