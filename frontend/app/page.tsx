import { render } from "../lib/render";
export const dynamic = "force-dynamic";
export default function Home({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  return render([], searchParams);
}
