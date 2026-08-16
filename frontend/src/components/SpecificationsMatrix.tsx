import type { Watch } from '@/lib/api';

type SpecRow = [string, string | null];

function SpecGroup({
  title,
  rows,
}: {
  title: string;
  rows: SpecRow[];
}) {
  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
        {title}
      </h3>
      <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex items-start justify-between gap-4 px-4 py-3 text-sm"
          >
            <dt className="text-slate-500">{label}</dt>
            <dd className="text-right font-medium text-slate-900">
              {value ?? '—'}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default function SpecificationsMatrix({ watch }: { watch: Watch }) {
  const basicInfo: SpecRow[] = [
    ['Brand', watch.brand],
    ['Model', watch.model],
    ['Reference number', watch.referenceNumber],
    ['Year of production', watch.yearOfProduction?.toString() ?? null],
    ['Condition', watch.condition],
    [
      'Box and papers',
      watch.boxAndPapers == null ? null : watch.boxAndPapers ? 'Yes' : 'No',
    ],
  ];

  const caliberAndMovement: SpecRow[] = [
    ['Movement', watch.movement],
    ['Caliber', watch.caliber],
    ['Power reserve', watch.powerReserve],
  ];

  const caseAndDial: SpecRow[] = [
    ['Case material', watch.caseMaterial],
    ['Diameter', watch.caseDiameter],
    ['Bracelet material', watch.braceletMaterial],
    ['Bezel', watch.bezel],
    ['Water resistance', watch.waterResistance],
    ['Dial color', watch.dialColor],
  ];

  return (
    <div className="grid gap-6 md:grid-cols-3">
      <SpecGroup title="Basic information" rows={basicInfo} />
      <SpecGroup title="Caliber & movement" rows={caliberAndMovement} />
      <SpecGroup title="Case & dial" rows={caseAndDial} />
    </div>
  );
}
