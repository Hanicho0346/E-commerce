import { EmptyState } from "@/components/states";

export default function NotFound() {
  return (
    <div className="container mx-auto px-6 py-24">
      <EmptyState title="Page not found" description="The page you're looking for doesn't exist or has moved." action={{ href: "/", label: "Back to home" }} />
    </div>
  );
}
