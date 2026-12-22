import Link from "next/link";
export default function NotFound() {
  return (
    <div className="wrap py-24">
      <h1 className="text-4xl">We could not find that page</h1>
      <p className="my-4 text-lg text-muted">
        It may have moved, or it may belong to another account.
      </p>
      <Link className="btn btn-primary" href="/">
        Go to the home page
      </Link>
    </div>
  );
}
