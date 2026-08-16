import type { Watch } from '@/lib/api';

interface SpecRow {
  label: string;
  value?: string | number | boolean | null;
}

function Row({ label, value }: SpecRow) {
  if (value === undefined || value === null || value === '') return null;
  return (
    <div className="grid grid-cols-[1fr_1fr] gap-4 px-4 py-2.5 sm:grid-cols-2">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="text-sm font-medium text-slate-900">
        {typeof value === 'boolean'
          ? value
            ? 'Yes'
            : 'No'
          : String(value)}
      </dd>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white">
      <h3 className="border-b border-slate-200 px-4 py-3 text-sm font-semibold text-slate-900">
        {title}
      </h3>
      <dl className="divide-y divide-slate-100">{children}</dl>
    </section>
  );
}

export default function SpecificationsMatrix({ watch }: { watch: Watch }) {
  const basicInfo: SpecRow[] = [
    { label: 'Brand', value: watch.brand },
    { label: 'Model', value: watch.model },
    { label: 'Reference number', value: watch.referenceNumber },
    { label: 'Year of production', value: watch.yearOfProduction },
    { label: 'Condition', value: watch.condition },
    { label: 'Box & papers', value: watch.boxAndPapers },
  ];

  const movement: SpecRow[] = [
    { label: 'Movement', value: watch.movement },
    { label: 'Power reserve', value: watch.powerReserve },
    { label: 'Caliber', value: watch.caliber },
  ];

  const caseAndDial: SpecRow[] = [
    { label: 'Case material', value: watch.caseMaterial },
    { label: 'Case diameter', value: watch.caseDiameter },
    { label: 'Bezel', value: watch.bezelMaterial },
    { label: 'Water resistance', value: watch.waterResistance },
    { label: 'Dial color', value: watch.dialColor },
    { label: 'Bracelet / strap', value: watch.braceletMaterial },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      <Section title="Basic Information">
        {basicInfo.map((row) => (
          <Row key={row.label} {...row} />
        ))}
      </Section>
      <Section title="Caliber & Movement">
        {movement.map((row) => (
          <Row key={row.label} {...row} />
        ))}
      </Section>
      <Section title="Case & Dial">
        {caseAndDial.map((row) => (
          <Row key={row.label} {...row} />
        ))}
      </Section>
    </div>
  );
}
