import { render } from "../../lib/render";
export const dynamic = "force-dynamic";
export default function Page({
  params,
  searchParams,
}: {
  params: { view: string[] };
  searchParams: Record<string, string | string[] | undefined>;
}) {
  return render(params.view, searchParams);
}
