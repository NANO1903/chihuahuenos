import Link from "next/link";
import { copy } from "../lib/es-MX";
import type { View } from "./application";

type Location = { href: string; title: string };
const operations = { href: "/operacion", title: copy.staffNav };
const catalogue = { href: "/operacion/catalogo", title: copy.catalogue };
const reviews = { href: "/operacion/revisiones", title: copy.reviews };
const people = { href: "/operacion/personal", title: copy.staff };

const catalogueSections = {
  trips: { ...catalogue, title: copy.ops.trips },
  routes: { href: "/operacion/catalogo/rutas", title: copy.ops.routes },
  states: { href: "/operacion/catalogo/estados", title: copy.ops.states },
};
type CatalogueSection = keyof typeof catalogueSections;

const staffAreas = [
  { ...catalogue, description: copy.ops.catalogueIntro },
  { ...reviews, description: copy.ops.reviewsIntro },
];
const adminAreas = [
  ...staffAreas,
  { ...people, description: copy.people.intro },
];

export function operationAreas(isAdmin: boolean) {
  return isAdmin ? adminAreas : staffAreas;
}

const trails: Partial<Record<View, { parents: Location[]; title: string }>> = {
  trips: { parents: [], title: copy.ops.trips },
  routes: { parents: [catalogue], title: copy.ops.routes },
  states: { parents: [catalogue], title: copy.ops.states },
  route: {
    parents: [catalogue, catalogueSections.routes],
    title: copy.ops.routeDetail,
  },
  "new-trip": { parents: [catalogueSections.trips], title: copy.ops.newTrip },
  "staff-trip": {
    parents: [catalogueSections.trips],
    title: copy.ops.tripPreview,
  },
  reviews: { parents: [], title: copy.reviews },
  people: { parents: [], title: copy.staff },
  member: { parents: [people], title: copy.people.profile },
};

export function OperationBreadcrumbs({
  view,
  path,
}: {
  view: View;
  path: string;
}) {
  const trail = trails[view];
  if (!trail) return null;
  return (
    <nav className="operation-breadcrumbs" aria-label={copy.ops.breadcrumbs}>
      <ol role="list">
        {[operations, ...trail.parents].map(({ href, title }) => (
          <li key={href}>
            <Link href={href}>{title}</Link>
          </li>
        ))}
        <li>
          <Link href={path} aria-current="page">
            {trail.title}
          </Link>
        </li>
      </ol>
    </nav>
  );
}

export function CatalogueNavigation({
  active,
  detail = false,
}: {
  active: CatalogueSection;
  detail?: boolean;
}) {
  return (
    <nav className="catalogue-nav pills" aria-label={copy.ops.catalogueNav}>
      {Object.entries(catalogueSections).map(([section, { href, title }]) => (
        <Link
          key={href}
          href={href}
          aria-current={
            section === active ? (detail ? "location" : "page") : undefined
          }
        >
          {title}
        </Link>
      ))}
    </nav>
  );
}
