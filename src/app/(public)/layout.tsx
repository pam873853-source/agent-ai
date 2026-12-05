import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";
import { getSession } from "@/lib/auth";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  let loggedIn = false;
  try {
    loggedIn = !!(await getSession());
  } catch {}
  return (
    <>
      <Navbar loggedIn={loggedIn} />
      <main>{children}</main>
      <Footer />
    </>
  );
}
