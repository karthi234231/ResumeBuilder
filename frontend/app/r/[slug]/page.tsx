// Server component — must export generateStaticParams for output: export.
// Share slugs are generated at runtime (stored in localStorage), so we
// return a single placeholder.  All real slugs are handled client-side
// via Netlify's catch-all redirect (/* → /index.html).
import dynamic from "next/dynamic";

export function generateStaticParams() {
  return [{ slug: "_" }];
}

// ssr: false → always client-rendered (reads localStorage)
const SharedResumePage = dynamic(() => import("./SharedResumePage"), {
  ssr: false,
  loading: () => (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="text-center">
        <div className="w-10 h-10 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-slate-500 text-sm">Loading resume…</p>
      </div>
    </div>
  ),
});

export default function Page({ params }: { params: { slug: string } }) {
  return <SharedResumePage slug={params.slug} />;
}
