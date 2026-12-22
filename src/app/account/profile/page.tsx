import Link from "next/link";
import { ProfileForm } from "@/components/account/profile-form";
import { currentUser } from "@/server/platform/auth";
export default async function Page() {
  const u = (await currentUser())!;
  return (
    <div className="wrap py-10">
      <p className="mb-2">
        <Link className="link" href="/account">
          My account
        </Link>
      </p>
      <h1 className="mb-6 text-5xl">Profile</h1>
      <ProfileForm
        me={{ full_name: u.full_name, company: u.company, phone: u.phone, address: u.address }}
      />
      <p className="mt-5">
        <Link className="link" href="/reset">
          Change your password
        </Link>
      </p>
    </div>
  );
}
