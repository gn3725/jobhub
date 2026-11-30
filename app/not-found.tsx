import Link from "next/link";

export default function NotFound() {
  return (
    <section className="wrap">
      <div className="in" style={{ padding: "48px 0" }}>
        <h1>This opening has closed or moved</h1>
        <p><Link href="/">Browse all openings</Link></p>
      </div>
    </section>
  );
}
