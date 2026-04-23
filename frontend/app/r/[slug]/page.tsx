import SharedResumePage from "./SharedResumePage";

// Slug-based share links are generated at runtime (stored in localStorage),
// so there are no static paths to pre-render. Returning [] satisfies the
// static export requirement while allowing the catch-all Netlify redirect
// (/* → /index.html) to serve the client-side rendered page.
export function generateStaticParams() {
  return [];
}

export default function Page({ params }: { params: { slug: string } }) {
  return <SharedResumePage slug={params.slug} />;
}
