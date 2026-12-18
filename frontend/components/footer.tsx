import Link from "next/link";

export default function Footer() {
  return (
    <footer className="mt-24 border-t border-border">
      <div className="container mx-auto grid gap-10 px-6 py-16 md:grid-cols-4">
        <div className="md:col-span-2">
          <p className="font-display text-2xl font-semibold">threadline.</p>
          <p className="mt-3 max-w-sm text-sm text-muted-foreground">
            Independent artists, printed on demand. Every purchase pays the designer a royalty, and nothing is printed
            until you order it.
          </p>
        </div>
        <div>
          <p className="label-text mb-4">Shop</p>
          <ul className="space-y-2 text-sm">
            <li><Link href="/shop" className="hover:underline">All designs</Link></li>
            <li><Link href="/shop?ordering=-units_sold" className="hover:underline">Bestsellers</Link></li>
            <li><Link href="/designers" className="hover:underline">Designers</Link></li>
          </ul>
        </div>
        <div>
          <p className="label-text mb-4">Create</p>
          <ul className="space-y-2 text-sm">
            <li><Link href="/sell" className="hover:underline">Sell your art</Link></li>
            <li><Link href="/register?role=designer" className="hover:underline">Open a studio</Link></li>
            <li><Link href="/dashboard" className="hover:underline">Designer studio</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} Threadline. A portfolio project. No real orders are fulfilled.
      </div>
    </footer>
  );
}
