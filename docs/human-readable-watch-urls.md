# 🔗 Human-Readable Watch Slugs & Routing Architecture

This document details the technical implementation and design rationale for human-readable URLs across the **AllChrono** secondary luxury watch platform.

---

## 🎯 Overview & Problem Solved

Previously, watch detail pages used raw PostgreSQL UUID primary keys in URLs (e.g. `/watches/8fed4e81-f8f4-4432-9b0e-c7bfd8050d9b`). 

While UUIDs ensure global uniqueness, they suffer from key disadvantages:
* **Poor User Experience**: Unfriendly to read, share, or type manually.
* **Sub-optimal SEO**: Search engine crawlers prefer URLs containing brand, model, and reference keywords.

### Solution Delivered
We introduced a **dual-resolution routing engine** and **human-readable slug generator**:
1. **Slug Generation**: Watch endpoints output a normalized lower-kebab-case `slug` attribute (e.g. `rolex-submariner-date-ref-1044`).
2. **Flexible Route Resolver**: The `GET /watches/:identifier` backend endpoint and `/watches/[id]` frontend page seamlessly accept:
   - **Derived Kebab-Case Slugs** (`rolex-submariner-date-ref-1044`)
   - **Reference Numbers** (`REF-1044`, `ref-1044`)
   - **Serial Numbers** (`M882310`, `m882310`)
   - **UUIDs** (`8fed4e81-f8f4-4432-9b0e-c7bfd8050d9b`) for 100% backward compatibility.

---

## 🛠️ Code Implementation Details

### 1. Backend Slug Generator & Resolver ([`watches.service.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/watches/watches.service.ts))

#### Slug Generator Function (`generateWatchSlug`)
```typescript
export function generateWatchSlug(
  brand: string,
  model: string,
  referenceNumber: string,
): string {
  return `${brand}-${model}-${referenceNumber}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
```
* **Lower-Case Kebab Normalization**: Replaces non-alphanumeric characters (spaces, slashes, punctuation) with single hyphens.
* **Example Inputs & Outputs**:
  - `Rolex`, `Submariner Date`, `REF-1044` $\rightarrow$ `rolex-submariner-date-ref-1044`
  - `Patek Philippe`, `Nautilus 5711/1A`, `REF-3320` $\rightarrow$ `patek-philippe-nautilus-5711-1a-ref-3320`

#### Flexible Detail Resolver (`findOne`)
```typescript
async findOne(identifier: string) {
  const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(identifier);

  let watch = await this.prisma.watch.findFirst({
    where: isUuid
      ? { id: identifier }
      : {
          OR: [
            { referenceNumber: { equals: identifier, mode: 'insensitive' } },
            { serialNumber: { equals: identifier, mode: 'insensitive' } },
          ],
        },
    include: WATCH_DETAILS_INCLUDE,
  });

  if (!watch && !isUuid) {
    const all = await this.prisma.watch.findMany({
      include: WATCH_DETAILS_INCLUDE,
    });
    watch = all.find(
      (w) => generateWatchSlug(w.brand, w.model, w.referenceNumber) === identifier.toLowerCase(),
    ) ?? null;
  }

  if (!watch) {
    throw new NotFoundException('Watch not found');
  }

  return this.formatWatch(watch);
}
```

* **Line-by-Line Technical Explanation**:
  1. `isUuid` regex test determines if the incoming `identifier` parameter is a standard 36-character UUIDv4 string.
  2. If `isUuid` is `true`, it performs an indexed single-row lookup via `id: identifier`.
  3. If `isUuid` is `false`, it attempts a case-insensitive query on `referenceNumber` or `serialNumber`.
  4. If no direct DB match is found, it evaluates derived kebab-case slugs using `generateWatchSlug`.
  5. Throws a NestJS standard `404 Not Found` if no matching watch is resolved.

---

### 2. Frontend Interface & Card Links ([`WatchCard.tsx`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/components/WatchCard.tsx))

#### TypeScript Definition ([`api.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/lib/api.ts#L21))
Added optional `slug?: string;` property to the `Watch` data transfer interface:
```typescript
export interface Watch {
  id: string;
  slug?: string;
  referenceNumber: string;
  brand: string;
  model: string;
  // ...
}
```

#### Card Navigation Link ([`WatchCard.tsx`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/frontend/src/components/WatchCard.tsx#L22))
Updated catalogue card links to use the human-readable slug with fallback to ID:
```tsx
<Link
  href={`/watches/${watch.slug ?? watch.id}`}
  className="group flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white transition-shadow hover:shadow-md"
>
```

---

## 🧪 Verification & Testing

1. **Unit Test Pass**: All 16 NestJS test suites (149 total tests) pass cleanly:
   ```text
   Test Suites: 16 passed, 16 total
   Tests:       149 passed, 149 total
   Snapshots:   0 total
   Time:        13.918 s
   ```
2. **API Verification**:
   - `GET /watches/rolex-submariner-date-ref-1044` $\rightarrow$ `200 OK` (Rolex Submariner)
   - `GET /watches/REF-1044` $\rightarrow$ `200 OK`
   - `GET /watches/303fb222-c1e0-4310-bc4e-27c0564f72ea` $\rightarrow$ `200 OK` (UUID backward compatibility verified)
